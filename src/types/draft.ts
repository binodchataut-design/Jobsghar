export type DraftContentType = 'job' | 'tender' | 'blog';
export type DraftStatus = 'pending' | 'approved' | 'rejected';
export type DraftConfidence = 'green' | 'yellow' | 'red';

export interface StagingDraft {
  id: string;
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
  summary_en: string;
  summary_np: string;
  requirements: string[];
  how_to_apply: string;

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
