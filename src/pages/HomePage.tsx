import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  ArrowRight,
  Briefcase,
  Building2,
  FileText,
  Globe,
  CheckCircle2,
  Landmark,
  LayoutGrid,
  ShieldCheck,
  Calendar,
  Phone,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type {
  BlogPost,
  FacetCounts,
  HomeSectionKey,
  Job,
  SiteSettings,
  Tender,
} from '../types/portal';
import { NEPAL_DISTRICTS, TENDER_SECTORS } from '../types/portal';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { IconPod } from '../components/ui/icon-pod';
import { Icon } from '../components/ui/icon';
import { buttonVariants } from '../components/ui/button';
import { getTenderSectorBadgeTone } from '../components/IconBadge';
import { resolvePodTone, type IconTone } from '../lib/iconTones';
import {
  adToBs,
  getTodayNepalAd,
  getWeekdayIndex,
  isJobExpired,
  isTenderClosed,
  toNepaliDigits,
} from '../lib/bsDate';
import { tenderSectorToSlug } from '../lib/landingData';
import { groupHomeJobs } from '../lib/jobsView';
import { isSkilledFieldJob, isSkilledFieldUrgent } from '../lib/skilledField';
import {
  getCategoryStats,
  getOpenKaamJobs,
  resolveKaamJobWorkTypeKey,
} from '../lib/kaamBrowse';
import type { KaamWorkTypeKey, StandardKaamWorkTypeKey } from '../lib/kaamWorkTypes';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  getNepaliLangAttr,
  translateBlogCategory,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { TenderSectorIcon } from '../lib/domainIcons';
import { HomeJobCard } from '../components/HomeJobCard';
import { KaamCategoryTile } from '../components/KaamCategoryTile';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';
import {
  SECTION_H2_CLASS,
  SECTION_SUBTITLE_CLASS,
  SECTION_VIEW_ALL_CLASS,
  SectionHeading,
} from '../components/SectionHeading';
import { EmptyState } from '../components/EmptyState';
import {
  CountUpNumber,
  RevealGridItem,
  RevealSection,
} from '../components/MotionPrimitives';
import { HeroScene } from '../components/HeroScene';
import { DhakaPatternOverlay } from '../components/DhakaPattern';
import { ModernResumePreviewCard } from '../components/ModernResumePreviewCard';
import { EmployerPreviewCard } from '../components/EmployerPreviewCard';

function getWhyCardMeta(id: string): { icon: LucideIcon; tone: IconTone } {
  if (id === 'free-everyone') return { icon: ShieldCheck, tone: 'rose' };
  if (id === 'no-login') return { icon: Search, tone: 'blue' };
  if (id === 'free-cv') return { icon: FileText, tone: 'violet' };
  return { icon: Briefcase, tone: 'blue' };
}

