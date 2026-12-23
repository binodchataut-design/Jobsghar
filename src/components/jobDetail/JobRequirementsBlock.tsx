import React from 'react';
import { Check } from 'lucide-react';
import { getJobRequirementsText } from '../../types/portal';
import { FormattedText } from '../../lib/richText';
import { Icon } from '../ui/icon';

interface ParsedReqBlock {
  type: 'checklist' | 'text';
  items?: string[];
  text?: string;
}

const LIST_LINE_RE = /^(?:[-•*]|\d+[.)])\s+(.+)$/;

function parseRequirementsBlocks(raw: string): {
  hasChecklistLines: boolean;
  blocks: ParsedReqBlock[];
} {
  const lines = raw.split(/\r?\n/);
  const hasChecklistLines = lines.some((line) => LIST_LINE_RE.test(line.trim()));
  if (!hasChecklistLines) {
    return { hasChecklistLines: false, blocks: [{ type: 'text', text: raw }] };
  }

  const blocks: ParsedReqBlock[] = [];
  let currentList: string[] = [];
  let currentTextLines: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'checklist', items: currentList });
      currentList = [];
    }
  };

  const flushText = () => {
    const joined = currentTextLines.join('\n').trim();
    if (joined) {
      blocks.push({ type: 'text', text: joined });
    }
    currentTextLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(LIST_LINE_RE);
    if (match) {
      flushText();
      currentList.push(match[1].trim());
    } else if (!trimmed && currentList.length > 0) {
      // Allow blank lines between checklist bullets to keep a single clean checklist
      continue;
    } else {
      flushList();
      currentTextLines.push(line);
    }
  }
  flushText();
  flushList();

  return { hasChecklistLines: true, blocks };
}

function renderBoldInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-ink dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function JobRequirementsBlock({
  requirementsText,
  requirements,
}: {
  requirementsText?: string;
  requirements?: string[];
}) {
  const raw = getJobRequirementsText({ requirementsText, requirements });
  if (!raw) return null;

  const { hasChecklistLines, blocks } = parseRequirementsBlocks(raw);
  if (!hasChecklistLines) {
    return <FormattedText text={raw} variant="article" />;
  }

  return (
    <div className="space-y-4 max-w-[72ch]">
      {blocks.map((block, blockIdx) => {
        if (block.type === 'text' && block.text) {
          return <FormattedText key={`txt-${blockIdx}`} text={block.text} variant="article" />;
        }
        if (block.type === 'checklist' && block.items && block.items.length > 0) {
          return (
            <ul
              key={`chk-${blockIdx}`}
              className="divide-y divide-primary-line rounded-xl border border-primary-line bg-surface"
            >
              {block.items.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 px-4 py-3 text-[16px] sm:text-[17px] leading-[1.75] [html[lang='ne']_&]:leading-[1.9] text-ink/90 dark:text-white"
                >
                  <Icon
                    icon={Check}
                    size="sm"
                    className="text-primary dark:text-[#7EB6FF] mt-1.5"
                  />
                  <span className="min-w-0 flex-1">{renderBoldInline(item)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return null;
      })}
    </div>
  );
}
