import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  buildSmsVerificationUri,
  completeKaamPinReset,
  completeKaamSignup,
  isKaamMockMode,
  isValidKaamPhoneSoft,
  loginWithKaamPin,
  normalizeKaamPhone,
  normalizeKaamPinInput,
  pollKaamSessionStatus,
  requestKaamSmsCode,
  simulateMockSmsVerified,
  type KaamAccountRole,
  type KaamLoginResponse,
  type KaamRequestCodeResponse,
} from '../../../lib/kaamAuth';
import { fromNepaliDigits } from '../../../lib/bsDate';
import { useSiteLanguage } from '../../../lib/i18n';
import { Icon } from '../../ui/icon';
import { Button, buttonVariants } from '../../ui/button';
import { SmsQrCode } from './SmsQrCode';
import { TurnstileWidget } from './TurnstileWidget';

export type KaamAuthTab = 'signin' | 'signup' | 'reset';

export interface KaamAuthPanelProps {
  initialTab?: KaamAuthTab;
  defaultRole?: KaamAccountRole;
  lockedRole?: KaamAccountRole;
  initialPhone?: string;
  initialName?: string;
  onSuccess?: (result: KaamLoginResponse) => void;
  compact?: boolean;
}

function formatCountdown(secondsLeft: number): string {
  const s = Math.max(0, Math.floor(secondsLeft));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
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
  const pinFieldId = useId();
  const nameFieldId = useId();
  const pinConfirmId = useId();

  const [tab, setTab] = useState<KaamAuthTab>(initialTab);
  const [role, setRole] = useState<KaamAccountRole>(lockedRole || defaultRole);
  const [name, setName] = useState(() => initialName.trim());
  const [phone, setPhone] = useState(() =>
    fromNepaliDigits(initialPhone).replace(/\D/g, '').slice(-10)
  );
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');

  // SMS challenge state (for signup step 2 & reset step 2/3)
  const [smsSession, setSmsSession] = useState<KaamRequestCodeResponse | null>(null);
  const [smsVerified, setSmsVerified] = useState(false);
  const [smsExpired, setSmsExpired] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [checkingNow, setCheckingNow] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'amber'>('success');
  const finishingRef = useRef(false);

  useEffect(() => {
    setTab(initialTab);
    setError('');
    setNotice('');
    setSmsSession(null);
    setSmsVerified(false);
    setSmsExpired(false);
  }, [initialTab]);

  useEffect(() => {
    if (lockedRole) {
      setRole(lockedRole);
    }
  }, [lockedRole]);

  useEffect(() => {
    const cleaned = initialName.trim();
    if (cleaned) {
      setName((prev) => (prev.trim() ? prev : cleaned));
    }
  }, [initialName]);

  useEffect(() => {
    const digits = fromNepaliDigits(initialPhone).replace(/\D/g, '').slice(-10);
    if (digits) {
      setPhone((prev) => (prev.trim() ? prev : digits));
    }
  }, [initialPhone]);

  const switchTab = (next: KaamAuthTab) => {
    if (busy) return;
    setTab(next);
    setError('');
    setNotice('');
    setPin('');
    setConfirmPin('');
    setSmsSession(null);
    setSmsVerified(false);
    setSmsExpired(false);
    finishingRef.current = false;
  };

  // Countdown timer when SMS session is active
  useEffect(() => {
    if (!smsSession || smsVerified) return;
    const updateClock = () => {
      const diffSec = Math.ceil((Date.parse(smsSession.expiresAt) - Date.now()) / 1000);
      if (diffSec <= 0) {
        setSecondsLeft(0);
        setSmsExpired(true);
        setNotice('');
      } else {
        setSecondsLeft(diffSec);
      }
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [smsSession, smsVerified]);

  const handleCompleteSignupAfterSms = useCallback(
    async (sess: KaamRequestCodeResponse) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setBusy(true);
      setError('');
      try {
        const result = await completeKaamSignup({
          sessionId: sess.sessionId,
          pollToken: sess.pollToken,
          phone,
          pin,
          role: lockedRole || role,
          name,
        });
        setNoticeTone('success');
        setNotice(
          lang === 'ne'
            ? 'खाता तयार भयो! तपाईं साइन इन हुनुभयो।'
            : 'Account verified & created! Signed in.'
        );
        onSuccess?.(result);
      } catch (err) {
        finishingRef.current = false;
        setError(err instanceof Error ? err.message : 'Could not complete signup.');
      } finally {
        setBusy(false);
      }
    },
    [phone, pin, lockedRole, role, name, lang, onSuccess]
  );

  const checkSessionOnce = useCallback(
    async (sess: KaamRequestCodeResponse) => {
      if (smsVerified || smsExpired) return;
      try {
        const res = await pollKaamSessionStatus({
          sessionId: sess.sessionId,
          pollToken: sess.pollToken,
        });
        if (res.status === 'verified') {
          setSmsVerified(true);
          if (tab === 'signup') {
            await handleCompleteSignupAfterSms(sess);
          } else if (tab === 'reset') {
            setPin('');
            setConfirmPin('');
            setNoticeTone('success');
            setNotice(
              lang === 'ne'
                ? 'SMS प्रमाणित भयो! अब नयाँ ६ अंकको PIN राख्नुहोस्।'
                : 'SMS verified! Enter your new 6-digit PIN below.'
            );
          }
        } else if (res.status === 'expired') {
          setSmsExpired(true);
          setSecondsLeft(0);
          setNotice('');
        }
      } catch {
        // Silent retry on transient polling error; manual check shows error if needed
      }
    },
    [smsVerified, smsExpired, tab, handleCompleteSignupAfterSms, lang]
  );

  // Poll every 4s while waiting for SMS (pauses when document.hidden)
  useEffect(() => {
    if (!smsSession || smsVerified || smsExpired) return;
    const pollId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void checkSessionOnce(smsSession);
    }, 4000);
    return () => window.clearInterval(pollId);
  }, [smsSession, smsVerified, smsExpired, checkSessionOnce]);

  const handleManualCheck = async () => {
    if (!smsSession || checkingNow || smsVerified) return;
    setCheckingNow(true);
    setError('');
    try {
      const res = await pollKaamSessionStatus({
        sessionId: smsSession.sessionId,
        pollToken: smsSession.pollToken,
      });
      if (res.status === 'verified') {
        setSmsVerified(true);
        if (tab === 'signup') {
          await handleCompleteSignupAfterSms(smsSession);
        } else if (tab === 'reset') {
          setPin('');
          setConfirmPin('');
          setNoticeTone('success');
          setNotice(
            lang === 'ne'
              ? 'SMS प्रमाणित भयो! अब नयाँ ६ अंकको PIN राख्नुहोस्।'
              : 'SMS verified! Enter your new 6-digit PIN.'
          );
        }
      } else if (res.status === 'expired') {
        setSmsExpired(true);
        setSecondsLeft(0);
        setNotice('');
        setError(
          lang === 'ne'
            ? 'कोडको म्याद सकियो। कृपया नयाँ कोड माग्नुहोस्।'
            : 'Verification code expired. Please request a new code.'
        );
      } else {
        setNoticeTone('amber');
        setNotice(
          lang === 'ne'
            ? 'SMS अझै आइपुगेको छैन — कृपया केही बेर पर्खेर फेरि जाँच गर्नुहोस्।'
            : 'SMS not received yet — please wait a moment and check again.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status check failed.');
    } finally {
      setCheckingNow(false);
    }
  };

  const handleSimulateSms = async () => {
    if (!smsSession || !mockMode) return;
    simulateMockSmsVerified(smsSession.sessionId);
    await handleManualCheck();
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    try {
      normalizeKaamPhone(phone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError(
        lang === 'ne' ? 'कृपया ठ्याक्कै ६ अंकको PIN हाल्नुहोस्।' : 'Please enter your 6-digit PIN.'
      );
      return;
    }

    setBusy(true);
    try {
      const result = await loginWithKaamPin({ phone, pin });
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestSignupSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError(
        lang === 'ne' ? 'कृपया आफ्नो पूरा नाम लेख्नुहोस्।' : 'Please enter your full name.'
      );
      return;
    }
    try {
      normalizeKaamPhone(phone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setError(
        lang === 'ne'
          ? 'कृपया ६ अंकको PIN (अंक मात्र) राख्नुहोस्।'
          : 'PIN must be exactly 6 numeric digits.'
      );
      return;
    }
    if (confirmPin !== pin) {
      setError(
        lang === 'ne' ? 'दुवै PIN एउटै हुनुपर्छ।' : 'Both 6-digit PINs must match.'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await requestKaamSmsCode({
        phone,
        purpose: 'signup',
        role: lockedRole || role,
        turnstileToken: turnstileToken || undefined,
      });
      setSmsSession(res);
      setSmsVerified(false);
      setSmsExpired(false);
      finishingRef.current = false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request SMS code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestResetSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');

    try {
      normalizeKaamPhone(phone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid mobile number.');
      return;
    }

    setBusy(true);
    try {
      const res = await requestKaamSmsCode({
        phone,
        purpose: 'reset',
        turnstileToken: turnstileToken || undefined,
      });
      setSmsSession(res);
      setSmsVerified(false);
      setSmsExpired(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request reset SMS.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsSession || busy) return;
    setError('');

    if (!/^\d{6}$/.test(pin)) {
      setError(
        lang === 'ne' ? 'नयाँ PIN ६ अंकको हुनुपर्छ।' : 'New PIN must be exactly 6 digits.'
      );
      return;
    }
    if (confirmPin !== pin) {
      setError(lang === 'ne' ? 'दुवै PIN एउटै हुनुपर्छ।' : 'Both 6-digit PINs must match.');
      return;
    }

    setBusy(true);
    try {
      const result = await completeKaamPinReset({
        sessionId: smsSession.sessionId,
        pollToken: smsSession.pollToken,
        phone,
        newPin: pin,
      });
      setNoticeTone('success');
      setNotice(
        lang === 'ne'
          ? 'नयाँ PIN सेट भयो! तपाईं साइन इन हुनुभयो।'
          : 'New 6-digit PIN saved! You are now signed in.'
      );
      onSuccess?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PIN reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const smsUri = useMemo(() => {
    if (!smsSession) return '';
    return buildSmsVerificationUri(smsSession.gatewayNumber, smsSession.code);
  }, [smsSession]);

  const tabItems: Array<{ key: KaamAuthTab; ne: string; en: string }> = [
    { key: 'signin', ne: 'साइन इन', en: 'Sign In' },
    { key: 'signup', ne: 'नयाँ खाता', en: 'Create Account' },
    { key: 'reset', ne: 'PIN बिर्सें?', en: 'Forgot PIN?' },
  ];

  const isWaitingForSms = Boolean(smsSession && !smsVerified);

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Explicit Dev Preview Banner ONLY when VITE_KAAM_WORKER_URL is unset in DEV */}
      {mockMode && (
        <div
          data-testid="kaam-preview-mock-banner"
          className="rounded-xl border border-[#F5A623]/60 bg-[#FEF7E8] px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#7C4A03]"
        >
          <Icon icon={AlertTriangle} size="sm" tone="amber" className="mt-0.5 shrink-0" />
          <p className="font-semibold leading-[1.45]">
            {lang === 'ne'
              ? 'Preview Mode — No live SMS sent (परीक्षणको लागि मात्र)'
              : 'Preview Mode — No live SMS sent'}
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
            icon={noticeTone === 'amber' ? Clock : CheckCircle2}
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

      {/* TAB 1: SIGN IN */}
      {tab === 'signin' && (
        <form onSubmit={handleSignInSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor={phoneFieldId}
              className={`block text-sm font-semibold text-ink ${neTextClass}`}
            >
              {lang === 'ne' ? 'मोबाइल नम्बर' : 'Mobile Number'}
              <span className="text-rose-600 ml-0.5">*</span>
            </label>
            <div className="flex items-stretch rounded-xl border border-primary-line bg-surface focus-within:border-primary overflow-hidden">
              <span className="inline-flex items-center px-3 bg-primary-soft border-r border-primary-line text-sm font-bold text-navy tabular-nums select-none">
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
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-transparent text-base font-medium text-ink tabular-nums focus:outline-none"
              />
            </div>
            {phone.trim().length > 0 && !isValidKaamPhoneSoft(phone) && (
              <p className="text-xs text-[#9A5B00] leading-[1.45]">
                {lang === 'ne'
                  ? '९७ वा ९८ बाट सुरु हुने १० अंकको नेपाल नम्बर राख्नुहोस्।'
                  : 'Enter a 10-digit Nepal mobile starting with 97 or 98.'}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={pinFieldId}
              className={`block text-sm font-semibold text-ink ${neTextClass}`}
            >
              {lang === 'ne' ? '६ अंकको PIN' : '6-Digit PIN'}
              <span className="text-rose-600 ml-0.5">*</span>
            </label>
            <div className="relative">
              <input
                id={pinFieldId}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
                maxLength={6}
                value={pin}
                onChange={(e) => {
                  setPin(normalizeKaamPinInput(e.target.value));
                  setError('');
                }}
                placeholder="••••••"
                className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base font-mono tracking-[0.28em] text-ink tabular-nums"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-navy cursor-pointer"
              >
                <Icon icon={showPin ? EyeOff : Eye} size="md" />
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="full"
            loading={busy}
            leadingIcon={<Icon icon={KeyRound} size="md" />}
          >
            <span className={neTextClass}>
              {busy
                ? lang === 'ne'
                  ? 'साइन इन हुँदैछ...'
                  : 'Signing in...'
                : lang === 'ne'
                  ? 'साइन इन गर्नुहोस्'
                  : 'Sign In'}
            </span>
          </Button>

          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm pt-1">
            <Button
              type="button"
              variant="link"
              size="compact"
              onClick={() => switchTab('reset')}
              className="px-0"
            >
              {lang === 'ne' ? 'PIN बिर्सनुभयो? SMS बाट रिसेट गर्नुहोस्' : 'Forgot PIN? Reset via SMS'}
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

      {/* TAB 2 & 3 SHARED STEP 2: WAITING FOR SMS VERIFICATION */}
      {isWaitingForSms && smsSession && (
        <div className="space-y-4">
          <div className="rounded-xl border border-primary-line bg-surface px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon
                icon={smsExpired ? AlertTriangle : Loader2}
                size="md"
                tone={smsExpired ? 'amber' : 'blue'}
                className={smsExpired ? 'shrink-0' : 'animate-spin shrink-0'}
              />
              <div className="min-w-0">
                <p className={`text-sm font-bold text-navy ${neTextClass}`}>
                  {smsExpired
                    ? lang === 'ne'
                      ? 'समय सकियो'
                      : 'Code Expired'
                    : lang === 'ne'
                      ? 'SMS को प्रतीक्षा गर्दैछ...'
                      : 'Waiting for your verification SMS...'}
                </p>
                <p className="text-xs text-muted">
                  {lang === 'ne'
                    ? 'SMS पठाएपछि स्वतः प्रमाणित हुनेछ।'
                    : 'Auto-checks every 4 seconds once sent.'}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-soft border border-primary-line text-xs font-bold text-navy tabular-nums shrink-0">
              <Icon icon={Clock} size="xs" tone="blue" />
              <span>{formatCountdown(secondsLeft)}</span>
            </span>
          </div>

          {/* Primary Warm Orange CTA (Single finish CTA on screen) */}
          {!smsExpired && (
            <a
              href={smsUri}
              data-testid="kaam-verify-by-sms-btn"
              className={buttonVariants({
                variant: 'finish',
                size: 'full',
                className: neTextClass,
              })}
            >
              <Icon icon={MessageSquare} size="md" />
              <span>{lang === 'ne' ? 'SMS बाट प्रमाणित गर्नुहोस्' : 'Verify by SMS'}</span>
            </a>
          )}

          <SmsQrCode
            smsUri={smsUri}
            code={smsSession.code}
            gatewayNumber={smsSession.gatewayNumber}
            lang={lang}
          />

          <div className="space-y-2.5">
            {!smsExpired ? (
              <Button
                type="button"
                variant="secondary"
                size="full"
                loading={checkingNow || busy}
                onClick={() => void handleManualCheck()}
                leadingIcon={<Icon icon={RefreshCw} size="md" />}
              >
                <span className={neTextClass}>
                  {lang === 'ne' ? 'मैले SMS पठाएँ — अहिले जाँच गर्नुहोस्' : "I've sent it — Check now"}
                </span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="full"
                onClick={() => {
                  setSmsSession(null);
                  setSmsExpired(false);
                  setError('');
                }}
              >
                <span className={neTextClass}>
                  {lang === 'ne' ? 'नयाँ कोड माग्नुहोस्' : 'Request New Code'}
                </span>
              </Button>
            )}

            {mockMode && !smsExpired && (
              <Button
                type="button"
                variant="toneSoft"
                tone="amber"
                size="full"
                data-testid="kaam-simulate-sms-btn"
                onClick={() => void handleSimulateSms()}
                leadingIcon={<Icon icon={ShieldCheck} size="md" />}
              >
                <span>Simulate Incoming SMS Verified</span>
              </Button>
            )}

            <Button
              type="button"
              variant="link"
              size="compact"
              onClick={() => {
                setSmsSession(null);
                setSmsExpired(false);
                setError('');
              }}
              className="w-full"
            >
              {lang === 'ne' ? 'नम्बर बदल्नुहोस् / पछाडि जानुहोस्' : 'Change number / Go back'}
            </Button>
          </div>
        </div>
      )}

      {/* TAB 2 STEP 1: CREATE ACCOUNT DETAILS */}
      {tab === 'signup' && !smsSession && (
        <form onSubmit={handleRequestSignupSms} noValidate className="space-y-4">
          {!lockedRole && (
            <div className="space-y-1.5">
              <span className={`block text-sm font-semibold text-ink ${neTextClass}`}>
                {lang === 'ne' ? 'तपाईं को हुनुहुन्छ?' : 'I am a'}
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={role === 'employee'}
                  onClick={() => setRole('employee')}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    role === 'employee'
                      ? 'bg-primary border-primary text-white'
                      : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                  }`}
                >
                  <Icon icon={UserCheck} size="sm" />
                  <span className={neTextClass}>{lang === 'ne' ? 'कामदार (काम खोज्ने)' : 'Employee / Worker'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={role === 'employer'}
                  onClick={() => setRole('employer')}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    role === 'employer'
                      ? 'bg-primary border-primary text-white'
                      : 'bg-surface border-primary-line text-navy hover:bg-primary-soft'
                  }`}
                >
                  <Icon icon={Briefcase} size="sm" />
                  <span className={neTextClass}>{lang === 'ne' ? 'रोजगारदाता (व्यवसाय)' : 'Employer'}</span>
                </button>
              </div>
            </div>
          )}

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
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-sm sm:text-base text-ink"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={phoneFieldId}
              className={`block text-sm font-semibold text-ink ${neTextClass}`}
            >
              {lang === 'ne' ? 'मोबाइल नम्बर (NTC / Ncell)' : 'Mobile Number'}
              <span className="text-rose-600 ml-0.5">*</span>
            </label>
            <div className="flex items-stretch rounded-xl border border-primary-line bg-surface focus-within:border-primary overflow-hidden">
              <span className="inline-flex items-center px-3 bg-primary-soft border-r border-primary-line text-sm font-bold text-navy tabular-nums select-none">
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
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-transparent text-base font-medium text-ink tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor={pinFieldId}
                className={`block text-sm font-semibold text-ink ${neTextClass}`}
              >
                {lang === 'ne' ? '६ अंकको PIN राख्नुहोस्' : 'Set 6-Digit PIN'}
                <span className="text-rose-600 ml-0.5">*</span>
              </label>
              <div className="relative">
                <input
                  id={pinFieldId}
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="new-password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => {
                    setPin(normalizeKaamPinInput(e.target.value));
                    setError('');
                  }}
                  placeholder="6 digits"
                  className="w-full min-h-[48px] pl-3.5 pr-11 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base font-mono tracking-[0.2em] text-ink tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-muted hover:text-navy cursor-pointer"
                >
                  <Icon icon={showPin ? EyeOff : Eye} size="sm" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={pinConfirmId}
                className={`block text-sm font-semibold text-ink ${neTextClass}`}
              >
                {lang === 'ne' ? 'PIN पुन: हाल्नुहोस्' : 'Confirm 6-Digit PIN'}
                <span className="text-rose-600 ml-0.5">*</span>
              </label>
              <input
                id={pinConfirmId}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(normalizeKaamPinInput(e.target.value));
                  setError('');
                }}
                placeholder="6 digits"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base font-mono tracking-[0.2em] text-ink tabular-nums"
              />
            </div>
          </div>

          <TurnstileWidget onToken={setTurnstileToken} />

          <Button
            type="submit"
            variant="primary"
            size="full"
            loading={busy}
            leadingIcon={<Icon icon={UserPlus} size="md" />}
          >
            <span className={neTextClass}>
              {busy
                ? lang === 'ne'
                  ? 'कोड तयार हुँदैछ...'
                  : 'Preparing verification...'
                : lang === 'ne'
                  ? 'अगाडि बढ्नुहोस् — SMS बाट प्रमाणित गर्नुहोस्'
                  : 'Continue — Verify via SMS'}
            </span>
          </Button>
        </form>
      )}

      {/* TAB 3 STEP 1: FORGOT PIN -> REQUEST SMS */}
      {tab === 'reset' && !smsSession && (
        <form onSubmit={handleRequestResetSms} noValidate className="space-y-4">
          <p className={`text-xs sm:text-sm text-muted leading-[1.55] ${neTextClass}`}>
            {lang === 'ne'
              ? 'दर्ता भएको मोबाइल नम्बर हाल्नुहोस् र त्यही SIM बाट १ स्थानीय SMS पठाएर नयाँ ६ अंकको PIN राख्नुहोस्।'
              : 'Enter your registered Nepal mobile number and send 1 local SMS from that SIM to reset your 6-digit PIN.'}
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor={phoneFieldId}
              className={`block text-sm font-semibold text-ink ${neTextClass}`}
            >
              {lang === 'ne' ? 'दर्ता भएको मोबाइल नम्बर' : 'Registered Mobile Number'}
              <span className="text-rose-600 ml-0.5">*</span>
            </label>
            <div className="flex items-stretch rounded-xl border border-primary-line bg-surface focus-within:border-primary overflow-hidden">
              <span className="inline-flex items-center px-3 bg-primary-soft border-r border-primary-line text-sm font-bold text-navy tabular-nums select-none">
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
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-transparent text-base font-medium text-ink tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <TurnstileWidget onToken={setTurnstileToken} />

          <Button
            type="submit"
            variant="primary"
            size="full"
            loading={busy}
            leadingIcon={<Icon icon={Phone} size="md" />}
          >
            <span className={neTextClass}>
              {busy
                ? lang === 'ne'
                  ? 'कोड तयार हुँदैछ...'
                  : 'Preparing code...'
                : lang === 'ne'
                  ? 'SMS रिसेट कोड पाउनुहोस्'
                  : 'Get SMS Reset Code'}
            </span>
          </Button>
        </form>
      )}

      {/* TAB 3 STEP 3: SET NEW 6-DIGIT PIN AFTER SMS VERIFIED */}
      {tab === 'reset' && smsSession && smsVerified && (
        <form onSubmit={handleCompleteResetSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor={pinFieldId}
                className={`block text-sm font-semibold text-ink ${neTextClass}`}
              >
                {lang === 'ne' ? 'नयाँ ६ अंकको PIN' : 'New 6-Digit PIN'}
                <span className="text-rose-600 ml-0.5">*</span>
              </label>
              <div className="relative">
                <input
                  id={pinFieldId}
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="new-password"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => {
                    setPin(normalizeKaamPinInput(e.target.value));
                    setError('');
                  }}
                  placeholder="6 digits"
                  className="w-full min-h-[48px] pl-3.5 pr-11 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base font-mono tracking-[0.2em] text-ink tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((v) => !v)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-muted hover:text-navy cursor-pointer"
                >
                  <Icon icon={showPin ? EyeOff : Eye} size="sm" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={pinConfirmId}
                className={`block text-sm font-semibold text-ink ${neTextClass}`}
              >
                {lang === 'ne' ? 'नयाँ PIN पुन: हाल्नुहोस्' : 'Confirm New 6-Digit PIN'}
                <span className="text-rose-600 ml-0.5">*</span>
              </label>
              <input
                id={pinConfirmId}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(normalizeKaamPinInput(e.target.value));
                  setError('');
                }}
                placeholder="6 digits"
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-base font-mono tracking-[0.2em] text-ink tabular-nums"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="full"
            loading={busy}
            leadingIcon={<Icon icon={Lock} size="md" />}
          >
            <span className={neTextClass}>
              {busy
                ? lang === 'ne'
                  ? 'बचत हुँदैछ...'
                  : 'Updating PIN...'
                : lang === 'ne'
                  ? 'नयाँ PIN सुरक्षित गरी साइन इन गर्नुहोस्'
                  : 'Save New PIN & Sign In'}
            </span>
          </Button>
        </form>
      )}
    </div>
  );
}
