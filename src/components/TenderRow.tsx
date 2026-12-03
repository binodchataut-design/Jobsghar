import { MapPin, Building2, ArrowRight } from 'lucide-react';
import type { Tender } from '../types/portal';
import { Link } from '../lib/router';
import { formatDualDate, isTenderClosingSoon, isTenderClosed } from '../lib/bsDate';

export function TenderRow({ tender, todayAd }: { tender: Tender; todayAd: string }) {
  const closingSoon = isTenderClosingSoon(tender.closingDate, todayAd);
  const closed = isTenderClosed(tender.closingDate, todayAd);
  const pub = formatDualDate(tender.publishedDate);
  const close = formatDualDate(tender.closingDate);

  return (
    <Link
      to={`/tenders/${tender.slug}`}
      className="group block bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECF7] shadow-[0_1px_4px_rgba(30,78,140,0.04)] hover:shadow-[0_6px_20px_rgba(30,78,140,0.09)] hover:border-[#2F73BF]/50 transition-all duration-200"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-2 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#5B6B7E]">
            <span>{tender.sector}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#2F73BF]" />
              {tender.location}
            </span>
            {tender.noticeNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Notice: {tender.noticeNumber}</span>
              </>
            )}
          </div>

          <h3 className="font-heading text-base sm:text-lg font-semibold text-[#1F2A37] group-hover:text-[#1E4E8C] transition-colors leading-snug">
            {tender.title}
          </h3>

          <p className="inline-flex items-center gap-1.5 text-sm text-[#2F73BF] font-medium">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{tender.organization}</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[#F0F4F9]">
          <div className="flex items-center gap-2">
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

          <div className="text-xs sm:text-right space-y-1 tabular-nums">
            <p className="text-[#5B6B7E]">
              Published: <span className="text-[#1F2A37] font-medium">{pub.ad}</span>
              {pub.bs ? <span className="text-[#5B6B7E]"> ({pub.bs})</span> : null}
            </p>
            <p className="text-[#5B6B7E]">
              Closing: <span className="text-[#1E4E8C] font-semibold">{close.ad}</span>
              {close.bs ? <span className="text-[#2F73BF] font-medium"> ({close.bs})</span> : null}
            </p>
          </div>

          <span className="hidden lg:inline-flex items-center gap-1 text-xs font-semibold text-[#1E4E8C] group-hover:translate-x-0.5 transition-transform">
            View notice <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
