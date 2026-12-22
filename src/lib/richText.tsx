import React from 'react';

const LINK_CLASS =
  'text-primary-dark dark:text-[#7EB6FF] underline underline-offset-2 hover:text-primary dark:hover:text-[#A5CEFF] break-words';

const ALLOWED_SCHEMES = /^(?:https?:|mailto:|tel:)/i;

function isSafeHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return ALLOWED_SCHEMES.test(trimmed);
}

function shortenUrlLabel(url: string, maxLen = 50): string {
  if (url.length <= maxLen) return url;
  return `${url.slice(0, maxLen - 3)}...`;
}

function splitTrailingPunctuation(raw: string): { clean: string; trailing: string } {
  const m = raw.match(/^(.*?)([.,;:)\]]+)$/);
  if (!m) return { clean: raw, trailing: '' };
  return { clean: m[1], trailing: m[2] };
}

function toTelHref(phoneText: string): string | null {
  const trimmed = phoneText.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return null;
  return `tel:${hasPlus ? '+' : ''}${digits}`;
}

const INLINE_TOKEN_RE =
  /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^\s)]+)\)|(?<![\w@])((?:https?:\/\/|www\.)[^\s<>"']+)|(?<![\w.+-])([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})(?![\w.-])|(?<![\d/.-])((?:\+?977[\s-]?(?:9[678]\d(?:[\s-]?\d){7}|0?[1-9]\d?(?:[\s-]?\d){6,7})|9[678]\d(?:[\s-]?\d){7}|0[1-9]\d?[\s-]\d{6,7}))(?![\d/])/g;

export function renderInlineRich(text: string): React.ReactNode[] {
  if (!text) return [];
  const out: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIdx = 0;

  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push(
        <React.Fragment key={`t-${keyIdx++}`}>
          {text.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }

    const [full, boldText, mdLabel, mdUrl, bareUrl, email, phone] = match;

    if (boldText !== undefined) {
      out.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#1F2A37] dark:text-white">
          {boldText}
        </strong>
      );
    } else if (mdLabel !== undefined && mdUrl !== undefined) {
      if (isSafeHref(mdUrl)) {
        const isExternal = /^https?:/i.test(mdUrl.trim());
        out.push(
          <a
            key={`a-${keyIdx++}`}
            href={mdUrl.trim()}
            className={LINK_CLASS}
            {...(isExternal
              ? { target: '_blank', rel: 'noopener noreferrer nofollow ugc' }
              : {})}
          >
            {mdLabel}
          </a>
        );
      } else {
        out.push(<React.Fragment key={`t-${keyIdx++}`}>{full}</React.Fragment>);
      }
    } else if (bareUrl !== undefined) {
      const { clean, trailing } = splitTrailingPunctuation(bareUrl);
      const href = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
      if (clean && isSafeHref(href)) {
        out.push(
          <a
            key={`u-${keyIdx++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className={LINK_CLASS}
          >
            {shortenUrlLabel(clean)}
          </a>
        );
        if (trailing) {
          out.push(<React.Fragment key={`p-${keyIdx++}`}>{trailing}</React.Fragment>);
        }
      } else {
        out.push(<React.Fragment key={`t-${keyIdx++}`}>{full}</React.Fragment>);
      }
    } else if (email !== undefined) {
      const href = `mailto:${email}`;
      out.push(
        <a key={`e-${keyIdx++}`} href={href} className={LINK_CLASS}>
          {email}
        </a>
      );
    } else if (phone !== undefined) {
      const telHref = toTelHref(phone);
      if (telHref && isSafeHref(telHref)) {
        out.push(
          <a key={`ph-${keyIdx++}`} href={telHref} className={LINK_CLASS}>
            {phone}
          </a>
        );
      } else {
        out.push(<React.Fragment key={`t-${keyIdx++}`}>{full}</React.Fragment>);
      }
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < text.length) {
    out.push(
      <React.Fragment key={`t-${keyIdx++}`}>
        {text.slice(lastIndex)}
      </React.Fragment>
    );
  }

  return out;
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
    ? 'text-[16px] sm:text-[17px] leading-[1.75] [html[lang="ne"]_&]:leading-[1.9] text-[#1F2A37]/90 dark:text-white'
    : 'text-base leading-relaxed text-[#1F2A37]/90 dark:text-white';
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
            <li key={idx}>{renderInlineRich(item)}</li>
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
            <li key={idx}>{renderInlineRich(item)}</li>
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
          className="font-heading text-lg sm:text-xl font-bold text-primary-dark dark:text-white pt-2"
        >
          {renderInlineRich(h2Match[1].trim())}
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
          className="font-heading text-base sm:text-[17px] font-bold text-primary-dark dark:text-white pt-1.5"
        >
          {renderInlineRich(h3Match[1].trim())}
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
        {renderInlineRich(trimmed)}
      </p>
    );
  });
  flushList(lines.length);

  return <div className={wrapperClass}>{blocks}</div>;
}
