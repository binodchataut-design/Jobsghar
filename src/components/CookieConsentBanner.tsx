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
      className="fixed bottom-0 inset-x-0 z-50 border-t border-[#D3E4F6] bg-white/95 backdrop-blur-sm shadow-[0_-4px_20px_rgba(30,78,140,0.08)] print:hidden"
    >
      <div className="page-container py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#1F2A37]">
          {copy.message}{' '}
          <Link
            to="/privacy"
            className="font-semibold text-primary-dark underline underline-offset-2 hover:text-primary"
          >
            {copy.learnMore}
          </Link>
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDecline}
            className="px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-primary-dark text-xs font-semibold cursor-pointer transition-colors"
          >
            {copy.decline}
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="px-4 py-2 rounded-xl bg-primary-dark hover:bg-primary text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            {copy.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
