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
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderSectorIcon } from '../lib/domainIcons';
import { FormattedText } from '../lib/richText';
import { LazyIllustration } from '../components/LazyIllustration';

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
          <h1 className="section-title text-[#1E4E8C]">{copy.notFoundTitle}</h1>
          <p className="muted-text">{copy.notFoundBody}</p>
          <Link to="/tenders" className="btn-primary">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />{' '}
            {copy.browseAllTenders}
          </Link>
        </div>
      </div>
    );
  }

  const pub = formatLocalizedDualDate(tender.publishedDate, lang);
  const close = formatLocalizedDualDate(tender.closingDate, lang);
  const closingSoon = isTenderClosingSoon(tender.closingDate, todayAd);
  const closed = isTenderClosed(tender.closingDate, todayAd);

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
            className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#2F73BF] hover:text-[#1E4E8C] transition-colors"
          >
            <ArrowLeft
              className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="link-underline">{copy.backToTenders}</span>
          </Link>
        </div>

        <article className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-6 sm:p-10 space-y-8">
          <header className="space-y-4 pb-6 border-b border-[#E2ECF7]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7E]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#2F73BF]">
                  <TenderSectorIcon sector={tender.sector} size={16} />
                  <span>{translateTenderSector(tender.sector, lang)}</span>
                </span>
                {tender.noticeNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {copy.noticeNoPrefix} {tender.noticeNumber}
                    </span>
                  </>
                )}
              </div>

              {closed ? (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700">
                  {copy.closed}
                </span>
              ) : closingSoon ? (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF3DC] text-[#9A5B00]">
                  {copy.closingSoon}
                </span>
              ) : null}
            </div>

            <h1 className="page-title text-2xl sm:text-3xl">{tender.title}</h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#1F2A37]">
              <span className="inline-flex items-center gap-2 font-medium">
                <Building2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                {tender.organization}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#5B6B7E]">
                <MapPin className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                {translateLocation(tender.location, lang)}, {common.nepal}
              </span>
            </div>

            {/* AD & BS Dates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl bg-[#F8FBFF] border border-[#E2ECF7] p-4 space-y-1 tabular-nums">
                <p className="text-xs font-medium text-[#5B6B7E] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                  {copy.publishedDate}
                </p>
                <p className="text-sm font-semibold text-[#1F2A37]">{pub.primary}</p>
                {pub.secondary && <p className="text-xs text-[#2F73BF]">({pub.secondary})</p>}
              </div>

              <div className="rounded-2xl bg-[#EAF3FC] border border-[#D3E4F6] p-4 space-y-1 tabular-nums">
                <p className="text-xs font-medium text-[#1E4E8C] flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#1E4E8C]" strokeWidth={1.75} aria-hidden="true" />
                  {copy.closingDate}
                </p>
                <p className="text-sm font-bold text-[#1E4E8C]">{close.primary}</p>
                {close.secondary && (
                  <p className="text-xs font-medium text-[#1E4E8C]/85">({close.secondary})</p>
                )}
              </div>
            </div>

            {tender.estimatedBudget && (
              <p className="text-sm text-[#5B6B7E] tabular-nums">
                {copy.estimatedValue}{' '}
                <span className="font-semibold text-[#1F2A37]">{tender.estimatedBudget}</span>
              </p>
            )}
          </header>

          <section className="space-y-3.5">
            <h2 className="flex items-center gap-2.5 font-heading text-xl font-semibold text-[#1F2A37]">
              <span className="w-9 h-9 rounded-xl bg-[#EAF3FC] text-[#2F73BF] inline-flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>{copy.summaryHeading}</span>
            </h2>
            <FormattedText text={tender.description} />
          </section>

          <section className="space-y-3.5">
            <h2 className="flex items-center gap-2.5 font-heading text-xl font-semibold text-[#1F2A37]">
              <span className="w-9 h-9 rounded-xl bg-[#EAF3FC] text-[#2F73BF] inline-flex items-center justify-center shrink-0">
                <ListChecks className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>{copy.eligibilityHeading}</span>
            </h2>
            <ul className="space-y-2.5 list-disc pl-5 text-base text-[#1F2A37]/90 leading-relaxed">
              {tender.eligibility.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="bg-[#EAF3FC] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="card-title text-[#1E4E8C]">{copy.officialNoticeHeading}</h2>
              <p className="text-sm text-[#1F2A37]/80">{copy.officialNoticeBody}</p>
            </div>
            <a
              href={tender.noticeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary bg-[#1E4E8C] hover:bg-[#2F73BF] shrink-0"
            >
              <span>{copy.viewOriginalNotice}</span>
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </section>

          <footer className="pt-4 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#5B6B7E]">
              <Share2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.shareThisNotice}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.98] text-emerald-700 text-xs font-semibold transition-all"
              >
                {common.whatsapp}
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all"
              >
                {common.facebook}
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? common.linkCopied : common.copyLink}</span>
              </button>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
