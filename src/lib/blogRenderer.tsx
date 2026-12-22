import React from 'react';
import { Link } from './router.tsx';

export function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function calculateReadingTimeMinutes(text: string): number {
  const words = countWords(text);
  return Math.max(1, Math.ceil(words / 200));
}

export function getGuideCategoryPillClass(category: string): string {
  if (category === 'Interview Tips') {
    return 'bg-primary-tint text-primary-text border border-primary-line';
  }
  if (category === 'CV & Cover Letter') {
    return 'bg-[#FEF3DC] dark:bg-amber-500/20 text-[#9A5B00] dark:text-[#FCD34D] border border-[#F5A623]/40';
  }
  return 'bg-primary-soft text-primary-text border border-primary-line';
}

function isSafeExternalHref(url: string): boolean {
  return /^https?:\/\/[^\s<>"]+$/i.test(url.trim());
}

function isSafeInternalPath(url: string): boolean {
  return /^\/[a-zA-Z0-9\-/_?=&%#]*$/.test(url.trim());
}

function renderInlineBoldAndLinks(text: string): React.ReactNode[] {
  // Tokenize [label](url) and **bold** safely without dangerouslySetInnerHTML
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const label = linkMatch[1];
      const href = linkMatch[2].trim();
      if (isSafeInternalPath(href)) {
        return (
          <Link
            key={idx}
            to={href}
            className="text-primary-text font-medium underline decoration-primary/50 dark:decoration-[#7EB6FF]/50 hover:text-primary dark:hover:text-[#A5CEFF]"
          >
            {label}
          </Link>
        );
      }
      if (isSafeExternalHref(href)) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-text font-medium underline decoration-primary/50 dark:decoration-[#7EB6FF]/50 hover:text-primary dark:hover:text-[#A5CEFF]"
          >
            {label}
          </a>
        );
      }
      return <React.Fragment key={idx}>{label}</React.Fragment>;
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F2A37] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export interface BlogHeading {
  id: string;
  text: string;
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
}

function headingToId(text: string, index: number, used: Set<string>): string {
  const base =
    stripInlineMarkdown(text)
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `section-${index + 1}`;
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

export function extractBlogHeadings(body: string): BlogHeading[] {
  const lines = body.split(/\r?\n/);
  const used = new Set<string>();
  const headings: BlogHeading[] = [];
  lines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('## ')) {
      const rawText = trimmed.slice(3).trim();
      const plainText = stripInlineMarkdown(rawText);
      if (plainText) {
        headings.push({
          id: headingToId(rawText, headings.length, used),
          text: plainText,
        });
      }
    }
  });
  return headings;
}

export function BlogArticleBody({
  body,
  afterThirdParagraph,
}: {
  body: string;
  afterThirdParagraph?: React.ReactNode;
}) {
  const lines = body.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  const usedHeadingIds = new Set<string>();
  let h2Count = 0;
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];
  let paragraphCount = 0;

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0 || !listType) return;
    if (listType === 'ol') {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          className="list-decimal pl-6 space-y-2 text-[15.5px] sm:text-base text-[#1F2A37]/90 dark:text-white/95 leading-[1.75]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBoldAndLinks(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`ul-${keyPrefix}`}
          className="list-disc pl-6 space-y-2 text-[15.5px] sm:text-base text-[#1F2A37]/90 dark:text-white/95 leading-[1.75]"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBoldAndLinks(item)}</li>
          ))}
        </ul>
      );
    }
    listType = null;
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('### ')) {
      flushList(idx);
      blocks.push(
        <h3
          key={`h3-${idx}`}
          className="font-heading text-lg sm:text-xl font-semibold text-navy dark:text-white pt-3"
        >
          {renderInlineBoldAndLinks(trimmed.slice(4).trim())}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('## ')) {
      flushList(idx);
      const rawHeading = trimmed.slice(3).trim();
      const headingId = headingToId(rawHeading, h2Count, usedHeadingIds);
      h2Count += 1;
      blocks.push(
        <h2
          id={headingId}
          key={`h2-${idx}`}
          className="font-heading text-xl sm:text-2xl font-bold text-navy dark:text-white pt-4 scroll-mt-24"
        >
          {renderInlineBoldAndLinks(rawHeading)}
        </h2>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^(?:[-•*])\s+(.+)$/);
    if (bulletMatch) {
      if (listType === 'ol') flushList(idx);
      listType = 'ul';
      listItems.push(bulletMatch[1].trim());
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listType === 'ul') flushList(idx);
      listType = 'ol';
      listItems.push(orderedMatch[1].trim());
      return;
    }

    flushList(idx);
    if (!trimmed) return;

    blocks.push(
      <p key={`p-${idx}`} className="text-[15.5px] sm:text-base text-[#1F2A37]/90 dark:text-white/95 leading-[1.78]">
        {renderInlineBoldAndLinks(trimmed)}
      </p>
    );
    paragraphCount += 1;
    if (paragraphCount === 3 && afterThirdParagraph) {
      blocks.push(
        <React.Fragment key="after-third-paragraph">{afterThirdParagraph}</React.Fragment>
      );
    }
  });

  flushList(lines.length);

  return <div className="space-y-4">{blocks}</div>;
}
