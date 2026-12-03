import { Fragment } from 'react';
import { BookOpen, Calendar, Clock, ArrowRight, ChevronRight } from 'lucide-react';
import type { BlogCategory, BlogPost, FacetCounts, PaginationMeta } from '../types/portal.ts';
import { BLOG_CATEGORIES } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import { formatAdDate } from '../lib/bsDate.ts';
import { calculateReadingTimeMinutes, getGuideCategoryPillClass } from '../lib/blogRenderer.tsx';
import { blogCategoryToSlug, slugToBlogCategory } from '../lib/landingData.ts';
import { PaginationNav } from '../components/PaginationNav.tsx';
import { AdSlot } from '../components/AdSlot.tsx';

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
  const activeCategory: BlogCategory | null = categorySlug
    ? slugToBlogCategory(categorySlug)
    : null;

  if (categorySlug && !activeCategory) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">
          Blog Category Not Found
        </h1>
        <p className="text-sm text-[#5B6B7E]">
          The article category you are looking for does not exist on JobsGhar.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/blog"
            className="px-5 py-2.5 rounded-xl bg-[#2F73BF] text-white text-sm font-semibold hover:bg-[#1E4E8C] transition-colors"
          >
            All Career Guides
          </Link>
          <Link
            to="/jobs"
            className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-sm font-semibold hover:bg-[#DCEBFA] transition-colors"
          >
            Browse Jobs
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]">
        <Link to="/" className="hover:text-[#1E4E8C] transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {activeCategory ? (
          <>
            <Link to="/blog" className="hover:text-[#1E4E8C] transition-colors">
              Blog
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-medium text-[#1E4E8C]">{activeCategory}</span>
          </>
        ) : (
          <span className="font-medium text-[#1E4E8C]">Blog</span>
        )}
      </nav>

      <header className="bg-gradient-to-b from-[#EAF3FC] to-[#F8FBFF] rounded-3xl border border-[#E2ECF7] p-6 sm:p-8 space-y-4">
        <h1 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1E4E8C]">
          {activeCategory ? `${activeCategory} Articles` : 'JobsGhar Career & Tender Guides'}
        </h1>
        <p className="text-sm sm:text-base text-[#1F2A37] max-w-3xl leading-relaxed">
          Practical guides on writing clean CVs in Nepal, preparing for interviews, reading e-GP
          tender notices, and staying safe from fake job offers.
        </p>

        {/* Category Filter Links */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link
            to="/blog"
            ariaCurrent={!activeCategory ? 'page' : undefined}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              !activeCategory
                ? 'bg-[#1E4E8C] text-white'
                : 'bg-white border border-[#E2ECF7] text-[#1E4E8C] hover:bg-[#EAF3FC]'
            }`}
          >
            All Articles
          </Link>
          {BLOG_CATEGORIES.map((cat) => {
            const selected = activeCategory === cat;
            return (
              <Link
                key={cat}
                to={`/blog/category/${blogCategoryToSlug(cat)}`}
                ariaCurrent={selected ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                  selected
                    ? 'bg-[#1E4E8C] text-white'
                    : 'bg-white border border-[#E2ECF7] text-[#1E4E8C] hover:bg-[#EAF3FC]'
                }`}
              >
                {cat}
              </Link>
            );
          })}
        </div>
      </header>

      {visiblePosts.length === 0 ? (
        <section className="bg-white rounded-3xl border border-[#E2ECF7] p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#EAF3FC] text-[#1E4E8C]">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="font-heading text-xl font-bold text-[#1F2A37]">
            {activeCategory
              ? `No published articles in "${activeCategory}" yet`
              : 'New career guides coming soon'}
          </h2>
          <p className="text-sm text-[#5B6B7E] max-w-lg mx-auto">
            Our editorial team is reviewing guides for Nepali job seekers and tender bidders.
            Meanwhile, browse open roles or build your CV for free.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {activeCategory && (
              <Link
                to="/blog"
                className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-sm font-semibold transition-colors"
              >
                View all blog topics
              </Link>
            )}
            <Link
              to="/jobs"
              className="px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
            >
              Browse Jobs
            </Link>
            <Link
              to="/resume-builder"
              className="px-5 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 text-[#1F2A37] text-sm font-semibold transition-opacity"
            >
              Build your CV
            </Link>
          </div>
        </section>
      ) : (
        <section className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visiblePosts.map((post, idx) => {
              const readingMin = calculateReadingTimeMinutes(post.body);
              const showFeedAd =
                visiblePosts.length >= 3 && (idx + 1) % 4 === 0 && (idx + 1) / 4 <= 2;
              return (
                <Fragment key={post.id}>
                <article
                  className="bg-white rounded-2xl border border-[#E2ECF7] shadow-[0_2px_14px_rgba(30,78,140,0.05)] hover:shadow-[0_8px_24px_rgba(30,78,140,0.10)] hover:border-[#4A90D9]/50 transition-all overflow-hidden flex flex-col"
                >
                  <Link to={`/blog/${post.slug}`} className="block aspect-[16/9] bg-[#EAF3FC] overflow-hidden">
                    {post.coverImageUrl ? (
                      <img
                        src={post.coverImageUrl}
                        alt={post.title}
                        width={800}
                        height={450}
                        loading={idx >= 3 ? 'lazy' : undefined}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#EAF3FC] to-[#D3E4F6] p-6 text-center">
                        <BookOpen className="w-9 h-9 text-[#1E4E8C] mb-2" />
                        <span className="text-[13px] font-semibold text-[#1E4E8C]">{post.category}</span>
                      </div>
                    )}
                  </Link>

                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#5B6B7E]">
                        <Link
                          to={`/blog/category/${blogCategoryToSlug(post.category)}`}
                          className={`inline-flex items-center px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                            post.category
                          )}`}
                        >
                          {post.category}
                        </Link>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-[#2F73BF]" />
                          {readingMin} min read
                        </span>
                      </div>

                      <h2 className="font-heading text-lg font-bold text-[#1F2A37] leading-snug">
                        <Link
                          to={`/blog/${post.slug}`}
                          className="hover:text-[#1E4E8C] transition-colors"
                        >
                          {post.title}
                        </Link>
                      </h2>

                      <p className="text-sm text-[#5B6B7E] leading-relaxed line-clamp-3">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E2ECF7] flex items-center justify-between text-[13px] text-[#5B6B7E]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#2F73BF]" />
                        {formatAdDate(post.publishedAt)}
                      </span>
                      <Link
                        to={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#1E4E8C] hover:text-[#2F73BF]"
                      >
                        <span>Read guide</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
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
