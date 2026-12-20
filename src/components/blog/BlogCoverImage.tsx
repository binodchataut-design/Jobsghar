import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { DhakaPatternOverlay } from '../DhakaPattern.tsx';
import { SITE_COPY, translateBlogCategory, type SiteLanguage } from '../../lib/i18n';

export function BlogCoverImage({
  coverImageUrl,
  title,
  category,
  lang,
}: {
  coverImageUrl?: string;
  title: string;
  category: string;
  lang: SiteLanguage;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [coverImageUrl]);

  const trimmedUrl = (coverImageUrl || '').trim();
  const showImage = Boolean(trimmedUrl) && !imgFailed;
  const copy = SITE_COPY[lang].blog;
  const catLabel = translateBlogCategory(category, lang);

  return (
    <div className="relative w-full aspect-[16/9] max-h-[220px] sm:max-h-[380px] rounded-2xl border border-primary-line overflow-hidden bg-primary-soft">
      {showImage ? (
        <img
          src={trimmedUrl}
          alt={title}
          width={1200}
          height={675}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <div
          role="img"
          aria-label={title}
          className="relative w-full h-full flex flex-col items-center justify-center px-6 text-center bg-[linear-gradient(135deg,#00015E_0%,#00015E_60%,var(--color-primary-hover)_100%)] text-white"
        >
          <DhakaPatternOverlay stroke="#FFFFFF" className="opacity-[0.14]" />
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-14 sm:h-20 opacity-25"
          >
            <path
              d="M0 120V82L150 48L310 74L480 28L650 66L820 22L1010 64L1200 38V120H0Z"
              fill="#FFFFFF"
            />
          </svg>
          <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-lg">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-semibold text-white backdrop-blur-[2px]">
              <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              <span>{catLabel}</span>
            </span>
            <p className="font-heading text-base sm:text-xl font-bold text-white/95 leading-[1.4] line-clamp-2">
              {copy.coverPlaceholderCaption}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
