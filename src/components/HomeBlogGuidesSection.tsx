import { useState } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import type { BlogPost } from '../types/portal';
import { Link } from '../lib/router';
import { getNepaliLangAttr, SITE_COPY, translateBlogCategory } from '../lib/i18n';
import { IconPod } from './ui/icon-pod';
import { RevealGridItem, RevealSection } from './MotionPrimitives';
import { SectionHeading } from './SectionHeading';

type SiteCopyShape = (typeof SITE_COPY)['en' | 'ne'];

function GuideCoverPhoto({
  post,
  categoryLabel,
}: {
  post: BlogPost;
  categoryLabel: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = post.coverImageUrl?.trim() || '';
  const showImage = Boolean(src) && failedSrc !== src;

  if (showImage) {
    return (
      <img
        src={src}
        alt={post.title}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
        className="w-full h-full object-cover object-center transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:scale-[1.03]"
      />
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-[#EAF2FF] via-[#DCE9FC] to-[#EEF4FC] dark:from-[#152344] dark:via-[#111D38] dark:to-[#0F172A] flex flex-col items-center justify-center p-4 text-center">
      <IconPod size="md" tone="violet" look="soft" icon={BookOpen} className="mb-1.5" />
      <span className="text-[12px] font-semibold text-navy/80 dark:text-[#DCEBFA] line-clamp-1">
        {categoryLabel}
      </span>
    </div>
  );
}

export interface HomeBlogGuidesSectionProps {
  lang: 'en' | 'ne';
  posts: BlogPost[];
  copy: SiteCopyShape['home'];
  common?: SiteCopyShape['common'];
}

export function HomeBlogGuidesSection({
  lang,
  posts,
  copy,
}: HomeBlogGuidesSectionProps) {
  if (posts.length === 0) return null;

  return (
    <section
      key="blogHighlights"
      className="page-container py-9 sm:py-14 border-t border-primary-line"
    >
      <RevealSection>
        <SectionHeading
          title={copy.guidesTitle}
          subtitle={copy.guidesSubtitle}
          icon={FileText}
          iconTone="violet"
          look="glass"
          viewAllTo="/blog"
          viewAllLabel={copy.readAllGuides}
        />
      </RevealSection>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {posts.map((post, idx) => (
          <RevealGridItem key={post.id} index={idx} className="h-full">
            <Link
              to={`/blog/${post.slug}`}
              className="group ui-card-interactive overflow-hidden flex flex-col h-full"
            >
              <div className="aspect-[16/9] w-full bg-primary-soft overflow-hidden border-b border-primary-line/70">
                <GuideCoverPhoto
                  post={post}
                  categoryLabel={translateBlogCategory(post.category, lang)}
                />
              </div>

              <div className="p-4 sm:p-5 flex-1 flex items-center">
                <h3
                  lang={getNepaliLangAttr(post.title, lang)}
                  className={`card-title text-navy dark:text-[#F1F5FF] group-hover:text-primary dark:group-hover:text-[#7EB6FF] transition-colors line-clamp-2 ${
                    lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                  }`}
                >
                  {post.title}
                </h3>
              </div>
            </Link>
          </RevealGridItem>
        ))}
      </div>
    </section>
  );
}
