export interface CvColorRgb {
  r: number;
  g: number;
  b: number;
}

export interface CvColorTokens {
  accent: string;
  softTint: string;
  rule: string;
  dark: string;
  textOnAccent: '#FFFFFF' | '#1F2A37';
  readableAccent: string;
}

export interface CvPaletteSwatch {
  id: string;
  label: string;
  hex: string;
}

export const CV_COLOR_PALETTE_16: CvPaletteSwatch[] = [
  { id: 'deep-blue', label: 'Deep Blue', hex: '#1E4E8C' },
  { id: 'mild-blue', label: 'Mild Blue', hex: '#2F73BF' },
  { id: 'steel-blue', label: 'Steel Blue', hex: '#2B5B84' },
  { id: 'slate', label: 'Slate', hex: '#334155' },
  { id: 'charcoal', label: 'Charcoal', hex: '#1F2A37' },
  { id: 'teal', label: 'Teal', hex: '#0F766E' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'forest', label: 'Forest Green', hex: '#166534' },
  { id: 'crimson', label: 'Crimson', hex: '#DC2626' },
  { id: 'maroon', label: 'Maroon', hex: '#881337' },
  { id: 'orange', label: 'Orange', hex: '#EA580C' },
  { id: 'amber', label: 'Amber', hex: '#D97706' },
  { id: 'purple', label: 'Purple', hex: '#7C3AED' },
  { id: 'indigo', label: 'Indigo', hex: '#4338CA' },
  { id: 'pink', label: 'Pink', hex: '#DB2777' },
  { id: 'brown', label: 'Brown', hex: '#78350F' },
];

export const GALLERY_QUICK_COLOR_DOTS: CvPaletteSwatch[] = [
  { id: 'deep-blue', label: 'Deep Blue', hex: '#1E4E8C' },
  { id: 'teal', label: 'Teal', hex: '#0F766E' },
  { id: 'maroon', label: 'Maroon', hex: '#881337' },
  { id: 'indigo', label: 'Indigo', hex: '#4338CA' },
  { id: 'charcoal', label: 'Charcoal', hex: '#1F2A37' },
];

export function normalizeHex(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): CvColorRgb {
  const norm = normalizeHex(hex) || '#1E4E8C';
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Mixes hexA (weightA in 0..1) with hexB (weight 1 - weightA).
 * Example: mix('#FFFFFF', accent, 0.90) produces a 90% white / 10% accent soft tint.
 */
export function mix(hexA: string, hexB: string, weightA: number): string {
  const w = Math.max(0, Math.min(1, weightA));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w)
  );
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function contrastText(bgHex: string): '#FFFFFF' | '#1F2A37' {
  const whiteContrast = contrastRatio(bgHex, '#FFFFFF');
  const darkContrast = contrastRatio(bgHex, '#1F2A37');
  return whiteContrast >= darkContrast ? '#FFFFFF' : '#1F2A37';
}

/**
 * Ensures text in `accentHex` has at least 4.5:1 WCAG contrast on `bgHex` (default white).
 * Darkens the accent progressively if it is too light.
 */
export function ensureReadable(accentHex: string, bgHex = '#FFFFFF'): string {
  const norm = normalizeHex(accentHex) || '#1E4E8C';
  if (contrastRatio(norm, bgHex) >= 4.5) return norm;
  let candidate = norm;
  for (let step = 1; step <= 12; step++) {
    candidate = mix('#000000', norm, step * 0.075);
    if (contrastRatio(candidate, bgHex) >= 4.5) {
      return candidate;
    }
  }
  return '#1F2A37';
}

export function deriveCvColorTokens(accentHex: string): CvColorTokens {
  const accent = normalizeHex(accentHex) || '#1E4E8C';
  return {
    accent,
    softTint: mix('#FFFFFF', accent, 0.90),
    rule: mix('#FFFFFF', accent, 0.72),
    dark: mix('#000000', accent, 0.25),
    textOnAccent: contrastText(accent),
    readableAccent: ensureReadable(accent, '#FFFFFF'),
  };
}
