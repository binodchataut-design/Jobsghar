import { ChevronRight, MapPin, Briefcase, FileText, ArrowRight } from 'lucide-react';
import type { FacetCounts, Job, PaginationMeta } from '../types/portal.ts';
import { JOB_CATEGORIES } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { isJobExpired } from '../lib/bsDate.ts';
import {
  JOB_CATEGORY_INTROS,
  districtToSlug,
  getDistrictIntro,
  getNearbyDistricts,
  getRelatedJobCategories,
  getTopLocationDistricts,
  jobCategoryToSlug,
  slugToDistrict,
  slugToJobCategory,
} from '../lib/landingData.ts';
import { JobCard } from '../components/JobCard.tsx';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';

export function JobsLandingPage({
  mode,
  slug,
  jobs,
  todayAd,
  facetCounts,
  currentPage,
  ssrPagination,
  hydratedFullData,
}: {
  mode: 'category' | 'location';
  slug: string;
  jobs: Job[];
  todayAd: string;
  facetCounts?: FacetCounts;
  currentPage: number;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
}) {
  const category = mode === 'category' ? slugToJobCategory(slug) : null;
  const district = mode === 'location' ? slugToDistrict(slug) : null;

  if ((mode === 'category' && !category) || (mode === 'location' && !district)) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Page Not Found</h1>
        <p className="text-sm text-[#5B6B7E]">
          The job category or Nepal district page you requested could not be found.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/jobs"
            className="px-5 py-2.5 rounded-xl bg-[#2F73BF] text-white text-sm font-semibold hover:bg-[#1E4E8C] transition-colors"
          >
            Browse All Jobs
          </Link>
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-sm font-semibold hover:bg-[#D7E9FA] transition-colors"
          >
            Go Home
          </Link>
        </div>
      </div>
    );
  }

  const pageSize = 20;
  const matchingOpenJobs = jobs
    .filter((job) => {
      if (job.status !== 'published') return false;
      if (isJobExpired(job.deadline, todayAd)) return false;
      if (mode === 'category' && category) {
        return job.category === category;
      }
      if (mode === 'location' && district) {
        return job.location.toLowerCase() === district.toLowerCase();
      }
      return false;
    })
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.publishedAt.localeCompare(a.publishedAt);
    });

  const facetOpenCount =
    mode === 'category' && category
      ? facetCounts?.jobCategories[category]
      : mode === 'location' && district
        ? facetCounts?.jobDistricts[district]
        : undefined;

  const totalOpenCount = hydratedFullData
    ? matchingOpenJobs.length
    : (ssrPagination?.totalItems ?? facetOpenCount ?? matchingOpenJobs.length);

  const totalPages = hydratedFullData
    ? Math.max(1, Math.ceil(totalOpenCount / pageSize))
    : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalOpenCount / pageSize));

  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  // If data was already sliced on SSR for this exact route, render matchingOpenJobs directly;
  // once client hydrates full list, slice by safePage.
  const visibleJobs = hydratedFullData
    ? matchingOpenJobs.slice((safePage - 1) * pageSize, safePage * pageSize)
    : matchingOpenJobs.slice(0, pageSize);

  const basePath =
    mode === 'category' && category
      ? `/jobs/category/${jobCategoryToSlug(category)}`
      : `/jobs/location/${districtToSlug(district!)}`;

  const pageHeading =
    mode === 'category' && category
      ? `${category} jobs in Nepal`
      : `Jobs in ${district}, Nepal`;

  const introParagraph =
    mode === 'category' && category
      ? JOB_CATEGORY_INTROS[category]
      : getDistrictIntro(district!, totalOpenCount);

  const relatedCategories =
    mode === 'category' && category
      ? getRelatedJobCategories(category)
      : JOB_CATEGORIES.slice(0, 6);

  const relatedDistricts =
    mode === 'location' && district
      ? getNearbyDistricts(district)
      : getTopLocationDistricts(facetCounts?.jobDistricts || {}, 8).map((d) => d.district);

  const currentCatOrLocLabel = mode === 'category' ? category! : district!;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]">
        <Link to="/" className="hover:text-[#1E4E8C] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <Link to="/jobs" className="hover:text-[#1E4E8C] transition-colors">
          Jobs
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="font-medium text-[#1E4E8C]">{currentCatOrLocLabel}</span>
      </nav>

      {/* Landing Header + Unique Intro */}
      <header className="bg-gradient-to-b from-[#EAF3FC] to-[#F7FBFF] rounded-3xl border border-[#DCE8F6] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] bg-white px-3 py-1 rounded-lg border border-[#DCE8F6] tabular-nums">
            {mode === 'location' ? (
              <MapPin className="w-3.5 h-3.5 text-[#2F73BF]" />
            ) : (
              <Briefcase className="w-3.5 h-3.5 text-[#2F73BF]" />
            )}
            <span>
              {totalOpenCount} open {totalOpenCount === 1 ? 'job' : 'jobs'}
            </span>
          </span>

          <Link
            to="/post-job"
            className="text-xs font-semibold text-[#1E4E8C] hover:text-[#2F73BF] underline underline-offset-2"
          >
            Hiring? Post a job for free
          </Link>
        </div>

        <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E4E8C] leading-tight">
          {pageHeading}
        </h1>

        <p className="text-sm sm:text-base text-[#1F2A37]/85 leading-relaxed max-w-4xl">
          {introParagraph}
        </p>
      </header>

      {/* Open Jobs or Thin-Page Helpful Suggestions */}
      {totalOpenCount === 0 || visibleJobs.length === 0 ? (
        <section className="bg-white rounded-3xl border border-[#E2ECF7] p-8 sm:p-10 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1F2A37]">
              No open {mode === 'category' ? category : district} vacancies right now
            </h2>
            <p className="text-sm sm:text-base text-[#5B6B7E] leading-relaxed">
              Every listing on JobsGhar stays active only until its application deadline passes.
              Try exploring nearby districts, related categories, or prepare your CV so you are
              ready to apply as soon as new positions open.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
            >
              <span>Browse all open jobs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/resume-builder"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-sm font-semibold transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Build your CV</span>
            </Link>
            <Link
              to="/post-job"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold transition-colors"
            >
              <span>Post a job for free</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex items-center justify-between text-xs sm:text-sm text-[#5B6B7E]">
            <p className="tabular-nums">
              Showing page <span className="font-semibold text-[#1F2A37]">{safePage}</span> of{' '}
              <span className="font-semibold text-[#1F2A37]">{totalPages}</span> ({totalOpenCount}{' '}
              open {totalOpenCount === 1 ? 'listing' : 'listings'})
            </p>
            <Link
              to={
                mode === 'category'
                  ? `/jobs?category=${encodeURIComponent(category!)}`
                  : `/jobs?location=${encodeURIComponent(district!)}`
              }
              className="text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C]"
            >
              Filter with search &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {visibleJobs.map((job, idx) => {
              const slotNum = (idx + 1) / 6;
              const showFeedAd =
                totalOpenCount >= 3 &&
                visibleJobs.length >= 3 &&
                (idx + 1) % 6 === 0 &&
                slotNum <= 3;
              return (
                <div key={job.id} className="contents">
                  <JobCard job={job} todayAd={todayAd} />
                  {showFeedAd && <AdSlot placement="jobs_feed" className="col-span-full" />}
                </div>
              );
            })}
          </div>

          <PaginationNav
            basePath={basePath}
            currentPage={safePage}
            totalPages={totalPages}
          />
        </section>
      )}

      {/* Related Categories & Nearby Districts */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-6 space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            {mode === 'category' ? 'Related job categories' : 'Explore jobs by category'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {relatedCategories.map((cat) => {
              const count = facetCounts?.jobCategories[cat];
              return (
                <Link
                  key={cat}
                  to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                >
                  <span>{cat}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="text-xs text-[#2F73BF] tabular-nums">({count})</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-6 space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            {mode === 'location' ? `Nearby districts to ${district}` : 'Popular districts in Nepal'}
          </h2>
          <div className="flex flex-wrap gap-2">
            {relatedDistricts.map((dist) => {
              const count = facetCounts?.jobDistricts[dist];
              return (
                <Link
                  key={dist}
                  to={`/jobs/location/${districtToSlug(dist)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F8FD] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-medium text-[#1E4E8C] transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#2F73BF]" />
                  <span>{dist}</span>
                  {typeof count === 'number' && count > 0 && (
                    <span className="text-xs text-[#2F73BF] tabular-nums">({count})</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
