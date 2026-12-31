export type JobCategory =
  | 'IT'
  | 'Banking & Finance'
  | 'Education'
  | 'Health'
  | 'NGO/INGO'
  | 'Engineering'
  | 'Sales & Marketing'
  | 'Hospitality'
  | 'Government'
  | 'Skilled & Field'
  | 'Consultancy Services'
  | 'Other';

import type { KaamWorkTypeKey } from '../lib/kaamWorkTypes';
export type { KaamWorkTypeKey };

export type WorkerExperienceKey = 'notNeeded' | 'oneYear' | 'threeYears';
export type WorkerPayType = 'daily' | 'monthly';
export type WorkerStatus = 'pending' | 'active' | 'hidden';

export interface WorkerProfile {
  id: string;
  firstName: string;
  workTypes: KaamWorkTypeKey[];
  district: string;
  area: string;
  experience: WorkerExperienceKey;
  payType: WorkerPayType;
  payAmount: number | null;
  payNegotiable: boolean;
  note: string;
  whatsappViber: boolean;
  status: WorkerStatus;
  availableToday: boolean;
  availableDate: string;
  paused: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkerContact {
  id: string;
  phone: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployerProfile {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  panNumber: string;
  district: string;
  verified: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkerReveal {
  id: string;
  employerUid: string;
  workerId: string;
  createdAt?: string;
}

export interface JobContact {
  id: string;
  phone: string;
  employerUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export type JobRevealChannel = 'call' | 'whatsapp';

export interface JobReveal {
  id: string;
  workerUid: string;
  jobId: string;
  channel: JobRevealChannel;
  createdAt?: string;
}

export type JobType = 'Full-time' | 'Part-time' | 'Contract' | 'Internship' | 'Remote';

export type ExperienceLevel =
  | 'Entry Level'
  | 'Mid Level'
  | 'Senior Level'
  | 'Executive'
  | 'Not specified';

export type TenderSector =
  | 'Construction & Infrastructure'
  | 'IT & Telecom'
  | 'Health & Medical'
  | 'Consulting & Services'
  | 'Supply & Procurement'
  | 'Energy & Hydropower'
  | 'Education';

export type RecordStatus = 'pending' | 'published' | 'closed' | 'expired';

export const VACANCY_COUNT_OPTIONS = [
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
] as const;

export const GENDER_PREFERENCE_OPTIONS = [
  'All genders',
  'Female only',
  'Male only',
  'Female candidates encouraged',
] as const;

export const EXPERIENCE_YEARS_OPTIONS = [
  'No experience needed',
  '6 months+',
  '1+ years',
  '2+ years',
  '3+ years',
  '4+ years',
  '5+ years',
  '7+ years',
  '10+ years',
] as const;

export interface Job {
  id: string;
  slug: string;
  title: string;
  company: string;
  logoUrl?: string;
  category: JobCategory;
  /** Consultancy Services only: who may apply */
  applicantType?: 'Individual' | 'Firm' | 'Individual or Firm';
  location: string;
  jobType: JobType;
  experienceLevel: ExperienceLevel;
  vacancyCount?: string;
  genderPreference?: string;
  experienceYears?: string;
  salary?: string;
  description: string;
  requirementsText?: string;
  /** Legacy array field retained only for reading pre-migration records */
  requirements?: string[];
  howToApply?: string;
  applyUrl?: string;
  sourceUrl?: string;
  referenceNumber?: string;
  documentLinks?: Array<{
    label: string;
    url: string;
    doc_type?: string;
    file_ext?: string;
    access_note?: string;
  }>;
  closingTime?: string;
  contactPhone?: string;
  aboutCompany?: string;
  companyWebsite?: string;
  deadline: string; // YYYY-MM-DD (AD)
  deadlineAuto?: boolean;
  publishedAt: string; // YYYY-MM-DD (AD)
  createdAt?: string;
  updatedAt?: string;
  status: RecordStatus;
  featured: boolean;
  submittedVia?: 'public-form' | 'field-form' | 'kaam-employer' | 'admin';
  panVerified?: boolean;
  employerUid?: string;
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  acceptInterest?: boolean;
  callFromMin?: number;
  callToMin?: number;
  authorId?: string;
}

export function formatJobLocation(location?: string): string {
  const trimmed = (location || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'nepal') {
    return 'Nationwide';
  }
  return trimmed;
}

export function isJobIncomplete(
  job: Pick<Job, 'description' | 'applyUrl' | 'howToApply'>
): boolean {
  const missingDescription = !job.description || !job.description.trim();
  const missingApply =
    (!job.applyUrl || !job.applyUrl.trim()) && (!job.howToApply || !job.howToApply.trim());
  return missingDescription || missingApply;
}

export function getJobRequirementsText(job: Pick<Job, 'requirementsText' | 'requirements'>): string {
  if (job.requirementsText && job.requirementsText.trim()) {
    return job.requirementsText.trim();
  }
  if (Array.isArray(job.requirements) && job.requirements.length > 0) {
    return job.requirements
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => (line.startsWith('-') || line.startsWith('•') ? line : `- ${line}`))
      .join('\n');
  }
  return '';
}

export interface SubmissionContact {
  id: string;
  jobId: string;
  company: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  panNumber?: string;
  submittedAt?: string;
  authorId?: string;
}

export interface CompanyLogoRecord {
  id: string;
  companyName: string;
  companyKey: string;
  contentType: string;
  sizeBytes: number;
  url: string;
}

export interface Tender {
  id: string;
  slug: string;
  title: string;
  organization: string;
  sector: TenderSector;
  location: string;
  publishedDate: string; // YYYY-MM-DD (AD)
  closingDate: string; // YYYY-MM-DD (AD)
  noticeNumber?: string;
  noticeSubtype?: string;
  estimatedBudget?: string;
  description: string;
  eligibility: string[];
  noticeUrl: string;
  applyUrl?: string;
  documentLinks?: Array<{
    label: string;
    url: string;
    doc_type?: string;
    file_ext?: string;
    access_note?: string;
  }>;
  closingTime?: string;
  accessNote?: string;
  status: RecordStatus;
  featured: boolean;
  createdAt?: string;
  updatedAt?: string;
  authorId?: string;
}

export type BlogStatus = 'draft' | 'published';

export type BlogCategory =
  | 'CV & Cover Letter'
  | 'Interview Tips'
  | 'Job Search Safety'
  | 'Tenders & e-GP'
  | 'Career Advice';

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  coverImageUrl?: string;
  body: string;
  sourceUrl?: string;
  referenceLinks?: Array<{
    label: string;
    url: string;
    doc_type?: string;
    file_ext?: string;
  }>;
  status: BlogStatus;
  publishedAt: string; // YYYY-MM-DD (AD)
  updatedAt?: string; // ISO string or YYYY-MM-DD
  createdAt?: string;
  authorName: string;
  authorId?: string;
}

export interface PortalImageRecord {
  id: string;
  title?: string;
  contentType: string;
  sizeBytes: number;
  url: string;
}

export type AnnouncementColor = 'blue' | 'amber' | 'emerald' | 'rose';

export type HomeSectionKey =
  | 'categories'
  | 'why'
  | 'latestJobs'
  | 'latestTenders'
  | 'blogHighlights'
  | 'resumeBanner'
  | 'postJobBanner'
  | 'closingCta';

export type SitePageSlug = 'about' | 'contact' | 'privacy' | 'terms';

export type AdPlacementKey =
  | 'home_banner'
  | 'jobs_feed'
  | 'job_sidebar'
  | 'job_after_desc'
  | 'tenders_feed'
  | 'resume_sidebar'
  | 'resume_ready'
  | 'blog_middle'
  | 'blog_end'
  | 'blog_feed';

export interface SiteSettings {
  id: 'main';
  siteName: string;
  tagline: string;
  logoText: string;
  contactEmail: string;
  contactPhone?: string;
  contactAddress: string;
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  linkedinUrl?: string;
  whatsappUrl?: string;
  footerText: string;
  copyrightText: string;
  announcementEnabled: boolean;
  announcementText?: string;
  announcementLink?: string;
  announcementColor: AnnouncementColor;
  homeHeroHeadline: string;
  homeHeroSubheadline: string;
  homeHeroDescription: string;
  homeSearchHelperText: string;
  homePostJobHeadline: string;
  homePostJobBody: string;
  homePostJobCtaText: string;
  homeResumeEyebrow: string;
  homeResumeHeadline: string;
  homeResumeBody: string;
  homeResumeCtaText: string;
  homeClosingCtaHeadline?: string;
  homeClosingCtaSubtitle?: string;
  homeSectionOrder: HomeSectionKey[];
  homeShowCategories: boolean;
  homeShowWhy: boolean;
  homeShowLatestJobs: boolean;
  /** Legacy flag retained optionally so existing Firestore documents remain valid */
  homeShowLocations?: boolean;
  homeShowLatestTenders: boolean;
  homeShowBlogHighlights: boolean;
  homeShowResumeBanner: boolean;
  homeShowPostJobBanner: boolean;
  homeShowClosingCta: boolean;
  adsEnabled: boolean;
  adPreviewMode: boolean;
  adsensePublisherId?: string;
  adSlotHomeBanner?: string;
  adSlotJobsListFeed?: string;
  adSlotJobDetailSidebar?: string;
  adSlotJobDetailAfterDesc?: string;
  adSlotTendersFeed?: string;
  adSlotResumeSidebar?: string;
  adSlotResumeReady?: string;
  adSlotBlogMiddle?: string;
  adSlotBlogEnd?: string;
  adSlotBlogListFeed?: string;
  analyticsEnabled: boolean;
  gaMeasurementId?: string;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
  createdAt?: string;
  updatedAt?: string;
  authorId?: string;
}

export interface SitePageContent {
  id: SitePageSlug;
  slug: SitePageSlug;
  title: string;
  subtitle?: string;
  metaDescription: string;
  body: string;
  createdAt?: string;
  updatedAt: string;
  authorId?: string;
}

export interface FacetCounts {
  jobCategories: Record<string, number>;
  jobDistricts: Record<string, number>;
  tenderSectors: Record<string, number>;
  blogCategories: Record<string, number>;
  totalOpenJobs: number;
  totalOpenKaamJobs?: number;
  totalOpenTenders: number;
  totalPublishedPosts: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface InitialAppData {
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  todayAd: string;
  origin: string;
  source: 'firestore' | 'sample';
  facetCounts?: FacetCounts;
  pagination?: PaginationMeta;
  scope?: 'home' | 'list' | 'detail' | 'minimal';
  siteSettings?: SiteSettings;
  sitePages?: Partial<Record<SitePageSlug, SitePageContent>>;
}

export const JOB_CATEGORIES: JobCategory[] = [
  'IT',
  'Banking & Finance',
  'Education',
  'Health',
  'NGO/INGO',
  'Engineering',
  'Sales & Marketing',
  'Hospitality',
  'Government',
  'Skilled & Field',
  'Consultancy Services',
  'Other',
];

export const JOB_TYPES: JobType[] = [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Remote',
];

export const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  'Entry Level',
  'Mid Level',
  'Senior Level',
  'Executive',
];

export const TENDER_SECTORS: TenderSector[] = [
  'Construction & Infrastructure',
  'IT & Telecom',
  'Health & Medical',
  'Consulting & Services',
  'Supply & Procurement',
  'Energy & Hydropower',
  'Education',
];

export const BLOG_CATEGORIES: BlogCategory[] = [
  'CV & Cover Letter',
  'Interview Tips',
  'Job Search Safety',
  'Tenders & e-GP',
  'Career Advice',
];

export const NEPAL_DISTRICTS: string[] = [
  'Achham',
  'Arghakhanchi',
  'Baglung',
  'Baitadi',
  'Bajhang',
  'Bajura',
  'Banke',
  'Bara',
  'Bardiya',
  'Bhaktapur',
  'Bhojpur',
  'Chitwan',
  'Dadeldhura',
  'Dailekh',
  'Dang',
  'Darchula',
  'Dhading',
  'Dhankuta',
  'Dhanusha',
  'Dolakha',
  'Dolpa',
  'Doti',
  'Eastern Rukum',
  'Gorkha',
  'Gulmi',
  'Humla',
  'Ilam',
  'Jajarkot',
  'Jhapa',
  'Jumla',
  'Kailali',
  'Kalikot',
  'Kanchanpur',
  'Kapilvastu',
  'Kaski',
  'Kathmandu',
  'Kavrepalanchok',
  'Khotang',
  'Lalitpur',
  'Lamjung',
  'Mahottari',
  'Makwanpur',
  'Manang',
  'Morang',
  'Mugu',
  'Mustang',
  'Myagdi',
  'Nawalparasi East',
  'Nawalparasi West',
  'Nuwakot',
  'Okhaldhunga',
  'Palpa',
  'Panchthar',
  'Parbat',
  'Parsa',
  'Pyuthan',
  'Ramechhap',
  'Rasuwa',
  'Rautahat',
  'Rolpa',
  'Rupandehi',
  'Salyan',
  'Sankhuwasabha',
  'Saptari',
  'Sarlahi',
  'Sindhuli',
  'Sindhupalchok',
  'Siraha',
  'Solukhumbu',
  'Sunsari',
  'Surkhet',
  'Syangja',
  'Tanahun',
  'Taplejung',
  'Terhathum',
  'Udayapur',
  'Western Rukum',
];

export type JobInterestBestTime = 'any' | 'morning' | 'day' | 'evening';
export type JobInterestStatus = 'new' | 'called' | 'not_suitable';
export type ContactModePreset = 'all' | 'interest_only' | 'direct_only';

export interface JobInterest {
  id: string;
  jobId: string;
  employerUid: string;
  workerUid: string;
  name: string;
  phone: string;
  district: string;
  bestTime: JobInterestBestTime;
  consent: boolean;
  status: JobInterestStatus;
  createdAt?: string;
  updatedAt?: string;
}

