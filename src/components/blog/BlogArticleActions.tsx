import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Share2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Link } from '../../lib/router.tsx';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { trackJobShareClick } from '../../lib/analytics.ts';

type HelpfulChoice = 'yes' | 'no' | null;

function getStorageKey(slug: string): string {
  return `jobsghar_blog_helpful_${slug}`;
}

export function BlogArticleActions({
  slug,
  whatsappHref,
  facebookHref,
  copied,
  onCopy,
  lang,
}: {
  slug: string;
  whatsappHref: string;
  facebookHref: string;
  copied: boolean;
  onCopy: () => void;
  lang: SiteLanguage;
}) {
  const copy = SITE_COPY[lang].blog;
  const common = SITE_COPY[lang].common;
  const [helpful, setHelpful] = useState<HelpfulChoice>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(getStorageKey(slug));
      if (saved === 'yes' || saved === 'no') {
        setHelpful(saved);
      } else {
        setHelpful(null);
      }
    } catch {
      setHelpful(null);
    }
  }, [slug]);

  const handleHelpful = (choice: 'yes' | 'no') => {
    setHelpful(choice);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(getStorageKey(slug), choice);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  };

  return (
    <footer className="pt-5 border-t border-primary-line space-y-5">
      {/* Share + Back to all guides */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Share2 className="w-4 h-4 text-primary dark:text-[#7EB6FF]" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.shareThisGuide}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackJobShareClick({
                  method: 'whatsapp',
                  contentType: 'blog',
                  itemSlug: slug,
                })
              }
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 active:scale-[0.98] text-xs sm:text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {common.whatsapp}
            </a>
            <a
              href={facebookHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackJobShareClick({
                  method: 'facebook',
                  contentType: 'blog',
                  itemSlug: slug,
                })
              }
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint active:scale-[0.98] text-primary-text text-xs sm:text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {common.facebook}
            </a>
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint active:scale-[0.98] text-primary-text text-xs sm:text-sm font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {copied ? (
                <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copied ? common.linkCopied : common.copyLink}</span>
            </button>
          </div>
        </div>

        <Link
          to="/blog"
          className="inline-flex items-center justify-center gap-2 self-start sm:self-end min-h-[44px] px-4 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft text-primary-text text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{copy.backToAllGuides}</span>
        </Link>
      </div>

      {/* Was this helpful? (browser localStorage only) */}
      <div className="rounded-xl bg-primary-soft border border-primary-line px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium text-ink">{copy.helpfulQuestion}</span>
        {helpful ? (
          <p
            role="status"
            aria-live="polite"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300"
          >
            <Check className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{copy.helpfulThanks}</span>
          </p>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleHelpful('yes')}
              aria-pressed={helpful === 'yes'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[76px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft hover:border-primary/50 text-primary-text text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <ThumbsUp className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.helpfulYes}</span>
            </button>
            <button
              type="button"
              onClick={() => handleHelpful('no')}
              aria-pressed={helpful === 'no'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[76px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft hover:border-primary/50 text-muted hover:text-primary-text text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <ThumbsDown className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.helpfulNo}</span>
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
