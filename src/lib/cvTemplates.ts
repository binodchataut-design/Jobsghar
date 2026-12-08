import {
  CV_ACCENT_OPTIONS,
  CV_TEMPLATE_IDS,
  type CvDocumentData,
  type CvTemplateId,
} from '../types/cv';
import { normalizeHex } from './cvColor';

export type CvLayoutKind =
  | 'single-column'
  | 'sidebar-left'
  | 'sidebar-right'
  | 'header-band'
  | 'timeline'
  | 'gov-table';

export type CvHeadingFont = 'poppins' | 'inter' | 'serif';
export type CvNameSize = 'md' | 'lg' | 'xl';
export type CvHeaderStyle = 'band' | 'plain' | 'rounded' | 'split';
export type CvSectionHeadingStyle =
  | 'underline'
  | 'left-bar'
  | 'filled-chip'
  | 'small-caps'
  | 'boxed';
export type CvBulletStyle = 'dot' | 'dash' | 'check' | 'square';
export type CvPhotoShape = 'circle' | 'rounded-square' | 'square' | 'passport-box' | 'none';
export type CvDensity = 'compact' | 'normal';
export type CvSkillStyle = 'chips' | 'bars' | 'plain-list' | 'two-columns';

export interface CvTemplateStyle {
  headingFont: CvHeadingFont;
  nameSize: CvNameSize;
  headerStyle: CvHeaderStyle;
  sectionHeadingStyle: CvSectionHeadingStyle;
  bulletStyle: CvBulletStyle;
  photoShape: CvPhotoShape;
  density: CvDensity;
  skillStyle: CvSkillStyle;
}

export interface CvTemplateDefinition {
  id: CvTemplateId;
  group: 'modern' | 'government';
  labelKey: string;
  descKey: string;
  sectors: string[];
  layout: CvLayoutKind;
  style: CvTemplateStyle;
  defaultAccent: string;
  supportsPhoto: boolean;
  supportsColor: boolean;
  atsFriendly: boolean;
  docxMode: 'full' | 'simplified';
}

export const CV_TEMPLATES: CvTemplateDefinition[] = [
  {
    id: 'classic',
    group: 'modern',
    labelKey: 'classic',
    descKey: 'classic',
    sectors: ['fresher', 'accounting', 'banking', 'education', 'engineering', 'health', 'ngo'],
    layout: 'single-column',
    style: {
      headingFont: 'poppins',
      nameSize: 'xl',
      headerStyle: 'plain',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'square',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#111827',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'modern-blue',
    group: 'modern',
    labelKey: 'modern-blue',
    descKey: 'modern-blue',
    sectors: ['it', 'banking', 'ngo', 'sales', 'hospitality'],
    layout: 'sidebar-left',
    style: {
      headingFont: 'poppins',
      nameSize: 'xl',
      headerStyle: 'split',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'rounded-square',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#1E4E8C',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'simplified',
  },
  {
    id: 'modern-photo',
    group: 'modern',
    labelKey: 'modern-photo',
    descKey: 'modern-photo',
    sectors: ['it', 'ngo', 'hospitality', 'sales', 'education'],
    layout: 'sidebar-left',
    style: {
      headingFont: 'poppins',
      nameSize: 'xl',
      headerStyle: 'band',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'circle',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#1E4E8C',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'simplified',
  },
  {
    id: 'compact',
    group: 'modern',
    labelKey: 'compact',
    descKey: 'compact',
    sectors: ['fresher', 'engineering', 'it', 'accounting', 'health'],
    layout: 'single-column',
    style: {
      headingFont: 'poppins',
      nameSize: 'md',
      headerStyle: 'plain',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'rounded-square',
      density: 'compact',
      skillStyle: 'two-columns',
    },
    defaultAccent: '#1E4E8C',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'loksewa',
    group: 'government',
    labelKey: 'loksewa',
    descKey: 'loksewa',
    sectors: ['government'],
    layout: 'gov-table',
    style: {
      headingFont: 'inter',
      nameSize: 'lg',
      headerStyle: 'plain',
      sectionHeadingStyle: 'boxed',
      bulletStyle: 'dot',
      photoShape: 'passport-box',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#000000',
    supportsPhoto: true,
    supportsColor: false,
    atsFriendly: true,
    docxMode: 'full',
  },
];

const TEMPLATE_ID_SET = new Set<string>(CV_TEMPLATE_IDS);

export function isKnownCvTemplateId(id: string | null | undefined): id is CvTemplateId {
  return Boolean(id && TEMPLATE_ID_SET.has(id));
}

export function getCvTemplateDef(id?: string | null): CvTemplateDefinition {
  return CV_TEMPLATES.find((t) => t.id === id) || CV_TEMPLATES[0];
}

export function resolveCvAccentHex(
  cv: Pick<CvDocumentData, 'template' | 'accentColor' | 'accentHex'>
): string {
  const def = getCvTemplateDef(cv.template);
  if (!def.supportsColor) {
    return def.defaultAccent;
  }
  const explicit = normalizeHex(cv.accentHex);
  if (explicit) return explicit;
  // Classic defaults to black/charcoal unless user picks an explicit custom hex
  if (cv.template === 'classic') {
    return def.defaultAccent;
  }
  const preset = CV_ACCENT_OPTIONS.find((a) => a.id === cv.accentColor);
  return preset ? preset.hex : def.defaultAccent;
}
