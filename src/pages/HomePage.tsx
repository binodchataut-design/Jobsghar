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
  Briefcase,
  FileSpreadsheet,
  BookOpen,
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
import { mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { formatAdDate, isJobExpired } from '../lib/bsDate';
import {
  districtToSlug,
  getTopLocationDistricts,
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../lib/landingData';
import { calculateReadingTimeMinutes } from '../lib/blogRenderer';
import { JobCard } from '../components/JobCard';
import { TenderRow } from '../components/TenderRow';
import { AdSlot } from '../components/AdSlot';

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
  const [keyword, setKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [resumeImgFailed, setResumeImgFailed] = useState(false);

  const settings = mergeSiteSettings(siteSettings);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (district) params.set('location', district);
    const qs = params.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs');
  };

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
    .sort((a, b) => a.closingDate.localeCompare(b.closingDate))
    .slice(0, 4);

  const latestPosts = posts
    .filter((p) => p.status === 'published')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3);

  const fallbackCounts: Record<string, number> = {};
  for (const job of jobs) {
    if (job.status === 'published' && !isJobExpired(job.deadline, todayAd)) {
      fallbackCounts[job.location] = (fallbackCounts[job.location] || 0) + 1;
    }
  }
  const topLocations = getTopLocationDistricts(
    facetCounts?.jobDistricts || fallbackCounts,
    12
  );

  const renderSection = (key: HomeSectionKey): React.ReactNode => {
    switch (key) {
      case 'categories':
        if (!settings.homeShowCategories) return null;
        return (
          <section key="categories" className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1F2A37]">
                Browse by category
              </h2>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] transition-colors"
              >
                All jobs <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {JOB_CATEGORIES.map((cat) => {
                const count = facetCounts?.jobCategories[cat];
                return (
                  <Link
                    key={cat}
                    to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#2F73BF] text-[#1E4E8C] hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 group"
                  >
                    <span className="group-hover:[&>svg]:text-white transition-colors">
                      {CATEGORY_ICONS[cat]}
                    </span>
                    <span>{cat}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs opacity-80 tabular-nums">({count})</span>
                    )}
                  </Link>
                );
              })}
            </div>

            <div className="pt-6">
              <AdSlot placement="home_banner" />
            </div>
          </section>
        );

      case 'latestJobs':
        if (!settings.homeShowLatestJobs) return null;
        return (
          <section key="latestJobs" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
                  Latest Jobs
                </h2>
                <p className="text-sm text-[#5B6B7E] mt-1">
                  Verified opportunities from organizations across Nepal
                </p>
              </div>
              <Link
                to="/jobs"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 transition-colors"
              >
                View all jobs <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {latestJobs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2ECF7] p-8 sm:p-10 text-center space-y-3">
                <p className="font-heading text-lg font-semibold text-[#1F2A37]">
                  No open jobs right now.
                </p>
                <p className="text-sm text-[#5B6B7E]">
                  Check back soon or post a job for free to reach candidates across Nepal.
                </p>
                <div className="pt-1">
                  <Link
                    to="/post-job"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
                  >
                    Post a job for free <ArrowRight className="w-4 h-4" />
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

      case 'locations':
        if (!settings.homeShowLocations) return null;
        return (
          <section key="locations" className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
            <div className="bg-[#F8FBFF] rounded-3xl border border-[#E2ECF7] p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C]">
                    Browse by location
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5B6B7E] mt-0.5">
                    Explore active job openings across top hiring districts in Nepal
                  </p>
                </div>
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] whitespace-nowrap"
                >
                  Search all 77 districts <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {topLocations.map((item) => (
                  <Link
                    key={item.district}
                    to={`/jobs/location/${districtToSlug(item.district)}`}
                    className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] hover:bg-[#EAF3FC]/50 text-sm font-medium text-[#1F2A37] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" />
                      <span className="truncate">{item.district}</span>
                    </span>
                    {item.count > 0 && (
                      <span className="text-xs font-semibold text-[#1E4E8C] tabular-nums shrink-0">
                        {item.count}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );

      case 'latestTenders':
        if (!settings.homeShowLatestTenders) return null;
        return (
          <section key="latestTenders" className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
                  Latest Tenders
                </h2>
                <p className="text-sm text-[#5B6B7E] mt-1">
                  Public &amp; institutional procurement notices with AD and Bikram Sambat (BS) dates
                </p>
              </div>
              <Link
                to="/tenders"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0 transition-colors"
              >
                View all tenders <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {latestTenders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E2ECF7] p-8 sm:p-10 text-center space-y-2">
                <p className="font-heading text-lg font-semibold text-[#1F2A37]">
                  No active tender notices right now.
                </p>
                <p className="text-sm text-[#5B6B7E]">Check back soon for new procurement notices.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {latestTenders.map((tender) => (
                  <TenderRow key={tender.id} tender={tender} todayAd={todayAd} />
                ))}
              </div>
            )}

            <div className="mt-8 bg-white rounded-2xl border border-[#E2ECF7] p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-base sm:text-lg font-bold text-[#1E4E8C]">
                  Browse tenders by sector
                </h3>
                <Link
                  to="/tenders"
                  className="text-xs sm:text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C]"
                >
                  All sectors &rarr;
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {TENDER_SECTORS.map((sector) => {
                  const count = facetCounts?.tenderSectors[sector];
                  return (
                    <Link
                      key={sector}
                      to={`/tenders/sector/${tenderSectorToSlug(sector)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" />
                      <span>{sector}</span>
                      {typeof count === 'number' && count > 0 && (
                        <span className="text-xs text-[#2F73BF] tabular-nums">({count})</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'blogHighlights':
        if (!settings.homeShowBlogHighlights || latestPosts.length === 0) return null;
        return (
          <section key="blogHighlights" className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
                  Career &amp; Tender Guides
                </h2>
                <p className="text-sm text-[#5B6B7E] mt-1">
                  Practical tips for job seekers and tender bidders across Nepal
                </p>
              </div>
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#2F73BF] whitespace-nowrap shrink-0"
              >
                Read all guides <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {latestPosts.map((post) => (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="bg-white rounded-2xl border border-[#E2ECF7] p-5 hover:border-[#4A90D9]/60 hover:shadow-sm transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F73BF]">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{post.category}</span>
                    </span>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] leading-snug">
                      {post.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5B6B7E] line-clamp-2 leading-relaxed">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#F0F4F9] flex items-center justify-between text-xs text-[#5B6B7E] tabular-nums">
                    <span>{formatAdDate(post.publishedAt)}</span>
                    <span>{calculateReadingTimeMinutes(post.body)} min read</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );

      case 'resumeBanner':
        if (!settings.homeShowResumeBanner) return null;
        return (
          <section key="resumeBanner" className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
            <div className="bg-[#EAF3FC] rounded-3xl border border-[#D4E6FA] overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 space-y-4">
                  {settings.homeResumeEyebrow && (
                    <p className="text-xs font-semibold tracking-wide text-[#2F73BF]">
                      {settings.homeResumeEyebrow}
                    </p>
                  )}
                  <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C] text-balance">
                    {settings.homeResumeHeadline}
                  </h2>
                  {settings.homeResumeBody && (
                    <p className="text-sm sm:text-base text-[#1F2A37]/80 max-w-xl leading-relaxed">
                      {settings.homeResumeBody}
                    </p>
                  )}
                  <div className="pt-2">
                    <Link
                      to="/resume-builder"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      <span>{settings.homeResumeCtaText}</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 h-60 lg:h-full min-h-[240px] bg-white">
                  {!resumeImgFailed ? (
                    <img
                      src="/src/assets/images/resume_builder_desk_1796188997546.jpg"
                      alt="Printed clean CV resume on a bright minimalist desk"
                      referrerPolicy="no-referrer"
                      onError={() => setResumeImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#D4E6FA]/50 p-8">
                      <FileText className="w-12 h-12 text-[#1E4E8C]" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        );

      case 'postJobBanner':
        if (!settings.homeShowPostJobBanner) return null;
        return (
          <section key="postJobBanner" className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4">
            <div className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-8 sm:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
                  {settings.homePostJobHeadline}
                </h2>
                {settings.homePostJobBody && (
                  <p className="text-sm sm:text-base text-[#5B6B7E] leading-relaxed">
                    {settings.homePostJobBody}
                  </p>
                )}
              </div>
              <div className="shrink-0">
                <Link
                  to="/post-job"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold whitespace-nowrap shadow-xs transition-colors"
                >
                  {settings.homePostJobCtaText}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#EAF3FC] via-[#F4F9FE] to-white border-b border-[#E2ECF7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1E4E8C] leading-[1.15] tracking-tight text-balance">
                  {settings.homeHeroHeadline}
                </h1>
                {settings.homeHeroSubheadline && (
                  <p className="font-nepali text-base sm:text-lg text-[#2F73BF] font-medium">
                    {settings.homeHeroSubheadline}
                  </p>
                )}
                {settings.homeHeroDescription && (
                  <p className="text-base text-[#5B6B7E] max-w-xl leading-relaxed">
                    {settings.homeHeroDescription}
                  </p>
                )}
              </div>

              {/* Search Bar */}
              <div className="space-y-2">
                <form
                  onSubmit={handleSearch}
                  className="bg-white p-2.5 sm:p-3 rounded-2xl border border-[#DCE8F6] shadow-[0_8px_28px_rgba(30,78,140,0.08)] flex flex-col sm:flex-row gap-2.5"
                >
                  <div className="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-transparent focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
                    <Search className="w-4 h-4 text-[#5B6B7E] shrink-0" />
                    <input
                      type="text"
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="Job title, skill, or company..."
                      aria-label="Search job keyword"
                      className="w-full bg-transparent text-sm text-[#1F2A37] placeholder:text-[#5B6B7E] focus:outline-none"
                    />
                  </div>

                  <div className="sm:w-52 flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-transparent focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
                    <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" />
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      aria-label="Select Nepal district"
                      className="w-full bg-transparent text-sm text-[#1F2A37] focus:outline-none cursor-pointer"
                    >
                      <option value="">All Nepal (77 Districts)</option>
                      {NEPAL_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-3 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    Search
                  </button>
                </form>

                {settings.homeSearchHelperText && (
                  <p className="text-xs text-[#5B6B7E] pl-1">{settings.homeSearchHelperText}</p>
                )}
              </div>
            </div>

            {/* Hero Editorial Visual */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border border-[#DCE8F6] shadow-[0_12px_36px_rgba(30,78,140,0.10)] bg-[#EAF3FC] aspect-[16/10] lg:aspect-[4/3]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/nepal_office_hero_1796188997550.jpg"
                    alt="Modern sunlit workplace in Kathmandu overlooking green hills and Himalayan peaks"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#EAF3FC] to-[#D4E6FA]">
                    <Briefcase className="w-12 h-12 text-[#1E4E8C] mb-3" />
                    <p className="font-heading text-lg font-semibold text-[#1E4E8C]">
                      Opportunities Across Nepal
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {settings.homeSectionOrder.map((key) => renderSection(key))}
    </div>
  );
}
