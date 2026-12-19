import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Phone,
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
  registerEmployerAccount,
  signInEmployerWithPhone,
  signOutEmployer,
  subscribeEmployerAuth,
  updateOwnEmployerProfile,
} from '../lib/employerProfile';
import { SITE_COPY, translateLocation, useSiteLanguage } from '../lib/i18n';
import { Link, useRouter } from '../lib/router';
import { PageHeader } from '../components/PageHeader';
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
      <span className="block text-base font-bold text-[#1F2A37] leading-[1.45] tracking-normal">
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

export function KaamEmployerPage() {
  const { lang } = useSiteLanguage();
  const { search } = useRouter();
  const copy = SITE_COPY[lang].kaam.employer;
  const navCopy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  const initialMode = new URLSearchParams(search).get('mode') === 'login' ? 'login' : 'register';
  const [authMode, setAuthMode] = useState<'register' | 'login'>(initialMode);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regErrors, setRegErrors] = useState<{ password?: string; confirmPassword?: string }>({});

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
      if (u && !u.isAnonymous) {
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
      setRegPassword('');
      setRegConfirmPassword('');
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

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy || saving) return;
    setPageError('');
    setStatusMessage('');

    const nextFieldErrors: Partial<Record<EmployerFieldKey, string>> = {};
    const nextRegErrors: { password?: string; confirmPassword?: string } = {};

    let validMobile = true;
    try {
      employerLoginEmail(form.phone);
    } catch {
      validMobile = false;
      nextFieldErrors.phone = copy.errors.mobile;
    }

    if (regPassword.length < 8) {
      nextRegErrors.password = copy.errors.passwordMin;
    }
    if (regConfirmPassword !== regPassword) {
      nextRegErrors.confirmPassword = copy.errors.passwordMismatch;
    }

    const biz = form.businessName.trim();
    if (biz.length < 2 || biz.length > 120) {
      nextFieldErrors.businessName = copy.errors.businessName;
    }
    const contact = form.contactName.trim();
    if (contact.length < 2 || contact.length > 80) {
      nextFieldErrors.contactName = copy.errors.contactName;
    }
    if (!isValidEmployerPan(form.panNumber)) {
      nextFieldErrors.panNumber = copy.errors.pan;
    }
    if (!form.district || !NEPAL_DISTRICTS.includes(form.district)) {
      nextFieldErrors.district = copy.errors.district;
    }

    setFieldErrors(nextFieldErrors);
    setRegErrors(nextRegErrors);
    if (!validMobile || Object.keys(nextFieldErrors).length > 0 || Object.keys(nextRegErrors).length > 0) {
      return;
    }

    const cleanDigits = fromNepaliDigits(form.phone).replace(/\D/g, '').slice(-10);
    const cleanPan = normalizeEmployerPan(form.panNumber);
    const payload: EmployerFormState = {
      businessName: biz,
      contactName: contact,
      phone: cleanDigits,
      panNumber: cleanPan,
      district: form.district,
    };

    setAuthBusy(true);
    let createdUser: User;
    try {
      createdUser = await registerEmployerAccount(cleanDigits, regPassword);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      setPageError(mapEmployerAuthError(code, lang));
      setAuthBusy(false);
      return;
    }
    setAuthBusy(false);

    setSaving(true);
    try {
      await createEmployerProfile(createdUser.uid, payload);
      setStatusMessage(copy.submittedToast);
      await loadEmployer(createdUser.uid, cleanDigits);
    } catch (err) {
      // Stay signed in and keep form visible with their entered values so they can retry
      const detail = describeFirestoreFailure(err, 'public');
      setPageError(detail.reason);
      setEditing(true);
    } finally {
      setSaving(false);
    }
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

  return (
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="hover:text-[#0F766E] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam" className="hover:text-[#0F766E] transition-colors">
          {navCopy.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-[#0F766E]">{copy.breadcrumb}</span>
      </nav>

      <div className="max-w-2xl mx-auto space-y-6">
        <PageHeader
          icon={<Building2 className="w-6 h-6 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />}
          tagline={copy.eyebrow}
          title={copy.titleNe}
          subtitle={copy.subtitle}
          topBar={
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] bg-[#F0FDF9] border border-[#0F766E]/25 px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.privacyBadge}</span>
            </span>
          }
        />

        {statusMessage && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-2.5 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {pageError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 space-y-1"
          >
            <p className="font-semibold">{pageError}</p>
          </div>
        )}

        {!authReady ? (
          <div className="ui-card p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Loader2 className="w-5 h-5 animate-spin text-[#0F766E]" aria-hidden="true" />
            <span>{copy.loadingText}</span>
          </div>
        ) : !user ? (
          <div className="space-y-5">
            {/* Two big, simple mode selector cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setPageError('');
                }}
                className={`text-left rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer min-h-[84px] flex items-start gap-3.5 ${
                  authMode === 'register'
                    ? 'border-primary bg-[#EAF3FC]/80 ring-2 ring-primary/20'
                    : 'border-[#E2ECF7] bg-white hover:bg-[#F8FBFF]'
                }`}
              >
                <span className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-heading text-base font-bold text-primary-dark leading-[1.4]">
                    {copy.registerCardTitle}
                  </span>
                  <span className="block text-xs text-muted mt-0.5 leading-[1.45]">
                    {copy.registerCardSubtitle}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setPageError('');
                }}
                className={`text-left rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer min-h-[84px] flex items-start gap-3.5 ${
                  authMode === 'login'
                    ? 'border-primary bg-[#EAF3FC]/80 ring-2 ring-primary/20'
                    : 'border-[#E2ECF7] bg-white hover:bg-[#F8FBFF]'
                }`}
              >
                <span className="w-10 h-10 rounded-xl bg-[#DCEBFA] text-primary-dark flex items-center justify-center shrink-0">
                  <LogIn className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-heading text-base font-bold text-primary-dark leading-[1.4]">
                    {copy.loginCardTitle}
                  </span>
                  <span className="block text-xs text-muted mt-0.5 leading-[1.45]">
                    {copy.loginCardSubtitle}
                  </span>
                </span>
              </button>
            </div>

            {authMode === 'login' ? (
              <form onSubmit={handlePhoneLogin} noValidate className="ui-card p-5 sm:p-7 space-y-5">
                <div className="space-y-1.5">
                  <BilingualLabel ne={copy.mobileNe} required htmlFor="employer-login-phone" />
                  <input
                    id="employer-login-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={10}
                    value={loginPhone}
                    onChange={(e) => {
                      const digits = fromNepaliDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
                      setLoginPhone(digits);
                    }}
                    placeholder={copy.phonePlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37] tabular-nums"
                  />
                  {loginPhone.trim().length > 0 && !isLikelyNepalMobile(loginPhone) && (
                    <p className="text-xs text-[#9A5B00] leading-[1.45]">{common.nepalMobileSoftHint}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <BilingualLabel ne={copy.passwordNe} required htmlFor="employer-login-password" />
                  <div className="relative">
                    <input
                      id="employer-login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={showLoginPassword ? copy.hidePasswordAria : copy.showPasswordAria}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-primary-dark cursor-pointer"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotHelp((v) => !v)}
                    className="text-xs sm:text-sm font-semibold text-primary-dark hover:underline cursor-pointer min-h-[44px] inline-flex items-center"
                  >
                    {copy.forgotPasswordLabel}
                  </button>
                  {showForgotHelp && (
                    <div className="rounded-xl border border-[#DCEBFA] bg-[#EAF3FC]/70 p-3.5 text-xs sm:text-sm text-[#1F2A37] space-y-1.5 leading-[1.5]">
                      <p>{copy.forgotPasswordHelp}</p>
                      <Link
                        to="/contact"
                        className="inline-flex items-center gap-1 font-semibold text-primary-dark hover:underline"
                      >
                        <span>{lang === 'ne' ? 'JobsGhar सम्पर्क पृष्ठ' : 'Contact JobsGhar'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {authBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{authBusy ? copy.loggingInBtn : copy.loginBtn}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} noValidate className="ui-card p-5 sm:p-7 space-y-5">
                <div className="rounded-xl border border-[#DCEBFA] bg-[#EAF3FC]/70 p-3.5 text-xs sm:text-sm font-medium text-primary-dark leading-[1.5]">
                  {copy.verifyNote}
                </div>

                <div className="flex justify-end">
                  <NepaliTypingToggle
                    enabled={nepaliTypingEnabled}
                    onToggle={toggleNepaliTyping}
                  />
                </div>

                <div className="space-y-1.5">
                  <BilingualLabel ne={copy.mobileNe} required htmlFor="employer-reg-phone" />
                  <input
                    id="employer-reg-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => {
                      const digits = fromNepaliDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
                      setForm((f) => ({ ...f, phone: digits }));
                      setFieldErrors((fe) => ({ ...fe, phone: undefined }));
                    }}
                    placeholder={copy.phonePlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37] tabular-nums"
                  />
                  {fieldErrors.phone && (
                    <p role="alert" className="text-xs font-semibold text-rose-700">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <BilingualLabel ne={copy.passwordNe} required htmlFor="employer-reg-password" />
                    <div className="relative">
                      <input
                        id="employer-reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          setRegErrors((re) => ({ ...re, password: undefined }));
                        }}
                        className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        aria-label={showRegPassword ? copy.hidePasswordAria : copy.showPasswordAria}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-primary-dark cursor-pointer"
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Eye className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {regErrors.password && (
                      <p role="alert" className="text-xs font-semibold text-rose-700">
                        {regErrors.password}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.confirmPasswordNe}
                      required
                      htmlFor="employer-reg-confirm-password"
                    />
                    <input
                      id="employer-reg-confirm-password"
                      type={showRegPassword ? 'text' : 'password'}
                      value={regConfirmPassword}
                      onChange={(e) => {
                        setRegConfirmPassword(e.target.value);
                        setRegErrors((re) => ({ ...re, confirmPassword: undefined }));
                      }}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                    />
                    {regErrors.confirmPassword && (
                      <p role="alert" className="text-xs font-semibold text-rose-700">
                        {regErrors.confirmPassword}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <BilingualLabel
                    ne={copy.businessNameNe}
                    en={copy.businessNameEn}
                    required
                    htmlFor="employer-reg-business-name"
                  />
                  <input
                    id="employer-reg-business-name"
                    type="text"
                    maxLength={120}
                    value={form.businessName}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, businessName: e.target.value }));
                      setFieldErrors((fe) => ({ ...fe, businessName: undefined }));
                    }}
                    placeholder={copy.businessNamePlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                  />
                  <NepaliTypingPreview
                    preview={getNepaliPreview(form.businessName)}
                    onApply={(txt) => {
                      setForm((f) => ({ ...f, businessName: txt.slice(0, 120) }));
                      setFieldErrors((fe) => ({ ...fe, businessName: undefined }));
                    }}
                  />
                  {fieldErrors.businessName && (
                    <p role="alert" className="text-xs font-semibold text-rose-700">
                      {fieldErrors.businessName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <BilingualLabel
                    ne={copy.contactNameNe}
                    en={copy.contactNameEn}
                    required
                    htmlFor="employer-reg-contact-name"
                  />
                  <input
                    id="employer-reg-contact-name"
                    type="text"
                    maxLength={80}
                    value={form.contactName}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, contactName: e.target.value }));
                      setFieldErrors((fe) => ({ ...fe, contactName: undefined }));
                    }}
                    placeholder={copy.contactNamePlaceholder}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                  />
                  <NepaliTypingPreview
                    preview={getNepaliPreview(form.contactName)}
                    onApply={(txt) => {
                      setForm((f) => ({ ...f, contactName: txt.slice(0, 80) }));
                      setFieldErrors((fe) => ({ ...fe, contactName: undefined }));
                    }}
                  />
                  {fieldErrors.contactName && (
                    <p role="alert" className="text-xs font-semibold text-rose-700">
                      {fieldErrors.contactName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.panNe}
                      en={copy.panEn}
                      required
                      htmlFor="employer-reg-pan"
                    />
                    <input
                      id="employer-reg-pan"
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
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base font-mono tracking-wider text-[#1F2A37] tabular-nums"
                    />
                    <p className="text-xs text-muted">{copy.panHelper}</p>
                    {fieldErrors.panNumber && (
                      <p role="alert" className="text-xs font-semibold text-rose-700">
                        {fieldErrors.panNumber}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={copy.districtNe}
                      en={copy.districtEn}
                      required
                      htmlFor="employer-reg-district"
                    />
                    <select
                      id="employer-reg-district"
                      value={form.district}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, district: e.target.value }));
                        setFieldErrors((fe) => ({ ...fe, district: undefined }));
                      }}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                    >
                      <option value="">{copy.districtPlaceholder}</option>
                      {NEPAL_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {translateLocation(d, lang)}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.district && (
                      <p role="alert" className="text-xs font-semibold text-rose-700">
                        {fieldErrors.district}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authBusy || saving}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {(authBusy || saving) && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{authBusy || saving ? copy.registeringBtn : copy.registerBtn}</span>
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Signed-in mobile number strip */}
            <div className="rounded-2xl border border-[#DCE8F6] bg-[#F8FBFF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm text-muted min-w-0">
                <Phone className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>{copy.signedInAs}: </span>
                <strong className="text-primary-dark tabular-nums">
                  {signedInMobile || '—'}
                </strong>
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-primary-dark cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.signOutBtn}</span>
              </button>
            </div>

            {profileLoading ? (
              <div className="ui-card p-8 flex items-center justify-center gap-3 text-sm text-muted">
                <Loader2 className="w-5 h-5 animate-spin text-[#0F766E]" aria-hidden="true" />
                <span>{copy.loadingText}</span>
              </div>
            ) : (
              <>
                {/* Existing verification status card */}
                {profile && (
                  <div
                    className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
                      profile.verified
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-[#F5A623]/45 bg-[#FEF7E8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {profile.verified ? (
                          <CheckCircle2
                            className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="w-6 h-6 text-[#9A5B00] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <div className="space-y-1">
                          <h2
                            className={`font-heading text-lg font-bold ${
                              profile.verified ? 'text-emerald-900' : 'text-[#7C4800]'
                            }`}
                          >
                            {profile.verified ? copy.statusVerifiedTitle : copy.statusWaitingTitle}
                          </h2>
                          <p
                            className={`text-sm leading-[1.55] ${
                              profile.verified ? 'text-emerald-800' : 'text-[#8A5200]'
                            }`}
                          >
                            {profile.verified ? copy.statusVerifiedBody : copy.statusWaitingBody}
                          </p>
                        </div>
                      </div>

                      {!editing && (
                        <button
                          type="button"
                          onClick={startEdit}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-semibold text-primary-dark cursor-pointer shrink-0"
                        >
                          <Edit3 className="w-4 h-4" aria-hidden="true" />
                          <span>{copy.editDetailsBtn}</span>
                        </button>
                      )}
                    </div>

                    {profile.verified && !editing && (
                      <div className="flex flex-wrap gap-3 pt-1">
                        <Link
                          to="/kaam/employer/jobs"
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold transition-colors"
                        >
                          <span>{copy.manageJobsBtn}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                        <Link
                          to="/kaam/post"
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-primary-dark text-sm font-semibold transition-colors"
                        >
                          <span>{copy.postFieldJobBtn}</span>
                        </Link>
                        <Link
                          to="/kaam/workers"
                          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-primary-dark text-sm font-semibold transition-colors"
                        >
                          <span>{copy.viewWorkersBtn}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                )}

                {/* Summary Card when submitted and not currently editing */}
                {profile && !editing && (
                  <div className="ui-card p-5 sm:p-6 space-y-4">
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <dt className="text-xs font-semibold text-muted">
                          {copy.summaryBusiness}
                        </dt>
                        <dd className="font-semibold text-[#1F2A37] mt-0.5">
                          {profile.businessName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-muted">
                          {copy.summaryContact}
                        </dt>
                        <dd className="font-semibold text-[#1F2A37] mt-0.5">
                          {profile.contactName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-muted">{copy.summaryPhone}</dt>
                        <dd className="font-semibold text-[#1F2A37] tabular-nums mt-0.5">
                          {profile.phone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-muted">
                          {copy.summaryDistrict}
                        </dt>
                        <dd className="font-semibold text-[#1F2A37] mt-0.5">
                          {translateLocation(profile.district, lang)}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs font-semibold text-muted">{copy.summaryPan}</dt>
                        <dd className="font-mono font-bold text-primary-dark mt-0.5 tracking-wider">
                          {profile.panNumber}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                {/* Employer Form (Create or Edit) */}
                {editing && (
                  <form onSubmit={handleSubmit} noValidate className="ui-card p-5 sm:p-7 space-y-5">
                    {profile && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900">
                        <AlertTriangle
                          className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="leading-[1.5]">{copy.editResetWarning}</span>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <NepaliTypingToggle
                        enabled={nepaliTypingEnabled}
                        onToggle={toggleNepaliTyping}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={copy.businessNameNe}
                        en={copy.businessNameEn}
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
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      />
                      <NepaliTypingPreview
                        preview={getNepaliPreview(form.businessName)}
                        onApply={(txt) => {
                          setForm((f) => ({ ...f, businessName: txt.slice(0, 120) }));
                          setFieldErrors((fe) => ({ ...fe, businessName: undefined }));
                        }}
                      />
                      {fieldErrors.businessName && (
                        <p role="alert" className="text-xs font-semibold text-rose-700">
                          {fieldErrors.businessName}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={copy.contactNameNe}
                        en={copy.contactNameEn}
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
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      />
                      <NepaliTypingPreview
                        preview={getNepaliPreview(form.contactName)}
                        onApply={(txt) => {
                          setForm((f) => ({ ...f, contactName: txt.slice(0, 80) }));
                          setFieldErrors((fe) => ({ ...fe, contactName: undefined }));
                        }}
                      />
                      {fieldErrors.contactName && (
                        <p role="alert" className="text-xs font-semibold text-rose-700">
                          {fieldErrors.contactName}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <BilingualLabel
                          ne={copy.phoneNe}
                          en={copy.phoneEn}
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
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm sm:text-base text-[#1F2A37] tabular-nums"
                        />
                        {fieldErrors.phone && (
                          <p role="alert" className="text-xs font-semibold text-rose-700">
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
                          en={copy.panEn}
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
                          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm sm:text-base font-mono tracking-wider text-[#1F2A37] tabular-nums"
                        />
                        <p className="text-xs text-muted">{copy.panHelper}</p>
                        {fieldErrors.panNumber && (
                          <p role="alert" className="text-xs font-semibold text-rose-700">
                            {fieldErrors.panNumber}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={copy.districtNe}
                        en={copy.districtEn}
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
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus:bg-white focus:border-[#0F766E] focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      >
                        <option value="">{copy.districtPlaceholder}</option>
                        {NEPAL_DISTRICTS.map((d) => (
                          <option key={d} value={d}>
                            {translateLocation(d, lang)}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.district && (
                        <p role="alert" className="text-xs font-semibold text-rose-700">
                          {fieldErrors.district}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        <span>
                          {saving
                            ? copy.submittingBtn
                            : profile
                              ? copy.saveChangesBtn
                              : copy.submitBtn}
                        </span>
                      </button>

                      {profile && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setEditing(false);
                            setFieldErrors({});
                          }}
                          className="btn-secondary min-h-[48px] justify-center cursor-pointer"
                        >
                          {copy.cancelEditBtn}
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
