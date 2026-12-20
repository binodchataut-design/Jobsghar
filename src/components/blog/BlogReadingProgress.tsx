import React, { useEffect, useState } from 'react';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';

export function BlogReadingProgress({
  articleRef,
  lang,
}: {
  articleRef: React.RefObject<HTMLElement | null>;
  lang: SiteLanguage;
}) {
  const [progress, setProgress] = useState(0);
  const [topOffset, setTopOffset] = useState(64);
  const copy = SITE_COPY[lang].blog;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateTop = () => {
      const siteHeader = document.querySelector('body header');
      if (siteHeader) {
        const rect = siteHeader.getBoundingClientRect();
        if (rect.height > 0) {
          setTopOffset(Math.round(rect.height));
        }
      }
    };

    const updateProgress = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const articleTop = window.scrollY + rect.top;
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.55);
      const passed = window.scrollY - articleTop;
      const pct = Math.min(100, Math.max(0, (passed / scrollable) * 100));
      setProgress(pct);
    };

    updateTop();
    updateProgress();

    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateTop, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateTop);
      window.removeEventListener('resize', updateProgress);
    };
  }, [articleRef]);

  return (
    <div
      role="progressbar"
      aria-label={copy.readingProgressAria}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      style={{ top: `${topOffset}px` }}
      className="fixed left-0 right-0 z-30 h-1 bg-primary-soft/90 pointer-events-none print:hidden"
    >
      <div
        className="h-full bg-primary transition-[width] duration-150 ease-out motion-reduce:transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
