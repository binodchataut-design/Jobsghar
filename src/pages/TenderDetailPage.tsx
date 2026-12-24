import { useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Building2,
  Calendar,
  ExternalLink,
  Share2,
  Check,
  Copy,
  FileText,
  ListChecks,
} from 'lucide-react';
import type { Tender } from '../types/portal';
import { Link } from '../lib/router';
import { isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  getNepaliLangAttr,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderSectorIcon } from '../lib/domainIcons';
import { FormattedText } from '../lib/richText';
import { LazyIllustration } from '../components/LazyIllustration';
import { IconPod } from '../components/ui/icon-pod';
import { Icon } from '../components/ui/icon';
import { ICON_TONE_META } from '../lib/iconTones';
import { Button, buttonVariants } from '../components/ui/button';

export function TenderDetailPage({
  slug,
  tenders,
  todayAd,
  origin,
}: {
  slug: string;
  tenders: Tender[];
  todayAd: string;
  origin: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].tenderDetail;
  const common = SITE_COPY[lang].common;

  const [copied, setCopied] = useState(false);
  const tender = tenders.find((t) => t.slug === slug);

  if (!tender) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="ui-card p-10 text-center space-y-4">
          <LazyIllustration name="notFound" eager />
          <h1 className="section-title text-primary-text">{copy.notFoundTitle}</h1>
          <p className="muted-text">{copy.notFoundBody}</p>
          <Link to="/tenders" className={buttonVariants({ variant: 'primary' })}>
            <Icon icon={ArrowLeft} size="sm" />
            <span>{copy.browseAllTenders}</span>
          </Link>
        </div>
      </div>
    );
  }

  const pub = formatLocalizedDualDate(tender.publishedDate, lang);
  const close = formatLocalizedDualDate(tender.closingDate, lang);
  const closingSoon = isTenderClosingSoon(tender.closingDate, todayAd);
  const closed = isTenderClosed(tender.closingDate, todayAd);
  const hasApplyUrl = Boolean(tender.applyUrl && /^(https?:\/\/|mailto:)/i.test(tender.applyUrl));

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/tenders/${tender.slug}`;
  const shareText = `${tender.title} – ${tender.organization} on JobsGhar`;

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="page-container py-10">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Link
            to="/tenders"
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-text transition-colors"
          >
            <Icon
              icon={ArrowLeft}
              size="sm"
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            />
            <span className="link-underline">{copy.backToTenders}</span>
          </Link>
        </div>

        <article className="ui-card shadow-[0_4px_20px_rgba(0,1,94,0.06)] p-6 sm:p-10 space-y-8">
          <header className="space-y-4 pb-6 border-b border-primary-line">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <TenderSectorIcon sector={tender.sector} size={16} />
                  <span>{translateTenderSector(tender.sector, lang)}</span>
                </span>
                {tender.noticeSubtype && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="px-2 py-0.5 rounded bg-primary-soft text-primary-text text-xs font-bold uppercase">
                      {tender.noticeSubtype}
                    </span>
                  </>
                )}
                {tender.noticeNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums break-all">
                      {copy.noticeNoPrefix} {tender.noticeNumber}
                    </span>
                  </>
                )}
              </div>

              {closed ? (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-coral-bg)] text-[var(--tone-coral-fg)]">
                  {copy.closed}
                </span>
              ) : closingSoon ? (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                  {copy.closingSoon}
                </span>
              ) : null}
            </div>

            <h1 lang={getNepaliLangAttr(tender.title, lang)} className="page-title text-2xl sm:text-3xl">
              {tender.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink">
              <span lang={getNepaliLangAttr(tender.organization, lang)} className="inline-flex items-center gap-2 font-medium">
                <Icon icon={Building2} size="sm" tone="blue" />
                {tender.organization}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted">
                <Icon icon={MapPin} size="sm" tone="cyan" />
                {translateLocation(tender.location, lang)}, {common.nepal}
              </span>
            </div>

            {/* AD & BS Dates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl bg-primary-soft border border-primary-line p-4 space-y-1 tabular-nums">
                <p className="text-xs font-medium text-muted flex items-center gap-1.5">
                  <Icon icon={Calendar} size="sm" tone="blue" />
                  {copy.publishedDate}
                </p>
                <p className="text-sm font-semibold text-ink">{pub.primary}</p>
                {pub.secondary && <p className="text-xs text-muted">({pub.secondary})</p>}
              </div>

              <div className="rounded-2xl bg-primary-soft border border-primary-line p-4 space-y-1 tabular-nums">
                <p className="text-xs font-medium text-muted flex items-center gap-1.5">
                  <Icon icon={Calendar} size="sm" tone="amber" />
                  {copy.closingDate}
                </p>
                <p className="text-sm font-bold text-ink">{close.primary}</p>
                {close.secondary && (
                  <p className="text-xs font-medium text-muted">({close.secondary})</p>
                )}
              </div>
            </div>

            {tender.estimatedBudget && (
              <p className="text-sm text-muted tabular-nums">
                {copy.estimatedValue}{' '}
                <span className="font-semibold text-ink">{tender.estimatedBudget}</span>
              </p>
            )}
          </header>

          <section className="space-y-3.5">
            <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-ink">
              <IconPod
                size="md"
                tone={ICON_TONE_META.description.tone}
                look={ICON_TONE_META.description.look}
                duotone={ICON_TONE_META.description.duotone}
                icon={FileText}
              />
              <span>{copy.summaryHeading}</span>
            </h2>
            <FormattedText text={tender.description} />
          </section>

          <section className="space-y-3.5">
            <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-ink">
              <IconPod
                size="md"
                tone={ICON_TONE_META.requirements.tone}
                look={ICON_TONE_META.requirements.look}
                duotone={ICON_TONE_META.requirements.duotone}
                icon={ListChecks}
              />
              <span>{copy.eligibilityHeading}</span>
            </h2>
            <ul className="space-y-2.5 list-disc pl-5 text-base text-ink/90 leading-relaxed">
              {tender.eligibility.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>

          {tender.documentLinks && tender.documentLinks.length > 0 && (
            <section className="rounded-2xl border border-primary-line bg-primary-soft p-5 space-y-2.5">
              <h2 className="card-title text-primary-text">{common.documentsHeading}</h2>
              <ul className="space-y-2">
                {tender.documentLinks
                  .filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url))
                  .map((docItem, idx) => (
                    <li key={idx} className="min-w-0">
                      <a
                        href={docItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-2 text-sm font-medium text-primary hover:text-primary-text underline underline-offset-2 break-all"
                      >
                        <Icon icon={ExternalLink} size="sm" className="mt-0.5" />
                        <span>
                          {docItem.label || docItem.url}
                          {docItem.doc_type && docItem.doc_type !== 'other'
                            ? ` (${docItem.doc_type.toUpperCase()})`
                            : ''}
                        </span>
                      </a>
                    </li>
                  ))}
              </ul>
            </section>
          )}

          <section className="bg-primary-soft rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="card-title text-primary-text">{copy.officialNoticeHeading}</h2>
              <p className="text-sm text-ink/80">{copy.officialNoticeBody}</p>
              {tender.accessNote && (
                <p className="text-xs font-medium text-[var(--tone-amber-fg)]">{tender.accessNote}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              {hasApplyUrl && (
                <a
                  href={tender.applyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'finish', className: 'shrink-0' })}
                >
                  <span>Apply / Submit Bid</span>
                  <Icon icon={ExternalLink} size="sm" />
                </a>
              )}
              {/^https?:\/\//i.test(tender.noticeUrl) && (
                <a
                  href={tender.noticeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: hasApplyUrl ? 'secondary' : 'finish',
                    className: 'shrink-0',
                  })}
                >
                  <span>{copy.viewOriginalNotice}</span>
                  <Icon icon={ExternalLink} size="sm" />
                </a>
              )}
            </div>
          </section>

          <footer className="pt-4 border-t border-primary-line flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-medium text-muted">
              <Icon icon={Share2} size="sm" tone="cyan" />
              <span>{copy.shareThisNotice}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({
                  variant: 'toneSoft',
                  tone: 'green',
                  size: 'compact',
                })}
              >
                {common.whatsapp}
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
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
                onClick={handleCopy}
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
          </footer>
        </article>
      </div>
    </div>
  );
}
