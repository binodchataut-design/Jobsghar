import { useCallback, useEffect, useId, useRef } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { KaamAccountRole, KaamLoginResponse } from '../../../lib/kaamAuth';
import { useSiteLanguage } from '../../../lib/i18n';
import { DhakaZigzagBorder } from '../../DhakaPattern';
import { ToneIcon } from '../ToneIcon';
import { Icon } from '../../ui/icon';
import { KaamAuthPanel, type KaamAuthTab } from './KaamAuthPanel';

export interface KaamAuthModalProps {
  open: boolean;
  initialTab?: KaamAuthTab;
  defaultRole?: KaamAccountRole;
  lockedRole?: KaamAccountRole;
  initialPhone?: string;
  initialName?: string;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onSuccess?: (result: KaamLoginResponse) => void;
  returnFocusTo?: HTMLElement | null;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function KaamAuthModal({
  open,
  initialTab = 'signin',
  defaultRole = 'employee',
  lockedRole,
  initialPhone = '',
  initialName = '',
  title,
  subtitle,
  onClose,
  onSuccess,
  returnFocusTo,
}: KaamAuthModalProps) {
  const { lang } = useSiteLanguage();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const restoreFocus = useCallback(() => {
    const target = previousFocusRef.current;
    window.requestAnimationFrame(() => {
      if (target && target.isConnected) target.focus();
    });
  }, []);

  const handleClose = useCallback(() => {
    onClose();
    restoreFocus();
  }, [onClose, restoreFocus]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    previousFocusRef.current =
      returnFocusTo && returnFocusTo.isConnected
        ? returnFocusTo
        : (document.activeElement as HTMLElement | null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, handleClose, returnFocusTo]);

  if (!open) return null;

  const heading =
    title ||
    (lang === 'ne' ? 'JobsGhar काम खाता (SMS + PIN)' : 'JobsGhar Kaam Account');
  const sub =
    subtitle ||
    (lang === 'ne'
      ? 'इमेल वा Google बिना मोबाइल नम्बर र ६ अंकको PIN बाट सुरक्षित लगइन।'
      : 'Free mobile number & 6-digit PIN sign-in via 1 local SMS — no email needed.');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0F1A]/60 p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="glass-modal w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-primary-line shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <DhakaZigzagBorder />
        <div className="px-5 pt-4 pb-3 border-b border-primary-line flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <ToneIcon look="glass" tone="blue" size="sm" icon={ShieldCheck} />
            <div className="min-w-0">
              <h2 id={titleId} className="font-heading text-base sm:text-lg font-bold text-navy leading-[1.35]">
                {heading}
              </h2>
              <p className="text-xs sm:text-sm text-muted leading-[1.45] mt-0.5">{sub}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={lang === 'ne' ? 'बन्द गर्नुहोस्' : 'Close'}
            className="w-11 h-11 rounded-xl border border-primary-line bg-surface text-muted hover:text-navy inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Icon icon={X} size="md" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <KaamAuthPanel
            initialTab={initialTab}
            defaultRole={defaultRole}
            lockedRole={lockedRole}
            initialPhone={initialPhone}
            initialName={initialName}
            onSuccess={(res) => {
              onSuccess?.(res);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
