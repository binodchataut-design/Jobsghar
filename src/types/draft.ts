export type DraftContentType = 'job' | 'tender' | 'blog';
export type DraftStatus = 'pending' | 'draft' | 'approved' | 'rejected';
export type DraftConfidence = 'green' | 'yellow' | 'red';

export interface ExtractedLink {
  id?: string;
  label: string;
  url: string;
  kind?: string;
  doc_type?: string;
  file_ext?: string;
  access_note?: string;
}

export interface StagingDraft {
  id: string; // Equals dedupe_hash (64-char hex SHA-256)
  type: DraftContentType;
  status: DraftStatus;
  confidence_score: DraftConfidence;
  confidence_notes: string[];
  source_url: string;
  source_name: string;
  dedupe_hash: string;

  // Core content fields
  title: string;
  organization: string;
  location: string;
  category: string;
  deadline_ad: string; // YYYY-MM-DD (ISO date)
  deadline_bs?: string; // Optional Nepali BS date string
  summary_en: string; // Structured Role Overview & Responsibilities (<= 4800 chars for jobs/tenders)
  summary_np: string; // Concise Nepali summary
  requirements: string[]; // Bullet array
  requirements_text?: string; // Rich formatted qualifications/skills (<= 4800 chars)
  about_company?: string; // Organization profile (<= 2800 chars)
  job_type?: string; // Full-time | Part-time | Contract | Internship | Remote
  experience_level?: string; // Entry Level | Mid Level | Senior Level | Executive | Not specified
  education?: string; // Optional extracted education requirement
  vacancy_count?: string; // Optional number of openings
  gender?: string; // Optional gender preference
  experience_years?: string; // Optional required years of experience
  skills?: string[]; // Optional skill tags aligned with skillDictionary.ts
  responsibilities?: string[]; // Optional structured responsibility bullets
  benefits?: string[]; // Optional benefits / additional info bullets
  salary?: string; // Optional compensation / benefits summary
  notice_number?: string; // Optional Tender IFB / Lok Sewa advertisement number
  estimated_budget?: string; // Optional Tender estimated budget
  how_to_apply: string; // Complete application instructions (<= 1450 chars)
  contact_phone?: string; // Optional employer contact phone (7-20 chars, digits/spaces/+/-)

  // Preserved extraction & attribution fields (backward-compatible)
  apply_url?: string;
  document_links?: ExtractedLink[];
  reference_links?: ExtractedLink[];
  reference_number?: string;
  notice_subtype?: string;
  application_email?: string;
  closing_time?: string;
  issuing_organization?: string;
  issuer_type?: string;
  apply_route?: 'direct' | 'portal' | 'none';
  priority_rank?: number;
  access_note?: string;
  missing_apply_url?: boolean;
  missing_docs?: boolean;
  missing_ref_no?: boolean;
  ocr_low_confidence?: boolean;

  // SEO fields
  seo_title: string; // max 60 chars
  meta_description: string; // max 155 chars
  slug: string;
  keywords: string[];

  // Media & Social fields
  logo_url?: string; // for jobs/tenders
  cover_image_url?: string; // for blogs
  social_card_url?: string; // generated 1080x1350 branded social graphic
  social_caption_fb: string;
  social_caption_tg: string;

  // Optional review metadata
  rejection_reason?: string;
  published_doc_id?: string;
  created_at?: string;
  reviewed_at?: string;
}

export interface SourceQualityLogEntry {
  id: string;
  domain: string;
  source_name: string;
  reason: string;
  draft_id: string;
  draft_type: DraftContentType;
  logged_by: string;
  created_at?: string;
}
