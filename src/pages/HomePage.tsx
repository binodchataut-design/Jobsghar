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
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../lib/landingData';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer';
import { formatStatNumber, SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { JobCard } from '../components/JobCard';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';
import { SECTION_H2_CLASS, SectionHeading } from '../components/SectionHeading';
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

function WhyCardIcon({ id }: { id: string }) {
  if (id === 'free-everyone') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="w-6 h-6 text-[#2F73BF]"
      >
        <path
          d="M12 3L5 6v5.5c0 4.6 3 8.5 7 9.5 4-1 7-4.9 7-9.5V6l-7-3Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M9 12.2l2.1 2.1L15.3 10"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'no-login') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="w-6 h-6 text-[#2F73BF]"
      >
        <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.9" />
        <path
          d="M16 16l4.5 4.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M8.5 11h5M11 8.5v5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === 'free-cv') {
    return (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="w-6 h-6 text-[#2F73BF]"
      >
        <path
          d="M7 3.5h7l4.5 4.5V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M14 3.5V8h4.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9 12.5h6M9 16h4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="w-6 h-6 text-[#2F73BF]"
    >
      <rect
        x="3.5"
        y="7.5"
        width="17"
        height="12.5"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M12 11.2v5M9.5 13.7h5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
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

  const sortedOpenJobs = [...openJobsList].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.publishedAt.localeCompare(a.publishedAt);
  });
  const topOpenJobs = sortedOpenJobs.slice(0, 6);
  const latestJobs =
    topOpenJobs.length > 1 && topOpenJobs.length % 2 === 1
      ? topOpenJobs.slice(0, topOpenJobs.length - 1)
      : topOpenJobs;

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

  const visibleCategories = JOB_CATEGORIES.map((cat, idx) => ({
    cat,
    idx,
    count: categoryCountsMap[cat] ?? 0,
  }))
    .filter((c) => c.count > 0)
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.idx - b.idx;
    })
    .slice(0, 6);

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
    { label: copy.quickNgoIngo, to: '/jobs/category/ngo-ingo' },
    { label: copy.quickBanking, to: '/jobs/category/banking-finance' },
    { label: copy.quickIt, to: '/jobs/category/it' },
    { label: copy.quickGovernment, to: '/jobs/category/government' },
    { label: copy.quickFullTime, to: '/jobs?type=Full-time' },
  ];

  const neClass = lang === 'ne' ? 'font-nepali' : '';

  const renderSection = (key: HomeSectionKey): React.ReactNode => {
    switch (key) {
      case 'categories':
        if (!settings.homeShowCategories) return null;
        return (
          <section key="categories" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-12">
            {visibleCategories.length > 0 && (
              <>
                <SectionHeading
                  title={copy.categoriesTitle}
                  viewAllTo="/jobs"
                  viewAllLabel={copy.allJobsLink}
                  langClass={neClass}
                  className="mb-5"
                />

                <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                  {visibleCategories.map(({ cat, count }) => (
                    <Link
                      key={cat}
                      to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                      className="group bg-white border border-[#E2ECF7] hover:border-[#2F73BF] hover:-translate-y-0.5 rounded-[16px] p-3 sm:p-5 flex items-center gap-2.5 sm:gap-3.5 min-w-0 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] focus-visible:ring-offset-2"
                    >
                      <span className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#EAF3FC] flex items-center justify-center shrink-0">
                        {CATEGORY_ICONS[cat]}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[13px] sm:text-[15px] text-[#1F2A37] group-hover:text-[#1E4E8C] leading-snug truncate transition-colors">
                          {cat}
                        </p>
                        <p className={`text-[12px] sm:text-[13px] text-[#5B6B7E] mt-0.5 tabular-nums truncate ${neClass}`}>
                          {`${formatStatNumber(count, lang)} ${count === 1 ? copy.openJobSingular : copy.openJobsPlural}`}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}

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

      case 'why':
        if (!settings.homeShowWhy) return null;
        return (
          <section
            key="why"
            className="bg-white border-t border-[#E2ECF7]"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
              <div className="text-center max-w-[680px] mx-auto">
                <h2 className={`${SECTION_H2_CLASS} text-balance ${neClass}`}>
                  {copy.whyTitle}
                </h2>
                <p className={`mt-3 text-[16px] leading-relaxed text-[#5B6B7E] ${neClass}`}>
                  {copy.whyIntro}
                </p>
              </div>

              <div className="mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {copy.whyCards.map((card) => (
                  <div
                    key={card.id}
                    className="bg-white border border-[#E2ECF7] rounded-[16px] p-6 flex flex-col items-start"
                  >
                    <span className="w-11 h-11 rounded-xl bg-[#EAF3FC] flex items-center justify-center shrink-0 mb-4">
                      <WhyCardIcon id={card.id} />
                    </span>
                    <h3
                      className={`font-heading font-semibold text-[17px] leading-snug text-[#1F2A37] ${neClass}`}
                    >
                      {card.title}
                    </h3>
                    <p
                      className={`mt-2 text-[15px] leading-[1.6] text-[#5B6B7E] ${neClass}`}
                    >
                      {card.description}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/jobs"
                  className={`inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-[15px] font-semibold transition-colors whitespace-nowrap ${neClass}`}
                >
                  {copy.whyBrowseJobsCta}
                </Link>
                <Link
                  to="/resume-builder"
                  className={`inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-white border border-[#2F73BF] hover:bg-[#EAF3FC] text-[#1E4E8C] text-[15px] font-semibold transition-colors whitespace-nowrap ${neClass}`}
                >
                  {copy.whyBuildCvCta}
                </Link>
                <Link
                  to="/post-job"
                  className={`inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-white border border-[#2F73BF] hover:bg-[#EAF3FC] text-[#1E4E8C] text-[15px] font-semibold transition-colors whitespace-nowrap ${neClass}`}
                >
                  {copy.whyPostJobCta}
                </Link>
              </div>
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

      {settings.homeSectionOrder.map((key) => renderSection(key))}
    </div>
  );
}
