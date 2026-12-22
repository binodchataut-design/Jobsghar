import { Fragment } from 'react';
import { BookOpen, Calendar, Clock, ArrowRight, ChevronRight } from 'lucide-react';
import type { BlogCategory, BlogPost, FacetCounts, PaginationMeta } from '../types/portal.ts';
import { BLOG_CATEGORIES } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer.tsx';
import { blogCategoryToSlug, slugToBlogCategory } from '../lib/landingData.ts';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  translateBlogCategory,
  useSiteLanguage,
} from '../lib/i18n';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { LazyIllustration } from '../components/LazyIllustration.tsx';
import { RevealGridItem } from '../components/MotionPrimitives.tsx';

export function BlogListPage({
  posts,
  categorySlug,
  facetCounts,
  currentPage,
  ssrPagination,
  hydratedFullData,
}: {
  posts: BlogPost[];
  categorySlug?: string;
  facetCounts?: FacetCounts;
  currentPage: number;
  ssrPagination?: PaginationMeta;
  hydratedFullData: boolean;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].blog;
  const common = SITE_COPY[lang].common;
  const notFoundCopy = SITE_COPY[lang].notFound;

  const activeCategory: BlogCategory | null = categorySlug
    ? slugToBlogCategory(categorySlug)
    : null;

  if (categorySlug && !activeCategory) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
        <div className="flex justify-center">
          <LazyIllustration name="notFound" eager />
        </div>
        <h1 className="page-title">{copy.notFoundCategoryTitle}</h1>
        <p className="muted-text">{copy.notFoundCategoryBody}</p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link to="/blog" className="btn-primary">
            {notFoundCopy.allCareerGuides}
          </Link>
          <Link to="/jobs" className="btn-secondary">
            {notFoundCopy.browseJobs}
          </Link>
        </div>
      </div>
    );
  }

  const pageSize = 9;
  const matchingPosts = posts
    .filter((p) => {
      if (p.status !== 'published') return false;
      if (activeCategory && p.category !== activeCategory) return false;
      return true;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const facetCount = activeCategory
    ? facetCounts?.blogCategories[activeCategory]
    : facetCounts?.totalPublishedPosts;

  const totalItems = hydratedFullData
    ? matchingPosts.length
    : (ssrPagination?.totalItems ?? facetCount ?? matchingPosts.length);

  const totalPages = hydratedFullData
    ? Math.max(1, Math.ceil(totalItems / pageSize))
    : Math.max(1, ssrPagination?.totalPages ?? Math.ceil(totalItems / pageSize));

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const visiblePosts = hydratedFullData
    ? matchingPosts.slice((safePage - 1) * pageSize, safePage * pageSize)
    : matchingPosts.slice(0, pageSize);

  const basePath = activeCategory
    ? `/blog/category/${blogCategoryToSlug(activeCategory)}`
    : '/blog';
  const activeCategoryLabel = activeCategory ? translateBlogCategory(activeCategory, lang) : '';

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="hover:text-primary-text transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        {activeCategory ? (
          <>
            <Link to="/blog" className="hover:text-primary-text transition-colors">
              {common.blog}
            </Link>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-medium text-primary-text">{activeCategoryLabel}</span>
          </>
        ) : (
          <span className="font-medium text-primary-text">{common.blog}</span>
        )}
      </nav>

      <PageHeader
        icon={<BookOpen className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        tagline={copy.missionTaglineCareer}
        title={
          activeCategory
            ? `${activeCategoryLabel} ${copy.categoryHeadingSuffix}`
            : copy.headingDefault
        }
        subtitle={copy.subtitle}
      >
        {/* Category Filter Links */}
        <div className="flex flex-wrap gap-2">
          <Link
            to="/blog"
            ariaCurrent={!activeCategory ? 'page' : undefined}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all ${
              !activeCategory
                ? 'bg-primary dark:bg-[#0B4AC9] text-white border border-primary/40 shadow-sm'
                : 'bg-surface border border-primary-line text-primary-text hover:bg-primary-soft'
            }`}
          >
            {copy.allArticles}
          </Link>
          {BLOG_CATEGORIES.map((cat) => {
            const selected = activeCategory === cat;
            return (
              <Link
                key={cat}
                to={`/blog/category/${blogCategoryToSlug(cat)}`}
                ariaCurrent={selected ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all ${
                  selected
                    ? 'bg-primary dark:bg-[#0B4AC9] text-white border border-primary/40 shadow-sm'
                    : 'bg-surface border border-primary-line text-primary-text hover:bg-primary-soft'
                }`}
              >
                {translateBlogCategory(cat, lang)}
              </Link>
            );
          })}
        </div>
      </PageHeader>

      {visiblePosts.length === 0 ? (
        <section className="glass-card rounded-2xl p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-primary-soft border border-primary-line text-primary dark:text-[#7EB6FF]">
            <BookOpen className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className="section-title text-xl sm:text-2xl">
            {activeCategory ? copy.noCategoryArticles(activeCategoryLabel) : copy.comingSoonTitle}
          </h2>
          <p className="muted-text max-w-lg mx-auto">{copy.comingSoonBody}</p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {activeCategory && (
              <Link to="/blog" className="btn-secondary">
                {copy.viewAllTopics}
              </Link>
            )}
            <Link to="/jobs" className="btn-primary">
              {copy.browseJobs}
            </Link>
            <Link
              to="/resume-builder"
              className="btn-accent"
            >
              {copy.buildYourCv}
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visiblePosts.map((post, idx) => {
              const readingMin = calculateReadingTimeMinutes(post.body);
              const catLabel = translateBlogCategory(post.category, lang);
              const showFeedAd =
                visiblePosts.length >= 3 && (idx + 1) % 4 === 0 && (idx + 1) / 4 <= 2;
              return (
                <Fragment key={post.id}>
                  <RevealGridItem index={idx} className="h-full">
                    <article className="group glass-card glass-card-interactive rounded-2xl overflow-hidden flex flex-col h-full">
                      <Link
                        to={`/blog/${post.slug}`}
                        className="block aspect-[16/9] bg-primary-soft overflow-hidden"
                      >
                        {post.coverImageUrl ? (
                          <img
                            src={post.coverImageUrl}
                            alt={post.title}
                            width={800}
                            height={450}
                            loading={idx >= 3 ? 'lazy' : undefined}
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-primary-soft to-primary-tint p-6 text-center">
                            <span className="w-12 h-12 rounded-xl bg-white/85 dark:bg-white/10 border border-primary-line flex items-center justify-center mb-2">
                              <BookOpen
                                className="w-6 h-6 text-primary dark:text-[#7EB6FF]"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </span>
                            <span className="text-[13px] font-semibold text-primary-text">
                              {catLabel}
                            </span>
                          </div>
                        )}
                      </Link>

                      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
                            <Link
                              to={`/blog/category/${blogCategoryToSlug(post.category)}`}
                              className={`inline-flex items-center px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                                post.category
                              )}`}
                            >
                              {catLabel}
                            </Link>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock
                                className="w-4 h-4 text-primary dark:text-[#7EB6FF]"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              {formatStatNumber(readingMin, lang)} {common.minRead}
                            </span>
                          </div>

                          <h2 className="card-title text-navy dark:text-[#F1F5FF]">
                            <Link
                              to={`/blog/${post.slug}`}
                              className="group-hover:text-primary-text transition-colors"
                            >
                              {post.title}
                            </Link>
                          </h2>

                          <p className="text-sm text-muted leading-relaxed line-clamp-3">
                            {post.excerpt}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-primary-line flex items-center justify-between text-[13px] text-muted">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar
                              className="w-4 h-4 text-primary dark:text-[#7EB6FF]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            {formatLocalizedDate(post.publishedAt, lang)}
                          </span>
                          <Link
                            to={`/blog/${post.slug}`}
                            className="inline-flex items-center gap-1 font-semibold text-primary-text hover:text-primary dark:hover:text-[#A5CEFF]"
                          >
                            <span className="link-underline">{copy.readGuide}</span>
                            <ArrowRight
                              className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    </article>
                  </RevealGridItem>
                  {showFeedAd && <AdSlot placement="blog_feed" className="col-span-full" />}
                </Fragment>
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
    </div>
  );
}
