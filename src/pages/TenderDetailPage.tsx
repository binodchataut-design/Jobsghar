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
} from 'lucide-react';
import type { Tender } from '../types/portal';
import { Link } from '../lib/router';
import { formatDualDate, isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';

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
  const [copied, setCopied] = useState(false);
  const tender = tenders.find((t) => t.slug === slug);

  if (!tender) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-10 text-center space-y-4">
          <h1 className="font-heading text-2xl font-bold text-[#1E4E8C]">Tender notice not found</h1>
          <p className="text-sm text-[#6B7A8C]">
            This procurement notice could not be found or is no longer available.
          </p>
          <Link
            to="/tenders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Browse all tenders
          </Link>
        </div>
      </div>
    );
  }

  const pub = formatDualDate(tender.publishedDate);
  const close = formatDualDate(tender.closingDate);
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
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6">
        <Link
          to="/tenders"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A90D9] hover:text-[#1E4E8C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Tenders
        </Link>
      </div>

      <article className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-6 sm:p-10 space-y-8">
        <header className="space-y-4 pb-6 border-b border-[#E2ECF7]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7A8C]">
              <span className="font-semibold text-[#4A90D9]">{tender.sector}</span>
              {tender.noticeNumber && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Notice No: {tender.noticeNumber}</span>
                </>
              )}
            </div>

            {closed ? (
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-600">
                Closed
              </span>
            ) : closingSoon ? (
              <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FEF3DC] text-[#9A5B00]">
                Closing soon
              </span>
            ) : null}
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C] leading-tight">
            {tender.title}
          </h1>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#1F2A37]">
            <span className="inline-flex items-center gap-2 font-medium">
              <Building2 className="w-4 h-4 text-[#4A90D9]" />
              {tender.organization}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#6B7A8C]">
              <MapPin className="w-4 h-4 text-[#4A90D9]" />
              {tender.location}, Nepal
            </span>
          </div>

          {/* AD & BS Dates Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-2xl bg-[#F8FBFF] border border-[#E2ECF7] p-4 space-y-1 tabular-nums">
              <p className="text-xs font-medium text-[#6B7A8C] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#4A90D9]" />
                Published Date
              </p>
              <p className="text-sm font-semibold text-[#1F2A37]">{pub.ad}</p>
              {pub.bs && (
                <p className="text-xs text-[#4A90D9]">
                  {pub.bs} <span className="font-nepali text-[#6B7A8C]">({pub.bsNe})</span>
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-[#EAF3FC] border border-[#D4E6FA] p-4 space-y-1 tabular-nums">
              <p className="text-xs font-medium text-[#1E4E8C] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#1E4E8C]" />
                Closing Date
              </p>
              <p className="text-sm font-bold text-[#1E4E8C]">{close.ad}</p>
              {close.bs && (
                <p className="text-xs font-medium text-[#1E4E8C]/85">
                  {close.bs} <span className="font-nepali">({close.bsNe})</span>
                </p>
              )}
            </div>
          </div>

          {tender.estimatedBudget && (
            <p className="text-sm text-[#6B7A8C] tabular-nums">
              Estimated Contract Value:{' '}
              <span className="font-semibold text-[#1F2A37]">{tender.estimatedBudget}</span>
            </p>
          )}
        </header>

        <section className="space-y-3">
          <h2 className="font-heading text-xl font-semibold text-[#1F2A37]">Notice Summary</h2>
          <p className="text-base text-[#1F2A37]/90 leading-relaxed whitespace-pre-line">
            {tender.description}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-heading text-xl font-semibold text-[#1F2A37]">
            Key Eligibility &amp; Requirements
          </h2>
          <ul className="space-y-2.5 list-disc pl-5 text-base text-[#1F2A37]/90 leading-relaxed">
            {tender.eligibility.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="bg-[#EAF3FC] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading text-lg font-semibold text-[#1E4E8C]">
              Official Procurement Notice
            </h2>
            <p className="text-sm text-[#1F2A37]/80">
              Review full bid documents, BOQ, and submission instructions on the official portal.
            </p>
          </div>
          <a
            href={tender.noticeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <span>View Original Notice</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </section>

        <footer className="pt-4 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[#6B7A8C]">
            <Share2 className="w-4 h-4 text-[#4A90D9]" />
            <span>Share this notice</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8F8EE] hover:bg-[#D5F2DF] text-[#146C3B] text-xs font-semibold transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-xs font-semibold transition-colors"
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1F2A37] text-xs font-semibold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link copied' : 'Copy link'}</span>
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
}
