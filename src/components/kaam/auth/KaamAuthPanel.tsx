import React, { useId, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageCircleQuestion,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  completeKaamPasswordReset,
  completeKaamSignup,
  formatKaamAuthError,
  isKaamMockMode,
  isValidKaamPhoneSoft,
  KAAM_PASSWORD_MIN_LENGTH,
  loginWithKaamPassword,
  normalizeKaamPhone,
  requestKaamSmsCode,
  simulateMockSmsVerified,
  validateKaamPassword,
  type KaamAccountRole,
  type KaamLoginResponse,
  type KaamRequestCodeResponse,
} from '../../../lib/kaamAuth';
import { fromNepaliDigits } from '../../../lib/bsDate';
import { useSiteLanguage } from '../../../lib/i18n';
import { Link } from '../../../lib/router';
import { WhatsAppIcon } from '../../jobDetail/JobDetailHeader';
import { Icon } from '../../ui/icon';
import { Button } from '../../ui/button';

export type KaamAuthTab = 'signin' | 'signup' | 'reset';
type SignupStep = 'role' | 'details' | 'whatsapp' | 'password';
type ResetStep = 'phone' | 'whatsapp' | 'password';

export interface KaamAuthPanelProps {
  initialTab?: KaamAuthTab;
  defaultRole?: KaamAccountRole;
  lockedRole?: KaamAccountRole;
  initialPhone?: string;
  initialName?: string;
  onSuccess?: (result: KaamLoginResponse) => void;
  compact?: boolean;
}

