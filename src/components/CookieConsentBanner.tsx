import { useEffect, useRef } from 'react';
import { Link } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { useAdConfig } from './AdSlot';
import { Button } from './ui/button';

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
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const visible =
    consentHydrated &&
    consent === 'unset' &&
    cleanPath !== '/admin' &&
    cleanPath !== '/resume-builder/print';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const el = bannerRef.current;
    if (!visible || !el) {
      root.style.setProperty('--jg-cookie-h', '0px');
      return;
    }
    const sync = () => {
      root.style.setProperty('--jg-cookie-h', `${el.offsetHeight}px`);
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.setProperty('--jg-cookie-h', '0px');
    };
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <div
      ref={bannerRef}
      role="region"
      aria-label={copy.ariaLabel}
      className="fixed bottom-0 inset-x-0 z-50 glass border-x-0 border-b-0 print:hidden"
    >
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
          <Button type="button" variant="secondary" size="compact" onClick={onDecline}>
            {copy.decline}
          </Button>
          <Button type="button" variant="primary" size="compact" onClick={onAccept}>
            {copy.accept}
          </Button>
        </div>
      </div>
    </div>
  );
}
