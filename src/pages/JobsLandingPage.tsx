import { useEffect, useState } from 'react';
import { ArrowRight, Briefcase, ChevronRight, FileText, MapPin, Phone, Star } from 'lucide-react';
import type { FacetCounts, Job, PaginationMeta } from '../types/portal.ts';
import { JOB_CATEGORIES } from '../types/portal.ts';
import { Link, useRouter } from '../lib/router.tsx';
import { isJobExpired } from '../lib/bsDate.ts';
import { splitFeaturedForPageOne } from '../lib/jobsView.ts';
import { compareSkilledFieldJobs, isSkilledFieldJob } from '../lib/skilledField.ts';
import {
  JOB_CATEGORY_INTROS,
  JOB_CATEGORY_NEPALI_INTROS,
  getDistrictBilingualIntro,
  getNearbyDistricts,
  getRelatedJobCategories,
} from '../lib/jobsLandingContent.ts';
import {
  districtToSlug,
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
import { JobRow } from '../components/JobRow';
import { JobsQuickTabs } from '../components/jobs/JobsQuickTabs';
import { JobsMobileActionStrip, JobsSidebar } from '../components/jobs/JobsSidebar';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';
import { PageHeader } from '../components/PageHeader';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';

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
  const { navigate } = useRouter();
  const copy = SITE_COPY[lang].jobsLanding;
  const common = SITE_COPY[lang].common;
  const notFoundCopy = SITE_COPY[lang].notFound;
  const [roleFilter, setRoleFilter] = useState<string>('');

  const category = mode === 'category' ? slugToJobCategory(slug) : null;
  const district = mode === 'location' ? slugToDistrict(slug) : null;
  const isSkilledField = mode === 'category' && category === 'Skilled & Field';

  useEffect(() => {
    if (isSkilledField) {
      navigate('/kaam', { replace: true });
    }
  }, [isSkilledField, navigate]);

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
        if (isSkilledFieldJob(job)) return false;
        return job.location.toLowerCase() === district.toLowerCase();
      }
      return false;
    })
    .sort((a, b) => {
      if (isSkilledField) {
        return compareSkilledFieldJobs(a, b);
      }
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
      : JOB_CATEGORIES.filter((c) => c !== 'Skilled & Field').slice(0, 6);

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
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="hover:text-primary-text transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/jobs" className="hover:text-primary-text transition-colors">
          {common.jobs}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-medium text-primary-text">{currentCatOrLocLabel}</span>
      </nav>

      {/* Landing Header + Unique Intro */}
      <PageHeader
        iconTone={
          (mode === 'location'
            ? ICON_TONE_META.location.tone
            : ICON_TONE_META.jobs.tone) as unknown as 'cool'
        }
        icon={
          mode === 'category' && category ? (
            <JobCategoryIcon category={category} size={24} className="!text-current" />
          ) : (
            <MapPin className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          )
        }
        topBar={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text bg-surface px-3 py-1 rounded-lg border border-primary-line tabular-nums">
              {mode === 'location' ? (
                <MapPin className="w-4 h-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Briefcase className="w-4 h-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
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
                className="text-xs font-semibold text-primary-text hover:text-primary link-underline"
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
            <div className="space-y-1.5 max-w-3xl text-base leading-[1.6] text-ink">
              <p lang="ne" className="font-medium leading-[1.6]">
                {JOB_CATEGORY_NEPALI_INTROS['Skilled & Field']}
              </p>
              {lang === 'en' && (
                <p className="text-base text-muted leading-[1.6]">{introEnglish}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoleFilter('')}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                  roleFilter === ''
                    ? 'bg-primary-dark text-white border-primary-dark'
                    : 'bg-surface text-ink border-primary-line hover:bg-primary-soft'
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
                        ? 'bg-primary-dark text-white border-primary-dark'
                        : 'bg-surface text-ink border-primary-line hover:bg-primary-soft'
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

      {/* Quick Category Tabs */}
      <JobsQuickTabs activeCategory={mode === 'category' ? (category ?? '') : ''} />

      {/* Open Jobs + Sidebar or Empty State */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-7 items-start">
        <div className="lg:col-span-8 space-y-5">
          {totalOpenCount === 0 || visibleJobs.length === 0 ? (
            isSkilledField ? (
              <section className="rounded-2xl bg-primary-soft/75 border border-primary-line p-6 sm:p-8 space-y-5">
                <div className="flex items-start gap-3.5">
                  <IconPod size="md" {...ICON_TONE_META.call} icon={Phone} />
                  <div className="space-y-2 min-w-0">
                    <h2
                      className={`font-heading text-lg sm:text-xl font-bold text-primary-text ${
                        lang === 'ne' ? 'leading-[1.45]' : 'leading-snug'
                      }`}
                    >
                      {copy.skilledEmptyTitle}
                    </h2>
                    <p
                      className={`text-sm sm:text-base text-ink ${
                        lang === 'ne' ? 'leading-[1.6]' : 'leading-relaxed'
                      }`}
                    >
                      {copy.skilledEmptyBody}
                    </p>
                    {lang === 'en' ? (
                      <div lang="ne" className="pt-1 space-y-0.5 text-sm text-muted leading-[1.55]">
                        <p className="font-semibold text-primary-text/90">
                          {SITE_COPY.ne.jobsLanding.skilledEmptyTitle}
                        </p>
                        <p>{SITE_COPY.ne.jobsLanding.skilledEmptyBody}</p>
                      </div>
                    ) : (
                      <div lang="en" className="pt-1 space-y-0.5 text-sm text-muted leading-relaxed">
                        <p className="font-semibold text-primary-text/90">
                          {SITE_COPY.en.jobsLanding.skilledEmptyTitle}
                        </p>
                        <p>{SITE_COPY.en.jobsLanding.skilledEmptyBody}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/kaam/post"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary-dark hover:bg-primary text-white text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    <span>{copy.skilledEmptyCta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  {roleFilter && (
                    <button
                      type="button"
                      onClick={() => setRoleFilter('')}
                      className="btn-secondary cursor-pointer"
                    >
                      <span>{copy.skilledFieldAllChip}</span>
                    </button>
                  )}
                  <Link to="/jobs" className="btn-secondary">
                    <span>{copy.browseAllOpenJobs}</span>
                  </Link>
                </div>
              </section>
            ) : (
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
                    className="btn-primary"
                  >
                    <span>{copy.postJobFree}</span>
                  </Link>
                </div>
              </section>
            )
          ) : (
            (() => {
              const { featured, regular } = splitFeaturedForPageOne(
                visibleJobs,
                todayAd,
                safePage === 1 && !isSkilledField
              );
              const sampleJobSlug = visibleJobs[0]?.slug;
              const combined = [...featured, ...regular];
              const mobileStripAfterIndex = Math.min(4, combined.length - 1);

              return (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-muted">
                    <p className="tabular-nums">
                      {copy.showingPage}{' '}
                      <span className="font-semibold text-ink">
                        {formatStatNumber(safePage, lang)}
                      </span>{' '}
                      {lang === 'ne' ? '/' : copy.of}{' '}
                      <span className="font-semibold text-ink">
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
                      className="text-xs font-semibold text-primary hover:text-primary-text link-underline"
                    >
                      {copy.filterWithSearch} &rarr;
                    </Link>
                  </div>

                  {featured.length > 0 && (
                    <div className="rounded-2xl bg-[var(--tone-amber-bg)]/50 border border-[var(--tone-amber-fg)]/25 p-3 sm:p-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--tone-amber-fg)]">
                        <Star className="w-3.5 h-3.5 fill-current shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>{SITE_COPY[lang].jobs.featuredHeading}</span>
                      </div>
                      <div className="space-y-2.5">
                        {featured.map((job, idx) => (
                          <div key={job.id} className="space-y-2.5">
                            <RevealGridItem index={idx}>
                              <JobRow job={job} todayAd={todayAd} featured />
                            </RevealGridItem>
                            {idx === mobileStripAfterIndex && (
                              <JobsMobileActionStrip
                                sampleJobSlug={sampleJobSlug}
                                jobs={jobs}
                                todayAd={todayAd}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {regular.map((job, rIdx) => {
                      const globalIdx = featured.length + rIdx;
                      const slotNum = (globalIdx + 1) / 6;
                      const showFeedAd =
                        totalOpenCount >= 3 &&
                        visibleJobs.length >= 3 &&
                        (globalIdx + 1) % 6 === 0 &&
                        slotNum <= 3;
                      return (
                        <div key={job.id} className="space-y-3">
                          <RevealGridItem index={globalIdx}>
                            <JobRow job={job} todayAd={todayAd} />
                          </RevealGridItem>
                          {globalIdx === mobileStripAfterIndex && (
                            <JobsMobileActionStrip
                              sampleJobSlug={sampleJobSlug}
                              jobs={jobs}
                              todayAd={todayAd}
                            />
                          )}
                          {showFeedAd && <AdSlot placement="jobs_feed" />}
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
              );
            })()
          )}
        </div>

        <div className="lg:col-span-4">
          <JobsSidebar
            sampleJobSlug={visibleJobs[0]?.slug}
            jobs={jobs}
            todayAd={todayAd}
          />
        </div>
      </div>

      {/* Related Categories & Nearby Districts */}
      <RevealSection>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-primary-text">
              {mode === 'category' ? copy.relatedCategoriesTitle : copy.exploreCategoriesTitle}
            </h2>
            <div className="flex flex-wrap gap-2">
              {relatedCategories.map((cat) => {
                const count = facetCounts?.jobCategories[cat];
                return (
                  <Link
                    key={cat}
                    to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                    className="group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-soft border border-primary-line hover:border-primary/60 text-xs sm:text-sm font-medium text-primary-text transition-all"
                  >
                    <JobCategoryIcon
                      category={cat}
                      size={16}
                      className="transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                    <span>{translateJobCategory(cat, lang)}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs text-primary tabular-nums">
                        ({formatStatNumber(count, lang)})
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="ui-card p-6 space-y-4">
            <h2 className="card-title text-primary-text">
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-soft border border-primary-line hover:border-primary/60 text-xs sm:text-sm font-medium text-primary-text transition-all"
                  >
                    <MapPin className="w-4 h-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                    <span>{translateLocation(dist, lang)}</span>
                    {typeof count === 'number' && count > 0 && (
                      <span className="text-xs text-primary tabular-nums">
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
