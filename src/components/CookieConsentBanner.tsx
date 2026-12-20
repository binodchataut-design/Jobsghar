import { Link } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { useAdConfig } from './AdSlot';

export function CookieConsentBanner({
  cleanPath,
  onAccept,
  onDecline,
}: {
  cleanPath: string;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const { consent, consentHydrated } = useAdConfig();
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].cookieBanner;

  if (
    !consentHydrated ||
    consent !== 'unset' ||
    cleanPath === '/admin' ||
    cleanPath === '/resume-builder/print'
  ) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={copy.ariaLabel}
      className="fixed bottom-0 inset-x-0 z-50 border-t glass-chrome print:hidden"
    >
      <div className="energy-hairline" aria-hidden="true" />
      <div className="page-container py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-ink">
          {copy.message}{' '}
          <Link
            to="/privacy"
            className="font-semibold text-primary-text underline underline-offset-2 hover:opacity-80"
          >
            {copy.learnMore}
          </Link>
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDecline}
            className="px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-line text-primary-text text-xs font-semibold cursor-pointer transition-colors"
          >
            {copy.decline}
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold cursor-pointer transition-colors"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
