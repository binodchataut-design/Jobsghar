import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertTriangle, Eye, EyeOff, Loader2, Phone, ShieldCheck, UserCheck, X } from 'lucide-react';
import { div as MDiv } from 'motion/react-m';
import { fromNepaliDigits } from '../../lib/bsDate';
import { isLikelyNepalMobile } from '../../lib/phone';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { DhakaZigzagBorder } from '../DhakaPattern';
import { ToneIcon } from './ToneIcon';

export type WorkerAuthMode = 'register' | 'login';

export interface KaamWorkerAuthSheetProps {
  open: boolean;
  initialMode?: WorkerAuthMode;
  onClose: () => void;
  onSuccess?: (user: User, mode: WorkerAuthMode) => void;
  returnFocusTo?: HTMLElement | null;
  /** Used only by dev demo preview to test UI states without hitting Firebase */
  demoMode?: boolean;
  onDemoSuccess?: (mode: WorkerAuthMode, phone10: string) => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function KaamWorkerAuthSheet({
  open,
  initialMode = 'register',
  onClose,
  onSuccess,
  returnFocusTo,
  demoMode = false,
  onDemoSuccess,
}: KaamWorkerAuthSheetProps) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam.workerAuth;
  const titleId = useId();
  const phoneId = useId();
  const passwordId = useId();
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';

