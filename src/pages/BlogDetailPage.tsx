import { useState, useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, ChevronRight, FileText, Briefcase } from 'lucide-react';
import type { BlogPost, Job } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import {
  BlogArticleBody,
  calculateReadingTimeMinutes,
  countWords,
  extractBlogHeadings,
  getGuideCategoryPillClass,
} from '../lib/blogRenderer.tsx';
import { blogCategoryToSlug } from '../lib/landingData.ts';
import { isJobExpired } from '../lib/bsDate.ts';
import {
  SITE_COPY,
  formatLocalizedDate,
  translateBlogCategory,
  useSiteLanguage,
} from '../lib/i18n';
import { AdSlot } from '../components/AdSlot.tsx';
import { trackBlogRead75, trackJobShareClick } from '../lib/analytics.ts';
import { LazyIllustration } from '../components/LazyIllustration.tsx';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives.tsx';
import { BlogDetailHero } from '../components/blog/BlogDetailHero.tsx';
import { BlogCoverImage } from '../components/blog/BlogCoverImage.tsx';
import { BlogReadingProgress } from '../components/blog/BlogReadingProgress.tsx';
import { BlogSidebar } from '../components/blog/BlogSidebar.tsx';
import { BlogArticleActions } from '../components/blog/BlogArticleActions.tsx';
import { BlogComments } from '../components/blog/BlogComments.tsx';

