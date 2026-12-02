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

export function FormattedText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0 || !listType) return;
    if (listType === 'ol') {
      blocks.push(
        <ol
          key={`ol-${keyPrefix}`}
          className="list-decimal pl-5 space-y-1.5 text-base text-[#1F2A37]/90 leading-relaxed"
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
          className="list-disc pl-5 space-y-1.5 text-base text-[#1F2A37]/90 leading-relaxed"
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
      <p key={`p-${idx}`} className="text-base text-[#1F2A37]/90 leading-relaxed">
        {renderInlineBold(trimmed)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className="space-y-3">{blocks}</div>;
}