function HomeSectionHeading({
  title,
  subtitle,
  icon,
  tone = 'blue',
  duotone = true,
  viewAllTo,
  viewAllLabel,
  className = 'mb-5',
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: IconTone;
  duotone?: boolean;
  viewAllTo?: string;
  viewAllLabel?: string;
  className?: string;
}) {
  const { lang } = useSiteLanguage();

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <IconPod size="sm" look="glass" tone={tone} duotone={duotone} icon={icon} />
          <div className="min-w-0">
            <h2
              lang={getNepaliLangAttr(title, lang)}
              className={`${SECTION_H2_CLASS} text-navy dark:text-[#F1F5FF]`}
            >
              {title}
            </h2>
            <span aria-hidden="true" className="section-underline flex items-center gap-1 mt-1">
              <span className="h-[2.5px] w-5 rounded-full bg-primary" />
              <span className="h-[2.5px] w-1.5 rounded-full bg-accent" />
            </span>
          </div>
        </div>

        {viewAllTo && viewAllLabel && (
          <Link
            to={viewAllTo}
            className={SECTION_VIEW_ALL_CLASS}
          >
            <span lang={getNepaliLangAttr(viewAllLabel, lang)}>{viewAllLabel}</span>
            <Icon
              icon={ArrowRight}
              size="sm"
              className="transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        )}
      </div>

      {subtitle && (
        <p
          lang={getNepaliLangAttr(subtitle, lang)}
          className={`${SECTION_SUBTITLE_CLASS} pl-[42px]`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

let heroEntrancePlayed = false;

function formatHeroDateParts(
  adDate: string,
  lang: 'en' | 'ne',
  copy: (typeof SITE_COPY)['en' | 'ne']['home']
): { prefix: string; weekdaySuffix: string } {
  const bs = adToBs(adDate);
  const wdIdx = getWeekdayIndex(adDate);
  if (!bs || wdIdx === null) {
    return { prefix: '', weekdaySuffix: '' };
  }
  const weekday = copy.weekdays[wdIdx] || '';
  const full =
    lang === 'ne'
      ? copy.namasteToday(
          toNepaliDigits(bs.day),
          bs.monthNameNe,
          toNepaliDigits(bs.year),
          weekday
        )
      : copy.namasteToday(String(bs.day), bs.monthNameEn, String(bs.year), weekday);
  const commaIdx = full.lastIndexOf(',');
  if (commaIdx === -1) {
    return { prefix: full, weekdaySuffix: '' };
  }
  return {
    prefix: full.slice(0, commaIdx),
    weekdaySuffix: full.slice(commaIdx),
  };
}

export function HomePage({
  jobs,
  tenders,
  posts = [],
  todayAd,
  facetCounts,
  siteSettings,
  jobsLoadError = false,
  tendersLoadError = false,
  onRetryLoad,
}: {
  jobs: Job[];
  tenders: Tender[];
  posts?: BlogPost[];
  todayAd: string;
  facetCounts?: FacetCounts;
  siteSettings?: SiteSettings;
  jobsLoadError?: boolean;
  tendersLoadError?: boolean;
  onRetryLoad?: () => void;
}) {
  const { navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const [keyword, setKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const settings = mergeSiteSettings(siteSettings);
  const copy = SITE_COPY[lang].home;
  const common = SITE_COPY[lang].common;
  const tenderSectorCopy = SITE_COPY[lang].tendersSector;

  const [shouldAnimateHero] = useState(() => !heroEntrancePlayed);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [liveNepalAd, setLiveNepalAd] = useState(() => todayAd);
  const [typedPlaceholder, setTypedPlaceholder] = useState<string>(copy.searchPlaceholders[0]);

  useEffect(() => {
    heroEntrancePlayed = true;
    setLiveNepalAd(getTodayNepalAd());
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const heroDateParts = formatHeroDateParts(liveNepalAd || todayAd, lang, copy);

  useEffect(() => {
    const phrases = copy.searchPlaceholders;
    if (searchFocused || keyword.length > 0 || reducedMotion) {
      setTypedPlaceholder(phrases[0]);
      return;
    }

    let phraseIdx = 0;
    let charIdx = phrases[0].length;
    let holdTimeout: number | undefined;
    let typeInterval: number | undefined;

    setTypedPlaceholder(phrases[0]);

    const scheduleNext = () => {
      holdTimeout = window.setTimeout(() => {
        phraseIdx = (phraseIdx + 1) % phrases.length;
        const target = phrases[phraseIdx];
        charIdx = 0;
        setTypedPlaceholder('');
        typeInterval = window.setInterval(() => {
          charIdx += 1;
          setTypedPlaceholder(target.slice(0, charIdx));
          if (charIdx >= target.length) {
            if (typeInterval) window.clearInterval(typeInterval);
            scheduleNext();
          }
        }, 28);
      }, 3000);
    };

    scheduleNext();

    return () => {
      if (holdTimeout) window.clearTimeout(holdTimeout);
      if (typeInterval) window.clearInterval(typeInterval);
    };
  }, [copy.searchPlaceholders, searchFocused, keyword.length]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (district) params.set('location', district);
    const qs = params.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs');
  };

  const openJobsList = jobs.filter(
    (j) => j.status === 'published' && !isJobExpired(j.deadline, todayAd)
  );
  const openOfficeJobsList = openJobsList.filter((j) => !isSkilledFieldJob(j));
  const openTendersList = tenders.filter(
    (t) => t.status === 'published' && !isTenderClosed(t.closingDate, todayAd)
  );

  const fallbackDistrictCounts: Record<string, number> = {};
  for (const job of openOfficeJobsList) {
    if (job.location && job.location !== 'Nepal') {
      fallbackDistrictCounts[job.location] = (fallbackDistrictCounts[job.location] || 0) + 1;
    }
  }

  const fallbackTenderSectorCounts: Record<string, number> = {};
  for (const tender of openTendersList) {
    fallbackTenderSectorCounts[tender.sector] =
      (fallbackTenderSectorCounts[tender.sector] || 0) + 1;
  }

  const districtCountsMap = facetCounts?.jobDistricts || fallbackDistrictCounts;
  const tenderSectorCountsMap = facetCounts?.tenderSectors || fallbackTenderSectorCounts;

  const totalOpenJobs = facetCounts?.totalOpenJobs ?? openOfficeJobsList.length;
  const totalOpenTenders = facetCounts?.totalOpenTenders ?? openTendersList.length;
  const activeDistrictCount = Object.values(districtCountsMap).filter((n) => n > 0).length;

  const {
    featured: featuredHomeJobs,
    latest: latestJobs,
  } = groupHomeJobs(openJobsList, todayAd);

  const { homeKaamTiles, homeKaamUrgentKeys } = useMemo(() => {
    const stats = getCategoryStats(jobs, todayAd);
    const standard = stats
      .filter((s): s is typeof s & { key: StandardKaamWorkTypeKey } => s.key !== 'other')
      .map((stat, idx) => ({ stat, idx }));

    standard.sort((a, b) => {
      if (b.stat.openPositions !== a.stat.openPositions) {
        return b.stat.openPositions - a.stat.openPositions;
      }
      if (b.stat.jobCount !== a.stat.jobCount) {
        return b.stat.jobCount - a.stat.jobCount;
      }
      return a.idx - b.idx;
    });

    const urgentSet = new Set<KaamWorkTypeKey>();
    for (const job of getOpenKaamJobs(jobs, todayAd)) {
      if (isSkilledFieldUrgent(job)) {
        urgentSet.add(resolveKaamJobWorkTypeKey(job));
      }
    }

    return {
      homeKaamTiles: standard.slice(0, 6).map((item) => item.stat),
      homeKaamUrgentKeys: urgentSet,
    };
  }, [jobs, todayAd]);

  const latestTenders = [...tenders]
    .sort((a, b) => {
      const aClosed = isTenderClosed(a.closingDate, todayAd) ? 1 : 0;
      const bClosed = isTenderClosed(b.closingDate, todayAd) ? 1 : 0;
      if (aClosed !== bClosed) return aClosed - bClosed;
      return a.closingDate.localeCompare(b.closingDate);
    })
    .slice(0, 5);

  const publishedPosts = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const totalPublishedPostsCount = facetCounts?.totalPublishedPosts ?? publishedPosts.length;
  const latestPosts = publishedPosts.slice(0, 3);

  const sortedTenderSectors = TENDER_SECTORS.map((sector, idx) => ({
    sector,
    idx,
    count: tenderSectorCountsMap[sector] ?? 0,
  })).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.idx - b.idx;
  });
  const activeTenderSectors = sortedTenderSectors.filter((s) => s.count > 0);
  const visibleTenderSectors =
    activeTenderSectors.length >= 4 ? activeTenderSectors : sortedTenderSectors;

  const isDefaultHeroHeadline =
    !settings.homeHeroHeadline.trim() ||
    settings.homeHeroHeadline === DEFAULT_SITE_SETTINGS.homeHeroHeadline ||
    settings.homeHeroHeadline === "Nepal's job portal" ||
    settings.homeHeroHeadline === 'Find your next job in Nepal';
  const heroHeadlineText = isDefaultHeroHeadline
    ? copy.heroHeadlineDefault
    : settings.homeHeroHeadline;

  const isDefaultClosingHeadline =
    !settings.homeClosingCtaHeadline?.trim() ||
    settings.homeClosingCtaHeadline === DEFAULT_SITE_SETTINGS.homeClosingCtaHeadline;
  const closingCtaHeadlineText = isDefaultClosingHeadline
    ? copy.closingCtaHeadlineDefault
    : settings.homeClosingCtaHeadline!;

  const isDefaultClosingSubtitle =
    !settings.homeClosingCtaSubtitle?.trim() ||
    settings.homeClosingCtaSubtitle === DEFAULT_SITE_SETTINGS.homeClosingCtaSubtitle;
  const closingCtaSubtitleText = isDefaultClosingSubtitle
    ? copy.closingCtaSubtitleDefault
    : settings.homeClosingCtaSubtitle!;

  const resumeEyebrowText =
    lang === 'ne' && settings.homeResumeEyebrow === DEFAULT_SITE_SETTINGS.homeResumeEyebrow
      ? copy.resumeEyebrowDefault
      : settings.homeResumeEyebrow;

  const resumeHeadlineText =
    lang === 'ne' && settings.homeResumeHeadline === DEFAULT_SITE_SETTINGS.homeResumeHeadline
      ? copy.resumeHeadlineDefault
      : settings.homeResumeHeadline;

  const resumeBodyText =
    lang === 'ne' && settings.homeResumeBody === DEFAULT_SITE_SETTINGS.homeResumeBody
      ? copy.resumeBodyDefault
      : settings.homeResumeBody;

  const resolvedEnResumeCta =
    settings.homeResumeCtaText === 'Try Resume Builder'
      ? 'Build my CV free'
      : settings.homeResumeCtaText;
  const resumeCtaText =
    lang === 'ne' &&
    (settings.homeResumeCtaText === DEFAULT_SITE_SETTINGS.homeResumeCtaText ||
      settings.homeResumeCtaText === 'Try Resume Builder')
      ? copy.resumeCtaDefault
      : resolvedEnResumeCta;

  const postJobHeadlineText =
    lang === 'ne' && settings.homePostJobHeadline === DEFAULT_SITE_SETTINGS.homePostJobHeadline
      ? copy.postJobHeadlineDefault
      : settings.homePostJobHeadline;

  const postJobBodyText =
    lang === 'ne' && settings.homePostJobBody === DEFAULT_SITE_SETTINGS.homePostJobBody
      ? copy.postJobBodyDefault
      : settings.homePostJobBody;

  const postJobCtaText =
    lang === 'ne' && settings.homePostJobCtaText === DEFAULT_SITE_SETTINGS.homePostJobCtaText
      ? copy.postJobCtaDefault
      : settings.homePostJobCtaText;

  const renderSection = (key: HomeSectionKey): React.ReactNode => {
    switch (key) {
      case 'categories': {
        if (!settings.homeShowCategories) return null;
        const browseCopy = SITE_COPY[lang].jobs.browseBy;
        const browseTitle = lang === 'en' ? 'Browse by' : browseCopy.heading;
        const browseNeClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : 'leading-snug';
        const browseItems: Array<{
          key: string;
          tone: IconTone;
          to: string;
          primary: string;
          secondary: string;
          Icon: LucideIcon;
        }> = [
          {
            key: 'government',
            tone: 'violet',
            to: '/jobs?category=Government',
            primary: lang === 'ne' ? browseCopy.governmentNe : browseCopy.governmentEn,
            secondary: lang === 'ne' ? 'लोकसेवा र सार्वजनिक' : 'Public & Lok Sewa',
            Icon: Landmark,
          },
          {
            key: 'ngo',
            tone: 'cyan',
            to: '/jobs?category=NGO%2FINGO',
            primary: lang === 'ne' ? browseCopy.ngoNe : browseCopy.ngoEn,
            secondary: lang === 'ne' ? 'गैरसरकारी र विकास' : 'Development & UN',
            Icon: Globe,
          },
          {
            key: 'private',
            tone: 'blue',
            to: '/jobs',
            primary: lang === 'ne' ? browseCopy.privateNe : browseCopy.privateEn,
            secondary: lang === 'ne' ? 'बैंक, आईटी र कर्पोरेट' : 'Banks, IT & Corporate',
            Icon: Building2,
          },
          {
            key: 'kaam',
            tone: 'amber',
            to: '/kaam',
            primary: lang === 'ne' ? browseCopy.kaamNe : 'Skilled & Field',
            secondary: lang === 'ne' ? 'सीधै फोन गर्ने काम' : 'Direct call jobs',
            Icon: Wrench,
          },
        ];

        return (
          <section key="categories" className="page-container py-7 sm:py-9">
            <div
              onClickCapture={(e) => {
                if (
                  e.defaultPrevented ||
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                const anchor = (e.target as Element | null)?.closest?.('a[href="/kaam"]');
                if (!(anchor instanceof HTMLAnchorElement)) return;
                e.preventDefault();
                let remembered: string | null = null;
                try {
                  remembered = window.localStorage.getItem('jobsghar_kaam_role');
                } catch {
                  remembered = null;
                }
                if (remembered === 'seeker') {
                  navigate('/kaam');
                } else if (remembered === 'employer') {
                  navigate('/kaam/employer');
                } else {
                  window.dispatchEvent(
                    new CustomEvent('jobsghar:open-kaam-chooser', {
                      detail: { triggerEl: anchor },
                    })
                  );
                }
              }}
            >
              <HomeSectionHeading
                title={browseTitle}
                icon={LayoutGrid}
                tone="blue"
                viewAllTo="/jobs"
                viewAllLabel={copy.allJobsLink}
                className="mb-4"
              />

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {browseItems.map(({ key, tone, to, primary, secondary, Icon }) => (
                  <Link
                    key={key}
                    to={to}
                    className="group flex items-center gap-3 min-h-[56px] p-3.5 sm:p-4 rounded-2xl glass-card glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <IconPod
                      size="md"
                      look="gem"
                      tone={tone}
                      interactive
                      icon={Icon}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        lang={getNepaliLangAttr(primary, lang)}
                        className={`block font-heading text-[14px] font-bold text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] truncate transition-colors ${browseNeClass}`}
                      >
                        {primary}
                      </span>
                      {secondary && (
                        <span
                          lang={getNepaliLangAttr(secondary, lang)}
                          className="block font-sans text-[11.5px] font-medium text-muted truncate"
                        >
                          {secondary}
                        </span>
                      )}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            <AdSlot placement="home_banner" className="mt-5" />
          </section>
        );
      }

      case 'latestJobs':
        if (!settings.homeShowLatestJobs) return null;
        return (
          <section
            key="latestJobs"
            className="page-container py-9 sm:py-14 border-t border-primary-line space-y-8"
          >
            {featuredHomeJobs.length > 0 && (
              <div className="space-y-4">
                <SectionHeading
                  title={copy.featuredJobsHeading}
                  className="mb-4"
                />
                <div
                  data-featured-jobs=""
                  className={`grid gap-4 sm:gap-5 items-stretch ${
                    featuredHomeJobs.length >= 3
                      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                      : 'grid-cols-1'
                  }`}
                >
                  {featuredHomeJobs.map((job, idx) => (
                    <RevealGridItem key={job.id} index={idx} className="h-full">
                      <HomeJobCard job={job} todayAd={todayAd} featured />
                    </RevealGridItem>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <RevealSection>
                <HomeSectionHeading
                  title={copy.latestJobsTitle}
                  subtitle={copy.latestJobsSubtitle}
                  icon={Briefcase}
                  tone="blue"
                  viewAllTo="/jobs"
                  viewAllLabel={copy.viewAllJobs}
                  className="mb-4"
                />
              </RevealSection>

              {latestJobs.length === 0 && featuredHomeJobs.length === 0 ? (
                <RevealSection>
                  {jobsLoadError ? (
                    <EmptyState
                      compact
                      variant="jobs"
                      title={common.loadErrorTitle}
                      description={common.loadErrorBody}
                      actionLabel={common.retryLoadBtn}
                      onAction={onRetryLoad}
                    />
                  ) : (
                    <EmptyState
                      variant="jobs"
                      title={copy.noOpenJobsTitle}
                      description={copy.noOpenJobsBody}
                      actionLabel={copy.postJobCtaDefault}
                      actionTo="/post-job"
                    />
                  )}
                </RevealSection>
              ) : latestJobs.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
                  {latestJobs.map((job, idx) => (
                    <RevealGridItem key={job.id} index={idx} className="h-full">
                      <HomeJobCard job={job} todayAd={todayAd} />
                    </RevealGridItem>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Link
                  to="/jobs"
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'group w-full sm:w-auto',
                  })}
                >
                  <span>{copy.viewAllJobs}</span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
              </div>
            </div>

            {/* Kaam Strip: 6 most open categories as compact tiles + "सबै काम" link */}
            <div className="glass rounded-2xl px-4 py-4 sm:px-5 sm:py-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <IconPod size="md" look="glass" tone="blue" duotone icon={Phone} />
                  <div className="min-w-0">
                    <p
                      lang={getNepaliLangAttr(copy.skilledStripTitle, lang)}
                      className={`font-heading text-sm sm:text-base font-bold text-navy ${
                        lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                      }`}
                    >
                      {copy.skilledStripTitle}
                    </p>
                  </div>
                </div>

                <Link
                  to="/kaam"
                  className={buttonVariants({
                    variant: 'primary',
                    className: 'group w-full sm:w-auto shrink-0',
                  })}
                >
                  <span>{copy.skilledStripCta}</span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
                {homeKaamTiles.map((stat) => (
                  <KaamCategoryTile
                    key={stat.key}
                    stat={stat}
                    lang={lang}
                    hasUrgent={homeKaamUrgentKeys.has(stat.key)}
                    compact
                  />
                ))}
              </div>
            </div>
          </section>
        );

      case 'latestTenders':
        if (!settings.homeShowLatestTenders) return null;
        return (
          <section
            key="latestTenders"
            className="page-container py-9 sm:py-14 border-t border-primary-line"
          >
            <RevealSection>
              <HomeSectionHeading
                title={copy.latestTendersTitle}
                subtitle={copy.latestTendersSubtitle}
                icon={Landmark}
                tone="violet"
                viewAllTo="/tenders"
                viewAllLabel={copy.viewAllTenders}
              />
            </RevealSection>

            {latestTenders.length === 0 ? (
              <RevealSection>
                {tendersLoadError ? (
                  <EmptyState
                    compact
                    variant="tenders"
                    title={common.loadErrorTitle}
                    description={common.loadErrorBody}
                    actionLabel={common.retryLoadBtn}
                    onAction={onRetryLoad}
                  />
                ) : (
                  <EmptyState
                    variant="tenders"
                    title={copy.noOpenTendersTitle}
                    description={copy.noOpenTendersBody}
                    actionLabel={copy.browseAllJobsBtn}
                    actionTo="/jobs"
                  />
                )}
              </RevealSection>
            ) : (
              <>
                <div className="space-y-4">
                  {latestTenders.map((tender, idx) => (
                    <RevealGridItem
                      key={tender.id}
                      index={idx}
                      className={idx >= 3 ? 'hidden sm:block' : ''}
                    >
                      <TenderRow tender={tender} todayAd={todayAd} />
                    </RevealGridItem>
                  ))}
                </div>
                <div className="sm:hidden mt-4">
                  <Link
                    to="/tenders"
                    className={buttonVariants({
                      variant: 'secondary',
                      size: 'full',
                      className: 'group',
                    })}
                  >
                    <span>{copy.viewAllTenders}</span>
                    <Icon
                      icon={ArrowRight}
                      size="sm"
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    />
                  </Link>
                </div>
              </>
            )}

            <div className="mt-10 pt-8 border-t border-primary-line">
              <RevealSection>
                <HomeSectionHeading
                  title={copy.tenderSectorsTitle}
                  icon={Globe}
                  tone="cyan"
                  duotone={false}
                  viewAllTo="/tenders"
                  viewAllLabel={copy.allSectorsLink}
                  className="mb-4"
                />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                  {visibleTenderSectors.map(({ sector, count }) => {
                    const sectorTone = resolvePodTone(getTenderSectorBadgeTone(sector)).tone;
                    return (
                      <Link
                        key={sector}
                        to={`/tenders/sector/${tenderSectorToSlug(sector)}`}
                        className="group rounded-2xl glass-card glass-card-interactive px-3 py-3 sm:px-4 sm:py-3.5 min-h-[56px] flex items-center gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      >
                        <IconPod size="md" look="soft" tone={sectorTone} interactive>
                          <TenderSectorIcon sector={sector} size={20} className="!text-current" />
                        </IconPod>
                      <div className="min-w-0 flex-1">
                        <p
                          lang={getNepaliLangAttr(translateTenderSector(sector, lang), lang)}
                          className={`font-heading font-semibold text-[13px] sm:text-[14px] text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] truncate transition-colors ${
                            lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                          }`}
                        >
                          {translateTenderSector(sector, lang)}
                        </p>
                        {count > 0 && (
                          <p className="text-[12px] text-muted mt-0.5 tabular-nums truncate">
                            {`${formatStatNumber(count, lang)} ${
                              count === 1
                                ? tenderSectorCopy.openNoticeSingular
                                : tenderSectorCopy.openNoticesPlural
                            }`}
                          </p>
                        )}
                      </div>
                      <Icon
                        icon={ArrowRight}
                        size="sm"
                        className="hidden sm:block text-muted group-hover:text-primary dark:group-hover:text-[#7EB6FF] group-hover:translate-x-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
                      />
                    </Link>
                    );
                  })}
                </div>
              </RevealSection>
            </div>
          </section>
        );

      case 'why':
        if (!settings.homeShowWhy) return null;
        return (
          <section
            key="why"
            className="relative overflow-hidden border-t border-primary-line"
          >
            <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.025] dark:opacity-[0.06]" />
            <div className="relative z-10 page-container py-10 sm:py-12">
              <RevealSection className="text-center max-w-[680px] mx-auto">
                <p
                  lang={getNepaliLangAttr(copy.whyEyebrow, lang)}
                  className="text-xs font-semibold text-navy tracking-wide"
                >
                  {copy.whyEyebrow}
                </p>
                <h2
                  lang={getNepaliLangAttr(copy.whyTitle, lang)}
                  className={`${SECTION_H2_CLASS} text-navy mt-1.5 text-balance`}
                >
                  {copy.whyTitle}
                </h2>
                <span
                  aria-hidden="true"
                  className="block mx-auto mt-2.5 h-[3px] w-12 rounded-full bg-accent"
                />
                <p
                  lang={getNepaliLangAttr(copy.whyIntro, lang)}
                  className="mt-3 text-sm sm:text-base leading-relaxed text-muted"
                >
                  {copy.whyIntro}
                </p>
              </RevealSection>

              <div className="mt-7 sm:mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-stretch">
                {copy.whyCards.map((card, idx) => {
                  const { icon: WhyIcon, tone } = getWhyCardMeta(card.id);
                  return (
                    <RevealGridItem key={card.id} index={idx} className="h-full">
                      <div className="rounded-2xl glass-card p-4 sm:p-5 flex flex-col items-start h-full">
                        <div className="flex items-center justify-between gap-3 w-full">
                          <IconPod size="md" look="soft" tone={tone} icon={WhyIcon} />
                          <span
                            lang={getNepaliLangAttr(card.pill, lang)}
                            className="text-xs font-semibold whitespace-nowrap text-navy"
                          >
                            {card.pill}
                          </span>
                        </div>
                        <h3
                          lang={getNepaliLangAttr(card.title, lang)}
                          className={`font-heading text-[15px] sm:text-base font-bold text-navy mt-3.5 ${
                            lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                          }`}
                        >
                          {card.title}
                        </h3>
                        <p
                          lang={getNepaliLangAttr(card.description, lang)}
                          className="mt-1.5 text-[13.5px] sm:text-sm leading-relaxed text-muted flex-1"
                        >
                          {card.description}
                        </p>
                      </div>
                    </RevealGridItem>
                  );
                })}
              </div>

              <RevealSection className="mt-7 sm:mt-9 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
                <Link
                  to="/jobs"
                  className={buttonVariants({
                    variant: 'primary',
                    className: 'group w-full sm:w-auto',
                  })}
                >
                  <span>{copy.whyBrowseJobsCta}</span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
                <Link
                  to="/resume-builder"
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'group w-full sm:w-auto',
                  })}
                >
                  <span>{copy.whyBuildCvCta}</span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
                <Link
                  to="/post-job"
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'group w-full sm:w-auto',
                  })}
                >
                  <span>{copy.whyPostJobCta}</span>
                  <Icon
                    icon={ArrowRight}
                    size="sm"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </Link>
              </RevealSection>
            </div>
          </section>
        );

      case 'resumeBanner':
        if (!settings.homeShowResumeBanner) return null;
        return (
          <section key="resumeBanner" className="page-container py-9 sm:py-14">
            <RevealSection>
              <div className="glass-card rounded-2xl p-6 sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    {resumeEyebrowText && (
                      <p className="text-[13px] font-semibold tracking-wide text-navy uppercase">
                        {resumeEyebrowText}
                      </p>
                    )}
                    <SectionHeading
                      title={resumeHeadlineText}
                      titleColorClass="text-navy"
                      className="mb-0"
                    />
                    {resumeBodyText && (
                      <p className="body-text max-w-xl">{resumeBodyText}</p>
                    )}
                    <ul className="space-y-2 pt-1">
                      {copy.resumeBenefits.map((benefit) => (
                        <li
                          key={benefit}
                          className="flex items-start gap-2.5 text-sm font-medium text-ink"
                        >
                          <Icon icon={CheckCircle2} size="sm" tone="green" className="mt-0.5" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <Link
                        to="/resume-builder"
                        className={buttonVariants({
                          variant: 'primary',
                          className: 'group w-full sm:w-auto',
                        })}
                      >
                        <Icon icon={FileText} size="md" />
                        <span>{resumeCtaText}</span>
                        <Icon
                          icon={ArrowRight}
                          size="sm"
                          className="transition-transform duration-200 group-hover:translate-x-1"
                        />
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <ModernResumePreviewCard />
                  </div>
                </div>
              </div>
            </RevealSection>
          </section>
        );

      case 'postJobBanner':
        if (!settings.homeShowPostJobBanner) return null;
        return (
          <section key="postJobBanner" className="page-container py-9 sm:py-12">
            <RevealSection>
              <div className="relative overflow-hidden rounded-2xl glass-card p-6 sm:p-10 lg:p-12">
                <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.025] dark:opacity-[0.06]" />
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-6 space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3DC] dark:bg-amber-500/20 border border-[#F5A623]/30 px-3 py-1 text-xs font-semibold text-[#9A5B00] dark:text-[#FCD34D]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623]" aria-hidden="true" />
                      <span>{copy.postJobEyebrow}</span>
                    </span>
                    <SectionHeading title={postJobHeadlineText} className="mb-0" />
                    {postJobBodyText && (
                      <p className="muted-text leading-relaxed max-w-xl">{postJobBodyText}</p>
                    )}
                    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
                      {copy.postJobBenefits.map((benefit) => (
                        <li
                          key={benefit}
                          className="inline-flex items-center gap-2 text-sm font-medium text-ink"
                        >
                          <Icon icon={CheckCircle2} size="sm" tone="green" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <Link
                        to="/post-job"
                        className={buttonVariants({
                          variant: 'primary',
                          className: 'group w-full sm:w-auto',
                        })}
                      >
                        <Icon icon={Briefcase} size="md" />
                        <span>{postJobCtaText}</span>
                        <Icon
                          icon={ArrowRight}
                          size="sm"
                          className="transition-transform duration-200 group-hover:translate-x-1"
                        />
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <EmployerPreviewCard />
                  </div>
                </div>
              </div>
            </RevealSection>
          </section>
        );

      case 'blogHighlights':
        if (
          !settings.homeShowBlogHighlights ||
          totalPublishedPostsCount < 3 ||
          latestPosts.length < 3
        ) {
          return null;
        }
        return (
          <section
            key="blogHighlights"
            className="page-container py-9 sm:py-14 border-t border-primary-line"
          >
            <RevealSection>
              <HomeSectionHeading
                title={copy.guidesTitle}
                subtitle={copy.guidesSubtitle}
                icon={FileText}
                tone="violet"
                viewAllTo="/blog"
                viewAllLabel={copy.readAllGuides}
              />
            </RevealSection>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {latestPosts.map((post, idx) => (
                <RevealGridItem key={post.id} index={idx} className="h-full">
                  <Link
                    to={`/blog/${post.slug}`}
                    className="group ui-card-interactive p-5 flex flex-col justify-between space-y-3 h-full"
                  >
                    <div className="space-y-2.5 flex flex-col">
                      <span
                        className={`inline-flex items-center self-start px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                          post.category
                        )}`}
                      >
                        {translateBlogCategory(post.category, lang)}
                      </span>
                      <h3
                        lang={getNepaliLangAttr(post.title, lang)}
                        className="card-title group-hover:text-primary dark:group-hover:text-[#7EB6FF] transition-colors"
                      >
                        {post.title}
                      </h3>
                      <p
                        lang={getNepaliLangAttr(post.excerpt, lang)}
                        className="text-[13px] sm:text-sm text-muted line-clamp-2 leading-relaxed"
                      >
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="pt-2.5 border-t border-primary-line flex items-center justify-between text-[13px] text-muted tabular-nums">
                      <span>{formatLocalizedDate(post.publishedAt, lang)}</span>
                      <span>
                        {formatStatNumber(calculateReadingTimeMinutes(post.body), lang)}{' '}
                        {common.minRead}
                      </span>
                    </div>
                  </Link>
                </RevealGridItem>
              ))}
            </div>
          </section>
        );

      case 'closingCta':
        if (!settings.homeShowClosingCta) return null;
        return (
          <section
            key="closingCta"
            className="relative overflow-hidden bg-[#00015E] text-white"
          >
            <DhakaPatternOverlay stroke="#FFFFFF" className="opacity-[0.06]" />
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 120"
              preserveAspectRatio="none"
              className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-14 sm:h-20 opacity-[0.08]"
            >
              <path
                d="M0 120V84L135 46L270 76L425 28L575 68L735 18L890 62L1045 26L1195 68L1330 38L1440 60V120H0Z"
                fill="#FFFFFF"
              />
            </svg>

            <RevealSection className="relative z-10 max-w-[760px] mx-auto px-4 sm:px-6 py-[40px] sm:py-[56px] text-center">
              <h2
                lang={getNepaliLangAttr(closingCtaHeadlineText, lang)}
                className={`font-heading font-bold text-[28px] sm:text-[40px] text-white text-balance ${
                  lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-[1.15]'
                }`}
              >
                {closingCtaHeadlineText}
              </h2>
              <p
                lang={getNepaliLangAttr(closingCtaSubtitleText, lang)}
                className={`mt-3 text-[16px] sm:text-[18px] text-white/85 max-w-[640px] mx-auto ${
                  lang === 'ne' ? 'leading-[1.7] tracking-normal' : 'leading-[1.6]'
                }`}
              >
                {closingCtaSubtitleText}
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <Link
                  to="/jobs"
                  className="inline-flex items-center justify-center min-h-[48px] sm:min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-xl bg-white text-[#0038A8] hover:bg-primary-soft active:scale-[0.98] motion-reduce:active:scale-100 font-semibold text-[15px] transition-all focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                >
                  {copy.closingCtaBrowseJobs}
                </Link>
                <Link
                  to="/resume-builder"
                  className="inline-flex items-center justify-center min-h-[48px] sm:min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-xl border border-white/80 text-white hover:bg-white/10 active:scale-[0.98] motion-reduce:active:scale-100 font-semibold text-[15px] transition-all focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                >
                  {copy.closingCtaBuildCv}
                </Link>
                <Link
                  to="/post-job"
                  className="inline-flex items-center justify-center min-h-[48px] sm:min-h-[44px] w-full sm:w-auto px-6 py-2.5 rounded-xl border border-white/80 text-white hover:bg-white/10 active:scale-[0.98] motion-reduce:active:scale-100 font-semibold text-[15px] transition-all focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                >
                  {copy.closingCtaPostJob}
                </Link>
              </div>
            </RevealSection>
          </section>
        );

      default:
        return null;
    }
  };

  const districtsCoveredCount = activeDistrictCount > 0 ? activeDistrictCount : 77;
  const heroStats: Array<{
    key: string;
    numericValue: number;
    label: string;
    Icon: LucideIcon;
    tone: IconTone;
    to?: string;
  }> = [
    ...(totalOpenJobs > 0
      ? [
          {
            key: 'jobs',
            numericValue: totalOpenJobs,
            label: copy.statJobsLabel,
            Icon: Briefcase,
            tone: 'blue' as IconTone,
            to: '/jobs',
          },
        ]
      : []),
    ...(totalOpenTenders > 0
      ? [
          {
            key: 'tenders',
            numericValue: totalOpenTenders,
            label: copy.statTendersLabel,
            Icon: Landmark,
            tone: 'violet' as IconTone,
            to: '/tenders',
          },
        ]
      : []),
    {
      key: 'districts',
      numericValue: districtsCoveredCount,
      label: copy.statDistrictsLabel,
      Icon: MapPin,
      tone: 'cyan',
    },
  ];

  return (
    <div className="page-atmosphere">
      {/* Hero Section — Himalaya Sunrise & Nepal identity */}
      <section className="relative overflow-hidden">
        <HeroScene />

        <div className="relative z-10 max-w-[980px] mx-auto px-4 sm:px-6 pt-6 sm:pt-9 pb-8 sm:pb-10 text-center">
          {/* 1) Date greeting pill (clean white surface, zero backdrop-filter) */}
          <div
            className={`mb-2.5 sm:mb-3 flex justify-center ${
              shouldAnimateHero && !reducedMotion ? 'hero-stagger-item hero-delay-0' : ''
            }`}
          >
            <p
              lang={lang === 'ne' ? 'ne' : undefined}
              className="bg-surface border border-primary-line shadow-2xs inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] px-2.5 sm:px-3 rounded-full text-[12px] sm:text-[12.5px] font-medium text-navy leading-[1.4] tracking-normal whitespace-nowrap max-w-full"
            >
              <Icon icon={Calendar} size="xs" tone="amber" />
              {heroDateParts.prefix ? (
                <span className="truncate">
                  {heroDateParts.prefix.includes('·') ? (
                    <>
                      <span className="font-semibold text-navy">
                        {heroDateParts.prefix.split('·')[0].trim()}
                      </span>
                      <span aria-hidden="true" className="text-accent font-bold mx-1">
                        ·
                      </span>
                      <span className="text-ink/80">
                        {heroDateParts.prefix.split('·').slice(1).join('·').trim()}
                      </span>
                    </>
                  ) : (
                    heroDateParts.prefix
                  )}
                  {heroDateParts.weekdaySuffix && (
                    <span className="hidden sm:inline text-muted">
                      {heroDateParts.weekdaySuffix}
                    </span>
                  )}
                </span>
              ) : (
                <span>{'\u00A0'}</span>
              )}
            </p>
          </div>

          {/* 2) Headline (immediately visible for LCP) */}
          <h1
            lang={getNepaliLangAttr(heroHeadlineText, lang)}
            className={`mb-4 mx-auto max-w-[900px] text-balance font-hero font-bold text-[clamp(2rem,4.6vw,3.5rem)] text-navy ${
              lang === 'ne'
                ? 'tracking-normal! leading-[1.35]!'
                : 'tracking-[-0.01em] leading-[1.15]'
            }`}
          >
            {heroHeadlineText}
          </h1>

          {/* 3) Compact Search Capsule */}
          <form
            onSubmit={handleSearch}
            className={`glass mx-auto mb-3.5 w-full max-w-[660px] rounded-2xl sm:rounded-full p-1.5 flex flex-col sm:flex-row sm:items-center gap-1.5 text-left transition-all sm:h-[52px] ${
              shouldAnimateHero && !reducedMotion ? 'hero-stagger-item hero-delay-2' : ''
            }`}
          >
            <div className="flex-1 min-w-0 flex items-center gap-2 px-3 min-h-[44px] sm:h-[40px]">
              <label htmlFor="hero-job-keyword" className="sr-only">
                {copy.searchSrLabel}
              </label>
              <Icon icon={Search} size="sm" tone="blue" />
              <input
                id="hero-job-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder={typedPlaceholder}
                className="w-full min-w-0 min-h-[44px] sm:h-[40px] bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none"
              />
            </div>

            <div className="sm:w-40 min-w-0 flex items-center gap-1.5 px-2.5 min-h-[44px] sm:h-[40px] rounded-xl sm:rounded-full bg-primary-soft/80 hover:bg-primary-tint transition-colors">
              <label htmlFor="hero-job-district" className="sr-only">
                {copy.allNepal}
              </label>
              <Icon icon={MapPin} size="sm" tone="cyan" />
              <select
                id="hero-job-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-w-0 min-h-[44px] sm:h-[40px] bg-transparent text-[15px] sm:text-[13.5px] font-medium text-navy focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-surface text-ink">
                  {copy.allNepal}
                </option>
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d} className="bg-surface text-ink">
                    {translateLocation(d, lang)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className={buttonVariants({
                variant: 'finish',
                size: 'capsule',
                className: 'group w-full sm:w-auto shrink-0',
              })}
            >
              <span>{copy.searchButton}</span>
              <Icon
                icon={ArrowRight}
                size="sm"
                className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
              />
            </button>
          </form>

          {/* 4) Hero Stats Strip */}
          <div
            className={`glass w-full sm:w-fit max-w-full mx-auto rounded-2xl sm:rounded-full px-2 sm:px-5 py-2 grid grid-cols-3 divide-x divide-primary-line sm:divide-x-0 sm:inline-flex sm:flex-nowrap sm:items-center sm:justify-center sm:gap-4 md:gap-5 ${
              shouldAnimateHero && !reducedMotion ? 'hero-stagger-item hero-delay-3' : ''
            }`}
          >
            {heroStats.map((stat, idx) => {
              const inner = (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon icon={stat.Icon} size="xs" tone={stat.tone} />
                    <span className="font-heading font-bold text-sm sm:text-[14.5px] leading-none text-navy tabular-nums">
                      <CountUpNumber target={stat.numericValue} lang={lang} />
                    </span>
                  </span>
                  <span className="text-[10.5px] sm:text-xs text-muted leading-tight sm:whitespace-nowrap">
                    {stat.label}
                  </span>
                </>
              );

              return (
                <React.Fragment key={stat.key}>
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className="hidden sm:block h-3.5 w-px bg-primary-line shrink-0"
                    />
                  )}
                  {stat.to ? (
                    <Link
                      to={stat.to}
                      className="px-1 sm:px-0 flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-center hover:underline underline-offset-2"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div className="px-1 sm:px-0 flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-center">
                      {inner}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {settings.homeSectionOrder.map((key) => renderSection(key))}
    </div>
  );
}
