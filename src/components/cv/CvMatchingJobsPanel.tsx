import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  MapPin,
  X,
} from 'lucide-react';
import type { MatchBand, RankedJobMatch } from '../../lib/jobMatch';
import { formatJobLocation } from '../../types/portal';
import { Link } from '../../lib/router';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../../lib/i18n';
import { trackResumeMatchPanelOpened } from '../../lib/analytics';
import { ICON_TONE_META } from '../../lib/iconTones';
import { IconPod } from '../ui/icon-pod';

const MATCH_SEEN_SESSION_KEY = 'jobsghar_cv_match_seen_v1';

function getBandStyle(band: MatchBand): string {
  if (band === 'strong') {
    return 'bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--tone-green-fg)]/25';
  }
  if (band === 'good') {
    return 'bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--tone-blue-fg)]/25';
  }
  return 'bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--tone-amber-fg)]/25';
}

function getBandLabel(
  band: MatchBand,
  copy: { bandStrong: string; bandGood: string; bandPartial: string }
): string {
  if (band === 'strong') return copy.bandStrong;
  if (band === 'good') return copy.bandGood;
  return copy.bandPartial;
}

function MatchedJobRow({
  item,
  onNavigate,
}: {
  item: RankedJobMatch;
  onNavigate?: () => void;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;
  const { job, match } = item;
  const chips = match.matched.slice(0, 3);

  return (
    <div className="rounded-xl border border-primary-line bg-primary-soft/70 hover:border-[#2F73BF]/50 p-3 space-y-2 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-heading text-xs sm:text-sm font-bold text-ink leading-[1.4] break-words">
            {job.title}
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#5B6B7E] leading-[1.45]">
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{job.company}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{formatJobLocation(job.location)}</span>
            </span>
            {job.deadline && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {copy.deadlinePrefix}: {job.deadline}
                </span>
              </span>
            )}
          </div>
        </div>

        <Link
          to={`/jobs/${job.slug}`}
          onClick={onNavigate}
          className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-primary-line hover:border-[#2F73BF] hover:bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{copy.viewJob}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold leading-[1.4] ${getBandStyle(
            match.band
          )}`}
        >
          {getBandLabel(match.band, copy)}
        </span>
        {match.limited && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-primary-line bg-surface text-[11px] font-medium text-[#5B6B7E] leading-[1.4]">
            <Info className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{copy.limitedDetailChip}</span>
          </span>
        )}
        {chips.map((kw) => (
          <span
            key={kw}
            className="inline-flex items-center px-2 py-0.5 rounded-md bg-surface border border-primary-line text-[11px] font-medium text-ink leading-[1.4]"
          >
            {kw}
          </span>
        ))}
      </div>
    </div>
  );
}

export function CvMatchingJobsCard({
  matches,
  isReady,
  onOpenAll,
  topN = 5,
}: {
  matches: RankedJobMatch[];
  isReady: boolean;
  onOpenAll: () => void;
  topN?: number;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;
  const [expanded, setExpanded] = useState(false);

  // Open on first view in session if ready, then default collapsed on subsequent views
  useEffect(() => {
    if (typeof window === 'undefined' || !isReady) return;
    try {
      const seen = window.sessionStorage.getItem(MATCH_SEEN_SESSION_KEY);
      if (!seen && matches.length > 0) {
        setExpanded(true);
        window.sessionStorage.setItem(MATCH_SEEN_SESSION_KEY, '1');
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [isReady, matches.length]);

  const top5 = matches.slice(0, Math.min(10, Math.max(3, topN)));
  const countStr = formatStatNumber(matches.length, lang);

  const toggleExpanded = () => {
    setExpanded((prev) => {
      const next = !prev;
      if (next) {
        trackResumeMatchPanelOpened('card');
      }
      return next;
    });
  };

  return (
    <section
      aria-label={copy.cardTitle}
      className="bg-surface rounded-2xl border border-primary-line overflow-hidden print:hidden"
    >
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={expanded}
        className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-primary-soft cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F73BF] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <IconPod
            size="sm"
            look="glass"
            tone={ICON_TONE_META.jobs.tone}
            duotone={ICON_TONE_META.jobs.duotone}
            icon={Briefcase}
          />
          <div className="min-w-0">
            <h2 className="font-heading text-xs sm:text-sm font-bold text-ink leading-[1.4]">
              {copy.cardTitle}
            </h2>
            <p className="text-[11px] text-[#5B6B7E] leading-[1.4]">
              {isReady ? copy.cardSubtitle(countStr) : copy.emptyHint}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#1E4E8C] shrink-0">
          {expanded ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-1 border-t border-[#EEF4FB] space-y-3">
          {!isReady ? (
            <p className="text-xs text-[#5B6B7E] py-2 leading-[1.5]">{copy.emptyHint}</p>
          ) : top5.length === 0 ? (
            <div className="py-2 space-y-2">
              <p className="text-xs text-[#5B6B7E] leading-[1.5]">{copy.noMatchesYet}</p>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold transition-colors"
              >
                <span>{copy.browseAllJobs}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {top5.map((item) => (
                  <MatchedJobRow key={item.job.id} item={item} />
                ))}
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    trackResumeMatchPanelOpened('modal');
                    onOpenAll();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <span>{copy.seeAll}</span>
                </button>
              </div>
            </>
          )}

          <p className="text-[11px] text-[#5B6B7E] leading-[1.45]">{copy.guideNote}</p>
        </div>
      )}
    </section>
  );
}

export function CvAllMatchingJobsModal({
  open,
  matches,
  isReady,
  onClose,
}: {
  open: boolean;
  matches: RankedJobMatch[];
  isReady: boolean;
  onClose: () => void;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const top20 = matches.slice(0, 20);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={copy.allMatchesTitle}
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        className="w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-surface shadow-[0_18px_48px_rgba(15,23,42,0.28)] cv-sheet-slide-up overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#EEF4FB] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconPod
              size="sm"
              look="soft"
              tone={ICON_TONE_META.jobs.tone}
              icon={Briefcase}
            />
            <h2 className="font-heading text-sm sm:text-base font-bold text-ink truncate">
              {copy.allMatchesTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-[#5B6B7E] hover:bg-[#EAF3FC] hover:text-[#1E4E8C] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {!isReady ? (
            <p className="text-sm text-[#5B6B7E] py-4 leading-[1.5]">{copy.emptyHint}</p>
          ) : top20.length === 0 ? (
            <div className="py-4 space-y-3">
              <p className="text-sm text-[#5B6B7E] leading-[1.5]">{copy.noMatchesYet}</p>
              <Link
                to="/jobs"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] text-white text-xs font-semibold"
              >
                <span>{copy.browseAllJobs}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            top20.map((item) => (
              <MatchedJobRow key={item.job.id} item={item} onNavigate={onClose} />
            ))
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#EEF4FB] bg-primary-soft flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] text-[#5B6B7E] leading-[1.45]">{copy.guideNote}</p>
          <Link
            to="/jobs"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-surface border border-primary-line hover:border-[#2F73BF] text-[#1E4E8C] text-xs font-semibold shrink-0"
          >
            <span>{copy.browseAllJobs}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function CvPostDownloadMatchModal({
  open,
  matches,
  onClose,
  onSeeAll,
  topN = 5,
}: {
  open: boolean;
  matches: RankedJobMatch[];
  onClose: () => void;
  onSeeAll: () => void;
  topN?: number;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    trackResumeMatchPanelOpened('post_download');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const top5 = matches.slice(0, Math.min(10, Math.max(3, topN)));
  const countStr = formatStatNumber(matches.length, lang);

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-[#0F172A]/50 p-0 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          matches.length > 0 ? copy.postDownloadTitle(countStr) : copy.postDownloadTitleZero
        }
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        className="w-full sm:max-w-xl max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-surface shadow-[0_18px_48px_rgba(15,23,42,0.28)] cv-sheet-slide-up overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-[#EEF4FB] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <IconPod
              size="sm"
              look="soft"
              tone={ICON_TONE_META.verified.tone}
              icon={CheckCircle2}
            />
            <h2 className="font-heading text-sm sm:text-base font-bold text-ink leading-[1.4]">
              {matches.length > 0
                ? copy.postDownloadTitle(countStr)
                : copy.postDownloadTitleZero}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-[#5B6B7E] hover:bg-[#EAF3FC] hover:text-[#1E4E8C] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {top5.length === 0 ? (
            <div className="py-3 space-y-3 text-center">
              <p className="text-sm text-[#5B6B7E] leading-[1.5]">{copy.postDownloadEmpty}</p>
              <Link
                to="/jobs"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-5 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold transition-colors"
              >
                <span>{copy.browseAllJobs}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            top5.map((item) => (
              <MatchedJobRow key={item.job.id} item={item} onNavigate={onClose} />
            ))
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#EEF4FB] bg-primary-soft space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {top5.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSeeAll();
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <span>{copy.seeAll}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-surface border border-primary-line hover:bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold cursor-pointer ml-auto transition-colors"
            >
              {copy.closeBtn}
            </button>
          </div>
          <p className="text-[11px] text-[#5B6B7E] leading-[1.45]">{copy.guideNote}</p>
        </div>
      </div>
    </div>
  );
}
