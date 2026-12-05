import React, { useEffect, useRef, useState } from 'react';

export type IllustrationName =
  | 'miniCv'
  | 'postJob'
  | 'notFound'
  | 'jobPosted'
  | 'resumeHeader'
  | 'tendersHeader';

type IllustrationModule = typeof import('./BelowFoldIllustrations');

let cachedModule: IllustrationModule | null = null;
let pendingPromise: Promise<IllustrationModule> | null = null;

function loadIllustrationsModule(): Promise<IllustrationModule> {
  if (cachedModule) return Promise.resolve(cachedModule);
  if (!pendingPromise) {
    pendingPromise = import('./BelowFoldIllustrations').then((mod) => {
      cachedModule = mod;
      return mod;
    });
  }
  return pendingPromise;
}

const RESERVED_DIMENSIONS: Record<IllustrationName, string> = {
  miniCv: 'w-full max-w-[264px] aspect-[264/372] mx-auto',
  postJob: 'w-44 h-[148px]',
  notFound: 'w-40 h-[132px] mx-auto',
  jobPosted: 'w-40 sm:w-[168px] h-[136px] mx-auto',
  resumeHeader: 'w-[148px] lg:w-[156px] h-[124px]',
  tendersHeader: 'w-[148px] lg:w-[156px] h-[124px]',
};

/**
 * Lazy-loads decorative inline SVG illustrations into a separate client chunk
 * while reserving exact dimensions to guarantee zero layout shift and safe synchronous SSR.
 */
export function LazyIllustration({
  name,
  eager = false,
  className = '',
}: {
  name: IllustrationName;
  eager?: boolean;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mod, setMod] = useState<IllustrationModule | null>(() => cachedModule);

  useEffect(() => {
    if (mod) return;
    let active = true;

    const triggerLoad = () => {
      void loadIllustrationsModule().then((loaded) => {
        if (active) setMod(loaded);
      });
    };

    if (eager || typeof IntersectionObserver === 'undefined') {
      triggerLoad();
      return () => {
        active = false;
      };
    }

    const el = hostRef.current;
    if (!el) {
      triggerLoad();
      return () => {
        active = false;
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          triggerLoad();
        }
      },
      { rootMargin: '240px 0px' }
    );

    observer.observe(el);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [eager, mod]);

  let content: React.ReactNode = null;
  if (mod) {
    switch (name) {
      case 'miniCv':
        content = <mod.MiniCvMockup />;
        break;
      case 'postJob':
        content = <mod.PostJobIllustration />;
        break;
      case 'notFound':
        content = <mod.NotFoundIllustration />;
        break;
      case 'jobPosted':
        content = <mod.JobPostedIllustration />;
        break;
      case 'resumeHeader':
        content = <mod.ResumeHeaderIllustration />;
        break;
      case 'tendersHeader':
        content = <mod.TendersHeaderIllustration />;
        break;
    }
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`flex items-center justify-center ${RESERVED_DIMENSIONS[name]} ${className}`}
    >
      {content}
    </div>
  );
}
