import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Phone,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { JobInterest, JobInterestBestTime, JobInterestStatus } from '../../types/portal';
import { buildTelHref, buildWhatsAppChatHref } from '../../lib/phone';
import { toNepaliDigits } from '../../lib/interestHelpers';
import { TONE_AVATAR_CYCLE, ToneAvatar } from './ToneIcon';

interface EmployerInterestsSectionProps {
  interests: JobInterest[];
  busyId: string | null;
  lang?: 'np' | 'en';
  defaultExpanded?: boolean;
  onUpdateStatus: (interestId: string, status: JobInterestStatus) => void;
}

function formatBestTime(bestTime: JobInterestBestTime, lang: 'np' | 'en'): string {
  if (lang === 'en') {
    if (bestTime === 'morning') return 'Morning';
    if (bestTime === 'day') return 'Day';
    if (bestTime === 'evening') return 'Evening';
    return 'Anytime';
  }
  if (bestTime === 'morning') return 'बिहान';
  if (bestTime === 'day') return 'दिउँसो';
  if (bestTime === 'evening') return 'बेलुका';
  return 'कुनै पनि समय';
}

function formatAgo(iso?: string, lang: 'np' | 'en' = 'np'): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return lang === 'en' ? 'just now' : 'भर्खरै';
  if (diffMin < 60) {
    return lang === 'en' ? `${diffMin}m ago` : `${toNepaliDigits(diffMin)} मिनेट अघि`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === 'en' ? `${diffHr}h ago` : `${toNepaliDigits(diffHr)} घण्टा अघि`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return lang === 'en' ? `${diffDay}d ago` : `${toNepaliDigits(diffDay)} दिन अघि`;
}

export function EmployerInterestsSection({
  interests,
  busyId,
  lang = 'np',
  defaultExpanded = false,
  onUpdateStatus,
}: EmployerInterestsSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showHidden, setShowHidden] = useState(false);

  const visibleItems = interests.filter((i) => i.status !== 'not_suitable');
  const hiddenItems = interests.filter((i) => i.status === 'not_suitable');
  const newCount = visibleItems.filter((i) => i.status === 'new').length;

  const renderCard = (item: JobInterest, index: number) => {
    const telHref = buildTelHref(item.phone);
    const waHref = buildWhatsAppChatHref(item.phone);
    const isBusy = busyId === item.id;
    const avatarTone = TONE_AVATAR_CYCLE[index % TONE_AVATAR_CYCLE.length];

    const statusBadge =
      item.status === 'called'
        ? {
            label: lang === 'en' ? 'Called' : 'फोन गरियो',
            cls: 'tone-tile-green border border-[var(--tone-green-fg)]/25',
          }
        : item.status === 'not_suitable'
          ? {
              label: lang === 'en' ? 'Not suitable' : 'मिल्दैन',
              cls: 'bg-primary-soft border border-primary-line text-ink',
            }
          : {
              label: lang === 'en' ? 'New' : 'नयाँ',
              cls: 'tone-tile-amber border border-[var(--tone-amber-fg)]/25',
            };

    return (
      <div
        key={item.id}
        className="rounded-xl border border-primary-line bg-surface p-3 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <ToneAvatar name={item.name} tone={avatarTone} size="sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-ink truncate">
                  {item.name}
                </p>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                >
                  {statusBadge.label}
                </span>
              </div>
              <p className="text-xs text-muted mt-0.5">
                {item.district} · {formatBestTime(item.bestTime, lang)}
                {item.createdAt ? ` · ${formatAgo(item.createdAt, lang)}` : ''}
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-primary-text tabular-nums shrink-0 pt-0.5">
            {item.phone}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {telHref && (
            <a
              href={telHref}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-primary-dark hover:bg-primary text-white text-xs font-semibold transition-colors"
            >
              <Phone size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{lang === 'en' ? 'Call' : 'फोन गर्नुहोस्'}</span>
            </a>
          )}
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
            >
              <MessageCircle size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          )}
          {item.status !== 'called' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onUpdateStatus(item.id, 'called')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-text text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <UserCheck size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{lang === 'en' ? 'Called' : 'फोन गरियो'}</span>
            </button>
          )}
          {item.status !== 'not_suitable' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onUpdateStatus(item.id, 'not_suitable')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft text-muted text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <UserX size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{lang === 'en' ? 'Not suitable' : 'मिल्दैन'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="pt-2 border-t border-primary-line">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl bg-primary-soft hover:bg-primary-soft border border-primary-line px-3.5 py-2 text-left transition-colors"
      >
        <span className="flex items-center gap-2 text-sm font-bold text-primary-text">
          <Users size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>
            {lang === 'en'
              ? `Interested (${interests.length})`
              : `इच्छुक (${toNepaliDigits(interests.length)})`}
          </span>
          {newCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white">
              {lang === 'en'
                ? `${newCount} new`
                : `${toNepaliDigits(newCount)} नयाँ`}
            </span>
          )}
        </span>
        {expanded ? (
          <ChevronUp size={18} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown size={18} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="mt-2.5 space-y-2.5">
          {interests.length === 0 ? (
            <p className="text-xs text-muted px-1 py-1">
              {lang === 'en'
                ? 'No interested workers yet.'
                : 'अहिलेसम्म कोही इच्छुक छैन।'}
            </p>
          ) : (
            <>
              <p className="flex items-start gap-1.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-xs text-[#92400E] leading-[1.45]">
                <ShieldAlert size={15} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'en'
                    ? 'These numbers are not verified. Confirm the number when calling.'
                    : 'यी नम्बर प्रमाणित गरिएका छैनन्। फोन गर्दा नम्बर पक्का गर्नुहोस्।'}
                </span>
              </p>

              <div className="space-y-2">
                {visibleItems.map((item, idx) => renderCard(item, idx))}
              </div>

              {hiddenItems.length > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    aria-expanded={showHidden}
                    onClick={() => setShowHidden((v) => !v)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-primary-text"
                  >
                    <span>
                      {lang === 'en'
                        ? `Hidden (${hiddenItems.length})`
                        : `लुकाएको (${toNepaliDigits(hiddenItems.length)})`}
                    </span>
                    {showHidden ? (
                      <ChevronUp size={15} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={15} aria-hidden="true" />
                    )}
                  </button>
                  {showHidden && (
                    <div className="mt-2 space-y-2">
                      {hiddenItems.map((item, idx) => renderCard(item, idx))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
