import React, { useState } from 'react';
import {
  Search,
  MapPin,
  ArrowRight,
  Laptop,
  Landmark,
  GraduationCap,
  HeartPulse,
  Globe2,
  HardHat,
  TrendingUp,
  Utensils,
  Building,
  FileText,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import type {
  BlogPost,
  FacetCounts,
  HomeSectionKey,
  Job,
  JobCategory,
  SiteSettings,
  Tender,
} from '../types/portal';
import { JOB_CATEGORIES, NEPAL_DISTRICTS, TENDER_SECTORS } from '../types/portal';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { formatAdDate, isJobExpired, isTenderClosed } from '../lib/bsDate';
import {
  districtToSlug,
  getTopLocationDistricts,
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../lib/landingData';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer';
import { formatStatNumber, SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { JobCard } from '../components/JobCard';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';
import { SectionHeading } from '../components/SectionHeading';
import { EmptyState } from '../components/EmptyState';

const CATEGORY_ICONS: Record<JobCategory, React.ReactNode> = {
  IT: <Laptop className="w-4 h-4 text-[#2F73BF]" />,
  'Banking & Finance': <Landmark className="w-4 h-4 text-[#2F73BF]" />,
  Education: <GraduationCap className="w-4 h-4 text-[#2F73BF]" />,
  Health: <HeartPulse className="w-4 h-4 text-[#2F73BF]" />,
  'NGO/INGO': <Globe2 className="w-4 h-4 text-[#2F73BF]" />,
  Engineering: <HardHat className="w-4 h-4 text-[#2F73BF]" />,
  'Sales & Marketing': <TrendingUp className="w-4 h-4 text-[#2F73BF]" />,
  Hospitality: <Utensils className="w-4 h-4 text-[#2F73BF]" />,
  Government: <Building className="w-4 h-4 text-[#2F73BF]" />,
};

function MiniCvMockup() {
  return (
    <div className="w-full max-w-[264px] mx-auto" aria-hidden="true">
      <svg
        viewBox="0 0 264 372"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto rounded-2xl border border-[#D3E4F6] bg-white shadow-[0_12px_32px_rgba(30,78,140,0.12)]"
      >
        <rect width="264" height="372" rx="14" fill="#FFFFFF" />
        {/* Top Colored Header Strip */}
        <rect x="0" y="0" width="264" height="74" fill="#1E4E8C" />
        <circle cx="38" cy="37" r="18" fill="#DCEBFA" />
        <circle cx="38" cy="33" r="6" fill="#1E4E8C" />
        <path
          d="M27 48C27 42.5 31.5 39 38 39C44.5 39 49 42.5 49 48"
          fill="#1E4E8C"
        />
        <rect x="68" y="22" width="128" height="10" rx="5" fill="#FFFFFF" />
        <rect x="68" y="38" width="94" height="6" rx="3" fill="#DCEBFA" />
        <rect x="68" y="51" width="44" height="4" rx="2" fill="#4A90D9" />
        <rect x="118" y="51" width="52" height="4" rx="2" fill="#4A90D9" />
        <rect x="0" y="71" width="264" height="3" fill="#F5A623" />

        {/* Profile Summary */}
        <rect x="20" y="92" width="66" height="6" rx="3" fill="#1E4E8C" />
        <rect x="20" y="106" width="224" height="4.5" rx="2.25" fill="#DCEBFA" />
        <rect x="20" y="116" width="210" height="4.5" rx="2.25" fill="#DCEBFA" />
        <rect x="20" y="126" width="176" height="4.5" rx="2.25" fill="#E2ECF7" />

        {/* Divider */}
        <line x1="20" y1="144" x2="244" y2="144" stroke="#E2ECF7" strokeWidth="1" />

        {/* Experience Block 1 */}
        <rect x="20" y="156" width="84" height="6" rx="3" fill="#1E4E8C" />
        <rect x="20" y="170" width="118" height="5.5" rx="2.75" fill="#2F73BF" />
        <rect x="196" y="171" width="48" height="4" rx="2" fill="#DCEBFA" />
        <circle cx="23" cy="185" r="2" fill="#4A90D9" />
        <rect x="30" y="183" width="198" height="4" rx="2" fill="#E2ECF7" />
        <circle cx="23" cy="195" r="2" fill="#4A90D9" />
        <rect x="30" y="193" width="182" height="4" rx="2" fill="#E2ECF7" />
        <circle cx="23" cy="205" r="2" fill="#4A90D9" />
        <rect x="30" y="203" width="164" height="4" rx="2" fill="#E2ECF7" />

        {/* Experience Block 2 */}
        <rect x="20" y="220" width="110" height="5.5" rx="2.75" fill="#2F73BF" />
        <rect x="196" y="221" width="48" height="4" rx="2" fill="#DCEBFA" />
        <circle cx="23" cy="235" r="2" fill="#4A90D9" />
        <rect x="30" y="233" width="192" height="4" rx="2" fill="#E2ECF7" />
        <circle cx="23" cy="245" r="2" fill="#4A90D9" />
        <rect x="30" y="243" width="174" height="4" rx="2" fill="#E2ECF7" />

        {/* Divider */}
        <line x1="20" y1="262" x2="244" y2="262" stroke="#E2ECF7" strokeWidth="1" />

        {/* Skills Chips (3 prominent chips + balanced row) */}
        <rect x="20" y="274" width="54" height="6" rx="3" fill="#1E4E8C" />
        <rect x="20" y="288" width="66" height="18" rx="9" fill="#EAF3FC" stroke="#D3E4F6" />
        <rect x="31" y="295" width="44" height="4" rx="2" fill="#1E4E8C" />
        <rect x="92" y="288" width="74" height="18" rx="9" fill="#EAF3FC" stroke="#D3E4F6" />
        <rect x="103" y="295" width="52" height="4" rx="2" fill="#1E4E8C" />
        <rect x="172" y="288" width="70" height="18" rx="9" fill="#EAF3FC" stroke="#D3E4F6" />
        <rect x="183" y="295" width="48" height="4" rx="2" fill="#1E4E8C" />

        {/* Education Footer Section */}
        <line x1="20" y1="320" x2="244" y2="320" stroke="#E2ECF7" strokeWidth="1" />
        <rect x="20" y="330" width="70" height="5.5" rx="2.75" fill="#1E4E8C" />
        <rect x="20" y="343" width="142" height="4.5" rx="2.25" fill="#4A90D9" />
        <rect x="20" y="353" width="106" height="4" rx="2" fill="#DCEBFA" />
      </svg>
    </div>
  );
}

function PostJobIllustration() {
  return (
    <svg
      width="176"
      height="148"
      viewBox="0 0 176 148"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="w-44 h-auto shrink-0"
    >
      <circle cx="88" cy="76" r="58" fill="#DCEBFA" />
      {/* Person torso & head */}
      <circle cx="52" cy="46" r="14" fill="#1E4E8C" />
      <path
        d="M28 118C28 94 38 78 52 78C66 78 76 94 76 118H28Z"
        fill="#4A90D9"
      />
      {/* Arm holding job card */}
      <path
        d="M66 90L88 84"
        stroke="#1E4E8C"
        strokeWidth="7"
        strokeLinecap="round"
      />
      {/* Job card */}
      <rect
        x="76"
        y="40"
        width="76"
        height="72"
        rx="10"
        fill="#FFFFFF"
        stroke="#1E4E8C"
        strokeWidth="2.5"
      />
      <rect x="88" y="54" width="38" height="6" rx="3" fill="#1E4E8C" />
      <rect x="88" y="66" width="52" height="4.5" rx="2.25" fill="#4A90D9" />
      <rect x="88" y="76" width="44" height="4.5" rx="2.25" fill="#DCEBFA" />
      <rect x="88" y="88" width="46" height="12" rx="6" fill="#F5A623" />
      <circle cx="144" cy="40" r="8" fill="#F5A623" />
      <path
        d="M140.5 40L143 42.5L147.5 37.5"
        stroke="#1E4E8C"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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

  const settings = mergeSiteSettings(siteSettings);
  const copy = SITE_COPY[lang].home;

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
  const openTendersList = tenders.filter(
    (t) => t.status === 'published' && !isTenderClosed(t.closingDate, todayAd)
  );

  const fallbackDistrictCounts: Record<string, number> = {};
  const fallbackCategoryCounts: Record<string, number> = {};
  for (const job of openJobsList) {
    fallbackDistrictCounts[job.location] = (fallbackDistrictCounts[job.location] || 0) + 1;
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

  const totalOpenJobs = facetCounts?.totalOpenJobs ?? openJobsList.length;
  const totalOpenTenders = facetCounts?.totalOpenTenders ?? openTendersList.length;
  const activeDistrictCount = Object.values(districtCountsMap).filter((n) => n > 0).length;

  const latestJobs = [...jobs]
    .sort((a, b) => {
      const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
      const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
      if (aExp !== bExp) return aExp - bExp;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.publishedAt.localeCompare(a.publishedAt);
    })
    .slice(0, 6);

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

  const sortedCategories = JOB_CATEGORIES.map((cat, idx) => ({
    cat,
    idx,
    count: categoryCountsMap[cat] ?? 0,
  })).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.idx - b.idx;
  });
  const activeCategories = sortedCategories.filter((c) => c.count > 0);
  const visibleCategories =
    activeCategories.length >= 4 ? activeCategories : sortedCategories;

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

  const activeLocations = getTopLocationDistricts(districtCountsMap, 12, false);
  const topLocations =
    activeLocations.length >= 4
      ? activeLocations
      : getTopLocationDistricts(districtCountsMap, 12, true);

  const isDefaultHeroHeadline =
    settings.homeHeroHeadline === DEFAULT_SITE_SETTINGS.homeHeroHeadline ||
    settings.homeHeroHeadline === 'Find your next job in Nepal';
  const heroHeadlineText =
    lang === 'ne' && isDefaultHeroHeadline
      ? copy.heroHeadlineDefault
      : settings.homeHeroHeadline;

  const resumeHeadlineText =
    lang === 'ne' && settings.homeResumeHeadline === DEFAULT_SITE_SETTINGS.homeResumeHeadline
      ? copy.resumeHeadlineDefault
      : settings.homeResumeHeadline;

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

  const postJobCtaText =
    lang === 'ne' && settings.homePostJobCtaText === DEFAULT_SITE_SETTINGS.homePostJobCtaText
      ? copy.postJobCtaDefault
      : settings.homePostJobCtaText;

  const quickSearches = [
    { label: copy.quickBanking, to: '/jobs/category/banking-finance' },
    { label: copy.quickIt, to: '/jobs/category/it' },
    { label: copy.quickNgo, to: '/jobs/category/ngo-ingo' },
    { label: copy.quickKathmandu, to: '/jobs/location/kathmandu' },
  ];

  const neClass = lang === 'ne' ? 'font-nepali' : '';

  const renderSection = (key: HomeSectionKey): React.ReactNode => {
    switch (key) {
      case 'categories':
        if (!settings.homeShowCategories) return null;
        return (
          <section key="categories" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-12">
            <SectionHeading
              title={copy.categoriesTitle}
              viewAllTo="/jobs"
              viewAllLabel={copy.allJobsLink}
              langClass={neClass}
              className="mb-5"
            />

            <div className="flex flex-wrap gap-2.5">
              {visibleCategories.map(({ cat, count }) => (
                <Link
                  key={cat}
                  to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                  className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#2F73BF] text-[#1E4E8C] hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 group"
                >
                  <span className="transition-colors group-hover:[&>svg]:text-white">
                    {CATEGORY_ICONS[cat]}
                  </span>
                  <span>{cat}</span>
                  {count > 0 && (
                    <span className="text-[13px] text-[#5B6B7E] group-hover:text-white tabular-nums">
                      ({count})
                    </span>
                  )}
                </Link>
              ))}
            </div>

            <AdSlot placement="home_banner" className="mt-6" />
          </section>
        );

      case 'latestJobs':
        if (!settings.homeShowLatestJobs) return null;
        return (
          <section
            key="latestJobs"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <SectionHeading
              title={copy.latestJobsTitle}
              subtitle={copy.latestJobsSubtitle}
              viewAllTo="/jobs"
              viewAllLabel={copy.viewAllJobs}
              langClass={neClass}
            />

            {latestJobs.length === 0 ? (
              <EmptyState
                variant="jobs"
                title={copy.noOpenJobsTitle}
                description={copy.noOpenJobsBody}
                actionLabel={copy.postJobCtaDefault}
                actionTo="/post-job"
                langClass={neClass}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
                {latestJobs.map((job) => (
                  <JobCard key={job.id} job={job} todayAd={todayAd} />
                ))}
              </div>
            )}
          </section>
        );

      case 'latestTenders':
        if (!settings.homeShowLatestTenders) return null;
        return (
          <section
            key="latestTenders"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <SectionHeading
              title={copy.latestTendersTitle}
              subtitle={copy.latestTendersSubtitle}
              viewAllTo="/tenders"
              viewAllLabel={copy.viewAllTenders}
              langClass={neClass}
            />

            {latestTenders.length === 0 ? (
              <EmptyState
                variant="tenders"
                title={copy.noOpenTendersTitle}
                description={copy.noOpenTendersBody}
                actionLabel={copy.browseAllJobsBtn}
                actionTo="/jobs"
                langClass={neClass}
              />
            ) : (
              <div className="space-y-4">
                {latestTenders.map((tender) => (
                  <TenderRow key={tender.id} tender={tender} todayAd={todayAd} />
                ))}
              </div>
            )}

            <div className="mt-10 pt-8 border-t border-[#E2ECF7]">
              <SectionHeading
                title={copy.tenderSectorsTitle}
                viewAllTo="/tenders"
                viewAllLabel={copy.allSectorsLink}
                langClass={neClass}
                className="mb-4"
              />
              <div className="flex flex-wrap gap-2.5">
                {visibleTenderSectors.map(({ sector, count }) => (
                  <Link
                    key={sector}
                    to={`/tenders/sector/${tenderSectorToSlug(sector)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FBFF] hover:bg-[#EAF3FC] border border-[#E2ECF7] hover:border-[#2F73BF] text-[13px] sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" />
                    <span>{sector}</span>
                    {count > 0 && (
                      <span className="text-[13px] text-[#5B6B7E] tabular-nums">({count})</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );

      case 'locations':
        if (!settings.homeShowLocations) return null;
        return (
          <section
            key="locations"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <SectionHeading
              title={copy.locationsTitle}
              subtitle={copy.locationsSubtitle}
              viewAllTo="/jobs"
              viewAllLabel={copy.allDistrictsLink}
              langClass={neClass}
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {topLocations.map((item) => (
                <Link
                  key={item.district}
                  to={`/jobs/location/${districtToSlug(item.district)}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] hover:border-[#2F73BF] hover:bg-[#EAF3FC] text-sm font-medium text-[#1F2A37] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
                    <span className="truncate">{item.district}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="text-[13px] font-semibold text-[#1E4E8C] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        );

      case 'resumeBanner':
        if (!settings.homeShowResumeBanner) return null;
        return (
          <section key="resumeBanner" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14">
            <div className="bg-[#EAF3FC] rounded-3xl border border-[#D3E4F6] p-6 sm:p-10 lg:p-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-4">
                  {settings.homeResumeEyebrow && (
                    <p className="text-[13px] font-semibold tracking-wide text-[#2F73BF] uppercase">
                      {settings.homeResumeEyebrow}
                    </p>
                  )}
                  <SectionHeading
                    title={resumeHeadlineText}
                    titleColorClass="text-[#1E4E8C]"
                    langClass={neClass}
                    className="mb-0"
                  />
                  {settings.homeResumeBody && (
                    <p className="font-sans text-base text-[#1F2A37] max-w-xl leading-relaxed">
                      {settings.homeResumeBody}
                    </p>
                  )}
                  <ul className="space-y-2 pt-1">
                    {copy.resumeBenefits.map((benefit) => (
                      <li
                        key={benefit}
                        className={`flex items-start gap-2.5 text-sm font-medium text-[#1F2A37] ${neClass}`}
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#2F73BF] shrink-0 mt-0.5" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2">
                    <Link
                      to="/resume-builder"
                      className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors ${neClass}`}
                    >
                      <FileText className="w-4 h-4" />
                      <span>{resumeCtaText}</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <MiniCvMockup />
                </div>
              </div>
            </div>
          </section>
        );

      case 'postJobBanner':
        if (!settings.homeShowPostJobBanner) return null;
        return (
          <section key="postJobBanner" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-12">
            <div className="bg-white rounded-3xl border border-[#E2ECF7] border-t-4 border-t-[#F5A623] p-6 sm:p-10 lg:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <SectionHeading
                  title={postJobHeadlineText}
                  langClass={neClass}
                  className="mb-0"
                />
                {settings.homePostJobBody && (
                  <p className="text-sm sm:text-base text-[#5B6B7E] leading-relaxed">
                    {settings.homePostJobBody}
                  </p>
                )}
                <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
                  {copy.postJobBenefits.map((benefit) => (
                    <li
                      key={benefit}
                      className={`inline-flex items-center gap-2 text-sm font-medium text-[#1F2A37] ${neClass}`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#2F73BF] shrink-0" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-1">
                  <Link
                    to="/post-job"
                    className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap transition-colors ${neClass}`}
                  >
                    {postJobCtaText}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="hidden md:flex shrink-0 items-center justify-center">
                <PostJobIllustration />
              </div>
            </div>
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
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]"
          >
            <SectionHeading
              title={copy.guidesTitle}
              subtitle={copy.guidesSubtitle}
              viewAllTo="/blog"
              viewAllLabel={copy.readAllGuides}
              langClass={neClass}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {latestPosts.map((post) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="bg-white rounded-2xl border border-[#E2ECF7] p-5 hover:border-[#2F73BF] hover:shadow-[0_6px_20px_rgba(30,78,140,0.08)] transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2.5 flex flex-col">
                    <span
                      className={`inline-flex items-center self-start px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                        post.category
                      )}`}
                    >
                      {post.category}
                    </span>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-[13px] sm:text-sm text-[#5B6B7E] line-clamp-2 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="pt-2.5 border-t border-[#E2ECF7] flex items-center justify-between text-[13px] text-[#5B6B7E] tabular-nums">
                    <span>{formatAdDate(post.publishedAt)}</span>
                    <span>{calculateReadingTimeMinutes(post.body)} min read</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  const districtsCoveredCount = activeDistrictCount > 0 ? activeDistrictCount : 77;
  const heroStats: Array<{ key: string; value: string; label: string }> = [
    ...(totalOpenJobs > 0
      ? [
          {
            key: 'jobs',
            value: formatStatNumber(totalOpenJobs, lang),
            label: copy.statJobsLabel,
          },
        ]
      : []),
    ...(totalOpenTenders > 0
      ? [
          {
            key: 'tenders',
            value: formatStatNumber(totalOpenTenders, lang),
            label: copy.statTendersLabel,
          },
        ]
      : []),
    {
      key: 'districts',
      value: formatStatNumber(districtsCoveredCount, lang),
      label: copy.statDistrictsLabel,
    },
  ];

  const renderFeatureIcon = (id: string) => {
    if (id === 'post-jobs') {
      return (
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="w-7 h-7 text-[#2F73BF] shrink-0"
        >
          <rect
            x="3.5"
            y="8"
            width="21"
            height="15.5"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M10 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M14 12.5v6M11 15.5h6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    }
    if (id === 'tenders-bs-ad') {
      return (
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="w-7 h-7 text-[#2F73BF] shrink-0"
        >
          <rect
            x="3.5"
            y="5.5"
            width="21"
            height="19"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          <path
            d="M9 3.5v4M19 3.5v4M3.5 11h21"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M10 17.5l2.8 2.8L18.5 14.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    }
    return (
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="w-7 h-7 text-[#2F73BF] shrink-0"
      >
        <path
          d="M7.5 3.5h9.5l5 5v16a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 6 24.5V5A1.5 1.5 0 0 1 7.5 3.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M17 3.5V9h5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10 14h8M10 18h8M10 21.5h5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#EAF3FC_0%,#F7FBFF_70%,#FFFFFF_100%)]">
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 200"
          preserveAspectRatio="none"
          className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-[110px] sm:h-[200px]"
        >
          <path
            d="M0 200V144L118 96L224 128L368 58L494 114L628 42L764 106L912 34L1044 98L1178 48L1308 102L1440 66V200H0Z"
            fill="#DCEBFA"
          />
          <path
            d="M0 200V168L148 128L286 154L432 98L566 142L708 86L846 138L992 92L1136 144L1286 106L1440 148V200H0Z"
            fill="#C9E0F6"
          />
        </svg>

        <div className="relative z-10 max-w-[860px] mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-16 sm:pb-24 text-center">
          <div>
            <span
              className={`inline-block bg-white border border-[#D3E4F6] rounded-full px-4 py-[7px] text-[13px] font-medium text-[#1E4E8C] leading-none ${neClass}`}
            >
              {copy.heroBadge}
            </span>
          </div>

          <h1
            className={`mt-5 font-[family-name:var(--font-hero)] font-extrabold text-[40px] sm:text-[56px] lg:text-[72px] tracking-[-1.2px] lg:tracking-[-2px] leading-[1.06] text-[#1E4E8C] text-balance ${neClass}`}
          >
            {heroHeadlineText}
          </h1>

          {/* Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mx-auto mt-7 sm:mt-8 w-full max-w-[820px] bg-white border border-[#D3E4F6] shadow-[0_12px_32px_rgba(30,78,140,0.12)] rounded-[24px] sm:rounded-full p-3 sm:p-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-0 text-left"
          >
            <div className="flex-1 min-w-0 flex items-center gap-2.5 px-3 min-h-[44px]">
              <label htmlFor="hero-job-keyword" className="sr-only">
                {copy.searchPlaceholder}
              </label>
              <Search className="w-5 h-5 text-[#5B6B7E] shrink-0" aria-hidden="true" />
              <input
                id="hero-job-keyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className={`w-full min-w-0 min-h-[44px] bg-transparent text-[16px] text-[#1F2A37] placeholder:text-[#5B6B7E] focus:outline-none ${neClass}`}
              />
            </div>

            <div
              className="h-px w-full bg-[#E2ECF7] sm:h-7 sm:w-px sm:bg-[#D3E4F6] sm:mx-2 shrink-0"
              aria-hidden="true"
            />

            <div className="sm:w-48 min-w-0 flex items-center gap-2 px-3 min-h-[44px]">
              <label htmlFor="hero-job-district" className="sr-only">
                {copy.allNepal}
              </label>
              <MapPin className="w-5 h-5 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <select
                id="hero-job-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className={`w-full min-w-0 min-h-[44px] bg-transparent text-[16px] text-[#1F2A37] focus:outline-none cursor-pointer ${neClass}`}
              >
                <option value="">{copy.allNepal}</option>
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className={`w-full sm:w-auto h-[52px] px-[34px] rounded-full bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-[16px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${neClass}`}
            >
              {copy.searchButton}
            </button>
          </form>

          {/* Popular-search chips */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className={`hidden sm:inline text-[13px] font-medium text-[#5B6B7E] mr-1 ${neClass}`}>
              {copy.popularLabel}
            </span>
            {quickSearches.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center min-h-[44px] sm:min-h-0 px-[14px] py-[10px] sm:py-[8px] rounded-full bg-white border border-[#D3E4F6] hover:border-[#2F73BF] hover:bg-[#EAF3FC] text-[14px] font-medium text-[#1E4E8C] transition-colors whitespace-nowrap ${neClass}`}
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Live Stats Row */}
          <div className="mt-8 sm:mt-10 flex flex-wrap items-start justify-center gap-8 sm:gap-14">
            {heroStats.map((stat) => (
              <div key={stat.key} className="text-center">
                <div className="font-heading font-bold text-[22px] sm:text-[28px] leading-tight text-[#1E4E8C] tabular-nums">
                  {stat.value}
                </div>
                <div className={`text-[14px] text-[#5B6B7E] mt-1 ${neClass}`}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Three Feature Cards Directly Below Hero */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-2">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-[20px]">
          {copy.featureCards.map((card) => (
            <Link
              key={card.id}
              to={card.to}
              className="bg-white border border-[#E2ECF7] hover:border-[#2F73BF] rounded-[16px] p-3.5 md:p-[22px] flex flex-row md:flex-col items-start gap-3.5 md:gap-3 transition-colors"
            >
              <span className="mt-0.5 md:mt-0 shrink-0">{renderFeatureIcon(card.id)}</span>
              <div className="min-w-0 flex-1 space-y-0.5 md:space-y-1">
                <h2 className={`font-heading font-semibold text-[16px] md:text-[17px] text-[#1F2A37] leading-snug ${neClass}`}>
                  {card.title}
                </h2>
                <p className={`text-[14px] md:text-[15px] leading-[1.5] md:leading-[1.55] text-[#5B6B7E] ${neClass}`}>
                  {card.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {settings.homeSectionOrder.map((key) => renderSection(key))}
    </div>
  );
}
