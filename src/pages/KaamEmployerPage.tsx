import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CirclePlus,
  LayoutDashboard,
  Loader2,
  LogOut,
  Phone,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { NEPAL_DISTRICTS, type EmployerProfile } from '../types/portal';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { isLikelyNepalMobile } from '../lib/phone';
import { useNepaliTyping } from '../lib/nepaliTyping';
import {
  createEmployerProfile,
  fetchOwnEmployerProfile,
  isValidEmployerPan,
  normalizeEmployerPan,
  normalizeEmployerPhone,
  updateOwnEmployerProfile,
} from '../lib/employerProfile';
import {
  maskKaamPhone,
  signOutKaamSession,
  subscribeKaamSession,
  type KaamSessionState,
} from '../lib/kaamAuth';
import { SITE_COPY, translateLocation, useSiteLanguage } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import { StatusChip } from '../components/kaam/StatusChip';
import { KaamHero } from '../components/kaam/KaamHero';
import { KaamAuthPanel } from '../components/kaam/auth/KaamAuthPanel';
import { ToneIcon } from '../components/kaam/ToneIcon';
import { useKaamRole } from '../components/kaam/KaamRoleChooser';
import { NepaliTypingPreview, NepaliTypingToggle } from '../components/NepaliTypingToggle';
import { Icon } from '../components/ui/icon';
import { Button, buttonVariants } from '../components/ui/button';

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

  const [session, setSession] = useState<KaamSessionState>({
    ready: false,
    uid: null,
    role: null,
    isSignedInAccount: false,
    isEmployee: false,
    isEmployer: false,
    phone: '',
    maskedPhone: '',
    name: '',
    isMock: false,
  });
  const [authBusy, setAuthBusy] = useState(false);

  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EmployerFormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<EmployerFieldKey, string>>>({});
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [pageError, setPageError] = useState('');

  const employerUid = session.isEmployer ? session.uid : null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    return subscribeKaamSession((next) => {
      setSession(next);
      if (!next.isEmployer) {
        setProfile(null);
        setEditing(false);
      }
    });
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
    if (!session.ready || !session.isEmployer || !session.uid) return;
    void loadEmployer(session.uid, session.phone);
  }, [session.ready, session.isEmployer, session.uid, session.phone]);

  const handleSignOut = async () => {
    setAuthBusy(true);
    setPageError('');
    setStatusMessage('');
    try {
      await signOutKaamSession();
      setForm(EMPTY_FORM);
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
    if (!employerUid || saving) return;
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
        await updateOwnEmployerProfile(employerUid, payload);
        setStatusMessage(copy.updatedToast);
      } else {
        await createEmployerProfile(employerUid, payload);
        setStatusMessage(copy.submittedToast);
      }
      await loadEmployer(employerUid);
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

  const maskedMobile =
    session.maskedPhone || (profile?.phone ? maskKaamPhone(profile.phone) : '—');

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
        <Icon icon={ChevronRight} size="sm" />
        <Link
          to="/kaam"
          className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors"
        >
          {navCopy.kaam}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <span className={`font-semibold text-primary-text ${neTextClass}`}>
          {hub.breadcrumbLabel}
        </span>
      </nav>

      <div className="max-w-4xl mx-auto space-y-5">
        {/* 1a. Navy Dhaka Hero (Employer cool cyan glow) */}
        <KaamHero
          variant="employer"
          eyebrow={copy.eyebrow}
          titleNe={hub.heroTitleNe}
          titleEn={hub.heroTitleEn}
          switchLink={{
            to: '/kaam',
            label: hub.switchToSeeker,
            onClick: (e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              setRole('seeker');
              navigate('/kaam');
            },
          }}
        />

        {statusMessage && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2.5 text-sm font-semibold text-emerald-900"
          >
            <Icon icon={CheckCircle2} size="md" tone="green" />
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

        {session.ready && employerUid && (
          profileLoading ? (
            <div className="rounded-2xl border border-primary-line bg-surface p-6 flex items-center justify-center gap-3 text-sm text-muted">
              <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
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
                      <Icon icon={Phone} size="sm" tone="blue" />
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

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={authBusy}
                  leadingIcon={<Icon icon={LogOut} size="md" />}
                  onClick={() => void handleSignOut()}
                >
                  <span>{copy.signOutBtn}</span>
                </Button>
              </div>

              {profile && !profile.verified && (
                <p className="text-xs sm:text-sm text-[#9A5B00] bg-[#FEF7E8] border border-[#F5A623]/40 rounded-xl px-3.5 py-2.5 leading-[1.5]">
                  {copy.statusWaitingBody}
                </p>
              )}

              <p className="text-[11px] sm:text-xs text-muted leading-[1.45]">
                {lang === 'ne'
                  ? 'नोट: SIM हराएमा उही ६ अंकको PIN बाट लगइन गर्न सकिन्छ।'
                  : 'Note: If you lose your SIM, you can still sign in using your 6-digit PIN.'}
              </p>
            </div>
          )
        )}

        {/* 1b. THREE toned action cards: prominent 2-col Post card (blue) + compact Register (amber) & Dashboard (cyan) rows */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
          {/* Card 1: Post a job (blue tone, spans 2 columns on md+, keeps royal-blue CTA button) */}
          <Link
            to="/kaam/post"
            className="md:col-span-2 group rounded-2xl border border-primary-line bg-surface tone-card-blue hover:border-primary/60 px-4 py-4 sm:px-5 sm:py-5 min-h-[82px] flex flex-row items-center justify-between gap-3 sm:gap-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
          >
            <div className="flex flex-row items-center gap-3.5 min-w-0 flex-1">
              <ToneIcon look="gem" tone="blue" icon={CirclePlus} />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`text-base sm:text-lg font-bold text-navy truncate sm:whitespace-normal ${neTextClass}`}>
                  {hub.cardPostTitle}
                </h2>
                <p className={`text-xs sm:text-sm text-muted truncate sm:whitespace-normal ${neTextClass}`}>
                  {hub.cardPostDesc}
                </p>
              </div>
            </div>

            <span
              className={buttonVariants({
                variant: 'finish',
                size: 'lg',
                className: 'shrink-0',
              })}
            >
              <span className={`sm:hidden ${neTextClass}`}>{hub.cardPostBtnCompact}</span>
              <span className={`hidden sm:inline ${neTextClass}`}>{hub.cardPostBtn}</span>
              <Icon icon={ArrowRight} size="sm" />
            </span>
          </Link>

          {/* Card 2: Register / Business details (amber tone, compact row) */}
          {!employerUid ? (
            <Link
              to="/kaam/post"
              className="group rounded-2xl border border-primary-line bg-surface tone-card-amber hover:border-primary/60 px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                <ToneIcon look="gem" tone="amber" icon={Store} />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`text-[15px] sm:text-base font-bold text-navy truncate ${neTextClass}`}>
                    {hub.cardRegisterTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate ${neTextClass}`}>
                    {hub.cardRegisterSignedOutDesc}
                  </p>
                </div>
              </div>
              <Icon
                icon={ArrowRight}
                size="sm"
                className="text-primary transition-transform group-hover:translate-x-0.5"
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
              className="group text-left w-full rounded-2xl border border-primary-line bg-surface tone-card-amber hover:border-primary/60 px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                <ToneIcon look="gem" tone="amber" icon={Store} />
                <div className="min-w-0 space-y-0.5 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className={`text-[15px] sm:text-base font-bold text-navy truncate ${neTextClass}`}>
                      {profile ? hub.cardEditBtn : hub.cardRegisterTitle}
                    </h2>
                    {profile && (
                      <StatusChip
                        tone={profile.verified ? 'verified' : 'pending'}
                        label={profile.verified ? hub.chipVerified : hub.chipPending}
                      />
                    )}
                  </div>
                  <p className={`text-xs sm:text-sm text-muted truncate ${neTextClass}`}>
                    {profile ? `PAN: ${profile.panNumber}` : hub.cardRegisterSignedOutDesc}
                  </p>
                </div>
              </div>
              <Icon
                icon={ArrowRight}
                size="sm"
                className="text-primary transition-transform group-hover:translate-x-0.5"
              />
            </button>
          )}

          {/* Card 3: Dashboard (cyan tone, compact row) */}
          {employerUid ? (
            <Link
              to="/kaam/employer/jobs"
              className="group rounded-2xl border border-primary-line bg-surface tone-card-cyan hover:border-primary/60 px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                <ToneIcon look="gem" tone="cyan" icon={LayoutDashboard} />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`text-[15px] sm:text-base font-bold text-navy truncate ${neTextClass}`}>
                    {hub.cardDashboardTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate ${neTextClass}`}>
                    {hub.cardDashboardSignedInDesc}
                  </p>
                </div>
              </div>
              <Icon
                icon={ArrowRight}
                size="sm"
                className="text-primary transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => scrollAndFocusElement('employer-login-panel', 'employer-login-panel')}
              className="group text-left w-full rounded-2xl border border-primary-line bg-surface tone-card-cyan hover:border-primary/60 px-4 py-3.5 min-h-[72px] flex flex-row items-center justify-between gap-3 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <div className="flex flex-row items-center gap-3 min-w-0 flex-1">
                <ToneIcon look="gem" tone="cyan" icon={LayoutDashboard} />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`text-[15px] sm:text-base font-bold text-navy truncate ${neTextClass}`}>
                    {hub.cardDashboardTitle}
                  </h2>
                  <p className={`text-xs sm:text-sm text-muted truncate ${neTextClass}`}>
                    {hub.cardDashboardSignedOutDesc}
                  </p>
                </div>
              </div>
              <Icon
                icon={ArrowRight}
                size="sm"
                className="text-primary transition-transform group-hover:translate-x-0.5"
              />
            </button>
          )}
        </div>

        {!session.ready ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
            <span>{copy.loadingText}</span>
          </div>
        ) : (
          <>
            {/* Signed-in Edit / Complete Profile Form */}
            {employerUid && !profileLoading && (editing || !profile) && (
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
                    <Icon icon={AlertTriangle} size="md" tone="amber" className="mt-0.5" />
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
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      loading={saving}
                      className="w-full sm:w-auto"
                    >
                      <span>{saving ? copy.submittingBtn : profile ? copy.saveChangesBtn : copy.submitBtn}</span>
                    </Button>
                    {profile && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        disabled={saving}
                        onClick={() => {
                          setEditing(false);
                          setFieldErrors({});
                        }}
                        className="w-full sm:w-auto"
                      >
                        {copy.cancelEditBtn}
                      </Button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* 1c. Lighter Signed-out Login Panel (Reverse SMS + 6-digit PIN) */}
            {!employerUid && (
              <section
                id="employer-auth-section"
                className="pt-5 border-t border-primary-line space-y-4"
              >
                {session.isEmployee ? (
                  <div
                    id="employer-login-panel"
                    tabIndex={-1}
                    className="rounded-2xl border border-primary-line bg-surface p-5 sm:p-6 space-y-4 scroll-mt-20"
                  >
                    <div className="flex items-start gap-3">
                      <ToneIcon look="glass" tone="amber" size="sm" icon={AlertTriangle} />
                      <div className="space-y-1">
                        <h2 className={`text-base sm:text-lg font-bold text-navy ${neTextClass}`}>
                          {lang === 'ne'
                            ? 'तपाईं कामदार (Employee) खाताबाट साइन इन हुनुहुन्छ'
                            : 'Signed In with a Worker Account'}
                        </h2>
                        <p className="text-xs sm:text-sm text-muted leading-[1.55]">
                          {lang === 'ne'
                            ? 'रोजगारदाता ड्यासबोर्ड र व्यवसाय प्रोफाइल प्रयोग गर्न साइन आउट गरी रोजगारदाता खाताबाट लगइन गर्नुहोस्।'
                            : 'Please sign out of your worker account and sign in with an Employer account to manage jobs.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        disabled={authBusy}
                        onClick={() => void handleSignOut()}
                        leadingIcon={<Icon icon={LogOut} size="md" />}
                      >
                        <span>{copy.signOutBtn}</span>
                      </Button>
                      <Link
                        to="/kaam/profile"
                        className={buttonVariants({ variant: 'primary', size: 'lg' })}
                      >
                        <span>{lang === 'ne' ? 'मेरो कामदार प्रोफाइल' : 'Worker Profile'}</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div id="employer-login-panel" tabIndex={-1} className="space-y-4 scroll-mt-20">
                    <div className="space-y-1">
                      <h2 className={`text-lg font-bold text-navy ${neTextClass}`}>
                        {copy.loginCardTitle}
                      </h2>
                      <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                        {copy.signInBody}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-primary-line bg-surface p-4 sm:p-6 space-y-4">
                      <KaamAuthPanel
                        initialTab="signin"
                        defaultRole="employer"
                        lockedRole="employer"
                      />

                      <p className="pt-3 border-t border-primary-line text-xs text-muted leading-[1.55]">
                        {lang === 'ne'
                          ? 'यदि तपाईंको SIM हराएमा वा नम्बर बदलिएमा उही ६ अंकको PIN बाट साइन इन गर्न वा सम्पर्क पृष्ठ मार्फत सहयोग लिन सक्नुहुन्छ।'
                          : 'If you lose your SIM or change numbers, you can still sign in with your 6-digit PIN or contact JobsGhar support.'}
                      </p>
                    </div>

                    <div className="pt-1">
                      <Link
                        to="/kaam/post"
                        className={buttonVariants({
                          variant: 'link',
                          className: `text-xs sm:text-sm ${neTextClass}`,
                        })}
                      >
                        <span>{hub.registerPanelCta}</span>
                        <Icon icon={ArrowRight} size="sm" />
                      </Link>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}

        {/* 1c. Lighter 3-Step Row (thin divider, blue / amber / cyan step dots) + ONE Trust Line */}
        <div className="pt-5 border-t border-primary-line space-y-4">
          <ol className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            {steps.map((stepLabel, idx) => {
              const dotClass =
                idx === 0
                  ? 'tone-tile-blue'
                  : idx === 1
                    ? 'tone-tile-amber'
                    : 'tone-tile-cyan';
              return (
                <React.Fragment key={stepLabel}>
                  <li className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold shrink-0 ${dotClass}`}
                    >
                      {idx + 1}
                    </span>
                    <span className={`text-sm font-semibold text-navy ${neTextClass}`}>
                      {stepLabel}
                    </span>
                  </li>
                  {idx < steps.length - 1 && (
                    <Icon
                      icon={ArrowRight}
                      size="md"
                      className="hidden sm:block text-muted"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </ol>

          <p className={`flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-muted text-center ${neTextClass}`}>
            <ToneIcon tone="rose" size="xs" icon={ShieldCheck} />
            <span>{hub.trustLine}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
