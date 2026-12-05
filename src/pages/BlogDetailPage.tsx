import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  User as UserIcon,
  Share2,
  Check,
  Copy,
  ChevronRight,
  FileText,
  Briefcase,
} from 'lucide-react';
import type { BlogPost } from '../types/portal.ts';
import { Link } from '../lib/router.tsx';
import {
  BlogArticleBody,
  calculateReadingTimeMinutes,
  countWords,
  getGuideCategoryPillClass,
} from '../lib/blogRenderer.tsx';
import { blogCategoryToSlug } from '../lib/landingData.ts';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  translateBlogCategory,
  useSiteLanguage,
} from '../lib/i18n';
import { AdSlot } from '../components/AdSlot.tsx';
import { trackBlogRead75, trackJobShareClick } from '../lib/analytics.ts';
import { LazyIllustration } from '../components/LazyIllustration.tsx';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives.tsx';

export function BlogDetailPage({
  slug,
  posts,
  origin,
}: {
  slug: string;
  posts: BlogPost[];
  origin: string;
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

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="ui-card p-10 text-center space-y-5">
          <div className="flex justify-center">
            <LazyIllustration name="notFound" eager />
          </div>
          <h1 className="section-title text-[#1E4E8C]">{copy.notFoundArticleTitle}</h1>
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
    <div className="page-container py-8 sm:py-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <nav
          aria-label={common.breadcrumbAria}
          className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E]"
        >
          <Link to="/" className="hover:text-[#1E4E8C] transition-colors">
            {common.home}
          </Link>
          <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <Link to="/blog" className="hover:text-[#1E4E8C] transition-colors">
            {common.blog}
          </Link>
          <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <Link
            to={`/blog/category/${blogCategoryToSlug(post.category)}`}
            className="hover:text-[#1E4E8C] transition-colors"
          >
            {catLabel}
          </Link>
        </nav>

        <article
          ref={articleRef}
          className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.06)] overflow-hidden"
        >
          {post.coverImageUrl && (
            <div className="aspect-[16/8] w-full bg-[#EAF3FC] overflow-hidden border-b border-[#E2ECF7]">
              <img
                src={post.coverImageUrl}
                alt={post.title}
                width={1200}
                height={600}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 sm:p-10 space-y-7">
            <header className="space-y-4 pb-6 border-b border-[#E2ECF7]">
              <Link
                to={`/blog/category/${blogCategoryToSlug(post.category)}`}
                className={`inline-block px-3 py-1 rounded-full text-[13px] font-semibold transition-opacity hover:opacity-90 ${getGuideCategoryPillClass(
                  post.category
                )}`}
              >
                {catLabel}
              </Link>

              <h1 className="page-title">{post.title}</h1>

              <p className="text-base text-[#5B6B7E] leading-relaxed">{post.excerpt}</p>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#5B6B7E] pt-1">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1F2A37]">
                  <UserIcon className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{post.authorName || copy.authorFallback}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {copy.publishedPrefix} {formatLocalizedDate(post.publishedAt, lang)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {formatStatNumber(readingMin, lang)} {common.minRead}
                  </span>
                </span>
              </div>
            </header>

            <BlogArticleBody
              body={post.body}
              afterThirdParagraph={
                longEnoughForAds ? <AdSlot placement="blog_middle" className="my-6" /> : undefined
              }
            />

            {/* End CTAs */}
            <section className="rounded-2xl bg-[#EAF3FC] border border-[#D3E4F6] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="card-title text-[#1E4E8C]">{copy.endCtaHeading}</h2>
                <p className="text-sm text-[#1F2A37]">{copy.endCtaBody}</p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  to="/resume-builder"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-95 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold transition-all"
                >
                  <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.buildYourCv}</span>
                </Link>
                <Link to="/jobs" className="btn-primary bg-[#1E4E8C] hover:bg-[#2F73BF]">
                  <Briefcase className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.browseJobsLower}</span>
                </Link>
              </div>
            </section>

            {/* Share Buttons */}
            <footer className="pt-4 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#5B6B7E]">
                <Share2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.shareThisGuide}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackJobShareClick({
                      method: 'whatsapp',
                      contentType: 'blog',
                      itemSlug: post.slug,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.98] text-emerald-700 text-xs font-semibold transition-all"
                >
                  {common.whatsapp}
                </a>
                <a
                  href={facebookHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackJobShareClick({
                      method: 'facebook',
                      contentType: 'blog',
                      itemSlug: post.slug,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all"
                >
                  {common.facebook}
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{copied ? common.linkCopied : common.copyLink}</span>
                </button>
              </div>
            </footer>
          </div>
        </article>

        {longEnoughForAds && <AdSlot placement="blog_end" />}

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <section className="space-y-4">
            <RevealSection>
              <h2 className="section-title text-xl sm:text-2xl text-[#1E4E8C]">
                {copy.relatedArticles}
              </h2>
            </RevealSection>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedPosts.map((rel, idx) => (
                <RevealGridItem key={rel.id} index={idx} className="h-full">
                  <Link
                    to={`/blog/${rel.slug}`}
                    className="group ui-card-interactive p-5 flex flex-col justify-between space-y-3 h-full"
                  >
                    <div className="space-y-2 flex flex-col">
                      <span
                        className={`inline-flex items-center self-start px-3 py-1 rounded-full text-[13px] font-semibold ${getGuideCategoryPillClass(
                          rel.category
                        )}`}
                      >
                        {translateBlogCategory(rel.category, lang)}
                      </span>
                      <h3 className="card-title text-base group-hover:text-[#1E4E8C] transition-colors">
                        {rel.title}
                      </h3>
                      <p className="text-[13px] text-[#5B6B7E] line-clamp-2 leading-relaxed">
                        {rel.excerpt}
                      </p>
                    </div>
                    <span className="text-[13px] font-semibold text-[#1E4E8C] tabular-nums">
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
  );
}
