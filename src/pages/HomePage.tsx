import React, { useEffect, useState } from 'react';
import {
  Search,
  MapPin,
  ArrowRight,
  Briefcase,
  FileText,
  CheckCircle2,
  ShieldCheck,
  Calendar,
  Loader2,
  Phone,
  Star,
} from 'lucide-react';
import type {
  BlogPost,
  FacetCounts,
  HomeSectionKey,
  Job,
  JobCategory,
  SiteSettings,
  Tender,
  TenderSector,
} from '../types/portal';
import { JOB_CATEGORIES, NEPAL_DISTRICTS, TENDER_SECTORS } from '../types/portal';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import {
  adToBs,
  getTodayNepalAd,
  getWeekdayIndex,
  isJobExpired,
  isTenderClosed,
  toNepaliDigits,
} from '../lib/bsDate';
import { jobCategoryToSlug, tenderSectorToSlug } from '../lib/landingData';
import { getHomeVisibleCategories, groupHomeJobs } from '../lib/jobsView';
import {
  extractSkilledFieldPlace,
  extractSkilledFieldWorkType,
  formatSkilledFieldPay,
  isKaamCallEnabled,
  isKaamContactUnavailable,
  isSkilledFieldJob,
  isSkilledFieldUrgent,
} from '../lib/skilledField';
import { useKaamReveal } from '../hooks/useKaamReveal';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  translateBlogCategory,
  translateJobCategory,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { JobCategoryIcon, TenderSectorIcon } from '../lib/domainIcons';
import { HomeJobCard } from '../components/HomeJobCard';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';
import { SECTION_H2_CLASS, SectionHeading } from '../components/SectionHeading';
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

const CATEGORY_STYLE_MAP: Record<
  JobCategory,
  { iconBg: string; tintBg: string; hoverBorder: string }
