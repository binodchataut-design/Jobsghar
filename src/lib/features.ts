import type { Job } from '../types/portal';

/**
 * The separate "Business" (tenders) section is switched off. Its code is kept,
 * so setting this to true brings it back.
 */
export const SHOW_BUSINESS: boolean = false;

export const CONSULTANCY_CATEGORY = 'Consultancy Services' as const;
export const CONSULTANCY_PATH = '/jobs/category/consultancy-services';

export const APPLICANT_TYPES = ['Individual', 'Firm', 'Individual or Firm'] as const;
export type ApplicantType = (typeof APPLICANT_TYPES)[number];

const APPLICANT_LABELS_NE: Record<ApplicantType, string> = {
  Individual: 'व्यक्ति',
  Firm: 'फर्म',
  'Individual or Firm': 'व्यक्ति वा फर्म',
};

export function isConsultancy(job: Pick<Job, 'category'>): boolean {
  return job.category === CONSULTANCY_CATEGORY;
}

export function applicantLabel(value: ApplicantType | undefined, lang: string): string {
  if (!value) return '';
  return lang === 'ne' ? APPLICANT_LABELS_NE[value] : value;
}

/** Best guess from the notice text. The admin can change it after publishing. */
export function inferApplicantType(text: string): ApplicantType {
  const t = text.toLowerCase();
  const individual = /\bindividual\s+(?:national\s+)?(?:consultants?|consultancy|applicants?)\b|\bconsultant\s*\(individual\)/.test(t);
  const firm = /\b(?:consulting|consultancy)\s+(?:firms?|compan(?:y|ies)|agenc(?:y|ies)|organi[sz]ations?)\b|\b(?:interested|eligible|registered|qualified)\s+(?:consulting\s+)?(?:firms?|compan(?:y|ies)|organi[sz]ations?|agenc(?:y|ies))\b/.test(t);
  if (individual && !firm) return 'Individual';
  if (firm && !individual) return 'Firm';
  return 'Individual or Firm';
}
