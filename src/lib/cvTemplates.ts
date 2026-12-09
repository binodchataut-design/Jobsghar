import {
  CV_ACCENT_OPTIONS,
  CV_TEMPLATE_IDS,
  type BuiltinCvTemplateId,
  type CvDocumentData,
  type CvFontFamilyId,
  type CvTemplateId,
  type LocalizedCvText,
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
  kind?: 'builtin' | 'builtin-override' | 'custom';
  enabled?: boolean;
  featured?: boolean;
  sortOrder?: number;
  group: 'modern' | 'government';
  labelKey: string;
  descKey: string;
  labelOverride?: LocalizedCvText;
  descriptionOverride?: LocalizedCvText;
  badgeOverride?: LocalizedCvText;
  sectors: string[];
  layout: CvLayoutKind;
  style: CvTemplateStyle;
  defaultAccent: string;
  defaultFontFamily?: CvFontFamilyId;
  supportsPhoto: boolean;
  supportsColor: boolean;
  atsFriendly: boolean;
  docxMode: 'full' | 'simplified';
  defaultSectionOrder?: string[];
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
    sectors: ['it', 'banking', 'ngo', 'sales', 'admin'],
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
    atsFriendly: false,
    docxMode: 'simplified',
  },
  {
    id: 'modern-photo',
    group: 'modern',
    labelKey: 'modern-photo',
    descKey: 'modern-photo',
    sectors: ['it', 'ngo', 'sales', 'teaching'],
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
    atsFriendly: false,
    docxMode: 'simplified',
  },
  {
    id: 'compact',
    group: 'modern',
    labelKey: 'compact',
    descKey: 'compact',
    sectors: ['fresher', 'engineering', 'it', 'accounting', 'healthcare'],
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
    id: 'executive-serif',
    group: 'modern',
    labelKey: 'executive-serif',
    descKey: 'executive-serif',
    sectors: ['banking', 'accounting', 'admin'],
    layout: 'single-column',
    style: {
      headingFont: 'serif',
      nameSize: 'xl',
      headerStyle: 'plain',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'square',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#1E3A8A',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'sidebar-teal',
    group: 'modern',
    labelKey: 'sidebar-teal',
    descKey: 'sidebar-teal',
    sectors: ['healthcare', 'ngo'],
    layout: 'sidebar-right',
    style: {
      headingFont: 'poppins',
      nameSize: 'lg',
      headerStyle: 'split',
      sectionHeadingStyle: 'left-bar',
      bulletStyle: 'dot',
      photoShape: 'rounded-square',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#0F766E',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: false,
    docxMode: 'simplified',
  },
  {
    id: 'timeline',
    group: 'modern',
    labelKey: 'timeline',
    descKey: 'timeline',
    sectors: ['it', 'engineering'],
    layout: 'timeline',
    style: {
      headingFont: 'poppins',
      nameSize: 'lg',
      headerStyle: 'split',
      sectionHeadingStyle: 'left-bar',
      bulletStyle: 'dot',
      photoShape: 'circle',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#4338CA',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'bold-band',
    group: 'modern',
    labelKey: 'bold-band',
    descKey: 'bold-band',
    sectors: ['sales', 'banking'],
    layout: 'header-band',
    style: {
      headingFont: 'poppins',
      nameSize: 'xl',
      headerStyle: 'band',
      sectionHeadingStyle: 'left-bar',
      bulletStyle: 'square',
      photoShape: 'none',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#F59E0B',
    supportsPhoto: false,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'minimal-mono',
    group: 'modern',
    labelKey: 'minimal-mono',
    descKey: 'minimal-mono',
    sectors: ['admin', 'accounting', 'banking', 'it', 'engineering', 'fresher'],
    layout: 'single-column',
    style: {
      headingFont: 'inter',
      nameSize: 'lg',
      headerStyle: 'plain',
      sectionHeadingStyle: 'small-caps',
      bulletStyle: 'dash',
      photoShape: 'square',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#1F2A37',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'creative-circle',
    group: 'modern',
    labelKey: 'creative-circle',
    descKey: 'creative-circle',
    sectors: ['sales', 'it'],
    layout: 'header-band',
    style: {
      headingFont: 'poppins',
      nameSize: 'xl',
      headerStyle: 'rounded',
      sectionHeadingStyle: 'filled-chip',
      bulletStyle: 'dot',
      photoShape: 'circle',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#7C3AED',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: false,
    docxMode: 'simplified',
  },
  {
    id: 'two-tone',
    group: 'modern',
    labelKey: 'two-tone',
    descKey: 'two-tone',
    sectors: ['engineering', 'it'],
    layout: 'sidebar-left',
    style: {
      headingFont: 'poppins',
      nameSize: 'lg',
      headerStyle: 'band',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'square',
      photoShape: 'rounded-square',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#166534',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: false,
    docxMode: 'simplified',
  },
  {
    id: 'fresher-first',
    group: 'modern',
    labelKey: 'fresher-first',
    descKey: 'fresher-first',
    sectors: ['fresher'],
    layout: 'single-column',
    style: {
      headingFont: 'poppins',
      nameSize: 'lg',
      headerStyle: 'plain',
      sectionHeadingStyle: 'left-bar',
      bulletStyle: 'check',
      photoShape: 'circle',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#0284C7',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
    defaultSectionOrder: [
      'summary',
      'skills',
      'education',
      'projects',
      'experience',
      'languages',
      'trainings',
      'volunteering',
      'references',
    ],
  },
  {
    id: 'warm-teacher',
    group: 'modern',
    labelKey: 'warm-teacher',
    descKey: 'warm-teacher',
    sectors: ['teaching', 'ngo'],
    layout: 'header-band',
    style: {
      headingFont: 'poppins',
      nameSize: 'lg',
      headerStyle: 'split',
      sectionHeadingStyle: 'filled-chip',
      bulletStyle: 'dot',
      photoShape: 'rounded-square',
      density: 'normal',
      skillStyle: 'chips',
    },
    defaultAccent: '#881337',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: true,
    docxMode: 'full',
  },
  {
    id: 'skills-bars',
    group: 'modern',
    labelKey: 'skills-bars',
    descKey: 'skills-bars',
    sectors: ['it', 'admin', 'sales'],
    layout: 'sidebar-left',
    style: {
      headingFont: 'inter',
      nameSize: 'lg',
      headerStyle: 'split',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'rounded-square',
      density: 'compact',
      skillStyle: 'bars',
    },
    defaultAccent: '#2F73BF',
    supportsPhoto: true,
    supportsColor: true,
    atsFriendly: false,
    docxMode: 'simplified',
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
  {
    id: 'govt-table',
    group: 'government',
    labelKey: 'govt-table',
    descKey: 'govt-table',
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
    atsFriendly: false,
    docxMode: 'full',
  },
  {
    id: 'govt-biodata',
    group: 'government',
    labelKey: 'govt-biodata',
    descKey: 'govt-biodata',
    sectors: ['government'],
    layout: 'gov-table',
    style: {
      headingFont: 'inter',
      nameSize: 'lg',
      headerStyle: 'plain',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'passport-box',
      density: 'normal',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#000000',
    supportsPhoto: true,
    supportsColor: false,
    atsFriendly: false,
    docxMode: 'full',
  },
  {
    id: 'govt-compact',
    group: 'government',
    labelKey: 'govt-compact',
    descKey: 'govt-compact',
    sectors: ['government'],
    layout: 'single-column',
    style: {
      headingFont: 'inter',
      nameSize: 'md',
      headerStyle: 'plain',
      sectionHeadingStyle: 'underline',
      bulletStyle: 'dot',
      photoShape: 'passport-box',
      density: 'compact',
      skillStyle: 'plain-list',
    },
    defaultAccent: '#000000',
    supportsPhoto: true,
    supportsColor: false,
    atsFriendly: true,
    docxMode: 'full',
  },
];

const BUILTIN_TEMPLATE_ID_SET = new Set<string>(CV_TEMPLATE_IDS);

let activeCvTemplates: CvTemplateDefinition[] = CV_TEMPLATES;
let activeTemplateMap: Map<string, CvTemplateDefinition> = new Map(
  CV_TEMPLATES.map((t) => [t.id, t])
);

export function setActiveCvTemplates(templates: CvTemplateDefinition[]): void {
  activeCvTemplates = templates.length > 0 ? templates : CV_TEMPLATES;
  activeTemplateMap = new Map(activeCvTemplates.map((t) => [t.id, t]));
}

export function getActiveCvTemplates(): CvTemplateDefinition[] {
  return activeCvTemplates;
}

export function isBuiltinCvTemplateId(id: string | null | undefined): id is BuiltinCvTemplateId {
  return Boolean(id && BUILTIN_TEMPLATE_ID_SET.has(id));
}

export function isKnownCvTemplateId(id: string | null | undefined): id is CvTemplateId {
  return Boolean(id && activeTemplateMap.has(id));
}

export function getCvTemplateDef(id?: string | null): CvTemplateDefinition {
  if (id && activeTemplateMap.has(id)) {
    return activeTemplateMap.get(id)!;
  }
  return activeTemplateMap.get('classic') || CV_TEMPLATES[0];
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
  // Classic & new templates use their own defaultAccent unless user picks a preset or custom hex
  if (cv.template === 'classic' || !['modern-blue', 'modern-photo', 'compact'].includes(cv.template)) {
    return def.defaultAccent;
  }
  const preset = CV_ACCENT_OPTIONS.find((a) => a.id === cv.accentColor);
  return preset ? preset.hex : def.defaultAccent;
}