> = {
  IT: {
    iconBg:
      'bg-[linear-gradient(135deg,#6366F1_0%,#2563EB_100%)] text-white shadow-[0_4px_12px_rgba(37,99,235,0.26)]',
    tintBg: 'bg-[#EEF2FF]/80',
    hoverBorder: 'hover:border-[#6366F1]/45',
  },
  Engineering: {
    iconBg:
      'bg-[linear-gradient(135deg,#F59E0B_0%,#D97706_100%)] text-white shadow-[0_4px_12px_rgba(217,119,6,0.26)]',
    tintBg: 'bg-[#FEF3C7]/70',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  'Banking & Finance': {
    iconBg:
      'bg-[linear-gradient(135deg,#10B981_0%,#059669_100%)] text-white shadow-[0_4px_12px_rgba(5,150,105,0.25)]',
    tintBg: 'bg-[#D1FAE5]/70',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  Health: {
    iconBg:
      'bg-[linear-gradient(135deg,#F43F5E_0%,#E11D48_100%)] text-white shadow-[0_4px_12px_rgba(225,29,72,0.25)]',
    tintBg: 'bg-[#FFE4E6]/75',
    hoverBorder: 'hover:border-[#F43F5E]/45',
  },
  'NGO/INGO': {
    iconBg:
      'bg-[linear-gradient(135deg,#0EA5E9_0%,#0284C7_100%)] text-white shadow-[0_4px_12px_rgba(2,132,199,0.25)]',
    tintBg: 'bg-[#E0F2FE]/80',
    hoverBorder: 'hover:border-[#0EA5E9]/50',
  },
  Education: {
    iconBg:
      'bg-[linear-gradient(135deg,#8B5CF6_0%,#6D28D9_100%)] text-white shadow-[0_4px_12px_rgba(109,40,217,0.25)]',
    tintBg: 'bg-[#EDE9FE]/80',
    hoverBorder: 'hover:border-[#8B5CF6]/45',
  },
  'Sales & Marketing': {
    iconBg:
      'bg-[linear-gradient(135deg,#FB7185_0%,#EC4899_100%)] text-white shadow-[0_4px_12px_rgba(236,72,153,0.24)]',
    tintBg: 'bg-[#FCE7F3]/75',
    hoverBorder: 'hover:border-[#EC4899]/45',
  },
  Hospitality: {
    iconBg:
      'bg-[linear-gradient(135deg,#F5A623_0%,#EA580C_100%)] text-white shadow-[0_4px_12px_rgba(234,88,12,0.24)]',
    tintBg: 'bg-[#FFEDD5]/75',
    hoverBorder: 'hover:border-[#F5A623]/55',
  },
  Government: {
    iconBg:
      'bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white shadow-[0_4px_12px_rgba(30,78,140,0.26)]',
    tintBg: 'bg-[#DCEBFA]/80',
    hoverBorder: 'hover:border-[#2F73BF]/50',
  },
  'Skilled & Field': {
    iconBg:
      'bg-[linear-gradient(135deg,#14B8A6_0%,#0F766E_100%)] text-white shadow-[0_4px_12px_rgba(15,118,110,0.25)]',
    tintBg: 'bg-[#CCFBF1]/75',
    hoverBorder: 'hover:border-[#14B8A6]/50',
  },
  Other: {
    iconBg:
      'bg-[linear-gradient(135deg,#64748B_0%,#475569_100%)] text-white shadow-[0_4px_12px_rgba(71,85,105,0.22)]',
    tintBg: 'bg-[#E2E8F0]/80',
    hoverBorder: 'hover:border-[#64748B]/45',
  },
};

const TENDER_SECTOR_STYLE_MAP: Record<
  TenderSector,
  { iconBg: string; tintBg: string; hoverBorder: string }
> = {
  'Construction & Infrastructure': {
    iconBg:
      'bg-[linear-gradient(135deg,#F59E0B_0%,#D97706_100%)] text-white shadow-[0_4px_12px_rgba(217,119,6,0.26)]',
    tintBg: 'bg-[#FEF3C7]/70',
    hoverBorder: 'hover:border-[#F59E0B]/50',
  },
  'IT & Telecom': {
    iconBg:
      'bg-[linear-gradient(135deg,#6366F1_0%,#2563EB_100%)] text-white shadow-[0_4px_12px_rgba(37,99,235,0.26)]',
    tintBg: 'bg-[#EEF2FF]/80',
    hoverBorder: 'hover:border-[#6366F1]/45',
  },
  'Health & Medical': {
    iconBg:
      'bg-[linear-gradient(135deg,#F43F5E_0%,#E11D48_100%)] text-white shadow-[0_4px_12px_rgba(225,29,72,0.25)]',
    tintBg: 'bg-[#FFE4E6]/75',
    hoverBorder: 'hover:border-[#F43F5E]/45',
  },
  'Consulting & Services': {
    iconBg:
      'bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white shadow-[0_4px_12px_rgba(30,78,140,0.26)]',
    tintBg: 'bg-[#DCEBFA]/80',
    hoverBorder: 'hover:border-[#2F73BF]/50',
  },
  'Supply & Procurement': {
    iconBg:
      'bg-[linear-gradient(135deg,#10B981_0%,#059669_100%)] text-white shadow-[0_4px_12px_rgba(5,150,105,0.25)]',
    tintBg: 'bg-[#D1FAE5]/70',
    hoverBorder: 'hover:border-[#10B981]/50',
  },
  'Energy & Hydropower': {
    iconBg:
      'bg-[linear-gradient(135deg,#0EA5E9_0%,#0284C7_100%)] text-white shadow-[0_4px_12px_rgba(2,132,199,0.25)]',
    tintBg: 'bg-[#E0F2FE]/80',
    hoverBorder: 'hover:border-[#0EA5E9]/50',
  },
  Education: {
    iconBg:
      'bg-[linear-gradient(135deg,#8B5CF6_0%,#6D28D9_100%)] text-white shadow-[0_4px_12px_rgba(109,40,217,0.25)]',
    tintBg: 'bg-[#EDE9FE]/80',
    hoverBorder: 'hover:border-[#8B5CF6]/45',
  },
};

const WHY_CARD_STYLES: Record<
  string,
  { iconBg: string; tintBg: string; hoverBorder: string; tagColor: string }
> = {
  'free-everyone': {
    iconBg:
      'bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white shadow-[0_4px_12px_rgba(30,78,140,0.26)]',
    tintBg: 'bg-[#DCEBFA]/75',
    hoverBorder: 'hover:border-[#2F73BF]/50',
    tagColor: 'text-[#1E4E8C]',
  },
  'no-login': {
    iconBg:
      'bg-[linear-gradient(135deg,#10B981_0%,#059669_100%)] text-white shadow-[0_4px_12px_rgba(5,150,105,0.25)]',
    tintBg: 'bg-[#D1FAE5]/70',
    hoverBorder: 'hover:border-[#10B981]/50',
    tagColor: 'text-[#047857]',
  },
  'free-cv': {
    iconBg:
      'bg-[linear-gradient(135deg,#6366F1_0%,#2563EB_100%)] text-white shadow-[0_4px_12px_rgba(37,99,235,0.25)]',
    tintBg: 'bg-[#EEF2FF]/80',
    hoverBorder: 'hover:border-[#6366F1]/45',
    tagColor: 'text-[#4338CA]',
  },
  'employers-free': {
    iconBg:
      'bg-[linear-gradient(135deg,#F5A623_0%,#D97706_100%)] text-white shadow-[0_4px_12px_rgba(217,119,6,0.25)]',
    tintBg: 'bg-[#FEF3C7]/70',
    hoverBorder: 'hover:border-[#F5A623]/55',
    tagColor: 'text-[#9A5B00]',
  },
};

function WhyCardIcon({ id }: { id: string }) {
  const props = {
    className: 'w-5 h-5',
    strokeWidth: 1.85,
    'aria-hidden': true as const,
  };
  if (id === 'free-everyone') return <ShieldCheck {...props} />;
  if (id === 'no-login') return <Search {...props} />;
  if (id === 'free-cv') return <FileText {...props} />;
  return <Briefcase {...props} />;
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
}: {
  jobs: Job[];
  tenders: Tender[];
  posts?: BlogPost[];
  todayAd: string;
  facetCounts?: FacetCounts;
  siteSettings?: SiteSettings;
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
  const [liveNepalAd, setLiveNepalAd] = useState(() => todayAd);
  const [typedPlaceholder, setTypedPlaceholder] = useState<string>(copy.searchPlaceholders[0]);

  useEffect(() => {
    heroEntrancePlayed = true;
    setLiveNepalAd(getTodayNepalAd());
  }, []);

  const heroDateParts = formatHeroDateParts(liveNepalAd || todayAd, lang, copy);

  useEffect(() => {
    const phrases = copy.searchPlaceholders;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (searchFocused || keyword.length > 0 || reduced) {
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
  const fallbackCategoryCounts: Record<string, number> = {};
  for (const job of openOfficeJobsList) {
    if (job.location && job.location !== 'Nepal') {
      fallbackDistrictCounts[job.location] = (fallbackDistrictCounts[job.location] || 0) + 1;
    }
    fallbackCategoryCounts[job.category] = (fallbackCategoryCounts[job.category] || 0) + 1;
  }

  const fallbackTenderSectorCounts: Record<string, number> = {};
  for (const tender of openTendersList) {
    fallbackTenderSectorCounts[tender.sector] =
      (fallbackTenderSectorCounts[tender.sector] || 0) + 1;
  }

  const districtCountsMap = facetCounts?.jobDistricts || fallbackDistrictCounts;
  const categoryCountsMap = facetCounts?.jobCategories || fallbackCategoryCounts;
  const tenderSectorCountsMap = facetCounts?.tenderSectors || fallbackTenderSectorCounts;

  const totalOpenJobs = facetCounts?.totalOpenJobs ?? openOfficeJobsList.length;
  const totalOpenTenders = facetCounts?.totalOpenTenders ?? openTendersList.length;
  const activeDistrictCount = Object.values(districtCountsMap).filter((n) => n > 0).length;

  const {
    featured: featuredHomeJobs,
    latest: latestJobs,
    skilledField: skilledFieldHomeJobs,
  } = groupHomeJobs(openJobsList, todayAd);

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

  const visibleCategories = getHomeVisibleCategories(categoryCountsMap, 6);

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
      case 'categories':
        if (!settings.homeShowCategories) return null;
        return (
          <section key="categories" className="page-container py-7 sm:py-9">
            {visibleCategories.length > 0 && (
              <>
                <RevealSection>
                  <SectionHeading
                    title={copy.categoriesTitle}
                    viewAllTo="/jobs"
                    viewAllLabel={copy.allJobsLink}
                    className="mb-4"
                  />
                </RevealSection>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                  {visibleCategories.map(({ cat, count }, idx) => {
                    const catStyle = CATEGORY_STYLE_MAP[cat] || CATEGORY_STYLE_MAP.Other;
                    const cardHref =
                      cat === 'Skilled & Field'
                        ? '/kaam'
                        : `/jobs/category/${jobCategoryToSlug(cat)}`;
                    return (
                      <RevealGridItem key={cat} index={idx}>
                        <Link
                          to={cardHref}
                          className={`group relative overflow-hidden rounded-xl bg-white border border-[#E2ECF7] ${catStyle.hoverBorder} px-2.5 py-2.5 sm:px-3.5 sm:py-3 min-h-[56px] flex items-center gap-2.5 sm:gap-3 min-w-0 shadow-[0_2px_8px_rgba(30,78,140,0.04)] hover:shadow-[0_8px_22px_rgba(30,78,140,0.1)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 transition-all duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2`}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute -right-4 -top-4 w-16 h-16 rounded-full opacity-55 group-hover:opacity-100 group-hover:scale-125 transition-all duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${catStyle.tintBg}`}
                          />
                          <span
                            className={`relative z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0 ${catStyle.iconBg}`}
                          >
                            <JobCategoryIcon category={cat} size={20} className="!text-white" />
                          </span>
                          <div className="relative z-10 min-w-0 flex-1">
                            <p
                              className={`font-heading font-semibold text-[13px] sm:text-[14px] text-[#1F2A37] group-hover:text-[#1E4E8C] truncate transition-colors ${
                                lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                              }`}
                            >
                              {translateJobCategory(cat, lang)}
                            </p>
                            <p className="text-[12px] text-[#5B6B7E] mt-0.5 tabular-nums truncate">
                              {`${formatStatNumber(count, lang)} ${
                                count === 1 ? copy.openJobSingular : copy.openJobsPlural
                              }`}
                            </p>
                          </div>
                          <span
                            aria-hidden="true"
                            className="relative z-10 hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F4F8FD] text-[#5B6B7E] group-hover:bg-[#EAF3FC] group-hover:text-[#1E4E8C] group-hover:translate-x-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 shrink-0"
                          >
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                          </span>
                        </Link>
                      </RevealGridItem>
                    );
                  })}
                </div>
              </>
            )}

            <AdSlot placement="home_banner" className="mt-5" />
          </section>
        );

      case 'latestJobs':
        if (!settings.homeShowLatestJobs) return null;
        return (
          <section
            key="latestJobs"
            className="page-container py-9 sm:py-14 border-t border-[#E2ECF7] space-y-8"
          >
            {featuredHomeJobs.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] flex items-center gap-2">
                    <Star className="w-5 h-5 fill-[#F5A623] text-[#D97706]" aria-hidden="true" />
                    <span>{copy.featuredJobsHeading}</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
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
                <SectionHeading
                  title={copy.latestJobsTitle}
                  subtitle={copy.latestJobsSubtitle}
                  viewAllTo="/jobs"
                  viewAllLabel={copy.viewAllJobs}
                />
              </RevealSection>

              {latestJobs.length === 0 && featuredHomeJobs.length === 0 ? (
                <RevealSection>
                  <EmptyState
                    variant="jobs"
                    title={copy.noOpenJobsTitle}
                    description={copy.noOpenJobsBody}
                    actionLabel={copy.postJobCtaDefault}
                    actionTo="/post-job"
                  />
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
                <Link to="/jobs" className="btn-secondary group">
                  <span>{copy.viewAllJobs}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>

            {/* Slim Teal Kaam (Field & Skilled) Strip */}
            <div className="rounded-2xl bg-[#F0FDF9] border border-[#0F766E]/25 px-4 py-4 sm:px-5 sm:py-4.5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`font-heading text-sm sm:text-base font-bold text-[#0F766E] ${
                        lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                      }`}
                    >
                      {copy.skilledStripTitle}
                    </p>
                    {skilledFieldHomeJobs.length === 0 && (
                      <p className="text-xs text-[#1F2A37]/80">{copy.skilledStripEmpty}</p>
                    )}
                  </div>
                </div>

                <Link
                  to={skilledFieldHomeJobs.length === 0 ? '/kaam/post' : '/kaam'}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>
                    {skilledFieldHomeJobs.length === 0
                      ? copy.skilledStripPostCta
                      : copy.skilledStripCta}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {skilledFieldHomeJobs.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {skilledFieldHomeJobs.map((fj) => (
                    <HomeKaamStripCard key={fj.id} fj={fj} lang={lang} />
                  ))}
                </div>
              )}
            </div>
          </section>
        );

      case 'latestTenders':
        if (!settings.homeShowLatestTenders) return null;
        return (
          <section
            key="latestTenders"
            className="page-container py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <RevealSection>
              <SectionHeading
                title={copy.latestTendersTitle}
                subtitle={copy.latestTendersSubtitle}
                viewAllTo="/tenders"
                viewAllLabel={copy.viewAllTenders}
              />
            </RevealSection>

            {latestTenders.length === 0 ? (
              <RevealSection>
                <EmptyState
                  variant="tenders"
                  title={copy.noOpenTendersTitle}
                  description={copy.noOpenTendersBody}
                  actionLabel={copy.browseAllJobsBtn}
                  actionTo="/jobs"
                />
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
                  <Link to="/tenders" className="btn-secondary w-full group">
                    <span>{copy.viewAllTenders}</span>
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </>
            )}

            <div className="mt-10 pt-8 border-t border-[#E2ECF7]">
              <RevealSection>
                <SectionHeading
                  title={copy.tenderSectorsTitle}
                  viewAllTo="/tenders"
                  viewAllLabel={copy.allSectorsLink}
                  className="mb-4"
                />
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-3">
                  {visibleTenderSectors.map(({ sector, count }) => {
                    const sectorStyle =
                      TENDER_SECTOR_STYLE_MAP[sector] ||
                      TENDER_SECTOR_STYLE_MAP['Consulting & Services'];
                    return (
                      <Link
                        key={sector}
                        to={`/tenders/sector/${tenderSectorToSlug(sector)}`}
                        className={`group relative overflow-hidden rounded-xl bg-white border border-[#E2ECF7] ${sectorStyle.hoverBorder} px-2.5 py-2.5 sm:px-3.5 sm:py-3 min-h-[56px] flex items-center gap-2.5 sm:gap-3 min-w-0 shadow-[0_2px_8px_rgba(30,78,140,0.04)] hover:shadow-[0_8px_22px_rgba(30,78,140,0.1)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 transition-all duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -right-4 -top-4 w-16 h-16 rounded-full opacity-55 group-hover:opacity-100 group-hover:scale-125 transition-all duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${sectorStyle.tintBg}`}
                        />
                        <span
                          className={`relative z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0 ${sectorStyle.iconBg}`}
                        >
                          <TenderSectorIcon sector={sector} size={20} className="!text-white" />
                        </span>
                        <div className="relative z-10 min-w-0 flex-1">
                          <p
                            className={`font-heading font-semibold text-[13px] sm:text-[14px] text-[#1F2A37] group-hover:text-[#1E4E8C] truncate transition-colors ${
                              lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                            }`}
                          >
                            {translateTenderSector(sector, lang)}
                          </p>
                          {count > 0 && (
                            <p className="text-[12px] text-[#5B6B7E] mt-0.5 tabular-nums truncate">
                              {`${formatStatNumber(count, lang)} ${
                                count === 1
                                  ? tenderSectorCopy.openNoticeSingular
                                  : tenderSectorCopy.openNoticesPlural
                              }`}
                            </p>
                          )}
                        </div>
                        <span
                          aria-hidden="true"
                          className="relative z-10 hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F4F8FD] text-[#5B6B7E] group-hover:bg-[#EAF3FC] group-hover:text-[#1E4E8C] group-hover:translate-x-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 shrink-0"
                        >
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                        </span>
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
            className="relative overflow-hidden bg-[linear-gradient(180deg,#F8FBFF_0%,#FFFFFF_100%)] border-t border-[#E2ECF7]"
          >
            <DhakaPatternOverlay stroke="#2F73BF" className="opacity-[0.03]" />
            <div className="relative z-10 page-container py-10 sm:py-12">
              <RevealSection className="text-center max-w-[680px] mx-auto">
                <p className="text-xs font-semibold text-[#2F73BF] tracking-wide">
                  {copy.whyEyebrow}
                </p>
                <h2 className={`${SECTION_H2_CLASS} mt-1.5 text-balance`}>{copy.whyTitle}</h2>
                <span
                  aria-hidden="true"
                  className="block mx-auto mt-2.5 h-[3px] w-12 rounded-full bg-[#F5A623]"
                />
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#5B6B7E]">
                  {copy.whyIntro}
                </p>
              </RevealSection>

              <div className="mt-7 sm:mt-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-stretch">
                {copy.whyCards.map((card, idx) => {
                  const style =
                    WHY_CARD_STYLES[card.id] || WHY_CARD_STYLES['free-everyone'];
                  return (
                    <RevealGridItem key={card.id} index={idx} className="h-full">
                      <div
                        className={`group relative overflow-hidden rounded-xl bg-white border border-[#E2ECF7] ${style.hoverBorder} p-4 sm:p-5 flex flex-col items-start h-full shadow-[0_2px_8px_rgba(30,78,140,0.04)] hover:shadow-[0_10px_24px_rgba(30,78,140,0.09)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 transition-all duration-200 motion-reduce:transition-none`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -right-5 -top-5 w-20 h-20 rounded-full opacity-50 group-hover:opacity-90 group-hover:scale-125 transition-all duration-300 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${style.tintBg}`}
                        />
                        <div className="relative z-10 flex items-center justify-between gap-3 w-full">
                          <span
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-hover:rotate-0 ${style.iconBg}`}
                          >
                            <WhyCardIcon id={card.id} />
                          </span>
                          <span
                            className={`text-xs font-semibold whitespace-nowrap ${style.tagColor}`}
                          >
                            {card.pill}
                          </span>
                        </div>
                        <h3
                          className={`relative z-10 font-heading text-[15px] sm:text-base font-bold text-[#1F2A37] group-hover:text-[#1E4E8C] mt-3.5 transition-colors ${
                            lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : 'leading-snug'
                          }`}
                        >
                          {card.title}
                        </h3>
                        <p className="relative z-10 mt-1.5 text-[13.5px] sm:text-sm leading-relaxed text-[#5B6B7E] flex-1">
                          {card.description}
                        </p>
                      </div>
                    </RevealGridItem>
                  );
                })}
              </div>

              <RevealSection className="mt-7 sm:mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link to="/jobs" className="btn-primary group">
                  <span>{copy.whyBrowseJobsCta}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
                <Link to="/resume-builder" className="btn-secondary group">
                  <span>{copy.whyBuildCvCta}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
                <Link to="/post-job" className="btn-secondary group">
                  <span>{copy.whyPostJobCta}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.75}
                    aria-hidden="true"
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
              <div className="bg-[#EAF3FC] rounded-2xl border border-[#D3E4F6] p-6 sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    {resumeEyebrowText && (
                      <p className="text-[13px] font-semibold tracking-wide text-[#2F73BF] uppercase">
                        {resumeEyebrowText}
                      </p>
                    )}
                    <SectionHeading
                      title={resumeHeadlineText}
                      titleColorClass="text-[#1E4E8C]"
                      className="mb-0"
                    />
                    {resumeBodyText && (
                      <p className="body-text max-w-xl">{resumeBodyText}</p>
                    )}
                    <ul className="space-y-2 pt-1">
                      {copy.resumeBenefits.map((benefit) => (
                        <li
                          key={benefit}
                          className="flex items-start gap-2.5 text-sm font-medium text-[#1F2A37]"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-[#2F73BF] shrink-0 mt-0.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <Link to="/resume-builder" className="btn-primary group">
                        <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>{resumeCtaText}</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                          strokeWidth={1.75}
                          aria-hidden="true"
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
              <div className="relative overflow-hidden rounded-2xl border border-[#D3E4F6] border-t-4 border-t-[#F5A623] bg-[linear-gradient(135deg,#FFFFFF_0%,#F8FBFF_65%,#EAF3FC_100%)] p-6 sm:p-10 lg:p-12 shadow-[0_8px_28px_rgba(30,78,140,0.06)]">
                <DhakaPatternOverlay stroke="#2F73BF" className="opacity-[0.03]" />
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                  <div className="lg:col-span-6 space-y-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3DC] border border-[#F5A623]/30 px-3 py-1 text-xs font-semibold text-[#9A5B00]">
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
                          className="inline-flex items-center gap-2 text-sm font-medium text-[#1F2A37]"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-[#2F73BF] shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="pt-2">
                      <Link to="/post-job" className="btn-primary group">
                        <Briefcase className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>{postJobCtaText}</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                          strokeWidth={1.75}
                          aria-hidden="true"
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
            className="page-container py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <RevealSection>
              <SectionHeading
                title={copy.guidesTitle}
                subtitle={copy.guidesSubtitle}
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
                      <h3 className="card-title group-hover:text-[#1E4E8C] transition-colors">
                        {post.title}
                      </h3>
                      <p className="text-[13px] sm:text-sm text-[#5B6B7E] line-clamp-2 leading-relaxed">
                        {post.excerpt}
                      </p>
                    </div>
                    <div className="pt-2.5 border-t border-[#E2ECF7] flex items-center justify-between text-[13px] text-[#5B6B7E] tabular-nums">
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
            className="relative overflow-hidden bg-[linear-gradient(135deg,#1E4E8C_0%,#2F73BF_100%)] text-white"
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
                className={`font-heading font-bold text-[28px] sm:text-[40px] text-white text-balance ${
                  lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-[1.15]'
                }`}
              >
                {closingCtaHeadlineText}
              </h2>
              <p
                className={`mt-3 text-[16px] sm:text-[18px] text-white/85 max-w-[640px] mx-auto ${
                  lang === 'ne' ? 'leading-[1.7] tracking-normal' : 'leading-[1.6]'
                }`}
              >
                {closingCtaSubtitleText}
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <Link
                  to="/jobs"
                  className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-white text-[#1E4E8C] hover:bg-[#EAF3FC] active:scale-[0.98] font-semibold text-[15px] transition-all"
                >
                  {copy.closingCtaBrowseJobs}
                </Link>
                <Link
                  to="/resume-builder"
                  className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl border border-white/80 text-white hover:bg-white/10 active:scale-[0.98] font-semibold text-[15px] transition-all"
                >
                  {copy.closingCtaBuildCv}
                </Link>
                <Link
                  to="/post-job"
                  className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl border border-white/80 text-white hover:bg-white/10 active:scale-[0.98] font-semibold text-[15px] transition-all"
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
  const heroStats: Array<{ key: string; numericValue: number; label: string }> = [
    ...(totalOpenJobs > 0
      ? [
          {
            key: 'jobs',
            numericValue: totalOpenJobs,
            label: copy.statJobsLabel,
          },
        ]
      : []),
    ...(totalOpenTenders > 0
      ? [
          {
            key: 'tenders',
            numericValue: totalOpenTenders,
            label: copy.statTendersLabel,
          },
        ]
      : []),
    {
      key: 'districts',
      numericValue: districtsCoveredCount,
      label: copy.statDistrictsLabel,
    },
  ];

  return (
    <div>
      {/* Hero Section — Himalaya Sunrise & Nepal identity */}
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#EAF3FC_0%,#F7FBFF_70%,#FFFFFF_100%)]">
        <HeroScene />

        <div className="relative z-10 max-w-[980px] mx-auto px-4 sm:px-6 pt-[28px] sm:pt-[40px] pb-[56px] sm:pb-[72px] text-center">
          {/* 1) Date greeting pill */}
          <div
            className={`mb-2.5 sm:mb-3 flex justify-center ${
              shouldAnimateHero ? 'hero-stagger-item hero-delay-0' : ''
            }`}
          >
            <p className="inline-flex items-center justify-center gap-1.5 h-[26px] sm:h-[28px] pl-1 pr-2.5 sm:pr-3 rounded-full bg-white/90 backdrop-blur-sm border border-[#CFE2F7] shadow-[0_2px_10px_rgba(30,78,140,0.07)] text-[12px] sm:text-[12.5px] font-medium text-[#1E4E8C] leading-[1.4] tracking-normal whitespace-nowrap max-w-full">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-full bg-[linear-gradient(135deg,#EAF3FC_0%,#DCEBFA_100%)] shrink-0"
              >
                <Calendar
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#2F73BF]"
                  strokeWidth={2.25}
                />
              </span>
              {heroDateParts.prefix ? (
                <span className="truncate">
                  {heroDateParts.prefix.includes('·') ? (
                    <>
                      <span className="font-semibold text-[#1E4E8C]">
                        {heroDateParts.prefix.split('·')[0].trim()}
                      </span>
                      <span aria-hidden="true" className="text-[#F5A623] font-bold mx-1">
                        ·
                      </span>
                      <span className="text-[#334155]">
                        {heroDateParts.prefix.split('·').slice(1).join('·').trim()}
                      </span>
                    </>
                  ) : (
                    heroDateParts.prefix
                  )}
                  {heroDateParts.weekdaySuffix && (
                    <span className="hidden sm:inline text-[#5B6B7E]">
                      {heroDateParts.weekdaySuffix}
                    </span>
                  )}
                </span>
              ) : (
                <span>{'\u00A0'}</span>
              )}
            </p>
          </div>

          {/* 2) Headline */}
          <h1
            className={`mb-4 mx-auto max-w-[900px] text-balance font-heading font-bold text-[clamp(2rem,4.6vw,3.5rem)] text-[#1E4E8C] ${
              lang === 'ne'
                ? 'tracking-normal! leading-[1.35]!'
                : 'tracking-[-0.01em] leading-[1.15]'
            } ${shouldAnimateHero ? 'hero-stagger-item hero-delay-1' : ''}`}
          >
            {heroHeadlineText}
          </h1>

          {/* 4) Search bar */}
          <form
            onSubmit={handleSearch}
            className={`mx-auto mb-6 sm:mb-[28px] w-full max-w-[760px] sm:h-16 bg-white/95 backdrop-blur-sm border border-[#D3E4F6] ring-4 ring-[#2F73BF]/[0.06] focus-within:ring-[#2F73BF]/15 focus-within:border-[#2F73BF] shadow-[0_10px_28px_rgba(30,78,140,0.09)] rounded-2xl sm:rounded-full p-2 sm:px-2 sm:py-1.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-1.5 text-left transition-all ${
              shouldAnimateHero ? 'hero-stagger-item hero-delay-3' : ''
            }`}
          >
            <div className="flex-1 min-w-0 flex items-center gap-2 px-3 min-h-[44px] sm:h-[50px]">
              <label htmlFor="hero-job-keyword" className="sr-only">
                {copy.searchSrLabel}
              </label>
              <Search
                className="w-[18px] h-[18px] text-[#2F73BF] shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                id="hero-job-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                placeholder={typedPlaceholder}
                className="w-full min-w-0 min-h-[44px] sm:h-[50px] bg-transparent text-[16px] text-[#1F2A37] placeholder:text-[#5B6B7E] focus:outline-none"
              />
            </div>

            <div className="sm:w-44 min-w-0 flex items-center gap-1.5 px-3 min-h-[44px] sm:h-[50px] rounded-xl sm:rounded-full bg-[#F4F8FD] hover:bg-[#EAF3FC] transition-colors">
              <label htmlFor="hero-job-district" className="sr-only">
                {copy.allNepal}
              </label>
              <MapPin
                className="w-4 h-4 text-[#2F73BF] shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <select
                id="hero-job-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-w-0 min-h-[44px] sm:h-[50px] bg-transparent text-[16px] sm:text-[14px] font-medium text-[#1E4E8C] focus:outline-none cursor-pointer"
              >
                <option value="">{copy.allNepal}</option>
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {translateLocation(d, lang)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="group w-full sm:w-auto min-h-[44px] sm:h-[50px] px-6 rounded-xl sm:rounded-full bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] hover:opacity-95 active:scale-[0.98] text-white text-[16px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer"
            >
              <span>{copy.searchButton}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          </form>

          {/* 5) Live Stats Row */}
          <div
            className={`flex flex-wrap sm:flex-nowrap items-center justify-center gap-x-[14px] gap-y-4 sm:gap-x-[24px] ${
              shouldAnimateHero ? 'hero-stagger-item hero-delay-4' : ''
            }`}
          >
            {heroStats.map((stat, idx) => (
              <React.Fragment key={stat.key}>
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="h-8 w-px bg-[#D3E4F6] shrink-0"
                  />
                )}
                <div className="text-center">
                  <div className="font-heading font-semibold text-[24px] sm:text-[28px] leading-tight text-[#1E4E8C] tabular-nums">
                    <CountUpNumber target={stat.numericValue} lang={lang} />
                  </div>
                  <div className="text-[13px] sm:text-[14px] text-[#475569] mt-1 leading-[1.4] whitespace-nowrap">
                    {stat.label}
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {settings.homeSectionOrder.map((key) => renderSection(key))}
    </div>
  );
}

function HomeKaamStripCard({ fj, lang }: { fj: Job; lang: 'en' | 'ne' }) {
  const copy = SITE_COPY[lang].jobCard;
  const payLabel = formatSkilledFieldPay(fj, lang);
  const workTypeLabel = extractSkilledFieldWorkType(fj, lang);
  const placeLabel = extractSkilledFieldPlace(fj, lang) || translateLocation(fj.location, lang);
  const urgent = isSkilledFieldUrgent(fj);
  const callEnabled = isKaamCallEnabled(fj);
  const contactUnavailable = isKaamContactUnavailable(fj);
  const { revealed, loadingChannel, error, triggerReveal, retryReveal } = useKaamReveal(
    fj,
    copy.revealContactError
  );

  return (
    <div className="rounded-xl bg-white border border-[#0F766E]/20 p-3 flex flex-col justify-between gap-2 shadow-[0_1px_4px_rgba(15,118,110,0.06)] min-w-0">
      <div className="flex items-center justify-between gap-2.5 min-w-0">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="font-heading text-sm font-extrabold text-[#1E4E8C] tabular-nums truncate">
              {payLabel}
            </p>
            {urgent && (
              <span className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold bg-[#FEF3DC] text-[#9A5B00] shrink-0">
                {copy.urgentBadge}
              </span>
            )}
          </div>
          <Link
            to={`/jobs/${fj.slug}`}
            className={`block font-heading text-xs sm:text-sm font-bold text-[#1F2A37] hover:text-[#0F766E] truncate ${
              lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
            }`}
          >
            {workTypeLabel}
          </Link>
          {fj.company && (
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[#5B6B7E] truncate max-w-full">
                {fj.company}
              </span>
              {fj.panVerified === true && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7] whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{copy.panVerifiedBadge}</span>
                </span>
              )}
            </div>
          )}
          {placeLabel && (
            <p className="inline-flex items-center gap-1 text-xs text-[#5B6B7E] truncate max-w-full">
              <MapPin className="w-3 h-3 text-[#0F766E] shrink-0" aria-hidden="true" />
              <span className="truncate">{placeLabel}</span>
            </p>
          )}
        </div>

        {contactUnavailable ? (
          <Link
            to={`/jobs/${fj.slug}`}
            className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2ECF7] text-[#5B6B7E] text-xs font-semibold whitespace-nowrap shrink-0 hover:border-[#2F73BF] transition-colors"
          >
            {copy.viewBtn}
          </Link>
        ) : !callEnabled ? (
          <Link
            to={`/jobs/${fj.slug}`}
            className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded-xl bg-[#F0FDF9] border border-[#0F766E]/25 text-[#0F766E] text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#CCFBF1] transition-colors"
          >
            {copy.viewBtn}
          </Link>
        ) : revealed?.telHref ? (
          <a
            href={revealed.telHref}
            aria-label={`${copy.callBtn}: ${revealed.phone}`}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-semibold whitespace-nowrap tabular-nums shrink-0 transition-colors"
          >
            <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{revealed.phone}</span>
          </a>
        ) : (
          <button
            type="button"
            disabled={loadingChannel !== null}
            onClick={() => void triggerReveal('call', true)}
            aria-label={`${copy.callBtn}: ${workTypeLabel}`}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-70 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {loadingChannel === 'call' ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{loadingChannel === 'call' ? copy.revealingNumber : copy.callBtn}</span>
          </button>
        )}
      </div>

      {contactUnavailable && (
        <p
          className={`text-[11px] font-medium text-[#5B6B7E] ${
            lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
          }`}
        >
          {copy.employerNotTakingCalls}
        </p>
      )}

      {error && (
        <div
          role="status"
          className={`flex flex-wrap items-center gap-2 text-[11px] font-medium text-rose-700 ${
            lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
          }`}
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => retryReveal()}
            className="underline font-semibold text-[#1E4E8C] cursor-pointer"
          >
            {copy.retryBtn}
          </button>
        </div>
      )}
    </div>
  );
}
