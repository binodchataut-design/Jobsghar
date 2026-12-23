import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Share2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Link } from '../../lib/router.tsx';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { trackJobShareClick } from '../../lib/analytics.ts';
import { Icon } from '../ui/icon.tsx';
import { Button, buttonVariants } from '../ui/button.tsx';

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
          <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
            <Icon icon={Share2} size="sm" tone="cyan" />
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
              className={buttonVariants({
                variant: 'toneSoft',
                tone: 'green',
                size: 'compact',
              })}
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
              className={buttonVariants({
                variant: 'toneSoft',
                tone: 'blue',
                size: 'compact',
              })}
            >
              {common.facebook}
            </a>
            <Button
              type="button"
              variant="toneSoft"
              tone="cyan"
              size="compact"
              onClick={onCopy}
              leadingIcon={
                copied ? (
                  <Icon icon={Check} size="sm" tone="green" />
                ) : (
                  <Icon icon={Copy} size="sm" />
                )
              }
            >
              <span>{copied ? common.linkCopied : common.copyLink}</span>
            </Button>
          </div>
        </div>

        <Link
          to="/blog"
          className={buttonVariants({
            variant: 'secondary',
            size: 'compact',
            className: 'self-start sm:self-end',
          })}
        >
          <Icon icon={ArrowLeft} size="sm" />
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
            <Icon icon={Check} size="sm" tone="green" />
            <span>{copy.helpfulThanks}</span>
          </p>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => handleHelpful('yes')}
              aria-pressed={helpful === 'yes'}
              className="min-w-[76px]"
              leadingIcon={<Icon icon={ThumbsUp} size="sm" tone="green" />}
            >
              <span>{copy.helpfulYes}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => handleHelpful('no')}
              aria-pressed={helpful === 'no'}
              className="min-w-[76px]"
              leadingIcon={<Icon icon={ThumbsDown} size="sm" tone="rose" />}
            >
              <span>{copy.helpfulNo}</span>
            </Button>
          </div>
        )}
      </div>
    </footer>
  );
}
