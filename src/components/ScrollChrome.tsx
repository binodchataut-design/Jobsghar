import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { Icon } from './ui/icon';

export function ScrollChrome({
  hideProgress = false,
  backToTopLabel = 'Back to top',
  cookieBannerVisible = false,
}: {
  hideProgress?: boolean;
  backToTopLabel?: string;
  cookieBannerVisible?: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;
      setProgress(pct);
      setShowTop(scrollY > 800);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToTop = () => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const fallbackCookie = cookieBannerVisible ? '72px' : '0px';

  return (
    <>
      {!hideProgress && (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none print:hidden"
        >
          <div
            className="h-full origin-left transition-[width] duration-75"
            style={{ width: `${progress}%`, background: 'var(--grad-energy-bar)' }}
          />
        </div>
      )}

      <button
        type="button"
        onClick={scrollToTop}
        aria-label={backToTopLabel}
        title={backToTopLabel}
        style={{
          bottom: `max(1.5rem, calc(var(--jg-cookie-h, ${fallbackCookie}) + var(--jg-sticky-bar-h, 0px) + 12px))`,
        }}
        className={`fixed right-4 sm:right-6 z-40 w-11 h-11 rounded-full bg-surface border border-primary-line shadow-md text-primary-text hover:bg-primary-soft active:scale-[0.98] inline-flex items-center justify-center transition-all duration-200 print:hidden cursor-pointer ${
          showTop
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <Icon icon={ArrowUp} size="md" />
      </button>
    </>
  );
}
