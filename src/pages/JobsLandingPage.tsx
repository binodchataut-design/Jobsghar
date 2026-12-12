import { useState } from 'react';
import { ChevronRight, MapPin, Briefcase, FileText, ArrowRight } from 'lucide-react';
import type { FacetCounts, Job, PaginationMeta } from '../types/portal.ts';
import { JOB_CATEGORIES } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { isJobExpired } from '../lib/bsDate.ts';
import {
  JOB_CATEGORY_INTROS,
  JOB_CATEGORY_NEPALI_INTROS,
  districtToSlug,
  getDistrictBilingualIntro,
  getNearbyDistricts,
  getRelatedJobCategories,
  getTopLocationDistricts,
  jobCategoryToSlug,
  slugToDistrict,
  slugToJobCategory,
} from '../lib/landingData.ts';
import {
  SITE_COPY,
  formatStatNumber,
  translateJobCategory,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { JobCategoryIcon } from '../lib/domainIcons';
import { JobCard } from '../components/JobCard.tsx';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';
import { PageHeader } from '../components/PageHeader';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';

const SKILLED_ROLE_KEYWORDS: Record<string, RegExp> = {
  driver: /driver|driving|chauffer|ड्राइभर|चालक/i,
  rider: /rider|delivery|courier|राइडर|डेलिभरी/i,
  security: /security|guard|watchman|सुरक्षा|गार्ड/i,
  cook: /cook|kitchen|chef|waiter|steward|dishwash|कुक|भान्सा|वेटर/i,
  helper: /helper|cleaner|sweeper|housekeep|peon|office boy|सहायक|हेल्पर|सफाइ/i,
  'electrician-plumber': /electrician|plumber|mechanic|carpenter|mason|welder|tailor|इलेक्ट्रिसियन|प्लम्बर|मेकानिक|वेल्डर|टेलर/i,
  factory: /factory|warehouse|operator|labour|labor|loader|pack|कारखाना|गोदाम/i,
};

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
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobsLanding;
  const common = SITE_COPY[lang].common;
  const notFoundCopy = SITE_COPY[lang].notFound;
  const [roleFilter, setRoleFilter] = useState<string>('');

  const category = mode === 'category' ? slugToJobCategory(slug) : null;
  const district = mode === 'location' ? slugToDistrict(slug) : null;
  const isSkilledField = mode === 'category' && category === 'Skilled & Field';

  if ((mode === 'category' && !category) || (mode === 'location' && !district)) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20 text-center space-y-4">
        <LazyIllustration name="notFound" eager />
        <h1 className="page-title">{copy.notFoundTitle}</h1>
        <p className="muted-text">{copy.notFoundBody}</p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link to="/jobs" className="btn-primary">
            {notFoundCopy.browseAllJobs}
          </Link>
          <Link to="/" className="btn-secondary">
            {notFoundCopy.goHome}
          </Link>
        </div>
      </div>
    );
  }

  const pageSize = 20;
  const roleRegex = roleFilter ? SKILLED_ROLE_KEYWORDS[roleFilter] : undefined;
  const matchingOpenJobs = jobs
    .filter((job) => {
      if (job.status !== 'published') return false;
      if (isJobExpired(job.deadline, todayAd)) return false;
      if (mode === 'category' && category) {
        if (job.category !== category) return false;
        if (roleRegex && !roleRegex.test(`${job.title} ${job.description}`)) return false;
        return true;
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

  const totalOpenCount =
    hydratedFullData || roleFilter
      ? matchingOpenJobs.length
      : (ssrPagination?.totalItems ?? facetOpenCount ?? matchingOpenJobs.length);

  const totalPages =
    hydratedFullData || roleFilter
      ? Math.max(1, Math.ceil(totalOpenCount / pageSize))
      : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalOpenCount / pageSize));

  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const visibleJobs =
    hydratedFullData || roleFilter
      ? matchingOpenJobs.slice((safePage - 1) * pageSize, safePage * pageSize)
      : matchingOpenJobs.slice(0, pageSize);

  const basePath =
    mode === 'category' && category
      ? `/jobs/category/${jobCategoryToSlug(category)}`
      : `/jobs/location/${districtToSlug(district!)}`;

  const displayCategory = category ? translateJobCategory(category, lang) : '';
  const displayDistrict = district ? translateLocation(district, lang) : '';

  const pageHeading =
    mode === 'category' && category
      ? category === 'Skilled & Field' && lang === 'en'
        ? `${displayCategory} in Nepal`
        : `${displayCategory} ${copy.categoryHeadingSuffix}`
      : `${copy.locationHeadingPrefix ? `${copy.locationHeadingPrefix} ` : ''}${displayDistrict}${copy.locationHeadingSuffix}`;

  const districtIntro =
    mode === 'location' && district
      ? getDistrictBilingualIntro(district, totalOpenCount, translateLocation(district, 'ne'))
      : null;

  const introEnglish =
    mode === 'category' && category
      ? JOB_CATEGORY_INTROS[category]
      : districtIntro?.en || '';

  const introNepali =
    mode === 'category' && category
      ? JOB_CATEGORY_NEPALI_INTROS[category]
      : districtIntro?.ne || '';

  const relatedCategories =
    mode === 'category' && category
      ? getRelatedJobCategories(category)
      : JOB_CATEGORIES.slice(0, 6);

  const relatedDistricts =
    mode === 'location' && district
      ? getNearbyDistricts(district)
      : getTopLocationDistricts(facetCounts?.jobDistricts || {}, 8).map((d) => d.district);

  const currentCatOrLocLabel = mode === 'category' ? displayCategory : displayDistrict;

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      {/* Breadcrumbs */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]"
      >
        <Link to="/" className="hover:text-[#1E4E8C] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/jobs" className="hover:text-[#1E4E8C] transition-colors">
          {common.jobs}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-medium text-[#1E4E8C]">{currentCatOrLocLabel}</span>
      </nav>

      {/* Landing Header + Unique Intro */}
      <PageHeader
        icon={
          mode === 'category' && category ? (
            <JobCategoryIcon category={category} size={24} />
          ) : (
            <MapPin className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          )
        }
        topBar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] bg-white px-3 py-1 rounded-lg border border-[#E2ECF7] tabular-nums">
              {mode === 'location' ? (
                <MapPin className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Briefcase className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>
                {formatStatNumber(totalOpenCount, lang)}{' '}
                {totalOpenCount === 1 ? copy.openJobSingular : copy.openJobsPlural}
              </span>
            </span>

            <div className="flex flex-wrap items-center gap-3">
              {isSkilledField && <LanguageSwitch variant="light" />}
              <Link
                to="/post-job"
                className="text-xs font-semibold text-[#1E4E8C] hover:text-[#2F73BF] link-underline"
              >
                {copy.hiringCta}
              </Link>
            </div>
          </div>
        }
        title={pageHeading}
        subtitle={isSkilledField ? undefined : lang === 'ne' ? introNepali : introEnglish}
      >
        {isSkilledField && (
          <div className="space-y-4">
            <div className="space-y-1.5 max-w-3xl text-base leading-[1.6] text-[#1F2A37]">
              <p lang="ne" className="font-medium leading-[1.6]">
                {JOB_CATEGORY_NEPALI_INTROS['Skilled & Field']}
              </p>
              {lang === 'en' && (
                <p className="text-base text-[#5B6B7E] leading-[1.6]">{introEnglish}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoleFilter('')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                  roleFilter === ''
                    ? 'bg-[#1E4E8C] text-white border-[#1E4E8C]'
                    : 'bg-white text-[#1F2A37] border-[#DCE8F6] hover:bg-[#EAF3FC]'
                }`}
              >
                {copy.skilledFieldAllChip}
              </button>
              {copy.skilledFieldChips.map((chip) => {
                const active = roleFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setRoleFilter(active ? '' : chip.key)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1E4E8C] text-white border-[#1E4E8C]'
                        : 'bg-white text-[#1F2A37] border-[#DCE8F6] hover:bg-[#EAF3FC]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </PageHeader>

      {/* Open Jobs or Thin-Page Helpful Suggestions */}
      {totalOpenCount === 0 || visibleJobs.length === 0 ? (
        <section className="ui-card p-8 sm:p-10 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="section-title">
              {`${copy.noOpenPrefix} ${currentCatOrLocLabel} ${copy.noOpenSuffix}`}
            </h2>
            <p className="muted-text leading-relaxed">{copy.noOpenBody}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/jobs" className="btn-primary">
              <span>{copy.browseAllOpenJobs}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link to="/resume-builder" className="btn-secondary">
              <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.buildYourCv}</span>
            </Link>
            <Link
              to="/post-job"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold whitespace-nowrap transition-all"
            >
              <span>{copy.postJobFree}</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#5B6B7E]">
            <p className="tabular-nums">
              {copy.showingPage}{' '}
              <span className="font-semibold text-[#1F2A37]">
                {formatStatNumber(safePage, lang)}
              </span>{' '}
              {lang === 'ne' ? '/' : copy.of}{' '}
              <span className="font-semibold text-[#1F2A37]">
                {formatStatNumber(totalPages, lang)}
              </span>{' '}
              ({formatStatNumber(totalOpenCount, lang)}{' '}
              {totalOpenCount === 1 ? copy.openListingSingular : copy.openListingsPlural})
            </p>
            <Link
              to={
                mode === 'category'
                  ? `/jobs?category=${encodeURIComponent(category!)}`
                  : `/jobs?location=${encodeURIComponent(district!)}`
              }
              className="text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C] link-underline"
            >
              {copy.filterWithSearch} &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            {visibleJobs.map((job, idx) => {
              const slotNum = (idx + 1) / 6;
              const showFeedAd =
                totalOpenCount >= 3 &&
                visibleJobs.length >= 3 &&
                (idx + 1) % 6 === 0 &&
                slotNum <= 3;
              return (
                <div key={job.id} className="contents">
                  <RevealGridItem index={idx} className="h-full">
                    <JobCard job={job} todayAd={todayAd} />
                  </RevealGridItem>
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
      <RevealSection>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-[#1E4E8C]">
              {mode === 'category' ? copy.relatedCategoriesTitle : copy.exploreCategoriesTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedCategories.map((cat) => {
                const count = facetCounts?.jobCategories[cat];
                return (
                  <Link
                    key={cat}
                    to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                    className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FBFF] hover:bg-[#EAF3FC] border border-[#E2ECF7] hover:border-[#2F73BF]/60 text-xs sm:text-sm font-medium text-[#1E4E8C] transition-all"
                  >
                    <JobCategoryIcon
                      category={cat}
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                    <span>{translateJobCategory(cat, lang)}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs text-[#2F73BF] tabular-nums">
                        ({formatStatNumber(count, lang)})
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-[#1E4E8C]">
              {mode === 'location'
                ? `${copy.nearbyDistrictsPrefix} ${displayDistrict}`
                : copy.popularDistrictsTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedDistricts.map((dist) => {
                const count = facetCounts?.jobDistricts[dist];
                return (
                  <Link
                    key={dist}
                    to={`/jobs/location/${districtToSlug(dist)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FBFF] hover:bg-[#EAF3FC] border border-[#E2ECF7] hover:border-[#2F73BF]/60 text-xs sm:text-sm font-medium text-[#1E4E8C] transition-all"
                  >
                    <MapPin className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                    <span>{translateLocation(dist, lang)}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs text-[#2F73BF] tabular-nums">
                        ({formatStatNumber(count, lang)})
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </RevealSection>
    </div>
  );
}
