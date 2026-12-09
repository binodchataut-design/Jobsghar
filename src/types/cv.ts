export const CV_TEMPLATE_IDS = [
  'classic',
  'modern-blue',
  'modern-photo',
  'compact',
  'loksewa',
  'govt-table',
  'govt-biodata',
  'govt-compact',
  'executive-serif',
  'sidebar-teal',
  'timeline',
  'bold-band',
  'minimal-mono',
  'creative-circle',
  'two-tone',
  'fresher-first',
  'warm-teacher',
  'skills-bars',
] as const;

export type BuiltinCvTemplateId = (typeof CV_TEMPLATE_IDS)[number];
export type CvTemplateId = BuiltinCvTemplateId | (string & {});

export interface LocalizedCvText {
  en: string;
  ne: string;
}

export type CvFontSize = 'small' | 'normal';

export type CvLineSpacing = 'compact' | 'normal' | 'relaxed';

export type CvAccentId =
  | 'deep-blue'
  | 'mild-blue'
  | 'steel-blue'
  | 'slate-gray'
  | 'charcoal';

export interface CvAccentOption {
  id: CvAccentId;
  label: string;
  hex: string;
  softHex: string;
}

export const CV_ACCENT_OPTIONS: CvAccentOption[] = [
  { id: 'deep-blue', label: 'Deep Blue', hex: '#1E4E8C', softHex: '#EAF3FC' },
  { id: 'mild-blue', label: 'Mild Blue', hex: '#4A90D9', softHex: '#EDF5FD' },
  { id: 'steel-blue', label: 'Steel Blue', hex: '#2B5B84', softHex: '#ECF2F8' },
  { id: 'slate-gray', label: 'Slate', hex: '#334155', softHex: '#F1F5F9' },
  { id: 'charcoal', label: 'Charcoal', hex: '#1F2A37', softHex: '#F3F4F6' },
];

export type CvLanguageLevel =
  | 'Native'
  | 'Fluent'
  | 'Professional Working'
  | 'Conversational'
  | 'Basic';

export const CV_LANGUAGE_LEVELS: CvLanguageLevel[] = [
  'Native',
  'Fluent',
  'Professional Working',
  'Conversational',
  'Basic',
];

export type CvLanguageSkillRating = 'Good' | 'Average' | 'Poor';

export const CV_LANGUAGE_RATINGS: CvLanguageSkillRating[] = ['Good', 'Average', 'Poor'];

export const CV_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const NEPAL_PROVINCES = [
  'Koshi Province',
  'Madhesh Province',
  'Bagmati Province',
  'Gandaki Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
] as const;

export interface CvPersonalDetails {
  fullName: string;
  headline: string;
  phone: string;
  email: string;
  district: string;
  addressText: string;
  portfolioUrl: string;
  photoDataUrl: string;
  showPhoto: boolean;
  dateOfBirth: string;
  nationality: string;
  showPersonalExtras: boolean;
}

export interface CvExperienceItem {
  id: string;
  jobTitle: string;
  organization: string;
  location: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  isCurrent: boolean;
  description: string;
  /** Optional BS/AD display span override for government CV tables */
  dateRangeOverride?: string;
  /** Government vs Non-Government classification for Loksewa tables */
  employmentSector?: 'Government' | 'Non-Government' | '';
}

export interface CvEducationItem {
  id: string;
  degree: string;
  institution: string;
  faculty?: string;
  startYear: string;
  endYear: string;
  grade: string;
}

export interface CvLanguageItem {
  id: string;
  name: string;
  level: CvLanguageLevel;
  speaking?: CvLanguageSkillRating;
  reading?: CvLanguageSkillRating;
  writing?: CvLanguageSkillRating;
}

export interface CvTrainingItem {
  id: string;
  title: string;
  provider: string;
  year: string;
  duration?: string;
  notes: string;
}

export interface CvTrainingDeliveredItem {
  id: string;
  subject: string;
  organization: string;
  durationOrDate: string;
  location: string;
}

export interface CvProjectItem {
  id: string;
  name: string;
  roleOrYear: string;
  url: string;
  description: string;
}

export interface CvVolunteeringItem {
  id: string;
  title: string;
  organization: string;
  year: string;
  description: string;
}

export interface CvReferenceItem {
  id: string;
  name: string;
  title: string;
  organization: string;
  phone: string;
  email: string;
}

export interface CvAttachmentItem {
  id: string;
  label: string;
  labelNe: string;
  checked: boolean;
}

export interface CvGovernmentAddress {
  province: string;
  district: string;
  localLevel: string;
  wardNo: string;
  tole: string;
}

export interface CvGovernmentDetails {
  fullNameNepali: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  dobBs: string;
  citizenshipNumber: string;
  citizenshipDistrict: string;
  citizenshipIssueDateBs: string;
  citizenshipIssueDateAd: string;
  maritalStatus: 'Single' | 'Married' | 'Widowed' | 'Divorced' | 'Other' | '';
  fatherName: string;
  motherName: string;
  grandfatherName: string;
  spouseName: string;
  permanentAddress: CvGovernmentAddress;
  temporaryAddress: CvGovernmentAddress;
  showInclusionFields: boolean;
  inclusionGroup: string;
  disabilityStatus: string;
  trainingsDelivered: CvTrainingDeliveredItem[];
  keyExperienceStatement: string;
  declarationDate: string;
  attachments: CvAttachmentItem[];
}

export const DEFAULT_CV_SECTION_ORDER = [
  'summary',
  'experience',
  'education',
  'skills',
  'languages',
  'trainings',
  'projects',
  'volunteering',
  'references',
] as const;

export const CV_FONT_FAMILY_IDS = [
  'template-default',
  'inter',
  'lato',
  'roboto',
  'open-sans',
  'source-sans-3',
  'poppins',
  'montserrat',
  'merriweather',
  'lora',
  'playfair-display',
  'system-ats',
] as const;

export type CvFontFamilyId = (typeof CV_FONT_FAMILY_IDS)[number];

export interface CvDocumentData {
  personal: CvPersonalDetails;
  summary: string;
  experiences: CvExperienceItem[];
  education: CvEducationItem[];
  skills: string[];
  languages: CvLanguageItem[];
  trainings: CvTrainingItem[];
  projects: CvProjectItem[];
  volunteering: CvVolunteeringItem[];
  references: CvReferenceItem[];
  referencesAvailableOnRequest: boolean;
  government: CvGovernmentDetails;
  template: CvTemplateId;
  accentColor: CvAccentId;
  accentHex?: string;
  fontSize: CvFontSize;
  fontSizePt?: number;
  fontFamily?: CvFontFamilyId;
  lineSpacing?: CvLineSpacing;
  title?: string;
  sectionOrder?: string[];
}
