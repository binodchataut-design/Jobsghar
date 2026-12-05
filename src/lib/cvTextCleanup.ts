/**
 * Automatic text alignment helpers, clean-up for pasted/typed CV prose,
 * and summary quality checks tailored for English & Nepali (Devanagari).
 */

const TERMINAL_PUNCTUATION_RE = /[.!?।:;]$/;
const BULLET_LINE_RE = /^\s*(?:[-*•●▪◦+]|\u2022|\d+\))\s+(.*)$/;

/**
 * Clean up pasted or typed CV text:
 * - Normalizes line endings and collapses excess blank lines and inline spaces
 * - Converts "-", "*", "•", "1)" list prefixes into clean "• " bullets (unless singleParagraph is true)
 * - Joins accidental mid-sentence line wraps from PDF/Word copies while keeping real paragraphs & bullets
 * - Fixes stray whitespace before punctuation and enforces proper spacing around Nepali "।"
 */
export function cleanCvText(
  rawInput: string,
  options?: { singleParagraph?: boolean; allowBullets?: boolean }
): string {
  if (!rawInput) return '';
  const allowBullets = options?.allowBullets !== false && !options?.singleParagraph;

  // Normalize CRLF -> LF, replace non-breaking spaces / zero-width chars cleanly
  const normalized = rawInput
    .replace(/\r\n?/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

  const rawLines = normalized.split('\n');
  const mergedLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.replace(/[ \t]+/g, ' ').trim();

    if (!trimmed) {
      // Collapse consecutive blank lines to a single blank separator
      if (mergedLines.length > 0 && mergedLines[mergedLines.length - 1] !== '') {
        mergedLines.push('');
      }
      continue;
    }

    const bulletMatch = allowBullets ? BULLET_LINE_RE.exec(trimmed) : null;
    const isBullet = Boolean(bulletMatch);
    const normalizedLine = bulletMatch ? `• ${bulletMatch[1].trim()}` : trimmed;

    if (mergedLines.length === 0) {
      mergedLines.push(normalizedLine);
      continue;
    }

    const prevLine = mergedLines[mergedLines.length - 1];
    if (prevLine === '' || isBullet) {
      mergedLines.push(normalizedLine);
      continue;
    }

    // Decide if `trimmed` is a wrapped continuation of `prevLine`
    const prevIsBullet = prevLine.startsWith('• ');
    const prevEndsSentence = TERMINAL_PUNCTUATION_RE.test(prevLine);

    if (!prevEndsSentence) {
      // Mid-sentence line break (very common when pasting from PDF / Word)
      mergedLines[mergedLines.length - 1] = `${prevLine} ${normalizedLine}`;
    } else if (prevIsBullet && /^[a-z,(]/.test(normalizedLine)) {
      // Rare lowercase continuation inside a bullet
      mergedLines[mergedLines.length - 1] = `${prevLine} ${normalizedLine}`;
    } else {
      mergedLines.push(normalizedLine);
    }
  }

  let output = mergedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  if (options?.singleParagraph) {
    output = output.replace(/\n+/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
  }

  // Fix spacing around punctuation line by line
  output = output
    .split('\n')
    .map((line) => cleanPunctuationSpacing(line))
    .join('\n')
    .trim();

  return output;
}

function cleanPunctuationSpacing(line: string): string {
  if (!line) return '';
  const isBullet = line.startsWith('• ');
  const prefix = isBullet ? '• ' : '';
  let body = isBullet ? line.slice(2) : line;

  // Protect URLs and email addresses from punctuation spacing rewrites
  const preserved: string[] = [];
  body = body.replace(
    /(https?:\/\/[^\s]+|www\.[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g,
    (match) => {
      const idx = preserved.length;
      preserved.push(match);
      return `__CV_TOKEN_${idx}__`;
    }
  );

  // Remove whitespace directly before punctuation (English & Nepali purna biram "।")
  body = body.replace(/\s+([,.;:!?।])/g, '$1');

  // Collapse repeated spaces
  body = body.replace(/[ \t]{2,}/g, ' ');

  // Ensure a space after Nepali purna biram "।" when followed by another character (except closing quote/bracket)
  body = body.replace(/।([^\s\n"'”’)\],.!?;:])/g, '। $1');

  // Ensure space after comma / semicolon / question / exclamation when followed by a letter (not numbers like 1,000)
  body = body.replace(/([,;!?])([A-Za-z\u0900-\u097F])/g, '$1 $2');

  // Ensure space after period when preceded by >=2 letters (avoids breaking "e.g." or decimals) and followed by Uppercase/Devanagari
  body = body.replace(/([A-Za-z]{2,}|\u0900-\u097F)\.([A-Z\u0900-\u097F])/g, '$1. $2');

  // Restore protected URLs and emails
  body = body.replace(/__CV_TOKEN_(\d+)__/g, (_m, idx) => preserved[Number(idx)] ?? '');

  return `${prefix}${body.replace(/[ \t]{2,}/g, ' ').trim()}`;
}

/**
 * Cleans clipboard text for safe inline paste handling.
 */
export function cleanPastedFragment(
  pastedText: string,
  options?: { allowBullets?: boolean; singleParagraph?: boolean }
): string {
  return cleanCvText(pastedText, options);
}

/**
 * Checks whether Latin text has excessive ALL-CAPS shouting.
 * Devanagari characters are ignored so Nepali text never triggers false positives.
 */
export function hasExcessiveAllCaps(text: string): boolean {
  const latinMatches = text.match(/[A-Za-z]/g);
  if (!latinMatches || latinMatches.length < 14) return false;
  const upperCount = latinMatches.filter((ch) => ch >= 'A' && ch <= 'Z').length;
  return upperCount / latinMatches.length >= 0.72;
}

export interface SummaryQualityResult {
  chars: number;
  words: number;
  hasAllCapsWarning: boolean;
  status: 'empty' | 'short' | 'ideal' | 'acceptable' | 'long';
  label: string;
  hint: string;
}

export function analyzeSummaryQuality(
  text: string,
  lang: 'en' | 'ne' = 'en'
): SummaryQualityResult {
  const trimmed = text.trim();
  const chars = trimmed.length;
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const hasAllCapsWarning = hasExcessiveAllCaps(trimmed);

  if (chars === 0) {
    return {
      chars: 0,
      words: 0,
      hasAllCapsWarning: false,
      status: 'empty',
      label: lang === 'ne' ? 'उपयुक्त: ३००–६०० अक्षर' : 'Ideal: 300–600 characters',
      hint:
        lang === 'ne'
          ? 'आफ्नो पद, अनुभव र मुख्य सीपबारे ३ देखि ४ छोटो वाक्य लेख्नुहोस्।'
          : 'Write 3 to 4 crisp sentences about your role, experience, and core skills.',
    };
  }

  if (chars < 150) {
    return {
      chars,
      words,
      hasAllCapsWarning,
      status: 'short',
      label: lang === 'ne' ? 'अलि छोटो छ' : 'A bit short',
      hint:
        lang === 'ne'
          ? 'आफ्नो अनुभव वर्ष वा मुख्य सीपबारे एक वाक्य थप्नुहोस् (३००–६०० अक्षर उपयुक्त)।'
          : 'Add a sentence on your years of experience or key tools (aim for 300–600 chars).',
    };
  }

  if (chars >= 300 && chars <= 600) {
    return {
      chars,
      words,
      hasAllCapsWarning,
      status: 'ideal',
      label: lang === 'ne' ? 'राम्रो छ' : 'Looks good',
      hint:
        lang === 'ne'
          ? 'सफा एक-अनुच्छेद सीभी सारांशका लागि उपयुक्त लम्बाइ।'
          : 'Great length for a clean single-paragraph CV summary.',
    };
  }

  if (chars > 600) {
    return {
      chars,
      words,
      hasAllCapsWarning,
      status: 'long',
      label: lang === 'ne' ? 'एक अनुच्छेदका लागि अलि लामो' : 'Too long for one paragraph',
      hint:
        lang === 'ne'
          ? 'रोजगारदाताले छिटो पढ्न सक्ने गरी ३००–६०० अक्षरमा छोट्याउने प्रयास गर्नुहोस्।'
          : 'Consider trimming to 300–600 characters so recruiters can scan it in seconds.',
    };
  }

  return {
    chars,
    words,
    hasAllCapsWarning,
    status: 'acceptable',
    label: lang === 'ne' ? 'राम्रो छ' : 'Looks good',
    hint:
      lang === 'ne'
        ? 'उपयुक्त लम्बाइ छ — आवश्यक भए १ वाक्य अझै थप्न सकिन्छ (उपयुक्त: ३००–६०० अक्षर)।'
        : 'Good length — you can add 1 more sentence if helpful (ideal: 300–600 chars).',
  };
}
