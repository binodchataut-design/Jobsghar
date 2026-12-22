import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  LogOut,
  Phone,
  PlusCircle,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { NEPAL_DISTRICTS, type EmployerProfile } from '../types/portal';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { fromNepaliDigits } from '../lib/bsDate';
import { isLikelyNepalMobile } from '../lib/phone';
import { useNepaliTyping } from '../lib/nepaliTyping';
import {
  createEmployerProfile,
  employerLoginEmail,
  employerPhoneFromLoginEmail,
  fetchOwnEmployerProfile,
  isValidEmployerPan,
  mapEmployerAuthError,
  normalizeEmployerPan,
  normalizeEmployerPhone,
  signInEmployerWithPhone,
  signOutEmployer,
  subscribeEmployerAuth,
  updateOwnEmployerProfile,
} from '../lib/employerProfile';
import { isEmployerAccountUser } from '../lib/workerAccount';
import { SITE_COPY, translateLocation, useSiteLanguage } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import { StatusChip } from '../components/kaam/StatusChip';
import { useKaamRole } from '../components/kaam/KaamRoleChooser';
import { NepaliTypingPreview, NepaliTypingToggle } from '../components/NepaliTypingToggle';

interface EmployerFormState {
  businessName: string;
  contactName: string;
  phone: string;
  panNumber: string;
  district: string;
}

const EMPTY_FORM: EmployerFormState = {
  businessName: '',
  contactName: '',
  phone: '',
  panNumber: '',
  district: '',
};

type EmployerFieldKey = keyof EmployerFormState;

function BilingualLabel({
  ne,
  required,
  htmlFor,
}: {
  ne: string;
  en?: string;
  required?: boolean;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="block font-nepali text-base font-bold text-ink leading-[1.45] tracking-normal">
        {ne}
        {required && (
          <span className="text-rose-600 ml-1" aria-hidden="true">
            *
          </span>
        )}
      </span>
    </label>
  );
}

function scrollAndFocusElement(sectionId: string, focusId?: string) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const section = document.getElementById(sectionId);
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (section) {
    section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }
  if (focusId) {
    window.setTimeout(() => {
      const target =
        document.getElementById(focusId) ||
        document.querySelector<HTMLElement>(`#${sectionId} a, #${sectionId} input`);
      target?.focus({ preventScroll: true });
    }, 150);
  }
}

