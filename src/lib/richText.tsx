import React from 'react';

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F2A37]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function FormattedText({
  text,
  variant = 'default',
}: {
  text: string;
  variant?: 'default' | 'article';
}) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];

  const isArticle = variant === 'article';
  const proseTextClass = isArticle
    ? 'text-[16px] sm:text-[17px] leading-[1.75] [html[lang="ne"]_&]:leading-[1.9] text-[#1F2A37]/90'
    : 'text-base leading-relaxed text-[#1F2A37]/90';
  const listSpacingClass = isArticle ? 'space-y-2' : 'space-y-1.5';
  const wrapperClass = isArticle ? 'space-y-4 max-w-[72ch]' : 'space-y-3';

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0 || !listType) return;
    if (listType === 'ol') {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          className={`list-decimal pl-5 ${listSpacingClass} ${proseTextClass}`}
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`ul-${keyPrefix}`}
          className={`list-disc pl-5 ${listSpacingClass} ${proseTextClass}`}
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
    }
    listType = null;
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    const h2Match = trimmed.match(/^##\s+(.+)$/);
    if (h2Match) {
      flushList(idx);
      blocks.push(
        <h3
          key={`h2-${idx}`}
          className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] pt-2"
        >
          {renderInlineBold(h2Match[1].trim())}
        </h3>
      );
      return;
    }

    const h3Match = trimmed.match(/^###\s+(.+)$/);
    if (h3Match) {
      flushList(idx);
      blocks.push(
        <h4
          key={`h3-${idx}`}
          className="font-heading text-base sm:text-[17px] font-bold text-[#1E4E8C] pt-1.5"
        >
          {renderInlineBold(h3Match[1].trim())}
        </h4>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^(?:[-•*])\s+(.+)$/);
    if (bulletMatch) {
      if (listType === 'ol') {
        flushList(idx);
      }
      listType = 'ul';
      listItems.push(bulletMatch[1].trim());
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listType === 'ul') {
        flushList(idx);
      }
      listType = 'ol';
      listItems.push(orderedMatch[1].trim());
      return;
    }

    flushList(idx);
    if (!trimmed) {
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className={proseTextClass}>
        {renderInlineBold(trimmed)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className={wrapperClass}>{blocks}</div>;
}
