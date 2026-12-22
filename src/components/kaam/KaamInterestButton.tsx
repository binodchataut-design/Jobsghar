import React, { Suspense, lazy } from 'react';
import { Check, HandHeart, Loader2 } from 'lucide-react';
import type { UseKaamInterestResult } from '../../hooks/useKaamInterest';

const LazyInterestBottomSheet = lazy(() =>
  import('./InterestBottomSheet').then((m) => ({
    default: m.InterestBottomSheet,
  }))
);

interface KaamInterestButtonProps {
  jobTitle: string;
  interest: UseKaamInterestResult;
  lang?: 'np' | 'en';
  compact?: boolean;
  showSecondaryActions?: boolean;
}

export function KaamInterestButton({
  jobTitle,
  interest,
  lang = 'np',
  compact = false,
  showSecondaryActions = true,
}: KaamInterestButtonProps) {
  const {
    interested,
    busy,
    sheetOpen,
    savedProfile,
    errorMsg,
    toastUndoVisible,
    openSheetForEdit,
    closeSheet,
    handleTapInterested,
    handleSubmitSheet,
    handleWithdraw,
  } = interest;

  return (
    <div
      className={compact ? 'space-y-1.5' : 'space-y-2'}
      onClick={(e) => e.stopPropagation()}
    >
      {interested ? (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary-soft border border-primary-line text-primary-text font-semibold ${
              compact ? 'text-xs sm:text-sm w-full sm:w-auto' : 'text-sm'
            }`}
          >
            <Check size={16} strokeWidth={2} aria-hidden="true" />
            <span>{lang === 'en' ? 'Interest sent ✓' : 'रुचि पठाइयो ✓'}</span>
          </span>
          {showSecondaryActions && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleWithdraw()}
                className="min-h-[44px] px-2.5 py-1.5 text-xs font-medium text-muted hover:text-primary-text underline underline-offset-2 disabled:opacity-60"
              >
                {lang === 'en' ? 'Withdraw' : 'रुचि फिर्ता लिनुहोस्'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={openSheetForEdit}
                className="min-h-[44px] px-2.5 py-1.5 text-xs font-medium text-primary hover:text-primary-text underline underline-offset-2 disabled:opacity-60"
              >
                {lang === 'en' ? 'Change details' : 'बदल्नुहोस्'}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleTapInterested()}
            className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-semibold transition-colors cursor-pointer disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2 ${
              compact ? 'w-full text-sm' : 'text-sm sm:text-base'
            }`}
          >
            {busy ? (
              <Loader2
                size={18}
                strokeWidth={1.75}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <HandHeart size={18} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {busy
                ? lang === 'en'
                  ? 'Sending...'
                  : 'पठाउँदैछ...'
                : lang === 'en'
                  ? "I'm interested"
                  : 'म इच्छुक छु'}
            </span>
          </button>
          {showSecondaryActions && savedProfile && (
            <button
              type="button"
              disabled={busy}
              onClick={openSheetForEdit}
              className="min-h-[44px] px-2.5 py-1.5 text-xs font-medium text-primary hover:text-primary-text underline underline-offset-2"
            >
              {lang === 'en' ? 'Edit my details' : 'बदल्नुहोस्'}
            </button>
          )}
        </div>
      )}

      {toastUndoVisible && interested && (
        <div
          role="status"
          className="inline-flex items-center gap-2 rounded-xl bg-[#1F2A37] text-white px-3 py-2 text-xs font-medium shadow-sm"
        >
          <span>{lang === 'en' ? 'Interest sent' : 'रुचि पठाइयो'}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleWithdraw()}
            className="underline underline-offset-2 font-semibold text-[#93C5FD] hover:text-white"
          >
            {lang === 'en' ? 'Undo' : 'फिर्ता लिनुहोस्'}
          </button>
        </div>
      )}

      {errorMsg && !sheetOpen && (
        <p role="status" className="text-xs text-[var(--tone-coral-fg)] font-medium leading-[1.45]">
          {errorMsg}
        </p>
      )}

      {sheetOpen && (
        <Suspense fallback={null}>
          <LazyInterestBottomSheet
            open={sheetOpen}
            jobTitle={jobTitle}
            initialProfile={savedProfile}
            submitting={busy}
            errorMsg={errorMsg}
            lang={lang}
            onClose={closeSheet}
            onSubmit={(data) => void handleSubmitSheet(data)}
          />
        </Suspense>
      )}
    </div>
  );
}