export function KaamEmployerPage() {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const { setRole } = useKaamRole();
  const copy = SITE_COPY[lang].kaam.employer;
  const hub = copy.hub;
  const navCopy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EmployerFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<EmployerFieldKey, string>>>({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [pageError, setPageError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unsub = subscribeEmployerAuth((u) => {
      if (u && isEmployerAccountUser(u)) {
        setUser(u);
      } else {
        setUser(null);
        setProfile(null);
        setEditing(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadEmployer = async (uid: string, fallbackPhone = '') => {
    setProfileLoading(true);
    setPageError('');
    try {
      const existing = await fetchOwnEmployerProfile(uid);
      setProfile(existing);
      if (existing) {
        setForm({
          businessName: existing.businessName,
          contactName: existing.contactName,
          phone: existing.phone,
          panNumber: existing.panNumber,
          district: existing.district,
        });
        setEditing(false);
      } else {
        setForm((prev) => ({
          ...prev,
          phone: prev.phone || fallbackPhone,
        }));
        setEditing(true);
      }
    } catch (err) {
      const detail = describeFirestoreFailure(err, 'public');
      setPageError(detail.reason);
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const derivedPhone = employerPhoneFromLoginEmail(user.email);
    void loadEmployer(user.uid, derivedPhone);
  }, [user]);

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    setPageError('');
    setStatusMessage('');

    try {
      employerLoginEmail(loginPhone);
    } catch {
      setPageError(copy.errors.mobile);
      return;
    }
    if (loginPassword.length < 8) {
      setPageError(copy.errors.passwordMin);
      return;
    }

    setAuthBusy(true);
    try {
      await signInEmployerWithPhone(loginPhone, loginPassword);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setPageError(mapEmployerAuthError(code, lang));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    setPageError('');
    setStatusMessage('');
    try {
      await signOutEmployer();
      setForm(EMPTY_FORM);
      setLoginPassword('');
    } finally {
      setAuthBusy(false);
    }
  };

  const validate = (): boolean => {
    const errs: Partial<Record<EmployerFieldKey, string>> = {};
    const biz = form.businessName.trim();
    if (biz.length < 2 || biz.length > 120) {
      errs.businessName = copy.errors.businessName;
    }
    const contact = form.contactName.trim();
    if (contact.length < 2 || contact.length > 80) {
      errs.contactName = copy.errors.contactName;
    }
    const phoneNorm = normalizeEmployerPhone(form.phone);
    if (!phoneNorm.valid) {
      errs.phone = copy.errors.phone;
    }
    if (!isValidEmployerPan(form.panNumber)) {
      errs.panNumber = copy.errors.pan;
    }
    if (!form.district || !NEPAL_DISTRICTS.includes(form.district)) {
      errs.district = copy.errors.district;
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    if (!validate()) return;

    const phoneNorm = normalizeEmployerPhone(form.phone);
    const cleanPan = normalizeEmployerPan(form.panNumber);

    setSaving(true);
    setPageError('');
    setStatusMessage('');

    try {
      const payload = {
        businessName: form.businessName.trim(),
        contactName: form.contactName.trim(),
        phone: phoneNorm.formatted,
        panNumber: cleanPan,
        district: form.district,
      };

      const isUpdate = Boolean(profile);
      if (isUpdate) {
        await updateOwnEmployerProfile(user.uid, payload);
        setStatusMessage(copy.updatedToast);
      } else {
        await createEmployerProfile(user.uid, payload);
        setStatusMessage(copy.submittedToast);
      }
      await loadEmployer(user.uid);
    } catch (err) {
      const detail = describeFirestoreFailure(err, 'public');
      setPageError(detail.reason);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = () => {
    if (!profile) return;
    setForm({
      businessName: profile.businessName,
      contactName: profile.contactName,
      phone: profile.phone,
      panNumber: profile.panNumber,
      district: profile.district,
    });
    setFieldErrors({});
    setPageError('');
    setStatusMessage('');
    setEditing(true);
  };

  const signedInMobile =
    (user ? employerPhoneFromLoginEmail(user.email) : '') || profile?.phone || '';
  const maskedMobile =
    signedInMobile && signedInMobile.length >= 6
      ? `${signedInMobile.slice(0, 2)}••••••${signedInMobile.slice(-2)}`
      : signedInMobile || '—';

  const steps = [hub.step1, hub.step2, hub.step3];

  return (
    <div className="page-container py-6 sm:py-9 space-y-6 overflow-x-clip">
      {/* Breadcrumb */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted min-w-0"
      >
        <Link
          to="/"
          className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors"
        >
          {common.home}
        </Link>
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
        <Link
          to="/kaam"
          className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors"
        >
          {navCopy.kaam}
        </Link>
        <ChevronRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
        <span className={`font-semibold text-primary-text ${neTextClass}`}>
          {hub.breadcrumbLabel}
        </span>
      </nav>

      <div className="max-w-4xl mx-auto space-y-5">
        {/* 1a. Navy Hero Strip (same style as /kaam hero, trimmed bottom spacing) */}
        <section className="relative overflow-hidden rounded-2xl bg-primary-dark text-white px-5 py-4 sm:px-7 sm:py-5 border border-primary/20">
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white/85">
                <span className="w-2 h-2 rounded-full bg-white/80 shrink-0" aria-hidden="true" />
                <span className={neTextClass}>{copy.eyebrow}</span>
              </div>

              <h1 className="font-nepali text-2xl sm:text-3xl lg:text-[2.1rem] font-extrabold text-white leading-[1.35] tracking-normal">
                {hub.heroTitleNe}
              </h1>

              <p className="text-sm sm:text-base font-medium text-white/85 leading-[1.35]">
                {hub.heroTitleEn}
              </p>
            </div>

            <Link
              to="/kaam"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                setRole('seeker');
                navigate('/kaam');
              }}
              className="inline-flex items-center self-start sm:self-end min-h-[48px] -my-2 text-sm sm:text-base font-semibold text-white/95 hover:text-white underline underline-offset-4 shrink-0 rounded focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4"
            >
              <span className={neTextClass}>{hub.switchToSeeker}</span>
            </Link>
          </div>
        </section>

        {statusMessage && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2.5 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 size={20} strokeWidth={1.75} className="text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 text-sm text-rose-900 dark:text-rose-200 space-y-1"
          >
            <p className="font-semibold">{pageError}</p>
          </div>
        )}

        {authReady && user && (
          profileLoading ? (
            <div className="rounded-2xl border border-primary-line bg-surface p-6 flex items-center justify-center gap-3 text-sm text-muted">
              <Loader2 size={20} strokeWidth={1.75} className="animate-spin text-primary" aria-hidden="true" />
              <span>{copy.loadingText}</span>
            </div>
          ) : (
            <div className="rounded-2xl border border-primary-line bg-surface p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-lg sm:text-xl font-bold text-navy break-words">
                      {profile ? profile.businessName : copy.titleNe}
                    </h2>
                    {profile && (
                      <StatusChip
                        tone={profile.verified ? 'verified' : 'pending'}
                        label={profile.verified ? 'PAN प्रमाणित' : 'PAN जाँचमा'}
                      />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-muted tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
                      <span>{maskedMobile}</span>
                    </span>
                    {profile && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{profile.contactName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{translateLocation(profile.district, lang)}</span>
                      </>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 min-h-[48px] px-4 py-2 rounded-xl bg-surface hover:bg-primary-soft border border-primary-line text-xs sm:text-sm font-semibold text-primary-text cursor-pointer"
                >
                  <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.signOutBtn}</span>
                </button>
              </div>

              {profile && !profile.verified && (
                <p className="text-xs sm:text-sm text-[#9A5B00] bg-[#FEF7E8] border border-[#F5A623]/40 rounded-xl px-3.5 py-2.5 leading-[1.5]">
                  {copy.statusWaitingBody}
                </p>
              )}
            </div>
          )
        )}

        {/* 1b. THREE compact action cards (72px horizontal rows on mobile, 3-col on md+) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 items-stretch">
          {/* Card 1: Post a job (royal blue CTA; whole card tappable; only card with visible button) */}
          <Link
            to="/kaam/post"
            className="group rounded-2xl border border-primary-line bg-surface hover:border-primary/60 px-3.5 py-3 min-h-[72px] md:p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
          >
            <div className="flex flex-row md:flex-col items-center md:items-start gap-3 min-w-0 flex-1">
              <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center shrink-0">
                <PlusCircle size={20} strokeWidth={1.75} aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-0.5 md:space-y-1">
                <h2 className={`text-[15px] sm:text-base md:text-lg font-bold text-navy truncate md:whitespace-normal ${neTextClass}`}>
                  {hub.cardPostTitle}
                </h2>
                <p className={`text-xs sm:text-sm text-muted truncate md:whitespace-normal ${neTextClass}`}>
                  {hub.cardPostDesc}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-3.5 md:px-5 py-2 rounded-xl bg-primary group-hover:bg-primary-hover text-on-primary text-xs sm:text-sm font-bold shrink-0 md:w-full whitespace-nowrap transition-colors">
              <span className={`sm:hidden ${neTextClass}`}>{hub.cardPostBtnCompact}</span>
              <span className={`hidden sm:inline ${neTextClass}`}>{hub.cardPostBtn}</span>
              <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
            </span>
          </Link>

          {/* Card 2: Register / Business details (whole card tappable, no visible button) */}
          {!user ? (
            <Link
              to="/kaam/post"
              className="group rounded-2xl border border-primary-line bg-surface hover:border-primary/60 px-3.5 py-3 min-h-[72px] md:p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row md:flex-col items-center md:items-start gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center shrink-0">
                  <Store size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5 md:space-y-1">
                  <h2 className={`text-[15px] sm:text-base md:text-lg font-bold text-navy truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardRegisterTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardRegisterSignedOutDesc}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={20}
                strokeWidth={1.75}
                className="text-primary shrink-0 md:self-end transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          ) : (
            <button
              type="button"
              aria-expanded={editing}
              onClick={() => {
                if (profile) {
                  if (editing) {
                    setEditing(false);
                    setFieldErrors({});
                  } else {
                    startEdit();
                    scrollAndFocusElement('employer-profile-form', 'employer-business-name');
                  }
                } else {
                  setEditing(true);
                  scrollAndFocusElement('employer-profile-form', 'employer-business-name');
                }
              }}
              className="group text-left w-full rounded-2xl border border-primary-line bg-surface hover:border-primary/60 px-3.5 py-3 min-h-[72px] md:p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row md:flex-col items-center md:items-stretch gap-3 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center shrink-0">
                    <Store size={20} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  {profile && (
                    <span className="hidden md:inline-flex">
                      <StatusChip
                        tone={profile.verified ? 'verified' : 'pending'}
                        label={profile.verified ? hub.chipVerified : hub.chipPending}
                      />
                    </span>
                  )}
                </div>
                <div className="min-w-0 space-y-0.5 md:space-y-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className={`text-[15px] sm:text-base md:text-lg font-bold text-navy truncate md:whitespace-normal ${neTextClass}`}>
                      {profile ? hub.cardEditBtn : hub.cardRegisterTitle}
                    </h2>
                    {profile && (
                      <span className="md:hidden shrink-0">
                        <StatusChip
                          tone={profile.verified ? 'verified' : 'pending'}
                          label={profile.verified ? hub.chipVerified : hub.chipPending}
                        />
                      </span>
                    )}
                  </div>
                  <p className={`text-xs sm:text-sm text-muted truncate md:whitespace-normal ${neTextClass}`}>
                    {profile ? `PAN: ${profile.panNumber}` : hub.cardRegisterSignedOutDesc}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={20}
                strokeWidth={1.75}
                className="text-primary shrink-0 md:self-end transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          )}

          {/* Card 3: Dashboard (whole card tappable, no visible button, no extra Firestore query) */}
          {user ? (
            <Link
              to="/kaam/employer/jobs"
              className="group rounded-2xl border border-primary-line bg-surface hover:border-primary/60 px-3.5 py-3 min-h-[72px] md:p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row md:flex-col items-center md:items-start gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center shrink-0">
                  <LayoutDashboard size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5 md:space-y-1">
                  <h2 className={`text-[15px] sm:text-base md:text-lg font-bold text-navy truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardDashboardTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardDashboardSignedInDesc}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={20}
                strokeWidth={1.75}
                className="text-primary shrink-0 md:self-end transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => scrollAndFocusElement('employer-login-panel', 'employer-manage-phone')}
              className="group text-left w-full rounded-2xl border border-primary-line bg-surface hover:border-primary/60 px-3.5 py-3 min-h-[72px] md:p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-3 md:gap-4 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row md:flex-col items-center md:items-start gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center shrink-0">
                  <LayoutDashboard size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5 md:space-y-1">
                  <h2 className={`text-[15px] sm:text-base md:text-lg font-bold text-navy truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardDashboardTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate md:whitespace-normal ${neTextClass}`}>
                    {hub.cardDashboardSignedOutDesc}
                  </p>
                </div>
              </div>
              <ArrowRight
                size={20}
                strokeWidth={1.75}
                className="text-primary shrink-0 md:self-end transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {!authReady ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Loader2 size={20} strokeWidth={1.75} className="animate-spin text-primary" aria-hidden="true" />
            <span>{copy.loadingText}</span>
          </div>
        ) : (
          <>
            {/* Signed-in Edit / Complete Profile Form (existing logic unchanged) */}
            {user && !profileLoading && (editing || !profile) && (
              <div
                id="employer-profile-form"
                className="rounded-2xl border border-primary-line bg-surface p-5 sm:p-6 space-y-4 scroll-mt-20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={`text-lg font-bold text-navy ${neTextClass}`}>
                    {profile ? hub.cardEditBtn : copy.registerCardTitle}
                  </h2>
                  <NepaliTypingToggle
                    enabled={nepaliTypingEnabled}
                    onToggle={toggleNepaliTyping}
                  />
                </div>

                {profile && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900">
                    <AlertTriangle
                      size={20}
                      strokeWidth={1.75}
                      className="text-[#9A5B00] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="leading-[1.5]">{copy.editResetWarning}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.businessNameNe}
                      required
                      htmlFor="employer-business-name"
                    />
                    <input
                      id="employer-business-name"
                      type="text"
                      maxLength={120}
                      value={form.businessName}
                      onChange={(e) => {
                        setForm((f) => ({
                          ...f,
                          businessName: e.target.value,
                        }));
                        setFieldErrors((fe) => ({ ...fe, businessName: undefined }));
                      }}
                      placeholder={copy.businessNamePlaceholder}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                    />
                    {nepaliTypingEnabled && (
                      <NepaliTypingPreview
                        preview={getNepaliPreview(form.businessName)}
                        onApply={(txt) => {
                          setForm((f) => ({ ...f, businessName: txt.slice(0, 120) }));
                          setFieldErrors((fe) => ({ ...fe, businessName: undefined }));
                        }}
                      />
                    )}
                    {fieldErrors.businessName && (
                      <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {fieldErrors.businessName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.contactNameNe}
                      required
                      htmlFor="employer-contact-name"
                    />
                    <input
                      id="employer-contact-name"
                      type="text"
                      maxLength={80}
                      value={form.contactName}
                      onChange={(e) => {
                        setForm((f) => ({
                          ...f,
                          contactName: e.target.value,
                        }));
                        setFieldErrors((fe) => ({ ...fe, contactName: undefined }));
                      }}
                      placeholder={copy.contactNamePlaceholder}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                    />
                    {nepaliTypingEnabled && (
                      <NepaliTypingPreview
                        preview={getNepaliPreview(form.contactName)}
                        onApply={(txt) => {
                          setForm((f) => ({ ...f, contactName: txt.slice(0, 80) }));
                          setFieldErrors((fe) => ({ ...fe, contactName: undefined }));
                        }}
                      />
                    )}
                    {fieldErrors.contactName && (
                      <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {fieldErrors.contactName}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={copy.phoneNe}
                        required
                        htmlFor="employer-phone"
                      />
                      <input
                        id="employer-phone"
                        type="tel"
                        inputMode="tel"
                        maxLength={20}
                        value={form.phone}
                        onChange={(e) => {
                          setForm((f) => ({ ...f, phone: e.target.value }));
                          setFieldErrors((fe) => ({ ...fe, phone: undefined }));
                        }}
                        placeholder={copy.phonePlaceholder}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink tabular-nums"
                      />
                      {fieldErrors.phone && (
                        <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          {fieldErrors.phone}
                        </p>
                      )}
                      {!fieldErrors.phone &&
                        form.phone.trim().length > 0 &&
                        !isLikelyNepalMobile(form.phone) && (
                          <p className="text-xs text-[#9A5B00] leading-[1.45]">
                            {common.nepalMobileSoftHint}
                          </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={copy.panNe}
                        required
                        htmlFor="employer-pan"
                      />
                      <input
                        id="employer-pan"
                        type="text"
                        inputMode="numeric"
                        maxLength={9}
                        value={form.panNumber}
                        onChange={(e) => {
                          setForm((f) => ({
                            ...f,
                            panNumber: normalizeEmployerPan(e.target.value),
                          }));
                          setFieldErrors((fe) => ({ ...fe, panNumber: undefined }));
                        }}
                        placeholder={copy.panPlaceholder}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base font-mono tracking-wider text-ink tabular-nums"
                      />
                      <p className="text-xs text-muted">{copy.panHelper}</p>
                      {fieldErrors.panNumber && (
                        <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          {fieldErrors.panNumber}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.districtNe}
                      required
                      htmlFor="employer-district"
                    />
                    <select
                      id="employer-district"
                      value={form.district}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, district: e.target.value }));
                        setFieldErrors((fe) => ({ ...fe, district: undefined }));
                      }}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                    >
                      <option value="">{copy.districtPlaceholder}</option>
                      {NEPAL_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {translateLocation(d, lang)}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.district && (
                      <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                        {fieldErrors.district}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {saving && <Loader2 size={20} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />}
                      <span>{saving ? copy.submittingBtn : profile ? copy.saveChangesBtn : copy.submitBtn}</span>
                    </button>
                    {profile && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setEditing(false);
                          setFieldErrors({});
                        }}
                        className="inline-flex items-center justify-center min-h-[48px] px-5 py-2.5 rounded-xl bg-surface border border-primary-line hover:bg-primary-soft text-primary-text text-sm font-semibold cursor-pointer"
                      >
                        {copy.cancelEditBtn}
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* 1c. Signed-out Login & Register Panels laid out as one calm section */}
            {!user && (
              <section
                id="employer-auth-section"
                className="rounded-2xl border border-primary-line bg-surface p-5 sm:p-6 space-y-6"
              >
                {/* Existing Login Panel */}
                <div id="employer-login-panel" className="space-y-4 scroll-mt-20">
                  <div className="space-y-1">
                    <h2 className={`text-lg font-bold text-navy ${neTextClass}`}>
                      {copy.loginCardTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                      {copy.signInBody}
                    </p>
                  </div>

                  <form onSubmit={handlePhoneLogin} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <BilingualLabel ne={copy.mobileNe} required htmlFor="employer-manage-phone" />
                        <input
                          id="employer-manage-phone"
                          type="tel"
                          inputMode="tel"
                          maxLength={10}
                          value={loginPhone}
                          onChange={(e) => {
                            const digits = fromNepaliDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
                            setLoginPhone(digits);
                          }}
                          placeholder={copy.phonePlaceholder}
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink tabular-nums"
                        />
                        {loginPhone.trim().length > 0 && !isLikelyNepalMobile(loginPhone) && (
                          <p className="text-xs text-[#9A5B00] leading-[1.45]">{common.nepalMobileSoftHint}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <BilingualLabel ne={copy.passwordNe} required htmlFor="employer-manage-password" />
                        <div className="relative">
                          <input
                            id="employer-manage-password"
                            type={showLoginPassword ? 'text' : 'password'}
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus:bg-surface focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((v) => !v)}
                            aria-label={showLoginPassword ? copy.hidePasswordAria : copy.showPasswordAria}
                            className="absolute right-1 top-1/2 -translate-y-1/2 w-12 h-12 inline-flex items-center justify-center rounded-lg text-muted hover:text-primary-text cursor-pointer"
                          >
                            {showLoginPassword ? (
                              <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
                            ) : (
                              <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {authBusy && <Loader2 size={20} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />}
                        <span className={neTextClass}>{authBusy ? copy.loggingInBtn : copy.loginBtn}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowForgotHelp((v) => !v)}
                        className="text-xs sm:text-sm font-semibold text-primary-text hover:underline cursor-pointer min-h-[48px] inline-flex items-center"
                      >
                        {copy.forgotPasswordLabel}
                      </button>
                    </div>

                    {showForgotHelp && (
                      <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 text-xs sm:text-sm text-ink space-y-1.5 leading-[1.5]">
                        <p>{copy.forgotPasswordHelp}</p>
                        <Link
                          to="/contact"
                          className="inline-flex items-center gap-1 font-semibold text-primary-text hover:underline min-h-[48px]"
                        >
                          <span>{lang === 'ne' ? 'JobsGhar सम्पर्क पृष्ठ' : 'Contact JobsGhar'}</span>
                          <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </form>

                  <div className="pt-3 border-t border-primary-line">
                    <Link
                      to="/kaam/post"
                      className="inline-flex items-center gap-1.5 min-h-[48px] text-xs sm:text-sm font-semibold text-primary-text hover:underline"
                    >
                      <span className={neTextClass}>{hub.registerPanelCta}</span>
                      <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* 1c. Calm 3-Step Row + ONE Trust Line */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-primary-line bg-surface px-4 py-4 sm:px-6">
            <ol className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              {steps.map((stepLabel, idx) => (
                <React.Fragment key={stepLabel}>
                  <li className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary-soft border border-primary-line text-xs font-bold text-primary-text shrink-0">
                      {idx + 1}
                    </span>
                    <span className={`text-sm font-semibold text-navy ${neTextClass}`}>
                      {stepLabel}
                    </span>
                  </li>
                  {idx < steps.length - 1 && (
                    <ArrowRight
                      size={20}
                      strokeWidth={1.75}
                      className="hidden sm:block text-muted shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              ))}
            </ol>
          </div>

          <p className={`flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-muted text-center ${neTextClass}`}>
            <ShieldCheck size={20} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
            <span>{hub.trustLine}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
