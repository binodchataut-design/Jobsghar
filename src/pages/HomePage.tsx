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
  BookOpen,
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
import { calculateReadingTimeMinutes } from '../lib/blogRenderer';
import { createSampleCvData } from '../lib/cvGuide';
import { formatStatNumber, SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { JobCard } from '../components/JobCard';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';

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

const BANNER_PREVIEW_CV = (() => {
  const sample = createSampleCvData();
  return {
    ...sample,
    personal: {
      ...sample.personal,
      showPhoto: false,
      photoDataUrl: '',
    },
    template: 'modern-blue' as const,
    accentColor: 'deep-blue' as const,
    fontSize: 'small' as const,
  };
})();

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

  const districtCountsMap = facetCounts?.jobDistricts || fallbackDistrictCounts;
  const categoryCountsMap = facetCounts?.jobCategories || fallbackCategoryCounts;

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

  // Hide zero-job districts on HomePage
  const topLocations = getTopLocationDistricts(districtCountsMap, 12, false);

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
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
              <h2 className={`font-heading text-xl sm:text-2xl font-bold text-[#1F2A37] ${neClass}`}>
                {copy.categoriesTitle}
              </h2>
              <Link
                to="/jobs"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] transition-colors ${neClass}`}
              >
                {copy.allJobsLink} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {sortedCategories.map(({ cat, count }) => {
                const isZero = count === 0;
                return (
                  <Link
                    key={cat}
                    to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                    className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 group ${
                      isZero
                        ? 'bg-[#F5F8FC] text-[#5B6B7E]/80 opacity-65 hover:opacity-100 hover:bg-[#EAF3FC] hover:text-[#1E4E8C]'
                        : 'bg-[#EAF3FC] hover:bg-[#2F73BF] text-[#1E4E8C] hover:text-white'
                    }`}
                  >
                    <span
                      className={`transition-colors ${
                        isZero ? 'opacity-75 group-hover:opacity-100' : 'group-hover:[&>svg]:text-white'
                      }`}
                    >
                      {CATEGORY_ICONS[cat]}
                    </span>
                    <span>{cat}</span>
                    <span
                      className={`text-[13px] tabular-nums ${
                        isZero ? 'text-[#5B6B7E]/80' : 'opacity-80'
                      }`}
                    >
                      ({count})
                    </span>
                  </Link>
                );
              })}
            </div>

            <AdSlot placement="home_banner" className="mt-6" />
          </section>
        );

      case 'latestJobs':
        if (!settings.homeShowLatestJobs) return null;
        return (
          <section
            key="latestJobs"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]/75"
          >
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className={`font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] ${neClass}`}>
                  {copy.latestJobsTitle}
                </h2>
                <p className={`text-sm text-[#5B6B7E] mt-1 ${neClass}`}>
                  {copy.latestJobsSubtitle}
                </p>
              </div>
              <Link
                to="/jobs"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 transition-colors ${neClass}`}
              >
                {copy.viewAllJobs} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {latestJobs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2ECF7] p-8 sm:p-10 text-center space-y-3">
                <p className={`font-heading text-lg font-semibold text-[#1F2A37] ${neClass}`}>
                  {copy.noOpenJobsTitle}
                </p>
                <p className={`text-sm text-[#5B6B7E] ${neClass}`}>{copy.noOpenJobsBody}</p>
                <div className="pt-1">
                  <Link
                    to="/post-job"
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors ${neClass}`}
                  >
                    {copy.postJobCtaDefault} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]/75"
          >
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className={`font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] ${neClass}`}>
                  {copy.latestTendersTitle}
                </h2>
                <p className={`text-sm text-[#5B6B7E] mt-1 ${neClass}`}>
                  {copy.latestTendersSubtitle}
                </p>
              </div>
              <Link
                to="/tenders"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 transition-colors ${neClass}`}
              >
                {copy.viewAllTenders} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {latestTenders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2ECF7] p-8 sm:p-10 text-center space-y-2">
                <p className={`font-heading text-lg font-semibold text-[#1F2A37] ${neClass}`}>
                  {copy.noOpenTendersTitle}
                </p>
                <p className={`text-sm text-[#5B6B7E] ${neClass}`}>{copy.noOpenTendersBody}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {latestTenders.map((tender) => (
                  <TenderRow key={tender.id} tender={tender} todayAd={todayAd} />
                ))}
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-[#E2ECF7] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className={`font-heading text-base sm:text-lg font-bold text-[#1E4E8C] ${neClass}`}>
                  {copy.tenderSectorsTitle}
                </h3>
                <Link
                  to="/tenders"
                  className={`text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] ${neClass}`}
                >
                  {copy.allSectorsLink} &rarr;
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {TENDER_SECTORS.map((sector) => {
                  const count = facetCounts?.tenderSectors[sector];
                  return (
                    <Link
                      key={sector}
                      to={`/tenders/sector/${tenderSectorToSlug(sector)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-[13px] sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" />
                      <span>{sector}</span>
                      {typeof count === 'number' && count > 0 && (
                        <span className="text-[13px] text-[#2F73BF] tabular-nums">({count})</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'locations':
        if (!settings.homeShowLocations || topLocations.length === 0) return null;
        return (
          <section
            key="locations"
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]/75"
          >
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-6">
              <div>
                <h2 className={`font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] ${neClass}`}>
                  {copy.locationsTitle}
                </h2>
                <p className={`text-sm text-[#5B6B7E] mt-1 ${neClass}`}>
                  {copy.locationsSubtitle}
                </p>
              </div>
              <Link
                to="/jobs"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] whitespace-nowrap ${neClass}`}
              >
                {copy.allDistrictsLink} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {topLocations.map((item) => (
                <Link
                  key={item.district}
                  to={`/jobs/location/${districtToSlug(item.district)}`}
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#2F73BF] hover:bg-[#EAF3FC]/70 text-sm font-medium text-[#1F2A37] transition-colors"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 truncate">
                    <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
                    <span className="truncate">{item.district}</span>
                  </span>
                  <span className="text-[13px] font-semibold text-[#1E4E8C] tabular-nums shrink-0">
                    {item.count}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'resumeBanner':
        if (!settings.homeShowResumeBanner) return null;
        return (
          <section key="resumeBanner" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14">
            <div className="bg-[#EAF3FC] rounded-3xl border border-[#D4E6FA] p-6 sm:p-10 lg:p-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                <div className="lg:col-span-7 space-y-4">
                  {settings.homeResumeEyebrow && (
                    <p className="text-[13px] font-semibold tracking-wide text-[#2F73BF] uppercase">
                      {settings.homeResumeEyebrow}
                    </p>
                  )}
                  <h2
                    className={`font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C] text-balance ${neClass}`}
                  >
                    {resumeHeadlineText}
                  </h2>
                  {settings.homeResumeBody && (
                    <p className="text-sm sm:text-base text-[#1F2A37]/85 max-w-xl leading-relaxed">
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

                {/* Live miniature preview using our real CV sheet component */}
                <div className="lg:col-span-5" aria-hidden="true">
                  <div className="relative h-[280px] sm:h-[340px] lg:h-[370px] w-full rounded-2xl border border-[#C5DDF7] bg-white shadow-[0_6px_24px_rgba(30,78,140,0.08)] overflow-hidden pointer-events-none select-none">
                    <div className="absolute top-0 left-0 w-[794px] origin-top-left scale-[0.40] sm:scale-[0.47] lg:scale-[0.52]">
                      <CvPreviewSheet cv={BANNER_PREVIEW_CV} decorativePreview />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'postJobBanner':
        if (!settings.homeShowPostJobBanner) return null;
        return (
          <section key="postJobBanner" className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-12">
            <div className="bg-[#FEF3DC] rounded-3xl border border-[#F5A623]/45 p-7 sm:p-10 lg:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="space-y-3.5 max-w-2xl">
                <h2 className={`font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] ${neClass}`}>
                  {postJobHeadlineText}
                </h2>
                {settings.homePostJobBody && (
                  <p className="text-sm sm:text-base text-[#1F2A37]/80 leading-relaxed">
                    {settings.homePostJobBody}
                  </p>
                )}
                <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                  {copy.postJobBenefits.map((benefit) => (
                    <li
                      key={benefit}
                      className={`inline-flex items-center gap-2 text-sm font-medium text-[#1F2A37] ${neClass}`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#9A5B00] shrink-0" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="shrink-0">
                <Link
                  to="/post-job"
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold whitespace-nowrap transition-colors ${neClass}`}
                >
                  {postJobCtaText}
                  <ArrowRight className="w-4 h-4" />
                </Link>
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
            className="max-w-6xl mx-auto px-4 sm:px-6 py-9 sm:py-14 border-t border-[#E2ECF7]/75"
          >
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className={`font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37] ${neClass}`}>
                  {copy.guidesTitle}
                </h2>
                <p className={`text-sm text-[#5B6B7E] mt-1 ${neClass}`}>
                  {copy.guidesSubtitle}
                </p>
              </div>
              <Link
                to="/blog"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 ${neClass}`}
              >
                {copy.readAllGuides} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {latestPosts.map((post) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="bg-white rounded-2xl border border-[#E2ECF7] p-5 hover:border-[#2F73BF]/60 hover:shadow-[0_6px_20px_rgba(30,78,140,0.08)] transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2F73BF]">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{post.category}</span>
                    </span>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-[13px] sm:text-sm text-[#5B6B7E] line-clamp-2 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#F0F4F9] flex items-center justify-between text-[13px] text-[#5B6B7E] tabular-nums">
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[20px]">
          {copy.featureCards.map((card) => (
            <Link
              key={card.id}
              to={card.to}
              className="bg-white border border-[#E2ECF7] hover:border-[#2F73BF]/60 rounded-[16px] p-[22px] flex flex-col gap-3 transition-colors"
            >
              {renderFeatureIcon(card.id)}
              <div className="space-y-1">
                <h2 className={`font-heading font-semibold text-[17px] text-[#1F2A37] leading-snug ${neClass}`}>
                  {card.title}
                </h2>
                <p className={`text-[15px] leading-[1.55] text-[#5B6B7E] ${neClass}`}>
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