  const [mode, setMode] = useState<WorkerAuthMode>(initialMode);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmSwitchMsg, setConfirmSwitchMsg] = useState('');

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setConfirmSwitchMsg('');
    setPassword('');
    setShowPassword(false);
  }, [open, initialMode]);

  const restoreFocus = useCallback(() => {
    const target = previousFocusRef.current;
    window.requestAnimationFrame(() => {
      if (target && target.isConnected) {
        target.focus();
      }
    });
  }, []);

  const handleDismiss = useCallback(() => {
    if (busy) return;
    onClose();
    restoreFocus();
  }, [busy, onClose, restoreFocus]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    previousFocusRef.current =
      returnFocusTo && returnFocusTo.isConnected
        ? returnFocusTo
        : (document.activeElement as HTMLElement | null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      if (phoneInputRef.current) {
        phoneInputRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleDismiss();
        return;
      }
      if (e.key !== 'Tab') return;

      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !root.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !root.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, returnFocusTo, handleDismiss]);

  if (!open) return null;

  const switchMode = (next: WorkerAuthMode) => {
    setMode(next);
    setError('');
    setConfirmSwitchMsg('');
  };

  const performSubmit = async (confirmDiscardAnonymousProfile = false) => {
    if (busy) return;
    setError('');

    const cleanPhone = fromNepaliDigits(phone).replace(/\D/g, '');
    if (!/^(96|97|98)\d{8}$/.test(cleanPhone) || !isLikelyNepalMobile(cleanPhone)) {
      setError(copy.mobileError);
      phoneInputRef.current?.focus();
      return;
    }
    if (password.length < 8) {
      setError(copy.passwordError);
      return;
    }

    if (demoMode) {
      onDemoSuccess?.(mode, cleanPhone);
      onClose();
      restoreFocus();
      return;
    }

    setBusy(true);
    try {
      const mod = await import('../../lib/workerAccount');
      if (mode === 'register') {
        const user = await mod.registerWorkerAccount(cleanPhone, password);
        onSuccess?.(user, 'register');
        onClose();
        restoreFocus();
        return;
      }

      const user = await mod.signInWorkerWithPhone(cleanPhone, password, {
        confirmDiscardAnonymousProfile,
      });
      setConfirmSwitchMsg('');
      onSuccess?.(user, 'login');
      onClose();
      restoreFocus();
    } catch (err) {
      const mod = await import('../../lib/workerAccount');
      if (mod.isAnonymousProfileSwitchError(err)) {
        setConfirmSwitchMsg(
          err instanceof Error ? err.message : 'यो फोनको अस्थायी प्रोफाइल हट्नेछ। जारी राख्ने?'
        );
      } else {
        setConfirmSwitchMsg('');
        setError(mod.mapWorkerAuthError(err, lang));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performSubmit(false);
  };

  const reduced = prefersReducedMotion();

  return (
    <MDiv
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.16, ease: 'easeOut' }}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#00015E]/35 dark:bg-black/60"
      onClick={(e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          handleDismiss();
        }
      }}
    >
      <MDiv
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden w-full sm:max-w-[440px] rounded-t-2xl sm:rounded-2xl border border-primary-line bg-surface shadow-xl px-5 pt-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-6 sm:pt-7 focus:outline-none max-h-[92dvh] overflow-y-auto"
      >
        <DhakaZigzagBorder className="absolute inset-x-0 top-0 opacity-70" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <ToneIcon look="glass" tone="cyan" icon={UserCheck} className="mt-0.5" />
            <div className="min-w-0 space-y-1">
              <h2
                id={titleId}
                className={`text-xl font-bold text-navy ${neTextClass}`}
              >
                {mode === 'register' ? copy.tabRegister : copy.tabLogin}
              </h2>
              <p className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-primary-text ${neTextClass}`}>
                <ShieldCheck size={18} strokeWidth={1.75} className="shrink-0 text-[var(--tone-rose-fg)]" aria-hidden="true" />
                <span>{copy.benefitLine}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label={copy.closeAria}
            className="min-w-[48px] min-h-[48px] w-12 h-12 -mt-1.5 -mr-1.5 inline-flex items-center justify-center rounded-xl text-navy hover:text-primary-text hover:bg-primary-soft transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 cursor-pointer shrink-0"
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          role="tablist"
          aria-label={mode === 'register' ? copy.tabRegister : copy.tabLogin}
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-primary-line bg-primary-soft mb-4"
        >
          {(
            [
              { id: 'register', label: copy.tabRegister },
              { id: 'login', label: copy.tabLogin },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={busy}
                onClick={() => switchMode(tab.id)}
                className={`min-h-[48px] px-3 py-2 rounded-lg text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-navy hover:bg-surface/80'
                } ${neTextClass}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor={phoneId}
              className={`block text-sm font-bold text-navy ${neTextClass}`}
            >
              {copy.mobileLabel}
            </label>
            <div className="relative">
              <Phone
                size={20}
                strokeWidth={1.75}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={phoneInputRef}
                id={phoneId}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                maxLength={10}
                value={phone}
                onChange={(e) => {
                  const digits = fromNepaliDigits(e.target.value).replace(/\D/g, '').slice(0, 10);
                  setPhone(digits);
                  setError('');
                  setConfirmSwitchMsg('');
                }}
                placeholder={copy.mobilePlaceholder}
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border border-primary-line bg-primary-soft focus:bg-surface focus:border-primary focus:outline-none text-base text-navy tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={passwordId}
              className={`block text-sm font-bold text-navy ${neTextClass}`}
            >
              {copy.passwordLabel}
            </label>
            <div className="relative">
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder={copy.passwordPlaceholder}
                className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl border border-primary-line bg-primary-soft focus:bg-surface focus:border-primary focus:outline-none text-base text-navy"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? copy.hidePasswordAria : copy.showPasswordAria}
                className="absolute right-0 top-1/2 -translate-y-1/2 w-12 h-12 inline-flex items-center justify-center rounded-xl text-muted hover:text-navy cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
              >
                {showPassword ? (
                  <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-3 flex items-start gap-2 text-xs sm:text-sm text-rose-900 dark:text-rose-200"
            >
              <AlertTriangle size={20} strokeWidth={1.75} className="text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span className={neTextClass}>{error}</span>
            </div>
          )}

          {confirmSwitchMsg && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-[#FEF8EA] p-3.5 space-y-2.5"
            >
              <p className={`text-xs sm:text-sm font-semibold text-[#9A5B00] ${neTextClass}`}>
                {confirmSwitchMsg}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void performSubmit(true)}
                  className={`min-h-[48px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 ${neTextClass}`}
                >
                  {copy.confirmSwitchContinue}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmSwitchMsg('')}
                  className={`min-h-[48px] px-4 py-2 rounded-xl bg-surface border border-primary-line text-navy hover:bg-primary-soft text-xs sm:text-sm font-semibold cursor-pointer ${neTextClass}`}
                >
                  {copy.confirmSwitchCancel}
                </button>
              </div>
            </div>
          )}

          {!confirmSwitchMsg && (
            <button
              type="submit"
              disabled={busy}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
            >
              {busy && <Loader2 size={20} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />}
              <span>
                {busy
                  ? copy.submitting
                  : mode === 'register'
                    ? copy.submitRegister
                    : copy.submitLogin}
              </span>
            </button>
          )}
        </form>

        <p className={`mt-4 text-xs text-muted leading-[1.55] ${neTextClass}`}>
          {copy.calmNotePrefix}
          <Link
            to="/contact"
            onClick={() => onClose()}
            className="font-semibold text-primary-text hover:underline focus-visible:outline-2 focus-visible:outline-primary rounded"
          >
            {copy.calmNoteLink}
          </Link>
        </p>
      </MDiv>
    </MDiv>
  );
}

export default KaamWorkerAuthSheet;