export function BlogDetailPage({
  slug,
  posts,
  origin,
  jobs = [],
  todayAd = '',
}: {
  slug: string;
  posts: BlogPost[];
  origin: string;
  jobs?: Job[];
  todayAd?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].blog;
  const common = SITE_COPY[lang].common;

  const [copied, setCopied] = useState(false);
  const articleRef = useRef<HTMLElement | null>(null);
  const trackedSlugRef = useRef<string>('');

  const post = posts.find((p) => p.slug === slug && p.status === 'published');

  useEffect(() => {
    if (!post || typeof window === 'undefined') return;
    if (trackedSlugRef.current === post.slug) return;

    const handleScroll = () => {
      if (trackedSlugRef.current === post.slug) return;
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const elTop = window.scrollY + rect.top;
      const elHeight = Math.max(1, el.offsetHeight);
      if (window.scrollY + window.innerHeight >= elTop + elHeight * 0.75) {
        trackedSlugRef.current = post.slug;
        trackBlogRead75({ articleSlug: post.slug, category: post.category });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [post]);

  const headings = useMemo(() => (post ? extractBlogHeadings(post.body) : []), [post]);

  const newestOpenJobs = useMemo(() => {
    const referenceToday = todayAd || new Date().toISOString().slice(0, 10);
    return jobs
      .filter((j) => j.status === 'published' && !isJobExpired(j.deadline, referenceToday))
      .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))
      .slice(0, 3);
  }, [jobs, todayAd]);

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="ui-card p-10 text-center space-y-5">
          <div className="flex justify-center">
            <LazyIllustration name="notFound" eager />
          </div>
          <h1 className="section-title text-primary-dark">{copy.notFoundArticleTitle}</h1>
          <p className="muted-text">{copy.notFoundArticleBody}</p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/blog" className="btn-primary">
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />{' '}
              {copy.browseAllArticles}
            </Link>
            <Link to="/jobs" className="btn-secondary">
              {copy.browseJobs}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const wordCount = countWords(post.body);
  const longEnoughForAds = wordCount >= 300;
  const readingMin = calculateReadingTimeMinutes(post.body);
  const catLabel = translateBlogCategory(post.category, lang);

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/blog/${post.slug}`;
  const shareText = `${post.title} — JobsGhar Career Guide`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const handleCopy = async () => {
    trackJobShareClick({ method: 'copy', contentType: 'blog', itemSlug: post.slug });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Clipboard ignored
    }
  };

  const relatedPosts = posts
    .filter((p) => p.status === 'published' && p.slug !== post.slug)
    .sort((a, b) => {
      const aSame = a.category === post.category ? 0 : 1;
      const bSame = b.category === post.category ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      return b.publishedAt.localeCompare(a.publishedAt);
    })
    .slice(0, 3);

  return (
    <>
      <BlogReadingProgress articleRef={articleRef} lang={lang} />

      <div className="page-container py-6 sm:py-8 lg:py-10">
        <div className="space-y-6 sm:space-y-8">
          {/* Breadcrumbs */}
          <nav
            aria-label={common.breadcrumbAria}
            className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
          >
            <Link
              to="/"
              className="hover:text-primary-dark transition-colors rounded focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {common.home}
            </Link>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <Link
              to="/blog"
              className="hover:text-primary-dark transition-colors rounded focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {common.blog}
            </Link>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <Link
              to={`/blog/category/${blogCategoryToSlug(post.category)}`}
              className="hover:text-primary-dark transition-colors rounded focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              {catLabel}
            </Link>
          </nav>

          {/* 1. Top Brand Hero */}
          <BlogDetailHero post={post} readingMin={readingMin} lang={lang} />

          {/* 2. Two-column desktop / single-column mobile layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Main article column (~8/12) */}
            <div className="lg:col-span-8 min-w-0 space-y-6">
              {/* Cover image (or branded Dhaka-on-blue placeholder) */}
              <BlogCoverImage
                coverImageUrl={post.coverImageUrl}
                title={post.title}
                category={post.category}
                lang={lang}
              />

              <article
                ref={articleRef}
                className="ui-card shadow-[0_4px_20px_rgba(0,1,94,0.06)] overflow-hidden p-5 sm:p-8 lg:p-10 space-y-7"
              >
                <div className="max-w-[70ch]">
                  <BlogArticleBody
                    body={post.body}
                    afterThirdParagraph={
                      longEnoughForAds ? (
                        <AdSlot placement="blog_middle" className="my-6" />
                      ) : undefined
                    }
                  />
                </div>

                {((post.referenceLinks && post.referenceLinks.length > 0) ||
                  (post.sourceUrl && /^https?:\/\//i.test(post.sourceUrl))) && (
                  <section className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-2">
                    <h2 className="text-sm font-semibold text-primary-dark">
                      {common.officialReferencesHeading}
                    </h2>
                    {post.referenceLinks && post.referenceLinks.length > 0 && (
                      <ul className="space-y-1.5">
                        {post.referenceLinks
                          .filter((r) => /^(https?:\/\/|mailto:)/i.test(r.url))
                          .map((refItem, idx) => (
                            <li key={idx} className="min-w-0">
                              <a
                                href={refItem.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs sm:text-sm font-medium text-primary hover:underline break-all"
                              >
                                {refItem.label || refItem.url}
                              </a>
                            </li>
                          ))}
                      </ul>
                    )}
                    {post.sourceUrl && /^https?:\/\//i.test(post.sourceUrl) && (
                      <p className="text-xs text-muted break-all">
                        {common.officialSourceLabel}:{' '}
                        <a
                          href={post.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary hover:underline"
                        >
                          {post.sourceUrl}
                        </a>
                      </p>
                    )}
                  </section>
                )}

                {/* Existing End CTAs (CV and jobs) */}
                <section className="rounded-2xl bg-primary-soft border border-primary-line p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="card-title text-primary-dark">{copy.endCtaHeading}</h2>
                    <p className="text-sm text-[#1F2A37] leading-relaxed">{copy.endCtaBody}</p>
                  </div>
                  <div className="flex flex-wrap gap-3 shrink-0">
                    <Link
                      to="/resume-builder"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-95 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                    >
                      <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>{copy.buildYourCv}</span>
                    </Link>
                    <Link
                      to="/jobs"
                      className="btn-primary bg-primary-dark hover:bg-primary min-h-[44px] focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                    >
                      <Briefcase className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>{copy.browseJobsLower}</span>
                    </Link>
                  </div>
                </section>

                {/* Bottom actions: Share + Back to all guides + Was this helpful? */}
                <BlogArticleActions
                  slug={post.slug}
                  whatsappHref={whatsappHref}
                  facebookHref={facebookHref}
                  copied={copied}
                  onCopy={handleCopy}
                  lang={lang}
                />

                {/* Comments placeholder (renders nothing yet) */}
                <BlogComments postSlug={post.slug} />
              </article>
            </div>

            {/* Sticky right sidebar (~4/12 on lg+, stacked below article on phone) */}
            <div className="lg:col-span-4 min-w-0 lg:sticky lg:top-24">
              <BlogSidebar
                headings={headings}
                openJobs={newestOpenJobs}
                longEnoughForAds={longEnoughForAds}
                lang={lang}
              />
            </div>
          </div>

          {/* Related Articles */}
          {relatedPosts.length > 0 && (
            <section className="space-y-4 pt-2">
              <RevealSection>
                <h2 className="section-title text-xl sm:text-2xl text-primary-dark">
                  {copy.relatedArticles}
                </h2>
              </RevealSection>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {relatedPosts.map((rel, idx) => (
                  <RevealGridItem key={rel.id} index={idx} className="h-full">
                    <Link
                      to={`/blog/${rel.slug}`}
                      className="group ui-card-interactive p-5 flex flex-col justify-between space-y-3 h-full focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                    >
                      <div className="space-y-2 flex flex-col">
                        <span
                          className={`inline-flex items-center self-start px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                            rel.category
                          )}`}
                        >
                          {translateBlogCategory(rel.category, lang)}
                        </span>
                        <h3 className="card-title text-base group-hover:text-primary-dark transition-colors">
                          {rel.title}
                        </h3>
                        <p className="text-[13px] text-muted line-clamp-2 leading-relaxed">
                          {rel.excerpt}
                        </p>
                      </div>
                      <span className="text-[13px] font-semibold text-primary-dark tabular-nums">
                        {formatLocalizedDate(rel.publishedAt, lang)}
                      </span>
                    </Link>
                  </RevealGridItem>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
