import { useMemo, useState } from 'react';
import {
  Briefcase,
  HandHeart,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { ToneIcon } from './ToneIcon';
import { Icon } from '../ui/icon';
import { Button, buttonVariants } from '../ui/button';
import { NEPAL_DISTRICTS, formatJobLocation, type Job } from '../../types/portal';
import { daysBetweenAd, isJobNew } from '../../lib/bsDate';
import {
  OTHER_DISTRICT_SLUG,
  getOpenKaamJobs,
  resolveKaamDistrict,
  resolveKaamJobWorkTypeKey,
} from '../../lib/kaamBrowse';
import { KAAM_WORK_TYPES, type KaamWorkTypeKey } from '../../lib/kaamWorkTypes';
import { districtToSlug } from '../../lib/landingData';
import {
  doesJobAcceptInterest,
  extractSkilledFieldPlace,
  formatSkilledFieldPay,
  hasSkilledFieldWhatsApp,
  isKaamCallEnabled,
  compareSkilledFieldJobs,
} from '../../lib/skilledField';
import { Link } from '../../lib/router';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  type SiteLanguage,
} from '../../lib/i18n';

const FILTER_WORK_TYPES = KAAM_WORK_TYPES.slice(0, 8);
const PAGE_BATCH = 12;

export function KaamCompactJobCard({
  job,
  todayAd,
  lang,
}: {
  job: Job;
  todayAd: string;
  lang: SiteLanguage;
}) {
  const seekerHub = SITE_COPY[lang].kaam.seekerHub;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const isFresh = isJobNew(job.publishedAt, job.deadline, todayAd, job.createdAt);
  const showDaysLeft = !job.deadlineAuto && daysLeft >= 0 && daysLeft <= 3;

  const rawLocation = formatJobLocation(job.location);
  const placeLabel =
    extractSkilledFieldPlace(job, lang) ||
    (rawLocation ? translateLocation(rawLocation, lang) : '');
  const payLabel = formatSkilledFieldPay(job, lang);

  const callEnabled = isKaamCallEnabled(job);
  const whatsappEnabled = hasSkilledFieldWhatsApp(job);
  const interestEnabled = doesJobAcceptInterest(job);

  return (
    <Link
      to={`/jobs/${job.slug}`}
      className="group block rounded-2xl border border-primary-line bg-surface hover:border-primary/60 p-4 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className={`font-heading text-base sm:text-[17px] font-bold text-navy group-hover:text-primary transition-colors break-words min-w-0 flex-1 ${neTextClass}`}>
            {job.title}
          </h3>

          {(isFresh || showDaysLeft) && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {isFresh && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary-soft text-navy border border-primary-line whitespace-nowrap">
                  {seekerHub.newChip}
                </span>
              )}
              {showDaysLeft && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/50 whitespace-nowrap tabular-nums">
                  {seekerHub.daysLeftChip(formatStatNumber(daysLeft, lang))}
                </span>
              )}
            </div>
          )}
        </div>

        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted ${neTextClass}`}>
          {job.company && (
            <span className="inline-flex items-center gap-1 font-medium text-ink min-w-0">
              <span className="truncate max-w-[200px] sm:max-w-[280px]">{job.company}</span>
              {job.panVerified === true && (
                <span aria-label="PAN" className="inline-flex items-center shrink-0">
                  <Icon icon={ShieldCheck} size="sm" tone="green" />
                </span>
              )}
            </span>
          )}
          {placeLabel && (
            <span className="inline-flex items-center gap-1 text-muted min-w-0">
              <Icon icon={MapPin} size="sm" tone="cyan" />
              <span className="truncate">{placeLabel}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-primary-line/70">
          <span className={`text-sm sm:text-base font-extrabold text-navy tabular-nums ${neTextClass}`}>
            {payLabel}
          </span>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {callEnabled && (
              <span
                aria-label="Call"
                title="Call"
                className={buttonVariants({
                  variant: 'toneSoft',
                  tone: 'blue',
                  size: 'sm',
                  className: 'px-2.5 pointer-events-none',
                })}
              >
                <Icon icon={Phone} size="md" />
              </span>
            )}
            {whatsappEnabled && (
              <span
                aria-label="WhatsApp"
                title="WhatsApp"
                className={buttonVariants({
                  variant: 'toneSoft',
                  tone: 'green',
                  size: 'sm',
                  className: 'px-2.5 pointer-events-none',
                })}
              >
                <Icon icon={MessageCircle} size="md" />
              </span>
            )}
            {interestEnabled && (
              <span
                className={buttonVariants({
                  variant: 'toneSoft',
                  tone: 'rose',
                  size: 'sm',
                  className: `px-2.5 pointer-events-none ${neTextClass}`,
                })}
              >
                <Icon icon={HandHeart} size="md" />
                <span>{seekerHub.interestBadge}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function KaamJobsListSection({
  jobs,
  todayAd,
  lang,
}: {
  jobs: Job[];
  todayAd: string;
  lang: SiteLanguage;
}) {
  const seekerHub = SITE_COPY[lang].kaam.seekerHub;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';

  const [selectedWorkType, setSelectedWorkType] = useState<'all' | KaamWorkTypeKey>('all');
  const [selectedDistrictSlug, setSelectedDistrictSlug] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_BATCH);

  const openKaamJobs = useMemo(
    () => getOpenKaamJobs(jobs, todayAd).sort(compareSkilledFieldJobs),
    [jobs, todayAd]
  );

  const hasOtherDistrict = useMemo(
    () => openKaamJobs.some((j) => resolveKaamDistrict(j.location).isOther),
    [openKaamJobs]
  );

  const filteredJobs = useMemo(() => {
    return openKaamJobs.filter((job) => {
      if (selectedWorkType !== 'all' && resolveKaamJobWorkTypeKey(job) !== selectedWorkType) {
        return false;
      }
      if (
        selectedDistrictSlug &&
        resolveKaamDistrict(job.location).districtSlug !== selectedDistrictSlug
      ) {
        return false;
      }
      return true;
    });
  }, [openKaamJobs, selectedWorkType, selectedDistrictSlug]);

  const visibleJobs = filteredJobs.slice(0, visibleCount);
  const hasMore = filteredJobs.length > visibleCount;
  const isFiltered = selectedWorkType !== 'all' || selectedDistrictSlug !== '';

  const handleSelectWorkType = (next: 'all' | KaamWorkTypeKey) => {
    setSelectedWorkType(next);
    setVisibleCount(PAGE_BATCH);
  };

  const handleSelectDistrict = (slug: string) => {
    setSelectedDistrictSlug(slug);
    setVisibleCount(PAGE_BATCH);
  };

  return (
    <section id="all-kaam-jobs" className="scroll-mt-24 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ToneIcon tone="blue" look="glass" size="sm" icon={Briefcase} />
          <h2 className={`text-lg sm:text-xl font-bold text-navy ${neTextClass}`}>
            {seekerHub.jobsHeading}
            {filteredJobs.length > 0 && (
              <span className="ml-2 text-sm font-semibold text-muted tabular-nums">
                ({formatStatNumber(filteredJobs.length, lang)})
              </span>
            )}
          </h2>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <select
            aria-label={seekerHub.districtFilterAria}
            value={selectedDistrictSlug}
            onChange={(e) => handleSelectDistrict(e.target.value)}
            className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface text-sm font-medium text-ink focus:border-primary focus:outline-none"
          >
            <option value="">{seekerHub.allDistrictsOption}</option>
            {NEPAL_DISTRICTS.map((district) => {
              const slug = districtToSlug(district);
              return (
                <option key={slug} value={slug}>
                  {translateLocation(district, lang)}
                </option>
              );
            })}
            {hasOtherDistrict && (
              <option value={OTHER_DISTRICT_SLUG}>
                {SITE_COPY[lang].kaam.browse.otherDistrictName}
              </option>
            )}
          </select>
        </div>
      </div>

      {/* 8 work-type filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible">
        <button
          type="button"
          onClick={() => handleSelectWorkType('all')}
          className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
            selectedWorkType === 'all'
              ? 'bg-primary border-primary text-on-primary'
              : 'bg-surface border-primary-line text-ink hover:bg-primary-soft'
          } ${neTextClass}`}
        >
          {seekerHub.allWorkChip}
        </button>

        {FILTER_WORK_TYPES.map((wt) => {
          const active = selectedWorkType === wt.key;
          return (
            <button
              key={wt.key}
              type="button"
              onClick={() => handleSelectWorkType(wt.key)}
              className={`shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                active
                  ? 'bg-primary border-primary text-on-primary'
                  : 'bg-surface border-primary-line text-ink hover:bg-primary-soft'
              } ${neTextClass}`}
            >
              {wt.ne}
            </button>
          );
        })}
      </div>

      {visibleJobs.length === 0 ? (
        <div className="rounded-2xl border border-primary-line bg-surface p-6 text-center space-y-3">
          <p className={`text-sm sm:text-base font-semibold text-navy ${neTextClass}`}>
            {isFiltered ? seekerHub.emptyFiltered : seekerHub.emptyAll}
          </p>
          {isFiltered ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => {
                setSelectedWorkType('all');
                setSelectedDistrictSlug('');
                setVisibleCount(PAGE_BATCH);
              }}
              className={`mx-auto w-full sm:w-auto ${neTextClass}`}
            >
              {seekerHub.resetFiltersBtn}
            </Button>
          ) : (
            <Link
              to="/kaam/post"
              className={buttonVariants({
                variant: 'secondary',
                size: 'lg',
                className: `w-full sm:w-auto ${neTextClass}`,
              })}
            >
              {seekerHub.postFirstJobBtn}
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleJobs.map((job) => (
              <KaamCompactJobCard
                key={job.id}
                job={job}
                todayAd={todayAd}
                lang={lang}
              />
            ))}
          </div>

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={() => setVisibleCount((c) => c + PAGE_BATCH)}
                className={`w-full sm:w-auto ${neTextClass}`}
              >
                {seekerHub.loadMoreBtn}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
