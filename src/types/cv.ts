export type CvTemplateId = 'classic' | 'modern-blue' | 'compact';

export type CvFontSize = 'small' | 'normal';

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
}

export interface CvEducationItem {
  id: string;
  degree: string;
  institution: string;
  startYear: string;
  endYear: string;
  grade: string;
}

export interface CvLanguageItem {
  id: string;
  name: string;
  level: CvLanguageLevel;
}

export interface CvTrainingItem {
  id: string;
  title: string;
  provider: string;
  year: string;
  notes: string;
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
  template: CvTemplateId;
  accentColor: CvAccentId;
  fontSize: CvFontSize;
}
