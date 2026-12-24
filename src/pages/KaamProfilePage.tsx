import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  EyeOff,
  Lock,
  LogOut,
  PauseCircle,
  Phone,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Zap,
} from 'lucide-react';
import type {
  KaamWorkTypeKey,
  WorkerExperienceKey,
  WorkerPayType,
  WorkerProfile,
} from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import { fromNepaliDigits, getTodayNepalAd } from '../lib/bsDate';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { isLikelyNepalMobile } from '../lib/phone';
import { useNepaliTyping } from '../lib/nepaliTyping';
import {
  KAAM_WORK_TYPE_KEYS,
  WORKER_EXPERIENCE_KEYS,
  didWorkerReviewFieldsChange,
  isWorkerAvailableToday,
  normalizeNepalMobileForWorker,
} from '../lib/workerAvailability';
import {
  getKaamWorkTypeEntry,
  isKaamWorkTypeKey,
  normalizeKaamWorkTypeList,
} from '../lib/kaamWorkTypes';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { Link } from '../lib/router';
import { NepaliTypingPreview, NepaliTypingToggle } from '../components/NepaliTypingToggle';
import { Button, buttonVariants } from '../components/ui/button';
import { Chip } from '../components/ui/chip';
import { Input } from '../components/ui/input';
import { KaamHero } from '../components/kaam/KaamHero';
import { StatusChip } from '../components/kaam/StatusChip';
import { ToneIcon } from '../components/kaam/ToneIcon';
import { Icon } from '../components/ui/icon';
import type { WorkerAuthMode } from '../components/kaam/KaamWorkerAuthSheet';

const LazyKaamWorkerAuthSheet = lazy(() =>
  import('../components/kaam/KaamWorkerAuthSheet').then((m) => ({
    default: m.KaamWorkerAuthSheet,
  }))
);

const WORKER_DRAFT_KEY = 'jobsghar_worker_profile_draft_v1';

interface WorkerFormDraft {
  firstName: string;
  workTypes: KaamWorkTypeKey[];
  district: string;
  area: string;
  experience: WorkerExperienceKey;
  payType: WorkerPayType;
  payAmount: string;
  payNegotiable: boolean;
  note: string;
  phone: string;
  whatsappViber: boolean;
}

type FieldErrorKey =
  | 'firstName'
  | 'ageConfirm'
  | 'workTypes'
  | 'district'
  | 'area'
  | 'payAmount'
  | 'note'
  | 'phone'
  | 'consent';

const FIELD_INPUT_IDS: Record<FieldErrorKey, string> = {
  firstName: 'wp-first-name',
  ageConfirm: 'wp-age-confirm',
  workTypes: 'wp-work-types',
  district: 'wp-district',
  area: 'wp-area',
  payAmount: 'wp-pay-amount',
  note: 'wp-note',
  phone: 'wp-phone',
  consent: 'wp-consent',
};

function BilingualFieldLabel({
  ne,
  required,
  htmlFor,
}: {
  ne: string;
  en?: string;
  required?: boolean;
  htmlFor?: string;
}) {
  const inner = (
    <span className="inline-flex flex-wrap items-baseline gap-x-1">
      <span className="text-[15px] font-semibold text-ink leading-[1.5] tracking-normal">
        {ne}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </span>
    </span>
  );

  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="block cursor-pointer">
        {inner}
      </label>
    );
  }
  return <div>{inner}</div>;
}

