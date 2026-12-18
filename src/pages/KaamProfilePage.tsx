import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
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
import { PageHeader } from '../components/PageHeader';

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
  en,
  required,
  htmlFor,
}: {
  ne: string;
  en: string;
  required?: boolean;
  htmlFor?: string;
}) {
  const inner = (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-[15px] font-semibold text-[#1F2A37] leading-[1.5] tracking-normal">
        {ne}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </span>
      <span className="text-xs font-medium text-[#5B6B7E]">{en}</span>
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

  const [authUid, setAuthUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [savedPhone, setSavedPhone] = useState('');
  const [hasSavedContact, setHasSavedContact] = useState(false);
  const [editing, setEditing] = useState(false);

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
        const mod = await import('../lib/workerProfile');
        const user = await mod.ensureWorkerAuthSession();
        if (!active) return;
        setAuthUid(user.uid);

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
      return `${wp.negotiableNe} (${wp.negotiableEn})`;
    }
    const unitLabel =
      p.payType === 'daily'
        ? lang === 'ne'
          ? wp.payDailyNe
          : wp.payDailyEn
        : lang === 'ne'
          ? wp.payMonthlyNe
          : wp.payMonthlyEn;
    return `NPR ${formatStatNumber(p.payAmount, lang)} / ${unitLabel}`;
  };

  const noteRemaining = Math.max(0, 140 - note.length);
  const showForm = !loading && !authError && (!profile || editing);

  return (
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]"
      >
        <Link to="/" className="hover:text-[#0F766E] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam" className="hover:text-[#0F766E] transition-colors">
          {navCopy.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-[#0F766E]">{wp.breadcrumb}</span>
      </nav>

      <div className="max-w-2xl mx-auto space-y-6">
        <PageHeader
          icon={<UserCheck className="w-6 h-6 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />}
          tagline={wp.eyebrow}
          title={`${wp.titleNe} — ${wp.titleEn}`}
          subtitle={wp.subtitle}
          topBar={
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] bg-[#F0FDF9] border border-[#0F766E]/25 px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{wp.privacyBadge}</span>
            </span>
          }
        />

        {statusMessage && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2.5 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className={lang === 'ne' ? 'leading-[1.5] tracking-normal' : ''}>
              {statusMessage}
            </span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-2.5 text-sm text-rose-900"
          >
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {loading && (
          <div className="ui-card p-6 sm:p-8 text-center space-y-4">
            <div className="h-3 max-w-xs mx-auto rounded-full skeleton-shimmer" aria-hidden="true" />
            <p className="text-sm font-medium text-[#5B6B7E]">{wp.loadingText}</p>
          </div>
        )}

        {!loading && authError && (
          <div className="ui-card p-6 sm:p-8 space-y-4 border-rose-200 bg-rose-50/50">
            <div className="flex items-start gap-3 text-rose-900">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm leading-[1.6] tracking-normal">{authError}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>{wp.retryBtn}</span>
              </button>
              <Link to="/kaam" className="btn-secondary min-h-[48px]">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{wp.backToKaam}</span>
              </Link>
            </div>
          </div>
        )}

        {/* Saved Profile Status Card */}
        {!loading && !authError && profile && !editing && (
          <div className="space-y-5">
            <div className="ui-card p-5 sm:p-7 space-y-5">
              {/* Status banner */}
              {profile.status === 'pending' && (
                <div className="rounded-2xl border border-amber-300/70 bg-[#FEF8EA] p-4 sm:p-5 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#9A5B00] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-[#9A5B00] leading-[1.45] tracking-normal">
                      {wp.statusPendingTitle}
                    </p>
                    <p className="text-sm text-[#1F2A37]/85 leading-[1.6] tracking-normal">
                      {wp.statusPendingBody}
                    </p>
                  </div>
                </div>
              )}

              {profile.status === 'hidden' && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5 flex items-start gap-3">
                  <EyeOff className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-heading text-base font-bold text-rose-900 leading-[1.45] tracking-normal">
                      {wp.statusHiddenTitle}
                    </p>
                    <p className="text-sm text-rose-800 leading-[1.6] tracking-normal">
                      {wp.statusHiddenBody}
                    </p>
                  </div>
                </div>
              )}

              {profile.status === 'active' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{wp.statusActiveBadge}</span>
                      </span>
                      {profile.paused && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold">
                          <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{wp.statusPausedBadge}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {profile.paused ? (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-[#1F2A37] leading-[1.6] tracking-normal">
                      {wp.pausedNote}
                    </div>
                  ) : (
                    <div className="rounded-2xl border-2 border-[#0F766E]/30 bg-[#F0FDF9] p-4 sm:p-5 space-y-3">
                      <button
                        type="button"
                        disabled={togglingState}
                        aria-pressed={isAvailableTodayEffective}
                        onClick={handleToggleAvailableToday}
                        className={`w-full min-h-[56px] px-5 py-3.5 rounded-xl flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-60 ${
                          isAvailableTodayEffective
                            ? 'bg-[#0F766E] text-white shadow-sm'
                            : 'bg-white border-2 border-[#0F766E] text-[#0F766E] hover:bg-[#EAF8F5]'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block font-heading text-base font-bold leading-[1.4] tracking-normal">
                              {wp.availableToggleTitle}
                            </span>
                            <span
                              className={`block text-xs mt-0.5 leading-[1.4] ${
                                isAvailableTodayEffective ? 'text-white/90' : 'text-[#5B6B7E]'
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
                              ? 'bg-white text-[#0F766E]'
                              : 'bg-[#F0FDF9] text-[#0F766E] border border-[#0F766E]/30'
                          }`}
                        >
                          {isAvailableTodayEffective ? 'ON' : 'OFF'}
                        </span>
                      </button>
                      <p className="text-xs text-[#5B6B7E] leading-[1.5] tracking-normal">
                        {wp.availableExpiresHint}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Profile summary */}
              <div className="pt-2 border-t border-[#E2ECF7] space-y-4">
                <div>
                  <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">
                    {profile.firstName}
                  </h2>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {normalizeKaamWorkTypeList(profile.workTypes).map((wtKey) => {
                      const wt = getKaamWorkTypeEntry(wtKey);
                      return (
                        <span
                          key={wtKey}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold"
                        >
                          {`${wt.ne} · ${wt.en}`}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] p-3">
                    <dt className="text-xs text-[#5B6B7E] font-medium">{wp.summaryLocation}</dt>
                    <dd className="font-semibold text-[#1F2A37] mt-0.5">
                      {translateLocation(profile.district, lang)}
                      {profile.area ? `, ${profile.area}` : ''}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] p-3">
                    <dt className="text-xs text-[#5B6B7E] font-medium">{wp.summaryExperience}</dt>
                    <dd className="font-semibold text-[#1F2A37] mt-0.5 leading-[1.45] tracking-normal">
                      {fieldCopy.experiences[profile.experience].ne} ·{' '}
                      {fieldCopy.experiences[profile.experience].en}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] p-3">
                    <dt className="text-xs text-[#5B6B7E] font-medium">{wp.summaryPay}</dt>
                    <dd className="font-semibold text-[#1F2A37] mt-0.5 tabular-nums">
                      {formatPaySummary(profile)}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-[#F0FDF9] border border-[#0F766E]/25 p-3">
                    <dt className="text-xs text-[#0F766E] font-medium flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{wp.summaryPhonePrivate}</span>
                    </dt>
                    <dd className="font-semibold text-[#1F2A37] mt-0.5 tabular-nums">
                      {savedPhone || '—'}
                    </dd>
                    {profile.whatsappViber && (
                      <dd className="text-xs text-[#0F766E] mt-0.5">{wp.summaryWhatsapp}</dd>
                    )}
                  </div>
                </dl>

                {profile.note && (
                  <div className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] p-3 text-sm">
                    <p className="text-xs text-[#5B6B7E] font-medium mb-1">{wp.summaryNote}</p>
                    <p className="text-[#1F2A37] leading-[1.6] tracking-normal">{profile.note}</p>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2 border-t border-[#E2ECF7]">
                {profile.status !== 'hidden' && (
                  <button
                    type="button"
                    disabled={togglingState}
                    onClick={() => {
                      populateFormFromProfile(profile, savedPhone);
                      setEditing(true);
                      setStatusMessage('');
                    }}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#173E70] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                    <span>{wp.editProfileBtn}</span>
                  </button>
                )}

                {profile.status === 'active' && (
                  <button
                    type="button"
                    disabled={togglingState}
                    onClick={handleTogglePaused}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#2F73BF] text-[#1F2A37] text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {profile.paused ? (
                      <>
                        <PlayCircle className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                        <span>{wp.resumeBtn}</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-4 h-4 text-[#5B6B7E]" aria-hidden="true" />
                        <span>{wp.pauseBtn}</span>
                      </>
                    )}
                  </button>
                )}

                <Link
                  to="/kaam"
                  className="btn-secondary min-h-[48px] justify-center sm:ml-auto"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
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
            className="ui-card p-5 sm:p-7 space-y-6"
          >
            {editing && profile?.status === 'active' && (
              <div
                className={`rounded-xl border p-3.5 text-xs sm:text-sm leading-[1.55] tracking-normal ${
                  willResetToPendingOnSave
                    ? 'border-amber-300 bg-[#FEF8EA] text-[#9A5B00] font-medium'
                    : 'border-[#DCE8F6] bg-[#F8FBFF] text-[#5B6B7E]'
                }`}
              >
                {wp.reapprovalWarning}
              </div>
            )}

            {/* First name */}
            <div className="space-y-1.5">
              <BilingualFieldLabel
                ne={wp.firstNameNe}
                en={wp.firstNameEn}
                required
                htmlFor={FIELD_INPUT_IDS.firstName}
              />
              <input
                id={FIELD_INPUT_IDS.firstName}
                type="text"
                maxLength={40}
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                }}
                placeholder={wp.firstNamePlaceholder}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
              />
              {fieldErrors.firstName && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.firstName}</p>
              )}
            </div>

            {/* 18+ confirmation checkbox (never persisted) */}
            <div className="space-y-1.5">
              <label
                htmlFor={FIELD_INPUT_IDS.ageConfirm}
                className="flex items-start gap-3 p-3.5 rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] cursor-pointer min-h-[48px]"
              >
                <input
                  id={FIELD_INPUT_IDS.ageConfirm}
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => {
                    setAgeConfirmed(e.target.checked);
                    setFieldErrors((prev) => ({ ...prev, ageConfirm: undefined }));
                  }}
                  className="mt-1 w-5 h-5 rounded accent-[#0F766E] shrink-0 cursor-pointer"
                />
                <span className="space-y-0.5">
                  <span className="block text-[15px] font-semibold text-[#1F2A37] leading-[1.45] tracking-normal">
                    {wp.ageConfirmNe} <span className="text-rose-600">*</span>
                  </span>
                  <span className="block text-xs text-[#5B6B7E]">{wp.ageConfirmEn}</span>
                </span>
              </label>
              {fieldErrors.ageConfirm && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.ageConfirm}</p>
              )}
            </div>

            {/* Work types multi-select chips */}
            <div className="space-y-2" id={FIELD_INPUT_IDS.workTypes} tabIndex={-1}>
              <BilingualFieldLabel ne={wp.workTypesNe} en={wp.workTypesEn} required />
              <div className="flex flex-wrap gap-2">
                {KAAM_WORK_TYPE_KEYS.map((key) => {
                  const selected = workTypes.includes(key);
                  const wt = fieldCopy.workTypes[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleWorkType(key)}
                      className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-white border-[#DCE8F6] text-[#1F2A37] hover:border-[#0F766E]'
                      }`}
                    >
                      {selected && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      <span className="leading-[1.4] tracking-normal">{wt.ne}</span>
                      <span
                        className={`text-xs ${
                          selected ? 'text-white/85' : 'text-[#5B6B7E]'
                        }`}
                      >
                        · {wt.en}
                      </span>
                    </button>
                  );
                })}
              </div>
              {fieldErrors.workTypes && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.workTypes}</p>
              )}
            </div>

            {/* District + Area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <BilingualFieldLabel
                  ne={wp.districtNe}
                  en={wp.districtEn}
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
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                >
                  <option value="">{wp.districtPlaceholder}</option>
                  {NEPAL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {translateLocation(d, 'ne')} ({d})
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
                  en={wp.areaEn}
                  htmlFor={FIELD_INPUT_IDS.area}
                />
                <input
                  id={FIELD_INPUT_IDS.area}
                  type="text"
                  maxLength={80}
                  value={area}
                  onChange={(e) => {
                    setArea(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, area: undefined }));
                  }}
                  placeholder={wp.areaPlaceholder}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                />
                {fieldErrors.area && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.area}</p>
                )}
              </div>
            </div>

            {/* Experience */}
            <div className="space-y-2">
              <BilingualFieldLabel ne={wp.experienceNe} en={wp.experienceEn} required />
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
                          ? 'bg-[#0F766E] border-[#0F766E] text-white font-semibold'
                          : 'bg-white border-[#DCE8F6] text-[#1F2A37] hover:border-[#0F766E]'
                      }`}
                    >
                      <span className="block text-sm leading-[1.4] tracking-normal">
                        {expLabel.ne}
                      </span>
                      <span
                        className={`block text-xs ${
                          selected ? 'text-white/85' : 'text-[#5B6B7E]'
                        }`}
                      >
                        {expLabel.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pay expectation */}
            <div className="space-y-3">
              <BilingualFieldLabel ne={wp.payNe} en={wp.payEn} required />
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
                          ? 'bg-[#1E4E8C] border-[#1E4E8C] text-white font-semibold'
                          : 'bg-white border-[#DCE8F6] text-[#1F2A37] hover:border-[#2F73BF]'
                      }`}
                    >
                      <span className="block text-sm leading-[1.4] tracking-normal">
                        {pt === 'daily' ? wp.payDailyNe : wp.payMonthlyNe}
                      </span>
                      <span
                        className={`block text-xs ${
                          selected ? 'text-white/85' : 'text-[#5B6B7E]'
                        }`}
                      >
                        {pt === 'daily' ? wp.payDailyEn : wp.payMonthlyEn}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1 min-w-0">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#5B6B7E]">
                    NPR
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
                    className="w-full min-h-[48px] pl-14 pr-4 py-2.5 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                </div>

                <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] cursor-pointer min-h-[48px] shrink-0">
                  <input
                    type="checkbox"
                    checked={payNegotiable}
                    onChange={(e) => {
                      setPayNegotiable(e.target.checked);
                      setFieldErrors((prev) => ({ ...prev, payAmount: undefined }));
                    }}
                    className="w-5 h-5 rounded accent-[#0F766E] cursor-pointer"
                  />
                  <span className="text-sm font-medium text-[#1F2A37] leading-[1.4] tracking-normal">
                    {wp.negotiableNe}{' '}
                    <span className="text-xs text-[#5B6B7E]">({wp.negotiableEn})</span>
                  </span>
                </label>
              </div>
              {fieldErrors.payAmount && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.payAmount}</p>
              )}
            </div>

            {/* Short note about skills */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <BilingualFieldLabel
                  ne={wp.noteNe}
                  en={wp.noteEn}
                  htmlFor={FIELD_INPUT_IDS.note}
                />
                <span className="text-xs text-[#5B6B7E] tabular-nums">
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
                className="w-full px-4 py-3 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
              />
              {fieldErrors.note && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.note}</p>
              )}
            </div>

            {/* Phone (private) + Same on WhatsApp/Viber */}
            <div className="space-y-3 rounded-2xl border border-[#0F766E]/25 bg-[#F0FDF9]/70 p-4 sm:p-5">
              <div className="space-y-1.5">
                <BilingualFieldLabel
                  ne={wp.phoneNe}
                  en={wp.phoneEn}
                  required
                  htmlFor={FIELD_INPUT_IDS.phone}
                />
                <input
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
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#DCE8F6] bg-white text-base text-[#1F2A37] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
                />
                {fieldErrors.phone && (
                  <p className="text-xs font-medium text-rose-600">{fieldErrors.phone}</p>
                )}
              </div>

              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappViber}
                  onChange={(e) => setWhatsappViber(e.target.checked)}
                  className="w-5 h-5 rounded accent-[#0F766E] shrink-0 cursor-pointer"
                />
                <span className="text-sm font-medium text-[#1F2A37] leading-[1.45] tracking-normal">
                  {wp.whatsappViberNe}{' '}
                  <span className="text-xs text-[#5B6B7E]">({wp.whatsappViberEn})</span>
                </span>
              </label>
            </div>

            {/* Consent */}
            <div className="space-y-1.5">
              <label
                htmlFor={FIELD_INPUT_IDS.consent}
                className="flex items-start gap-3 p-4 rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] cursor-pointer min-h-[48px]"
              >
                <input
                  id={FIELD_INPUT_IDS.consent}
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => {
                    setConsentAccepted(e.target.checked);
                    setFieldErrors((prev) => ({ ...prev, consent: undefined }));
                  }}
                  className="mt-1 w-5 h-5 rounded accent-[#0F766E] shrink-0 cursor-pointer"
                />
                <span className="space-y-1">
                  <span className="block text-sm font-semibold text-[#1F2A37] leading-[1.55] tracking-normal">
                    {wp.consentNe} <span className="text-rose-600">*</span>
                  </span>
                  <span className="block text-xs text-[#5B6B7E] leading-[1.5]">
                    {wp.consentEn}
                  </span>
                </span>
              </label>
              {fieldErrors.consent && (
                <p className="text-xs font-medium text-rose-600">{fieldErrors.consent}</p>
              )}
            </div>

            {/* Submit & Cancel */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] active:scale-[0.98] text-white text-base font-semibold transition-all cursor-pointer disabled:opacity-60"
              >
                <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>
                  {saving
                    ? wp.savingBtn
                    : editing
                      ? wp.saveChangesBtn
                      : wp.saveProfileBtn}
                </span>
              </button>

              {editing && profile && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    populateFormFromProfile(profile, savedPhone);
                    setEditing(false);
                  }}
                  className="btn-secondary min-h-[52px] justify-center"
                >
                  {wp.cancelEditBtn}
                </button>
              )}

              <Link
                to="/kaam"
                className="btn-secondary min-h-[52px] justify-center sm:ml-auto"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{wp.backToKaam}</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
