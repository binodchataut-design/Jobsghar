import {
  CV_FONT_FAMILY_IDS,
  type CvDocumentData,
  type CvFontFamilyId,
} from '../types/cv';

export const CV_FONT_SIZE_MIN = 9;
export const CV_FONT_SIZE_MAX = 24;
export const CV_FONT_SIZE_STEP = 0.5;
export const CV_FONT_SIZE_QUICK_CHIPS = [10, 11, 12] as const;

export interface CvFontOption {
  id: CvFontFamilyId;
  label: string;
  bestForEn: string;
  bestForNe: string;
  sampleEn: string;
  sampleNe: string;
  cssBodyStack: string;
  cssHeadingStack: string;
  /** Google Fonts CSS2 family query fragment (undefined if already loaded or system font) */
  googleQuery?: string;
  /** Primary Latin family name for document.fonts.load() checks */
  checkFamily?: string;
  /** Closest standard font installed in Microsoft Word */
  docxBodyFont: string;
  docxHeadingFont: string;
  headingsOnly?: boolean;
}

export const CV_FONT_OPTIONS: CvFontOption[] = [
  {
    id: 'template-default',
    label: 'Template default',
    bestForEn: 'Matches the chosen template design',
    bestForNe: 'छानिएको ढाँचाको मूल फन्ट',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Inter', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Poppins', 'Noto Sans Devanagari', sans-serif",
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'inter',
    label: 'Inter',
    bestForEn: 'Modern, clean',
    bestForNe: 'आधुनिक, सफा',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Inter', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Inter', 'Noto Sans Devanagari', sans-serif",
    checkFamily: 'Inter',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'lato',
    label: 'Lato',
    bestForEn: 'Friendly, professional',
    bestForNe: 'मैत्रीपूर्ण, व्यावसायिक',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Lato', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Lato', 'Noto Sans Devanagari', sans-serif",
    googleQuery: 'Lato:wght@400;700',
    checkFamily: 'Lato',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'roboto',
    label: 'Roboto',
    bestForEn: 'Neutral, balanced',
    bestForNe: 'सन्तुलित, स्पष्ट',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Roboto', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Roboto', 'Noto Sans Devanagari', sans-serif",
    googleQuery: 'Roboto:wght@400;500;700',
    checkFamily: 'Roboto',
    docxBodyFont: 'Arial',
    docxHeadingFont: 'Arial',
  },
  {
    id: 'open-sans',
    label: 'Open Sans',
    bestForEn: 'Highly readable',
    bestForNe: 'पढ्न सजिलो',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Open Sans', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Open Sans', 'Noto Sans Devanagari', sans-serif",
    googleQuery: 'Open+Sans:wght@400;500;600;700',
    checkFamily: 'Open Sans',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'source-sans-3',
    label: 'Source Sans 3',
    bestForEn: 'Corporate, banking',
    bestForNe: 'कर्पोरेट, बैंकिङ',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Source Sans 3', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Source Sans 3', 'Noto Sans Devanagari', sans-serif",
    googleQuery: 'Source+Sans+3:wght@400;500;600;700',
    checkFamily: 'Source Sans 3',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    bestForEn: 'Modern, bold headings',
    bestForNe: 'आधुनिक, आकर्षक शीर्षक',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Poppins', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Poppins', 'Noto Sans Devanagari', sans-serif",
    checkFamily: 'Poppins',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Calibri',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    bestForEn: 'Stylish headings',
    bestForNe: 'आकर्षक शीर्षक',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Montserrat', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Montserrat', 'Noto Sans Devanagari', sans-serif",
    googleQuery: 'Montserrat:wght@400;500;600;700',
    checkFamily: 'Montserrat',
    docxBodyFont: 'Arial',
    docxHeadingFont: 'Arial',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    bestForEn: 'Serif, formal',
    bestForNe: 'सेरिफ, औपचारिक',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Merriweather', 'Noto Sans Devanagari', Georgia, serif",
    cssHeadingStack: "'Merriweather', 'Noto Sans Devanagari', Georgia, serif",
    googleQuery: 'Merriweather:wght@400;700',
    checkFamily: 'Merriweather',
    docxBodyFont: 'Georgia',
    docxHeadingFont: 'Georgia',
  },
  {
    id: 'lora',
    label: 'Lora',
    bestForEn: 'Serif, elegant',
    bestForNe: 'सेरिफ, सौम्य',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Lora', 'Noto Sans Devanagari', Georgia, serif",
    cssHeadingStack: "'Lora', 'Noto Sans Devanagari', Georgia, serif",
    googleQuery: 'Lora:wght@400;500;600;700',
    checkFamily: 'Lora',
    docxBodyFont: 'Cambria',
    docxHeadingFont: 'Cambria',
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    bestForEn: 'Headings only · Executive',
    bestForNe: 'शीर्षक मात्र · कार्यकारी',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "'Inter', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "'Playfair Display', 'Noto Sans Devanagari', Georgia, serif",
    googleQuery: 'Playfair+Display:wght@400;500;600;700',
    checkFamily: 'Playfair Display',
    docxBodyFont: 'Calibri',
    docxHeadingFont: 'Georgia',
    headingsOnly: true,
  },
  {
    id: 'system-ats',
    label: 'Arial / Times',
    bestForEn: 'Strict ATS, system-safe',
    bestForNe: 'कडा ATS, सिस्टम-सुरक्षित',
    sampleEn: 'Accountant, Kathmandu',
    sampleNe: 'लेखापाल, काठमाडौं',
    cssBodyStack: "Arial, 'Times New Roman', 'Noto Sans Devanagari', sans-serif",
    cssHeadingStack: "Arial, 'Times New Roman', 'Noto Sans Devanagari', sans-serif",
    docxBodyFont: 'Arial',
    docxHeadingFont: 'Arial',
  },
];

