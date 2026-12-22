import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { HardHat, Store, X } from 'lucide-react';
import { div as MDiv } from 'motion/react-m';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { useRouter } from '../../lib/router';

export type KaamRole = 'seeker' | 'employer';

export const KAAM_ROLE_STORAGE_KEY = 'jobsghar_kaam_role';
const OPEN_CHOOSER_EVENT = 'jobsghar:open-kaam-chooser';
const ROLE_CHANGED_EVENT = 'jobsghar:kaam-role-changed';

export function readStoredKaamRole(): KaamRole | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(KAAM_ROLE_STORAGE_KEY);
    return raw === 'seeker' || raw === 'employer' ? raw : null;
  } catch {
    return null;
  }
}

export function writeStoredKaamRole(role: KaamRole | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (role) {
      window.localStorage.setItem(KAAM_ROLE_STORAGE_KEY, role);
    } else {
      window.localStorage.removeItem(KAAM_ROLE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (private browsing / disabled storage)
  }
  try {
    window.dispatchEvent(new CustomEvent(ROLE_CHANGED_EVENT, { detail: { role } }));
  } catch {
    // Ignore dispatch errors
  }
}

export function openKaamChooser(triggerEl?: HTMLElement | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(OPEN_CHOOSER_EVENT, {
      detail: { triggerEl: triggerEl ?? null },
    })
  );
}

export function useKaamRole() {
  const [role, setRoleState] = useState<KaamRole | null>(() => readStoredKaamRole());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => setRoleState(readStoredKaamRole());
    window.addEventListener('storage', sync);
    window.addEventListener(ROLE_CHANGED_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(ROLE_CHANGED_EVENT, sync);
    };
  }, []);

  const setRole = useCallback((next: KaamRole | null) => {
    writeStoredKaamRole(next);
    setRoleState(next);
  }, []);

  const clearRole = useCallback(() => {
    writeStoredKaamRole(null);
    setRoleState(null);
  }, []);

  return {
    role,
    setRole,
    clearRole,
    openChooser: openKaamChooser,
  };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface KaamRoleChooserProps {
  open: boolean;
  onClose: () => void;
  returnFocusTo?: HTMLElement | null;
}

export function KaamRoleChooser({
  open,
  onClose,
  returnFocusTo,
}: KaamRoleChooserProps) {
  const { lang } = useSiteLanguage();
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].kaam.roleChooser;
  const titleId = useId();

  const [remember, setRemember] = useState(true);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const firstCardRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const restoreFocus = useCallback(() => {
    const target = previousFocusRef.current;
    window.requestAnimationFrame(() => {
      if (target && target.isConnected) {
        target.focus();
        return;
      }
      const fallback = document.querySelector<HTMLElement>('header a[href="/kaam"]');
      if (fallback && fallback.isConnected) {
        fallback.focus();
      }
    });
  }, []);

  const handleDismiss = useCallback(() => {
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

    const focusTimer = window.requestAnimationFrame(() => {
      if (firstCardRef.current) {
        firstCardRef.current.focus();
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

  const reduced = prefersReducedMotion();

  const handleChoose = (chosen: KaamRole, targetPath: string) => {
    if (remember) {
      writeStoredKaamRole(chosen);
    } else {
      writeStoredKaamRole(null);
    }
    onClose();
    navigate(targetPath);
  };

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
        className="glass w-full sm:max-w-[460px] rounded-t-2xl sm:rounded-2xl px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 focus:outline-none max-h-[92dvh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-nepali text-xl sm:text-[22px] font-bold text-navy leading-[1.4] tracking-normal"
            >
              {copy.titleNe}
            </h2>
            <p className="text-xs font-medium text-navy/75 mt-0.5">{copy.titleEn}</p>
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

        <div className="space-y-3">
          {/* Card a: ONE orange CTA (navy text on #FE8F17) -> /kaam */}
          <button
            ref={firstCardRef}
            type="button"
            onClick={() => handleChoose('seeker', '/kaam')}
            className="w-full min-h-[68px] rounded-xl bg-[#FE8F17] hover:bg-[#ED800D] text-[#00015E] px-4 py-3.5 flex items-center gap-3.5 text-left shadow-sm transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#0038A8] focus-visible:outline-offset-2 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#00015E]/10 shrink-0">
              <HardHat size={20} strokeWidth={1.75} className="text-[#00015E]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-nepali text-[15.5px] font-bold leading-[1.4] tracking-normal text-[#00015E]">
                {copy.seekerTitleNe}{' '}
                <span className="font-heading text-xs font-semibold text-[#00015E]/80">
                  / {copy.seekerTitleEn}
                </span>
              </span>
              <span className="block font-nepali text-xs font-medium leading-[1.45] tracking-normal text-[#00015E]/85 mt-0.5">
                {copy.seekerDesc}
              </span>
            </span>
          </button>

          {/* Card b: Navy card, white text -> /kaam/employer */}
          <button
            type="button"
            onClick={() => handleChoose('employer', '/kaam/employer')}
            className="w-full min-h-[68px] rounded-xl bg-[#00015E] hover:bg-[#051367] text-white border border-white/15 px-4 py-3.5 flex items-center gap-3.5 text-left shadow-sm transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#0038A8] focus-visible:outline-offset-2 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/12 shrink-0">
              <Store size={20} strokeWidth={1.75} className="text-white" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-nepali text-[15.5px] font-bold leading-[1.4] tracking-normal text-white">
                {copy.employerTitleNe}{' '}
                <span className="font-heading text-xs font-semibold text-white/80">
                  / {copy.employerTitleEn}
                </span>
              </span>
              <span className="block font-nepali text-xs font-medium leading-[1.45] tracking-normal text-white/85 mt-0.5">
                {copy.employerDesc}
              </span>
            </span>
          </button>
        </div>

        <label className="mt-4 min-h-[48px] inline-flex items-center gap-2.5 cursor-pointer select-none rounded-lg px-1 focus-within:outline-2 focus-within:outline-primary focus-within:outline-offset-2">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="w-4 h-4 accent-[#0038A8] rounded cursor-pointer shrink-0"
          />
          <span className="font-nepali text-sm font-medium text-navy leading-[1.45] tracking-normal">
            {copy.rememberLabel}
          </span>
        </label>
      </MDiv>
    </MDiv>
  );
}

export default KaamRoleChooser;
