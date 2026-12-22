import { BookOpen, Calendar, Clock, User as UserIcon } from 'lucide-react';
import type { BlogPost } from '../../types/portal.ts';
import { Link } from '../../lib/router.tsx';
import { getGuideCategoryPillClass } from '../../lib/blogRenderer.tsx';
import { blogCategoryToSlug } from '../../lib/landingData.ts';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  translateBlogCategory,
  type SiteLanguage,
} from '../../lib/i18n';
import { DhakaPatternOverlay } from '../DhakaPattern.tsx';

export function BlogDetailHero({
  post,
  readingMin,
  lang,
}: {
  post: BlogPost;
  readingMin: number;
  lang: SiteLanguage;
}) {
  const copy = SITE_COPY[lang].blog;
  const common = SITE_COPY[lang].common;
  const catLabel = translateBlogCategory(post.category, lang);

  return (
    <header className="relative overflow-hidden rounded-2xl glass-card-featured p-5 sm:p-8 lg:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px w-3/4 mx-auto bg-[linear-gradient(90deg,transparent_0%,#00C6FF_30%,#0038A8_55%,#FE8F17_80%,transparent_100%)] opacity-80"
      />
      <div className="ambient-mesh absolute inset-0" aria-hidden="true" />
      <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.04] dark:opacity-[0.08]" />

      {/* Decorative Himalayan ridge silhouette along bottom edge */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-11 sm:h-14 opacity-60 dark:opacity-15"
      >
        <path
          d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
          fill="#DCEBFA"
        />
        <path
          d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
          fill="var(--color-primary-soft)"
        />
      </svg>

      <div className="relative z-10 max-w-4xl space-y-4">
        {/* 1. Small "JobsGhar Career Guide" label above the pill */}
        <p className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-primary-text leading-[1.5] tracking-normal">
          <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span>{copy.careerGuideLabel}</span>
        </p>

        {/* 2. Category pill */}
        <div>
          <Link
            to={`/blog/category/${blogCategoryToSlug(post.category)}`}
            className={`inline-flex items-center min-h-[36px] px-3.5 py-1 rounded-full text-[13px] font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${getGuideCategoryPillClass(
              post.category
            )}`}
          >
            {catLabel}
          </Link>
        </div>

        {/* 3. Title (large, crisp display ink, text-balance) */}
        <h1 className="font-heading text-2xl sm:text-3xl lg:text-[2.25rem] font-bold text-navy dark:text-[#F1F5FF] leading-[1.25] sm:leading-[1.22] text-balance tracking-normal">
          {post.title}
        </h1>

        {/* 4. Excerpt */}
        {post.excerpt && (
          <p className="text-base sm:text-[17px] text-muted leading-relaxed max-w-3xl">
            {post.excerpt}
          </p>
        )}

        {/* 5. Meta row: author, published date, reading time */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 text-xs sm:text-sm text-muted border-t border-primary-line/90">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <UserIcon className="w-4 h-4 text-primary dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{post.authorName || copy.authorFallback}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-4 h-4 text-primary dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {copy.publishedPrefix} {formatLocalizedDate(post.publishedAt, lang)}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="w-4 h-4 text-primary dark:text-[#7EB6FF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {formatStatNumber(readingMin, lang)} {common.minRead}
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