const FONT_OPTION_MAP: Record<CvFontFamilyId, CvFontOption> = Object.fromEntries(
  CV_FONT_OPTIONS.map((opt) => [opt.id, opt])
) as Record<CvFontFamilyId, CvFontOption>;

export function isKnownCvFontFamilyId(value: unknown): value is CvFontFamilyId {
  return typeof value === 'string' && (CV_FONT_FAMILY_IDS as readonly string[]).includes(value);
}

export function getCvFontOption(id?: CvFontFamilyId): CvFontOption {
  if (id && isKnownCvFontFamilyId(id)) {
    return FONT_OPTION_MAP[id];
  }
  return FONT_OPTION_MAP['template-default'];
}

export function clampCvFontSizePt(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const clamped = Math.min(CV_FONT_SIZE_MAX, Math.max(CV_FONT_SIZE_MIN, value));
  return Math.round(clamped * 2) / 2;
}

export function resolveCvFontSizePt(
  cv: Pick<CvDocumentData, 'fontSize' | 'fontSizePt'>
): number {
  const explicit = clampCvFontSizePt(cv.fontSizePt);
  if (explicit !== undefined) return explicit;
  return cv.fontSize === 'small' ? 10 : 11;
}

export function resolveCvFontFamilyId(
  cv: Pick<CvDocumentData, 'fontFamily'>
): CvFontFamilyId {
  return isKnownCvFontFamilyId(cv.fontFamily) ? cv.fontFamily : 'template-default';
}

function injectFontStylesheet(attrName: string, attrValue: string, href: string): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const selector = `link[${attrName}="${attrValue}"]`;
  const existing = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (existing) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute(attrName, attrValue);
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    link.onload = done;
    link.onerror = done;
    document.head.appendChild(link);
    window.setTimeout(done, 2500);
  });
}

let resumeBaseFontsPromise: Promise<void> | null = null;

/**
 * Loads the self-hosted resume "Template default" fonts (Inter, Poppins, Noto Sans
 * Devanagari latin) via a dynamic import, so they live in a separate chunk that only
 * resume pages download. Safe to call many times; it resolves once the fonts are ready.
 */
export function loadResumeBaseFonts(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (!resumeBaseFontsPromise) {
    resumeBaseFontsPromise = import('./resumeFonts')
      .then(async () => {
        if (!('fonts' in document)) return;
        await Promise.race([
          Promise.allSettled([
            document.fonts.load('400 16px "Inter"'),
            document.fonts.load('600 16px "Poppins"'),
            document.fonts.load('700 16px "Poppins"'),
            document.fonts.load('400 16px "Noto Sans Devanagari"'),
          ]),
          new Promise<void>((res) => window.setTimeout(res, 2500)),
        ]);
      })
      .catch(() => {
        // Fall back cleanly to system/template stack
        resumeBaseFontsPromise = null;
      });
  }
  return resumeBaseFontsPromise;
}

/**
 * Lazily loads only the selected CV Google Font (if not already loaded in index.html
 * or system-safe) and waits for document.fonts to load it cleanly.
 */
export async function ensureCvFontLoaded(familyId?: CvFontFamilyId): Promise<void> {
  if (typeof document === 'undefined') return;
  await loadResumeBaseFonts();
  const opt = getCvFontOption(familyId);

  if (opt.googleQuery) {
    const href = `https://fonts.googleapis.com/css2?family=${opt.googleQuery}&display=swap`;
    await injectFontStylesheet('data-cv-font', opt.id, href);
  }

  if ('fonts' in document) {
    try {
      const checks: Promise<unknown>[] = [document.fonts.ready];
      if (opt.checkFamily) {
        checks.push(document.fonts.load(`400 16px "${opt.checkFamily}"`));
        checks.push(document.fonts.load(`700 16px "${opt.checkFamily}"`));
      }
      await Promise.race([
        Promise.allSettled(checks),
        new Promise<void>((res) => window.setTimeout(res, 2500)),
      ]);
    } catch {
      // Fall back cleanly to system/template stack
    }
  }
}

/**
 * Loads all curated picker preview fonts on demand ONLY when the user opens the font picker.
 * Never called on initial page load.
 */
export function loadAllPickerPreviewFonts(): void {
  if (typeof document === 'undefined') return;
  const queries = CV_FONT_OPTIONS.map((o) => o.googleQuery).filter((q): q is string => Boolean(q));
  if (queries.length === 0) return;
  const href = `https://fonts.googleapis.com/css2?${queries
    .map((q) => `family=${q}`)
    .join('&')}&display=swap`;
  void injectFontStylesheet('data-cv-font-picker', 'all', href);
}