export function KaamProfilePage() {
  const { lang } = useSiteLanguage();
  const wp = SITE_COPY[lang].kaam.workerProfile;
  const fieldCopy = SITE_COPY[lang].postFieldJob;
  const navCopy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  const [authUid, setAuthUid] = useState<string | null>(null);
  const [sessionKind, setSessionKind] = useState<'anonymous' | 'worker' | 'employer'>('anonymous');
  const [maskedAccountPhone, setMaskedAccountPhone] = useState('');
  const [authSheetOpen, setAuthSheetOpen] = useState(false);
  const [authSheetMode, setAuthSheetMode] = useState<WorkerAuthMode>('register');
  const [signingOutWorker, setSigningOutWorker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [savedPhone, setSavedPhone] = useState('');
  const [hasSavedContact, setHasSavedContact] = useState(false);
  const [editing, setEditing] = useState(false);
  const authSheetTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Form states
  const [firstName, setFirstName] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [workTypes, setWorkTypes] = useState<KaamWorkTypeKey[]>([]);
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [experience, setExperience] = useState<WorkerExperienceKey>('notNeeded');
  const [payType, setPayType] = useState<WorkerPayType>('monthly');
  const [payAmount, setPayAmount] = useState('');
  const [payNegotiable, setPayNegotiable] = useState(false);
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappViber, setWhatsappViber] = useState(true);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldErrorKey, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingState, setTogglingState] = useState(false);

  const draftHydratedRef = useRef(false);

  const populateFormFromProfile = (p: WorkerProfile, phoneVal: string) => {
    setFirstName(p.firstName);
    setAgeConfirmed(true);
    setWorkTypes(normalizeKaamWorkTypeList(p.workTypes));
    setDistrict(p.district);
    setArea(p.area);
    setExperience(p.experience);
    setPayType(p.payType);
    setPayNegotiable(p.payNegotiable);
    setPayAmount(p.payAmount !== null ? String(p.payAmount) : '');
    setNote(p.note);
    setPhone(phoneVal);
    setWhatsappViber(p.whatsappViber);
    setConsentAccepted(true);
    setFieldErrors({});
    setSubmitError('');
  };

  // Hydrate browser-local draft for brand-new profiles (try/catch guarded)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(WORKER_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WorkerFormDraft>;
        if (typeof parsed.firstName === 'string') setFirstName(parsed.firstName);
        if (Array.isArray(parsed.workTypes)) {
          setWorkTypes(parsed.workTypes.filter((k): k is KaamWorkTypeKey => isKaamWorkTypeKey(k)));
        }
        if (typeof parsed.district === 'string') setDistrict(parsed.district);
        if (typeof parsed.area === 'string') setArea(parsed.area);
        if (
          parsed.experience &&
          WORKER_EXPERIENCE_KEYS.includes(parsed.experience as WorkerExperienceKey)
        ) {
          setExperience(parsed.experience);
        }
        if (parsed.payType === 'daily' || parsed.payType === 'monthly') {
          setPayType(parsed.payType);
        }
        if (typeof parsed.payAmount === 'string') setPayAmount(parsed.payAmount);
        if (typeof parsed.payNegotiable === 'boolean') setPayNegotiable(parsed.payNegotiable);
        if (typeof parsed.note === 'string') setNote(parsed.note);
        if (typeof parsed.phone === 'string') setPhone(parsed.phone);
        if (typeof parsed.whatsappViber === 'boolean') setWhatsappViber(parsed.whatsappViber);
      }
    } catch {
      // Ignore localStorage parse/read errors
    } finally {
      draftHydratedRef.current = true;
    }
  }, []);

  // Persist local draft while filling an uncreated profile
  useEffect(() => {
    if (typeof window === 'undefined' || !draftHydratedRef.current || profile) return;
    try {
      const draft: WorkerFormDraft = {
        firstName,
        workTypes,
        district,
        area,
        experience,
        payType,
        payAmount,
        payNegotiable,
        note,
        phone,
        whatsappViber,
      };
      window.localStorage.setItem(WORKER_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota/privacy mode errors
    }
  }, [
    profile,
    firstName,
    workTypes,
    district,
    area,
    experience,
    payType,
    payAmount,
    payNegotiable,
    note,
    phone,
    whatsappViber,
  ]);

  // Lazy-load Firebase Auth + Anonymous Sign-In + fetch worker profile ONLY on this route
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;

    async function initWorkerSession() {
      setLoading(true);
      setAuthError('');
      try {
        const [mod, accountMod] = await Promise.all([
          import('../lib/workerProfile'),
          import('../lib/workerAccount'),
        ]);
        const user = await mod.ensureWorkerAuthSession();
        if (!active) return;
        setAuthUid(user.uid);
        if (accountMod.isWorkerAccountUser(user)) {
          setSessionKind('worker');
          setMaskedAccountPhone(
            accountMod.maskWorkerPhone(accountMod.workerPhoneFromLoginEmail(user.email))
          );
        } else if (accountMod.isEmployerAccountUser(user)) {
          setSessionKind('employer');
          setMaskedAccountPhone('');
        } else {
          setSessionKind('anonymous');
          setMaskedAccountPhone('');
        }

        const loaded = await mod.fetchOwnWorkerProfile(user.uid);
        if (!active) return;

        if (loaded.profile) {
          setProfile(loaded.profile);
          const loadedPhone = loaded.contact?.phone || '';
          setSavedPhone(loadedPhone);
          setHasSavedContact(Boolean(loaded.contact));
          populateFormFromProfile(loaded.profile, loadedPhone);
        }
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        console.error('[JobsGhar Kaam Profile] Session load failed:', err);
        setAuthError(msg ? `${wp.authError} (${msg.slice(0, 80)})` : wp.authError);
      } finally {
        if (active) setLoading(false);
      }
    }

    void initWorkerSession();

    return () => {
      active = false;
    };
  }, []);

  const handleWorkerAuthSuccess = async (nextUser: User) => {
    const [mod, accountMod] = await Promise.all([
      import('../lib/workerProfile'),
      import('../lib/workerAccount'),
    ]);

    const prevUid = authUid;
    setAuthUid(nextUser.uid);

    if (accountMod.isWorkerAccountUser(nextUser)) {
      setSessionKind('worker');
      setMaskedAccountPhone(
        accountMod.maskWorkerPhone(accountMod.workerPhoneFromLoginEmail(nextUser.email))
      );
    } else if (accountMod.isEmployerAccountUser(nextUser)) {
      setSessionKind('employer');
      setMaskedAccountPhone('');
    } else {
      setSessionKind('anonymous');
      setMaskedAccountPhone('');
    }

    if (nextUser.uid !== prevUid) {
      setLoading(true);
      try {
        const loaded = await mod.fetchOwnWorkerProfile(nextUser.uid);
        if (loaded.profile) {
          setProfile(loaded.profile);
          const loadedPhone = loaded.contact?.phone || '';
          setSavedPhone(loadedPhone);
          setHasSavedContact(Boolean(loaded.contact));
          populateFormFromProfile(loaded.profile, loadedPhone);
          setEditing(false);
        } else {
          setProfile(null);
          setSavedPhone('');
          setHasSavedContact(false);
          setEditing(false);
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const handleWorkerSignOut = async () => {
    if (signingOutWorker) return;
    setSigningOutWorker(true);
    try {
      const [mod, accountMod] = await Promise.all([
        import('../lib/workerProfile'),
        import('../lib/workerAccount'),
      ]);
      await accountMod.signOutWorker();
      setProfile(null);
      setSavedPhone('');
      setHasSavedContact(false);
      setEditing(false);
      setStatusMessage('');
      const freshUser = await mod.ensureWorkerAuthSession();
      setAuthUid(freshUser.uid);
      setSessionKind('anonymous');
      setMaskedAccountPhone('');
    } finally {
      setSigningOutWorker(false);
    }
  };

  const todayAd = getTodayNepalAd();
  const isAvailableTodayEffective = profile ? isWorkerAvailableToday(profile, todayAd) : false;

  const willResetToPendingOnSave = useMemo(() => {
    if (!profile || profile.status !== 'active' || !editing) return false;
    return didWorkerReviewFieldsChange(profile, {
      workTypes,
      district,
      note,
    });
  }, [profile, editing, workTypes, district, note]);

  const toggleWorkType = (key: KaamWorkTypeKey) => {
    setFieldErrors((prev) => ({ ...prev, workTypes: undefined }));
    setWorkTypes((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const focusFirstError = (errors: Partial<Record<FieldErrorKey, string>>) => {
    const order: FieldErrorKey[] = [
      'firstName',
      'ageConfirm',
      'workTypes',
      'district',
      'area',
      'payAmount',
      'note',
      'phone',
      'consent',
    ];
    for (const key of order) {
      if (errors[key]) {
        const el = document.getElementById(FIELD_INPUT_IDS[key]);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (typeof (el as HTMLElement).focus === 'function') {
            (el as HTMLElement).focus();
          }
        }
        break;
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setStatusMessage('');

    const errors: Partial<Record<FieldErrorKey, string>> = {};
    const cleanName = firstName.trim();
    const cleanArea = area.trim();
    const cleanNote = note.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      errors.firstName = wp.errors.firstName;
    }
    if (!ageConfirmed) {
      errors.ageConfirm = wp.errors.ageConfirm;
    }
    if (workTypes.length === 0) {
      errors.workTypes = wp.errors.workTypes;
    }
    if (!district || !NEPAL_DISTRICTS.includes(district)) {
      errors.district = wp.errors.district;
    }
    if (cleanArea.length > 80) {
      errors.area = wp.errors.area;
    }

    let parsedPayAmount: number | null = null;
    if (!payNegotiable) {
      const digits = fromNepaliDigits(payAmount.trim()).replace(/[,\s]/g, '');
      const num = /^\d+$/.test(digits) ? Number.parseInt(digits, 10) : NaN;
      if (!Number.isFinite(num) || num < 100 || num > 500000) {
        errors.payAmount = wp.errors.payAmount;
      } else {
        parsedPayAmount = num;
      }
    }

    if (cleanNote.length > 140) {
      errors.note = wp.errors.note;
    }

    const phoneResult = normalizeNepalMobileForWorker(phone);
    if (!phoneResult.valid) {
      errors.phone = wp.errors.phone;
    }

    if (!consentAccepted) {
      errors.consent = wp.errors.consent;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }

    if (!authUid) {
      setSubmitError(wp.authError);
      return;
    }

    setSaving(true);
    try {
      const mod = await import('../lib/workerProfile');
      const payload = {
        firstName: cleanName,
        workTypes,
        district,
        area: cleanArea,
        experience,
        payType,
        payAmount: parsedPayAmount,
        payNegotiable,
        note: cleanNote,
        whatsappViber,
        phone: phoneResult.formatted,
      };

      if (!profile) {
        await mod.createWorkerProfile(authUid, payload);
        try {
          window.localStorage.removeItem(WORKER_DRAFT_KEY);
        } catch {
          // Ignore
        }
        const nowIso = new Date().toISOString();
        const created: WorkerProfile = {
          id: authUid,
          firstName: cleanName,
          workTypes,
          district,
          area: cleanArea,
          experience,
          payType,
          payAmount: parsedPayAmount,
          payNegotiable,
          note: cleanNote,
          whatsappViber,
          status: 'pending',
          availableToday: false,
          availableDate: '',
          paused: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setProfile(created);
        setSavedPhone(phoneResult.formatted);
        setHasSavedContact(true);
        setEditing(false);
        setStatusMessage(wp.savedToast);
      } else {
        const res = await mod.updateOwnWorkerProfile(
          authUid,
          profile,
          hasSavedContact,
          payload
        );
        const updated: WorkerProfile = {
          ...profile,
          firstName: cleanName,
          workTypes,
          district,
          area: cleanArea,
          experience,
          payType,
          payAmount: parsedPayAmount,
          payNegotiable,
          note: cleanNote,
          whatsappViber,
          status: res.nextStatus,
          availableToday: res.resetToPending ? false : profile.availableToday,
          availableDate: res.resetToPending ? '' : profile.availableDate,
          updatedAt: new Date().toISOString(),
        };
        setProfile(updated);
        setSavedPhone(phoneResult.formatted);
        setHasSavedContact(true);
        setEditing(false);
        setStatusMessage(res.resetToPending ? wp.editSavedPendingToast : wp.editSavedActiveToast);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const desc = describeFirestoreFailure(err, 'public');
      setSubmitError(desc.reason);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailableToday = async () => {
    if (!authUid || !profile || profile.status !== 'active' || profile.paused) return;
    const nextVal = !isAvailableTodayEffective;
    setTogglingState(true);
    setSubmitError('');
    try {
      const mod = await import('../lib/workerProfile');
      const nextDate = await mod.setWorkerAvailableToday(authUid, nextVal);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              availableToday: nextVal,
              availableDate: nextDate,
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
    } catch (err) {
      setSubmitError(describeFirestoreFailure(err, 'public').reason);
    } finally {
      setTogglingState(false);
    }
  };

  const handleTogglePaused = async () => {
    if (!authUid || !profile || profile.status !== 'active') return;
    const nextPaused = !profile.paused;
    setTogglingState(true);
    setSubmitError('');
    try {
      const mod = await import('../lib/workerProfile');
      await mod.setWorkerPaused(authUid, nextPaused);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              paused: nextPaused,
              availableToday: nextPaused ? false : prev.availableToday,
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
    } catch (err) {
      setSubmitError(describeFirestoreFailure(err, 'public').reason);
    } finally {
      setTogglingState(false);
    }
  };

  const formatPaySummary = (p: WorkerProfile) => {
    if (p.payNegotiable || p.payAmount === null) {
      return wp.negotiableNe;
    }
    const unitLabel = p.payType === 'daily' ? wp.payDailyNe : wp.payMonthlyNe;
    return `रु. ${formatStatNumber(p.payAmount, lang)} / ${unitLabel}`;
  };

  const noteRemaining = Math.max(0, 140 - note.length);
  const showForm = !loading && !authError && (!profile || editing);

  return (
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        lang={lang === 'ne' ? 'ne' : undefined}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary transition-colors">
          {common.home}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/kaam" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary transition-colors">
          {navCopy.kaam}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <span className="font-semibold text-primary-text">{wp.breadcrumb}</span>
      </nav>

      <div className="max-w-2xl mx-auto space-y-6">
        <KaamHero
          compact
          variant="seeker"
          eyebrow={wp.eyebrow}
          titleNe={wp.titleNe}
          subtitle={wp.subtitle}
        />

        {statusMessage && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2.5 text-sm font-semibold text-emerald-900"
          >
            <Icon icon={CheckCircle2} size="md" tone="green" />
            <span className={lang === 'ne' ? 'leading-[1.5] tracking-normal' : ''}>
              {statusMessage}
            </span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 flex items-start gap-2.5 text-sm text-rose-900"
          >
            <Icon icon={AlertTriangle} size="md" tone="rose" className="mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        {loading && (
          <div className="ui-card p-6 sm:p-8 text-center space-y-4">
            <div className="h-3 max-w-xs mx-auto rounded-full skeleton-shimmer" aria-hidden="true" />
            <p className="text-sm font-medium text-muted">{wp.loadingText}</p>
          </div>
        )}

        {!loading && authError && (
          <div className="ui-card p-6 sm:p-8 space-y-4 border-rose-200 bg-rose-50 dark:bg-rose-950/60/50">
            <div className="flex items-start gap-3 text-rose-900">
              <Icon icon={AlertTriangle} size="md" tone="rose" className="mt-0.5" />
              <p className="text-sm leading-[1.6] tracking-normal">{authError}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => window.location.reload()}
              >
                <Icon icon={RefreshCw} size="md" />
                <span>{wp.retryBtn}</span>
              </Button>
              <Link to="/kaam" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <Icon icon={ArrowLeft} size="md" />
                <span>{wp.backToKaam}</span>
              </Link>
            </div>
          </div>
        )}

        {!loading && !authError && sessionKind === 'anonymous' && (
          <div className="rounded-2xl border border-primary-line bg-primary-soft/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-medium text-navy font-nepali leading-[1.45] tracking-normal">
              {SITE_COPY[lang].kaam.workerAuth.benefitLine}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={(e) => {
                  authSheetTriggerRef.current = e.currentTarget;
                  setAuthSheetMode('register');
                  setAuthSheetOpen(true);
                }}
                data-testid="profile-create-account-nudge"
                className="font-nepali leading-[1.45] tracking-normal"
                leadingIcon={<Icon icon={UserPlus} size="md" />}
              >
                <span>{SITE_COPY[lang].kaam.seekerHub.registerBtn}</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={(e) => {
                  authSheetTriggerRef.current = e.currentTarget;
                  setAuthSheetMode('login');
                  setAuthSheetOpen(true);
                }}
                className="font-nepali leading-[1.45] tracking-normal"
              >
                <span>{SITE_COPY[lang].kaam.seekerHub.loginBtn}</span>
              </Button>
            </div>
          </div>
        )}

        {!loading && !authError && sessionKind === 'worker' && (
          <div className="rounded-2xl border border-primary-line bg-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary-soft border border-primary-line font-semibold text-primary-text tabular-nums">
                <Icon icon={Phone} size="sm" tone="blue" />
                <span>{maskedAccountPhone}</span>
              </span>
              <span className="font-medium text-muted font-nepali leading-[1.45] tracking-normal">
                {SITE_COPY[lang].kaam.seekerHub.profileAccountReady}
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={signingOutWorker}
              onClick={() => void handleWorkerSignOut()}
              className="font-nepali leading-[1.45] tracking-normal"
              leadingIcon={<Icon icon={LogOut} size="md" />}
            >
              <span>{SITE_COPY[lang].kaam.seekerHub.logoutBtn}</span>
            </Button>
          </div>
        )}

        {/* Saved Profile Status Card */}
        {!loading && !authError && profile && !editing && (
          <div className="space-y-5">
            <div className="ui-card p-5 sm:p-7 space-y-5">
              {/* Status banner */}
              {profile.status === 'pending' && (
                <div className="rounded-2xl border border-amber-300/70 bg-[#FEF8EA] p-4 sm:p-5 flex items-start gap-3">
                  <Icon icon={Clock} size="md" tone="amber" className="mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-[#9A5B00] leading-[1.45] tracking-normal">
                      {wp.statusPendingTitle}
                    </p>
                    <p className="text-sm text-ink/85 leading-[1.6] tracking-normal">
                      {wp.statusPendingBody}
                    </p>
                  </div>
                </div>
              )}

              {profile.status === 'hidden' && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 sm:p-5 flex items-start gap-3">
                  <Icon icon={EyeOff} size="md" tone="rose" className="mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-rose-900 leading-[1.45] tracking-normal">
                      {wp.statusHiddenTitle}
                    </p>
                    <p className="text-sm text-rose-800 dark:text-rose-200 leading-[1.6] tracking-normal">
                      {wp.statusHiddenBody}
                    </p>
                  </div>
                </div>
              )}

              {profile.status === 'active' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip tone="verified" label={wp.statusActiveBadge} />
                      {profile.paused && (
                        <StatusChip tone="closed" label={wp.statusPausedBadge} />
                      )}
                    </div>
                  </div>

                  {profile.paused ? (
                    <div className="rounded-xl border border-primary-line bg-primary-soft p-4 text-sm text-ink leading-[1.6] tracking-normal">
                      {wp.pausedNote}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-primary-line bg-primary-soft/70 p-4 space-y-2.5">
                      <button
                        type="button"
                        disabled={togglingState}
                        aria-pressed={isAvailableTodayEffective}
                        onClick={handleToggleAvailableToday}
                        className={`w-full min-h-[56px] px-5 py-3.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-60 ${
                          isAvailableTodayEffective
                            ? 'bg-primary text-white shadow-sm hover:bg-primary-dark'
                            : 'bg-surface border border-primary text-primary-text hover:bg-primary-soft'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon icon={Zap} size="md" />
                          <span className="min-w-0">
                            <span className="block font-heading text-base font-bold leading-[1.4] tracking-normal">
                              {wp.availableToggleTitle}
                            </span>
                            <span
                              className={`block text-xs mt-0.5 leading-[1.4] ${
                                isAvailableTodayEffective ? 'text-white/90' : 'text-muted'
                              }`}
                            >
                              {isAvailableTodayEffective
                                ? wp.availableActiveText
                                : wp.availableOffText}
                            </span>
                          </span>
                        </span>
                        <span
                          className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold ${
                            isAvailableTodayEffective
                              ? 'bg-surface text-primary-text'
                              : 'bg-primary-soft text-primary-text border border-primary-line'
                          }`}
                        >
                          {isAvailableTodayEffective ? 'सक्रिय' : 'बन्द'}
                        </span>
                      </button>
                      <p className="text-xs text-muted leading-[1.5] tracking-normal">
                        {wp.availableExpiresHint}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Profile summary */}
              <div className="pt-2 border-t border-primary-line space-y-4">
                <div>
                  <h2 className="font-heading text-xl font-bold text-primary-text">
                    {profile.firstName}
                  </h2>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {normalizeKaamWorkTypeList(profile.workTypes).map((wtKey) => {
                      const wt = getKaamWorkTypeEntry(wtKey);
                      return (
                        <span
                          key={wtKey}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-primary-soft text-primary-text text-xs font-semibold leading-[1.4] tracking-normal"
                        >
                          {wt.ne}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-primary-soft border border-primary-line p-3">
                    <dt className="text-xs text-muted font-medium">{wp.summaryLocation}</dt>
                    <dd className="font-semibold text-ink mt-0.5">
                      {translateLocation(profile.district, lang)}
                      {profile.area ? `, ${profile.area}` : ''}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-primary-soft border border-primary-line p-3">
                    <dt className="text-xs text-muted font-medium">{wp.summaryExperience}</dt>
                    <dd className="font-semibold text-ink mt-0.5 leading-[1.45] tracking-normal">
                      {fieldCopy.experiences[profile.experience].ne}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-primary-soft border border-primary-line p-3">
                    <dt className="text-xs text-muted font-medium">{wp.summaryPay}</dt>
                    <dd className="font-semibold text-ink mt-0.5 tabular-nums">
                      {formatPaySummary(profile)}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-primary-soft/70 border border-primary-line p-3">
                    <dt className="text-xs text-primary-text font-medium flex items-center gap-1">
                      <Icon icon={Lock} size="xs" tone="blue" />
                      <span>{wp.summaryPhonePrivate}</span>
                    </dt>
                    <dd className="font-semibold text-ink mt-0.5 tabular-nums">
                      {savedPhone || '—'}
                    </dd>
                    {profile.whatsappViber && (
                      <dd className="text-xs text-primary-text mt-0.5">{wp.summaryWhatsapp}</dd>
                    )}
                  </div>
                </dl>

                {profile.note && (
                  <div className="rounded-xl bg-primary-soft border border-primary-line p-3 text-sm">
                    <p className="text-xs text-muted font-medium mb-1">{wp.summaryNote}</p>
                    <p className="text-ink leading-[1.6] tracking-normal">{profile.note}</p>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2 border-t border-primary-line">
                {profile.status !== 'hidden' && (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={togglingState}
                    onClick={() => {
                      populateFormFromProfile(profile, savedPhone);
                      setEditing(true);
                      setStatusMessage('');
                    }}
                  >
                    <Icon icon={Edit3} size="md" />
                    <span>{wp.editProfileBtn}</span>
                  </Button>
                )}

                {profile.status === 'active' && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={togglingState}
                    onClick={handleTogglePaused}
                  >
                    {profile.paused ? (
                      <>
                        <Icon icon={PlayCircle} size="md" tone="blue" />
                        <span>{wp.resumeBtn}</span>
                      </>
                    ) : (
                      <>
                        <Icon icon={PauseCircle} size="md" className="text-muted" />
                        <span>{wp.pauseBtn}</span>
                      </>
                    )}
                  </Button>
                )}

                <Link
                  to="/kaam"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'lg',
                    className: 'sm:ml-auto',
                  })}
                >
                  <Icon icon={ArrowLeft} size="md" />
                  <span>{wp.backToKaam}</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Create / Edit Profile Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="ui-card p-5 sm:p-7 pb-0 space-y-6"
          >
            {editing && profile?.status === 'active' && (
              <div
                className={`rounded-xl border p-3.5 text-xs sm:text-sm leading-[1.55] tracking-normal ${
                  willResetToPendingOnSave
                    ? 'border-amber-300 bg-[#FEF8EA] text-[#9A5B00] font-medium'
                    : 'border-primary-line bg-primary-soft text-muted'
                }`}
              >
                {wp.reapprovalWarning}
              </div>
            )}

            {/* Section 1: About you */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text leading-[1.4] tracking-normal">
                  <ToneIcon look="glass" tone="blue" size="sm" text="१" />
                  <span>तपाईंको बारेमा</span>
                </h2>
                <NepaliTypingToggle
                  enabled={nepaliTypingEnabled}
                  onToggle={toggleNepaliTyping}
                />
              </div>

              {/* First name */}
              <div className="space-y-1.5">
                <BilingualFieldLabel
                  ne={wp.firstNameNe}
                  required
                  htmlFor={FIELD_INPUT_IDS.firstName}
                />
                <Input
                  id={FIELD_INPUT_IDS.firstName}
                  type="text"
                  maxLength={40}
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                  }}
                  placeholder={wp.firstNamePlaceholder}
                />
                <NepaliTypingPreview
                  preview={getNepaliPreview(firstName)}
                  onApply={(txt) => {
                    setFirstName(txt.slice(0, 40));
                    setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                  }}
                />
                {fieldErrors.firstName && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.firstName}</p>
                )}
              </div>

              {/* 18+ confirmation checkbox (never persisted) */}
              <div className="space-y-1.5">
                <label
                  htmlFor={FIELD_INPUT_IDS.ageConfirm}
                  className="flex items-start gap-3 py-2 cursor-pointer min-h-[48px]"
                >
                  <input
                    id={FIELD_INPUT_IDS.ageConfirm}
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => {
                      setAgeConfirmed(e.target.checked);
                      setFieldErrors((prev) => ({ ...prev, ageConfirm: undefined }));
                    }}
                    className="mt-1 w-5 h-5 rounded accent-primary shrink-0 cursor-pointer"
                  />
                  <span className="block text-[15px] font-semibold text-ink leading-[1.45] tracking-normal">
                    {wp.ageConfirmNe} <span className="text-rose-600">*</span>
                  </span>
                </label>
                {fieldErrors.ageConfirm && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.ageConfirm}</p>
                )}
              </div>

              {/* Phone (private) + Same on WhatsApp/Viber */}
              <div className="space-y-2">
                <div className="space-y-1.5">
                  <BilingualFieldLabel
                    ne={wp.phoneNe}
                    required
                    htmlFor={FIELD_INPUT_IDS.phone}
                  />
                  <Input
                    id={FIELD_INPUT_IDS.phone}
                    type="tel"
                    inputMode="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                    placeholder={wp.phonePlaceholder}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs font-medium text-rose-600">{fieldErrors.phone}</p>
                  )}
                  {!fieldErrors.phone &&
                    phone.trim().length > 0 &&
                    !isLikelyNepalMobile(phone) && (
                      <p className="text-xs text-[#9A5B00] leading-[1.45]">
                        {common.nepalMobileSoftHint}
                      </p>
                    )}
                </div>

                <label className="flex items-center gap-3 min-h-[48px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whatsappViber}
                    onChange={(e) => setWhatsappViber(e.target.checked)}
                    className="w-5 h-5 rounded accent-primary shrink-0 cursor-pointer"
                  />
                  <span className="text-sm font-medium text-ink leading-[1.45] tracking-normal">
                    {wp.whatsappViberNe}
                  </span>
                </label>
              </div>

              {/* District + Area */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <BilingualFieldLabel
                    ne={wp.districtNe}
                    required
                    htmlFor={FIELD_INPUT_IDS.district}
                  />
                  <select
                    id={FIELD_INPUT_IDS.district}
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, district: undefined }));
                    }}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-primary-line bg-surface text-base text-ink focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="">{wp.districtPlaceholder}</option>
                    {NEPAL_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {translateLocation(d, 'ne')}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.district && (
                    <p className="text-xs font-medium text-rose-600">{fieldErrors.district}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <BilingualFieldLabel
                    ne={wp.areaNe}
                    htmlFor={FIELD_INPUT_IDS.area}
                  />
                  <Input
                    id={FIELD_INPUT_IDS.area}
                    type="text"
                    maxLength={80}
                    value={area}
                    onChange={(e) => {
                      setArea(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, area: undefined }));
                    }}
                    placeholder={wp.areaPlaceholder}
                  />
                  <NepaliTypingPreview
                    preview={getNepaliPreview(area)}
                    onApply={(txt) => {
                      setArea(txt.slice(0, 80));
                      setFieldErrors((prev) => ({ ...prev, area: undefined }));
                    }}
                  />
                  {fieldErrors.area && (
                    <p className="text-xs font-medium text-rose-600">{fieldErrors.area}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Section 2: What work */}
            <section className="space-y-4 border-t border-primary-line pt-5">
              <h2 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text leading-[1.4] tracking-normal">
                <ToneIcon look="glass" tone="amber" size="sm" text="२" />
                <span>कस्तो काम</span>
              </h2>

              {/* Work types multi-select chips */}
              <div className="space-y-2" id={FIELD_INPUT_IDS.workTypes} tabIndex={-1}>
                <BilingualFieldLabel ne={wp.workTypesNe} required />
                <div className="flex flex-wrap gap-2">
                  {KAAM_WORK_TYPE_KEYS.map((key) => {
                    const selected = workTypes.includes(key);
                    const wt = fieldCopy.workTypes[key];
                    return (
                      <Chip
                        key={key}
                        selected={selected}
                        onClick={() => toggleWorkType(key)}
                      >
                        {selected && <Icon icon={Check} size="sm" />}
                        <span className="leading-[1.4] tracking-normal">{wt.ne}</span>
                      </Chip>
                    );
                  })}
                </div>
                {fieldErrors.workTypes && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.workTypes}</p>
                )}
              </div>

              {/* Experience */}
              <div className="space-y-2">
                <BilingualFieldLabel ne={wp.experienceNe} required />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {WORKER_EXPERIENCE_KEYS.map((expKey) => {
                    const selected = experience === expKey;
                    const expLabel = fieldCopy.experiences[expKey];
                    return (
                      <button
                        key={expKey}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setExperience(expKey)}
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-primary border-primary text-white font-semibold'
                            : 'bg-surface border-primary-line text-ink hover:border-primary'
                        }`}
                      >
                        <span className="block text-sm leading-[1.4] tracking-normal">
                          {expLabel.ne}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pay expectation */}
              <div className="space-y-3">
                <BilingualFieldLabel ne={wp.payNe} required />
                <div className="grid grid-cols-2 gap-2.5">
                  {(['daily', 'monthly'] as WorkerPayType[]).map((pt) => {
                    const selected = payType === pt;
                    return (
                      <button
                        key={pt}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setPayType(pt)}
                        className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                          selected
                            ? 'bg-primary-dark border-primary-dark text-white font-semibold'
                            : 'bg-surface border-primary-line text-ink hover:border-primary'
                        }`}
                      >
                        <span className="block text-sm leading-[1.4] tracking-normal">
                          {pt === 'daily' ? wp.payDailyNe : wp.payMonthlyNe}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1 min-w-0">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">
                      रु.
                    </span>
                    <input
                      id={FIELD_INPUT_IDS.payAmount}
                      type="text"
                      inputMode="numeric"
                      disabled={payNegotiable}
                      value={payAmount}
                      onChange={(e) => {
                        setPayAmount(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, payAmount: undefined }));
                      }}
                      placeholder={wp.payAmountPlaceholder}
                      className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border border-primary-line bg-surface text-base text-ink disabled:bg-primary-soft disabled:text-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-primary-line bg-primary-soft cursor-pointer min-h-[48px] shrink-0">
                    <input
                      type="checkbox"
                      checked={payNegotiable}
                      onChange={(e) => {
                        setPayNegotiable(e.target.checked);
                        setFieldErrors((prev) => ({ ...prev, payAmount: undefined }));
                      }}
                      className="w-5 h-5 rounded accent-primary cursor-pointer"
                    />
                    <span className="text-sm font-medium text-ink leading-[1.4] tracking-normal">
                      {wp.negotiableNe}
                    </span>
                  </label>
                </div>
                {fieldErrors.payAmount && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.payAmount}</p>
                )}
              </div>
            </section>

            {/* Section 3: Extra */}
            <section className="space-y-4 border-t border-primary-line pt-5">
              <h2 className="inline-flex items-center gap-2.5 font-heading text-lg font-bold text-primary-text leading-[1.4] tracking-normal">
                <ToneIcon look="glass" tone="cyan" size="sm" text="३" />
                <span>थप</span>
              </h2>

              {/* Short note about skills */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <BilingualFieldLabel
                    ne={wp.noteNe}
                    htmlFor={FIELD_INPUT_IDS.note}
                  />
                  <span className="text-xs text-muted tabular-nums">
                    {formatStatNumber(noteRemaining, lang)} {wp.charsLeftSuffix}
                  </span>
                </div>
                <textarea
                  id={FIELD_INPUT_IDS.note}
                  rows={3}
                  maxLength={140}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, note: undefined }));
                  }}
                  placeholder={wp.notePlaceholder}
                  className="w-full px-4 py-3 rounded-xl border border-primary-line bg-surface text-base text-ink focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <NepaliTypingPreview
                  preview={getNepaliPreview(note)}
                  onApply={(txt) => {
                    setNote(txt.slice(0, 140));
                    setFieldErrors((prev) => ({ ...prev, note: undefined }));
                  }}
                />
                {fieldErrors.note && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.note}</p>
                )}
              </div>

              {/* Calm consent / privacy note + checkbox */}
              <div className="space-y-2">
                <div className="rounded-xl border border-[var(--tone-green-fg)]/25 bg-[var(--tone-green-bg)]/55 px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-ink leading-[1.5] tracking-normal">
                  <ToneIcon tone="green" size="xs" icon={ShieldCheck} />
                  <span>{wp.privacyBadge}</span>
                </div>
                <label
                  htmlFor={FIELD_INPUT_IDS.consent}
                  className="flex items-start gap-3 py-2 cursor-pointer min-h-[48px]"
                >
                  <input
                    id={FIELD_INPUT_IDS.consent}
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => {
                      setConsentAccepted(e.target.checked);
                      setFieldErrors((prev) => ({ ...prev, consent: undefined }));
                    }}
                    className="mt-1 w-5 h-5 rounded accent-primary shrink-0 cursor-pointer"
                  />
                  <span className="block text-sm font-semibold text-ink leading-[1.55] tracking-normal">
                    {wp.consentNe} <span className="text-rose-600">*</span>
                  </span>
                </label>
                {fieldErrors.consent && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.consent}</p>
                )}
              </div>
            </section>

            {/* Sticky bottom save bar */}
            <KaamProfileStickyBar>
              <Button
                type="submit"
                variant="finish"
                size="lg"
                disabled={saving}
              >
                <Icon icon={ShieldCheck} size="md" />
                <span>
                  {saving
                    ? wp.savingBtn
                    : editing
                      ? wp.saveChangesBtn
                      : wp.saveProfileBtn}
                </span>
              </Button>

              {editing && profile && (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={saving}
                  onClick={() => {
                    populateFormFromProfile(profile, savedPhone);
                    setEditing(false);
                  }}
                >
                  {wp.cancelEditBtn}
                </Button>
              )}

              <Link
                to="/kaam"
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'lg',
                  className: 'sm:ml-auto',
                })}
              >
                <Icon icon={ArrowLeft} size="md" />
                <span>{wp.backToKaam}</span>
              </Link>
            </KaamProfileStickyBar>
          </form>
        )}
      </div>

      {authSheetOpen && (
        <Suspense fallback={null}>
          <LazyKaamWorkerAuthSheet
            open={authSheetOpen}
            initialMode={authSheetMode}
            onClose={() => setAuthSheetOpen(false)}
            onSuccess={(u) => void handleWorkerAuthSuccess(u)}
            returnFocusTo={authSheetTriggerRef.current}
          />
        </Suspense>
      )}
    </div>
  );
}

function KaamProfileStickyBar({ children }: { children: React.ReactNode }) {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const el = barRef.current;
    if (!el) return;
    const sync = () => {
      root.style.setProperty('--jg-sticky-bar-h', `${el.offsetHeight}px`);
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.setProperty('--jg-sticky-bar-h', '0px');
    };
  }, []);

  return (
    <div
      ref={barRef}
      style={{ bottom: 'var(--jg-cookie-h, 0px)' }}
      className="sticky z-20 -mx-5 sm:-mx-7 px-5 sm:px-7 py-3.5 bg-white/95 backdrop-blur border-t border-primary-line rounded-b-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
    >
      {children}
    </div>
  );
}