export function KaamAuthPanel({
  initialTab = 'signin',
  defaultRole = 'employee',
  lockedRole,
  initialPhone = '',
  initialName = '',
  onSuccess,
  compact = false,
}: KaamAuthPanelProps) {
  const { lang } = useSiteLanguage();
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const mockMode = isKaamMockMode();

  const phoneFieldId = useId();
  const passwordFieldId = useId();
  const confirmPasswordFieldId = useId();
  const nameFieldId = useId();

  const [tab, setTab] = useState<KaamAuthTab>(initialTab);
  const [signupStep, setSignupStep] = useState<SignupStep>(lockedRole ? 'details' : 'role');
  const [resetStep, setResetStep] = useState<ResetStep>('phone');

  const [role, setRole] = useState<KaamAccountRole>(lockedRole || defaultRole);
  const [name, setName] = useState(() => initialName.trim());
  const [phone, setPhone] = useState(() =>
    fromNepaliDigits(initialPhone).replace(/\D/g, '').slice(-10)
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [verificationSession, setVerificationSession] =
    useState<KaamRequestCodeResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'amber'>('success');

  const switchTab = (next: KaamAuthTab) => {
    if (busy) return;
    setTab(next);
    setSignupStep(lockedRole ? 'details' : 'role');
    setResetStep('phone');
    setError('');
    setNotice('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setVerificationSession(null);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    try {
      normalizeKaamPhone(phone);
    } catch (err) {
      setError(
        lang === 'ne'
          ? '९७ वा ९८ बाट सुरु हुने १० अंकको मोबाइल नम्बर हाल्नुहोस्।'
          : err instanceof Error
            ? err.message
            : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }

    try {
      validateKaamPassword(password);
    } catch {
      setError(
        lang === 'ne'
          ? `पासवर्ड कम्तिमा ${KAAM_PASSWORD_MIN_LENGTH} अक्षर वा अंकको हुनुपर्छ।`
          : `Password must be at least ${KAAM_PASSWORD_MIN_LENGTH} characters.`
      );
      return;
    }

    setBusy(true);
    try {
      const result = await loginWithKaamPassword({ phone, password });
      onSuccess?.(result);
    } catch (err) {
      setError(
        formatKaamAuthError(err, lang, {
          ne: 'लगइन हुन सकेन। नम्बर र पासवर्ड जाँच गर्नुहोस्।',
          en: 'Sign in failed. Check your mobile number and password.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRoleSelect = (selected: KaamAccountRole) => {
    setRole(selected);
    setError('');
    setNotice('');
    setSignupStep('details');
  };

  const handleSignupDetailsNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (name.trim().length < 2) {
      setError(
        lang === 'ne' ? 'कृपया आफ्नो पूरा नाम लेख्नुहोस्।' : 'Please enter your full name.'
      );
      return;
    }

    try {
      normalizeKaamPhone(phone);
    } catch {
      setError(
        lang === 'ne'
          ? '९७ वा ९८ बाट सुरु हुने १० अंकको WhatsApp नम्बर हाल्नुहोस्।'
          : 'Enter a valid 10-digit WhatsApp number.'
      );
      return;
    }

    setSignupStep('whatsapp');
  };

  const handleResetPhoneNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    try {
      normalizeKaamPhone(phone);
    } catch {
      setError(
        lang === 'ne'
          ? '९७ वा ९८ बाट सुरु हुने १० अंकको नम्बर हाल्नुहोस्।'
          : 'Enter a valid 10-digit mobile number.'
      );
      return;
    }

    setResetStep('whatsapp');
  };

  const handleVerifyOnWhatsAppClick = () => {
    setError('');
    setNoticeTone('amber');
    setNotice(
      lang === 'ne'
        ? 'WhatsApp प्रमाणीकरण छिट्टै सुरु हुँदैछ। सहयोगको लागि तल "WhatsApp छैन? सम्पर्क गर्नुहोस्" मा थिच्नुहोस्।'
        : 'WhatsApp verification is being connected next. Please use "No WhatsApp? Contact us" below if you need help.'
    );
  };

  const handlePreviewSimulateWhatsApp = async (purpose: 'signup' | 'reset') => {
    if (!mockMode || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const sess = await requestKaamSmsCode({
        phone,
        purpose,
        role: purpose === 'signup' ? lockedRole || role : undefined,
      });
      simulateMockSmsVerified(sess.sessionId);
      setVerificationSession(sess);
      setPassword('');
      setConfirmPassword('');
      setNoticeTone('success');
      setNotice(
        lang === 'ne'
          ? 'Preview Mode: WhatsApp प्रमाणित भयो। अब पासवर्ड राख्नुहोस्।'
          : 'Preview Mode: WhatsApp verified. Now create your password.'
      );
      if (purpose === 'signup') {
        setSignupStep('password');
      } else {
        setResetStep('password');
      }
    } catch (err) {
      setError(
        formatKaamAuthError(err, lang, {
          ne: 'प्रमाणीकरण सुरु गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।',
          en: 'Could not start verification. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    try {
      validateKaamPassword(password);
    } catch {
      setError(
        lang === 'ne'
          ? `पासवर्ड कम्तिमा ${KAAM_PASSWORD_MIN_LENGTH} अक्षर वा अंकको हुनुपर्छ।`
          : `Password must be at least ${KAAM_PASSWORD_MIN_LENGTH} characters.`
      );
      return;
    }

    if (confirmPassword !== password) {
      setError(
        lang === 'ne' ? 'दुवै पासवर्ड एउटै हुनुपर्छ।' : 'Both passwords must match.'
      );
      return;
    }

    if (!verificationSession) {
      setError(
        lang === 'ne'
          ? 'पहिले WhatsApp बाट नम्बर प्रमाणित गर्नुहोस्।'
          : 'Please verify your WhatsApp number first.'
      );
      return;
    }

    setBusy(true);
    try {
      const result = await completeKaamSignup({
        sessionId: verificationSession.sessionId,
        pollToken: verificationSession.pollToken,
        phone,
        password,
        role: lockedRole || role,
        name,
      });
      setNoticeTone('success');
      setNotice(
        lang === 'ne'
          ? 'खाता तयार भयो! तपाईं साइन इन हुनुभयो।'
          : 'Account created! You are signed in.'
      );
      onSuccess?.(result);
    } catch (err) {
      setError(
        formatKaamAuthError(err, lang, {
          ne: 'खाता खोल्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।',
          en: 'Could not create account. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    try {
      validateKaamPassword(password);
    } catch {
      setError(
        lang === 'ne'
          ? `नयाँ पासवर्ड कम्तिमा ${KAAM_PASSWORD_MIN_LENGTH} अक्षर वा अंकको हुनुपर्छ।`
          : `New password must be at least ${KAAM_PASSWORD_MIN_LENGTH} characters.`
      );
      return;
    }

    if (confirmPassword !== password) {
      setError(
        lang === 'ne' ? 'दुवै पासवर्ड एउटै हुनुपर्छ।' : 'Both passwords must match.'
      );
      return;
    }

    if (!verificationSession) {
      setError(
        lang === 'ne'
          ? 'पहिले WhatsApp बाट नम्बर प्रमाणित गर्नुहोस्।'
          : 'Please verify your WhatsApp number first.'
      );
      return;
    }

    setBusy(true);
    try {
      const result = await completeKaamPasswordReset({
        sessionId: verificationSession.sessionId,
        pollToken: verificationSession.pollToken,
        phone,
        newPassword: password,
      });
      setNoticeTone('success');
      setNotice(
        lang === 'ne'
          ? 'नयाँ पासवर्ड राखियो! तपाईं साइन इन हुनुभयो।'
          : 'New password saved! You are now signed in.'
      );
      onSuccess?.(result);
    } catch (err) {
      setError(
        formatKaamAuthError(err, lang, {
          ne: 'पासवर्ड बदल्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।',
          en: 'Password reset failed. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const tabItems: Array<{ key: KaamAuthTab; ne: string; en: string }> = [
    { key: 'signin', ne: 'लगइन', en: 'Login' },
    { key: 'signup', ne: 'नयाँ खाता', en: 'Sign Up' },
    { key: 'reset', ne: 'पासवर्ड बिर्सें?', en: 'Forgot Password' },
  ];

  const signupTotalSteps = lockedRole ? 3 : 4;
  const signupStepNumber =
    signupStep === 'role'
      ? 1
      : signupStep === 'details'
        ? lockedRole
          ? 1
          : 2
        : signupStep === 'whatsapp'
          ? lockedRole
            ? 2
            : 3
          : lockedRole
            ? 3
            : 4;

  const resetStepNumber = resetStep === 'phone' ? 1 : resetStep === 'whatsapp' ? 2 : 3;

  const formattedPhoneDisplay = (() => {
    try {
      return `+977 ${normalizeKaamPhone(phone)}`;
    } catch {
      return phone ? `+977 ${phone}` : '';
    }
  })();

  const renderPhoneInput = (labelNe: string, labelEn: string) => (
    <div className="space-y-1.5">
      <label
        htmlFor={phoneFieldId}
        className={`block text-sm font-semibold text-ink ${neTextClass}`}
      >
        {lang === 'ne' ? labelNe : labelEn}
        <span className="text-rose-600 ml-0.5">*</span>
      </label>
      <div className="flex items-stretch rounded-xl border border-primary-line bg-surface focus-within:border-primary overflow-hidden">
        <span className="inline-flex items-center px-3.5 bg-primary-soft border-r border-primary-line text-sm font-bold text-navy tabular-nums select-none">
          +977
        </span>
        <input
          id={phoneFieldId}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          maxLength={14}
          value={phone}
          onChange={(e) => {
            setPhone(fromNepaliDigits(e.target.value).replace(/[^\d\s-]/g, '').slice(0, 14));
            setError('');
          }}
          placeholder="98XXXXXXXX"
          className="w-full min-h-[50px] px-3.5 py-2.5 bg-transparent text-base font-medium text-ink tabular-nums focus:outline-none"
        />
      </div>
      {phone.trim().length > 0 && !isValidKaamPhoneSoft(phone) && (
        <p className="text-xs text-[#9A5B00] leading-[1.45]">
          {lang === 'ne'
            ? '९७ वा ९८ बाट सुरु हुने १० अंकको नम्बर राख्नुहोस्।'
            : 'Enter a 10-digit Nepal mobile starting with 97 or 98.'}
        </p>
      )}
    </div>
  );

  const renderPasswordFields = (opts: {
    labelNe: string;
    labelEn: string;
    confirmLabelNe?: string;
    confirmLabelEn?: string;
    autoComplete: 'current-password' | 'new-password';
    withConfirm?: boolean;
  }) => (
    <div className="space-y-3.5">
      <div className="space-y-1.5">
        <label
          htmlFor={passwordFieldId}
          className={`block text-sm font-semibold text-ink ${neTextClass}`}
        >
          {lang === 'ne' ? opts.labelNe : opts.labelEn}
          <span className="text-rose-600 ml-0.5">*</span>
        </label>
        <div className="relative">
          <input
            id={passwordFieldId}
            type={showPassword ? 'text' : 'password'}
            autoComplete={opts.autoComplete}
            minLength={KAAM_PASSWORD_MIN_LENGTH}
            maxLength={128}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
            placeholder={lang === 'ne' ? 'कम्तिमा ८ अक्षर' : 'At least 8 characters'}
            className="w-full min-h-[50px] pl-4 pr-12 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base text-ink"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={
              showPassword
                ? lang === 'ne'
                  ? 'पासवर्ड लुकाउनुहोस्'
                  : 'Hide password'
                : lang === 'ne'
                  ? 'पासवर्ड देखाउनुहोस्'
                  : 'Show password'
            }
            className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-navy cursor-pointer"
          >
            <Icon icon={showPassword ? EyeOff : Eye} size="md" />
          </button>
        </div>
        {opts.autoComplete === 'new-password' && (
          <p className={`text-xs text-muted ${neTextClass}`}>
            {lang === 'ne'
              ? 'कम्तिमा ८ अक्षर वा अंक राख्नुहोस्।'
              : 'Use at least 8 letters, numbers, or symbols.'}
          </p>
        )}
      </div>

      {opts.withConfirm && (
        <div className="space-y-1.5">
          <label
            htmlFor={confirmPasswordFieldId}
            className={`block text-sm font-semibold text-ink ${neTextClass}`}
          >
            {lang === 'ne'
              ? opts.confirmLabelNe || 'पासवर्ड पुन: हाल्नुहोस्'
              : opts.confirmLabelEn || 'Confirm Password'}
            <span className="text-rose-600 ml-0.5">*</span>
          </label>
          <div className="relative">
            <input
              id={confirmPasswordFieldId}
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={KAAM_PASSWORD_MIN_LENGTH}
              maxLength={128}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              placeholder={lang === 'ne' ? 'त्यही पासवर्ड हाल्नुहोस्' : 'Re-enter password'}
              className="w-full min-h-[50px] pl-4 pr-12 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base text-ink"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? lang === 'ne'
                    ? 'पासवर्ड लुकाउनुहोस्'
                    : 'Hide password'
                  : lang === 'ne'
                    ? 'पासवर्ड देखाउनुहोस्'
                    : 'Show password'
              }
              className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-navy cursor-pointer"
            >
              <Icon icon={showPassword ? EyeOff : Eye} size="md" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const renderWhatsAppVerifyStep = (purpose: 'signup' | 'reset', onBack: () => void) => (
    <div className="space-y-4">
      <div className="rounded-xl border border-primary-line bg-primary-soft/60 px-4 py-3.5 space-y-1">
        <p className={`text-xs font-semibold text-muted ${neTextClass}`}>
          {lang === 'ne' ? 'तपाईंको WhatsApp नम्बर' : 'Your WhatsApp number'}
        </p>
        <p className="text-base font-bold text-navy tabular-nums">{formattedPhoneDisplay}</p>
      </div>

      <p className={`text-sm text-ink leading-[1.5] ${neTextClass}`}>
        {lang === 'ne'
          ? 'आफ्नो नम्बर पक्का गर्न तलको बटन थिचेर WhatsApp मा प्रमाणित गर्नुहोस्।'
          : 'Tap below to verify your number on WhatsApp.'}
      </p>

      <Button
        type="button"
        variant="primary"
        size="full"
        data-testid="kaam-verify-whatsapp-btn"
        onClick={handleVerifyOnWhatsAppClick}
        leadingIcon={<WhatsAppIcon />}
        className="min-h-[52px] text-base"
      >
        <span className={neTextClass}>
          {lang === 'ne' ? 'WhatsApp मा प्रमाणित गर्नुहोस्' : 'Verify on WhatsApp'}
        </span>
      </Button>

      {mockMode && (
        <Button
          type="button"
          variant="toneSoft"
          tone="amber"
          size="full"
          loading={busy}
          data-testid="kaam-simulate-whatsapp-btn"
          onClick={() => void handlePreviewSimulateWhatsApp(purpose)}
          leadingIcon={<Icon icon={ShieldCheck} size="md" />}
        >
          <span>Preview: Simulate WhatsApp Verified</span>
        </Button>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="link"
          size="compact"
          onClick={onBack}
          leadingIcon={<Icon icon={ArrowLeft} size="sm" />}
          className="px-2"
        >
          <span className={neTextClass}>{lang === 'ne' ? 'पछाडि जानुहोस्' : 'Back'}</span>
        </Button>

        <Link
          to="/contact"
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs sm:text-sm font-semibold text-primary-text hover:underline underline-offset-2 ${neTextClass}`}
        >
          <Icon icon={MessageCircleQuestion} size="sm" />
          <span>{lang === 'ne' ? 'WhatsApp छैन? सम्पर्क गर्नुहोस्' : 'No WhatsApp? Contact us'}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {mockMode && (
        <div
          data-testid="kaam-preview-mock-banner"
          className="rounded-xl border border-[#F5A623]/60 bg-[#FEF7E8] px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#7C4A03]"
        >
          <Icon icon={AlertTriangle} size="sm" tone="amber" className="mt-0.5 shrink-0" />
          <p className="font-semibold leading-[1.45]">
            {lang === 'ne'
              ? 'Preview Mode — परीक्षणको लागि मात्र'
              : 'Preview Mode — Local test only'}
          </p>
        </div>
      )}

      {/* 3 Tabs */}
      <div
        role="tablist"
        aria-label={lang === 'ne' ? 'काम खाता विकल्प' : 'Kaam account tabs'}
        className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-primary-soft border border-primary-line"
      >
        {tabItems.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(item.key)}
              className={`min-h-[44px] px-2 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-surface text-navy shadow-xs border border-primary-line'
                  : 'text-muted hover:text-navy'
              } ${neTextClass}`}
            >
              {lang === 'ne' ? item.ne : item.en}
            </button>
          );
        })}
      </div>

      {notice && (
        <div
          role="status"
          className={
            noticeTone === 'amber'
              ? 'rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-amber-900'
              : 'rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-emerald-900'
          }
        >
          <Icon
            icon={noticeTone === 'amber' ? AlertTriangle : CheckCircle2}
            size="sm"
            tone={noticeTone === 'amber' ? 'amber' : 'green'}
            className="mt-0.5 shrink-0"
          />
          <span className="leading-[1.45]">{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-rose-900 dark:text-rose-200"
        >
          <Icon icon={AlertTriangle} size="sm" tone="rose" className="mt-0.5 shrink-0" />
          <span className="leading-[1.45]">{error}</span>
        </div>
      )}

      {/* TAB 1: LOGIN (mobile number + password only) */}
      {tab === 'signin' && (
        <form onSubmit={handleSignInSubmit} noValidate className="space-y-4">
          {renderPhoneInput('मोबाइल नम्बर', 'Mobile Number')}
          {renderPasswordFields({
            labelNe: 'पासवर्ड',
            labelEn: 'Password',
            autoComplete: 'current-password',
          })}

          <Button
            type="submit"
            variant="primary"
            size="full"
            loading={busy}
            leadingIcon={<Icon icon={KeyRound} size="md" />}
            className="min-h-[52px] text-base"
          >
            <span className={neTextClass}>
              {busy
                ? lang === 'ne'
                  ? 'लगइन हुँदैछ...'
                  : 'Logging in...'
                : lang === 'ne'
                  ? 'लगइन गर्नुहोस्'
                  : 'Log In'}
            </span>
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm pt-1">
            <Button
              type="button"
              variant="link"
              size="compact"
              onClick={() => switchTab('reset')}
              className="px-0"
            >
              {lang === 'ne' ? 'पासवर्ड बिर्सनुभयो?' : 'Forgot password?'}
            </Button>
            <Button
              type="button"
              variant="link"
              size="compact"
              onClick={() => switchTab('signup')}
              className="px-0"
            >
              {lang === 'ne' ? 'नयाँ खाता खोल्नुहोस्' : 'Create account'}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: SIGN UP (one step per screen: role -> name + WhatsApp -> Verify on WhatsApp -> Password) */}
      {tab === 'signup' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted">
            <span className={neTextClass}>
              {lang === 'ne'
                ? `चरण ${signupStepNumber} / ${signupTotalSteps}`
                : `Step ${signupStepNumber} of ${signupTotalSteps}`}
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: signupTotalSteps }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 w-6 rounded-full transition-colors ${
                    idx + 1 <= signupStepNumber ? 'bg-primary' : 'bg-primary-line'
                  }`}
                />
              ))}
            </div>
          </div>

          {signupStep === 'role' && (
            <div className="space-y-3">
              <p className={`text-base font-bold text-navy ${neTextClass}`}>
                {lang === 'ne' ? 'तपाईं के चाहनुहुन्छ?' : 'What do you want to do?'}
              </p>

              <div className="grid grid-cols-1 gap-3">
                <button
                  type="button"
                  data-testid="kaam-role-employee-btn"
                  onClick={() => handleRoleSelect('employee')}
                  className={`w-full min-h-[68px] px-4 py-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    role === 'employee'
                      ? 'border-primary bg-primary-soft/70 text-navy'
                      : 'border-primary-line bg-surface text-navy hover:bg-primary-soft/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-xl bg-primary text-white inline-flex items-center justify-center shrink-0">
                      <Icon icon={UserCheck} size="md" />
                    </span>
                    <div className="min-w-0">
                      <p className={`text-base font-bold text-navy ${neTextClass}`}>
                        {lang === 'ne' ? 'म काम खोज्दैछु' : 'I want a job'}
                      </p>
                      <p className={`text-xs text-muted ${neTextClass}`}>
                        {lang === 'ne' ? 'कामदार खाता' : 'Worker account'}
                      </p>
                    </div>
                  </div>
                  <Icon icon={ArrowRight} size="md" className="text-primary shrink-0" />
                </button>

                <button
                  type="button"
                  data-testid="kaam-role-employer-btn"
                  onClick={() => handleRoleSelect('employer')}
                  className={`w-full min-h-[68px] px-4 py-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    role === 'employer'
                      ? 'border-primary bg-primary-soft/70 text-navy'
                      : 'border-primary-line bg-surface text-navy hover:bg-primary-soft/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-xl bg-primary text-white inline-flex items-center justify-center shrink-0">
                      <Icon icon={Briefcase} size="md" />
                    </span>
                    <div className="min-w-0">
                      <p className={`text-base font-bold text-navy ${neTextClass}`}>
                        {lang === 'ne' ? 'म कामदार खोज्दैछु' : 'I want to hire'}
                      </p>
                      <p className={`text-xs text-muted ${neTextClass}`}>
                        {lang === 'ne' ? 'रोजगारदाता खाता' : 'Employer account'}
                      </p>
                    </div>
                  </div>
                  <Icon icon={ArrowRight} size="md" className="text-primary shrink-0" />
                </button>
              </div>
            </div>
          )}

          {signupStep === 'details' && (
            <form onSubmit={handleSignupDetailsNext} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor={nameFieldId}
                  className={`block text-sm font-semibold text-ink ${neTextClass}`}
                >
                  {lang === 'ne' ? 'तपाईंको पूरा नाम' : 'Full Name'}
                  <span className="text-rose-600 ml-0.5">*</span>
                </label>
                <input
                  id={nameFieldId}
                  type="text"
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder={lang === 'ne' ? 'उदा. राम बहादुर थापा' : 'e.g. Ram Bahadur Thapa'}
                  className="w-full min-h-[50px] px-3.5 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base text-ink"
                />
              </div>

              {renderPhoneInput('WhatsApp नम्बर', 'WhatsApp Number')}

              <div className="flex items-center gap-2.5 pt-1">
                {!lockedRole && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setError('');
                      setNotice('');
                      setSignupStep('role');
                    }}
                    leadingIcon={<Icon icon={ArrowLeft} size="sm" />}
                    className="min-h-[50px] px-4 shrink-0"
                  >
                    <span className={neTextClass}>{lang === 'ne' ? 'पछाडि' : 'Back'}</span>
                  </Button>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="full"
                  className="min-h-[50px] text-base"
                >
                  <span className={neTextClass}>
                    {lang === 'ne' ? 'अगाडि बढ्नुहोस्' : 'Continue'}
                  </span>
                  <Icon icon={ArrowRight} size="md" />
                </Button>
              </div>
            </form>
          )}

          {signupStep === 'whatsapp' &&
            renderWhatsAppVerifyStep('signup', () => {
              setError('');
              setNotice('');
              setSignupStep('details');
            })}

          {signupStep === 'password' && (
            <form onSubmit={handleCreatePasswordSubmit} noValidate className="space-y-4">
              {renderPasswordFields({
                labelNe: 'नयाँ पासवर्ड राख्नुहोस्',
                labelEn: 'Create Password',
                autoComplete: 'new-password',
                withConfirm: true,
              })}

              <Button
                type="submit"
                variant="primary"
                size="full"
                loading={busy}
                leadingIcon={<Icon icon={UserPlus} size="md" />}
                className="min-h-[52px] text-base"
              >
                <span className={neTextClass}>
                  {busy
                    ? lang === 'ne'
                      ? 'खाता बन्दैछ...'
                      : 'Creating account...'
                    : lang === 'ne'
                      ? 'खाता बनाउनुहोस्'
                      : 'Create Account'}
                </span>
              </Button>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: FORGOT PASSWORD (number -> verify on WhatsApp -> new password) */}
      {tab === 'reset' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-muted">
            <span className={neTextClass}>
              {lang === 'ne'
                ? `चरण ${resetStepNumber} / 3`
                : `Step ${resetStepNumber} of 3`}
            </span>
            <div className="flex items-center gap-1" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 w-6 rounded-full transition-colors ${
                    step <= resetStepNumber ? 'bg-primary' : 'bg-primary-line'
                  }`}
                />
              ))}
            </div>
          </div>

          {resetStep === 'phone' && (
            <form onSubmit={handleResetPhoneNext} noValidate className="space-y-4">
              <p className={`text-sm text-muted leading-[1.5] ${neTextClass}`}>
                {lang === 'ne'
                  ? 'दर्ता भएको WhatsApp नम्बर हाल्नुहोस्।'
                  : 'Enter your registered WhatsApp number.'}
              </p>

              {renderPhoneInput('दर्ता भएको WhatsApp नम्बर', 'Registered WhatsApp Number')}

              <Button
                type="submit"
                variant="primary"
                size="full"
                className="min-h-[50px] text-base"
              >
                <span className={neTextClass}>
                  {lang === 'ne' ? 'अगाडि बढ्नुहोस्' : 'Continue'}
                </span>
                <Icon icon={ArrowRight} size="md" />
              </Button>
            </form>
          )}

          {resetStep === 'whatsapp' &&
            renderWhatsAppVerifyStep('reset', () => {
              setError('');
              setNotice('');
              setResetStep('phone');
            })}

          {resetStep === 'password' && (
            <form onSubmit={handleResetPasswordSubmit} noValidate className="space-y-4">
              {renderPasswordFields({
                labelNe: 'नयाँ पासवर्ड',
                labelEn: 'New Password',
                confirmLabelNe: 'नयाँ पासवर्ड पुन: हाल्नुहोस्',
                confirmLabelEn: 'Confirm New Password',
                autoComplete: 'new-password',
                withConfirm: true,
              })}

              <Button
                type="submit"
                variant="primary"
                size="full"
                loading={busy}
                leadingIcon={<Icon icon={Lock} size="md" />}
                className="min-h-[52px] text-base"
              >
                <span className={neTextClass}>
                  {busy
                    ? lang === 'ne'
                      ? 'बचत हुँदैछ...'
                      : 'Saving password...'
                    : lang === 'ne'
                      ? 'नयाँ पासवर्ड राख्नुहोस्'
                      : 'Save New Password'}
                </span>
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Always-available fallback link */}
      <div className="pt-2 border-t border-primary-line text-center">
        <Link
          to="/contact"
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs sm:text-sm font-semibold text-primary-text hover:underline underline-offset-2 ${neTextClass}`}
        >
          <Icon icon={MessageCircleQuestion} size="sm" />
          <span>{lang === 'ne' ? 'WhatsApp छैन? सम्पर्क गर्नुहोस्' : 'No WhatsApp? Contact us'}</span>
        </Link>
      </div>
    </div>
  );
}
