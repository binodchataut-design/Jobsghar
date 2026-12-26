import React, { Suspense, lazy } from 'react';
import { Check, HandHeart } from 'lucide-react';
import type { UseKaamInterestResult } from '../../hooks/useKaamInterest';
import { Icon } from '../ui/icon';
import { Button } from '../ui/button';

const LazyInterestBottomSheet = lazy(() =>
  import('./InterestBottomSheet').then((m) => ({
    default: m.InterestBottomSheet,
  }))
);

const LazyKaamAuthModal = lazy(() =>
  import('./auth/KaamAuthModal').then((m) => ({
    default: m.KaamAuthModal,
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
    authModalOpen,
    savedProfile,
    errorMsg,
    toastUndoVisible,
    openSheetForEdit,
    closeSheet,
    closeAuthModal,
    handleAuthSuccess,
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
            <Icon icon={Check} size="sm" tone="green" />
            <span>{lang === 'en' ? 'Interest sent ✓' : 'रुचि पठाइयो ✓'}</span>
          </span>
          {showSecondaryActions && (
            <>
              <Button
                type="button"
                variant="link"
                size="compact"
                disabled={busy}
                onClick={() => void handleWithdraw()}
              >
                {lang === 'en' ? 'Withdraw' : 'रुचि फिर्ता लिनुहोस्'}
              </Button>
              <Button
                type="button"
                variant="link"
                size="compact"
                disabled={busy}
                onClick={openSheetForEdit}
              >
                {lang === 'en' ? 'Change details' : 'बदल्नुहोस्'}
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="toneSoft"
            tone="rose"
            size="lg"
            loading={busy}
            onClick={() => void handleTapInterested()}
            className={compact ? 'w-full' : undefined}
            leadingIcon={<Icon icon={HandHeart} size="md" />}
          >
            <span>
              {busy
                ? lang === 'en'
                  ? 'Sending...'
                  : 'पठाउँदैछ...'
                : lang === 'en'
                  ? "I'm interested"
                  : 'म इच्छुक छु'}
            </span>
          </Button>
          {showSecondaryActions && savedProfile && (
            <Button
              type="button"
              variant="link"
              size="compact"
              disabled={busy}
              onClick={openSheetForEdit}
            >
              {lang === 'en' ? 'Edit my details' : 'बदल्नुहोस्'}
            </Button>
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

      {authModalOpen && (
        <Suspense fallback={null}>
          <LazyKaamAuthModal
            open={authModalOpen}
            initialTab="signin"
            defaultRole="employee"
            onClose={closeAuthModal}
            onSuccess={(res) => void handleAuthSuccess(res)}
          />
        </Suspense>
      )}
    </div>
  );
}
