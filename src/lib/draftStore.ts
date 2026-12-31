import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type {
  DraftConfidence,
  DraftContentType,
  DraftStatus,
  ExtractedLink,
  StagingDraft,
} from '../types/draft';
import { CONSULTANCY_CATEGORY, inferApplicantType, SHOW_BUSINESS } from './features';
import {
  BLOG_CATEGORIES,
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
  type BlogCategory,
  type BlogPost,
  type ExperienceLevel,
  type Job,
  type JobCategory,
  type JobType,
  type Tender,
  type TenderSector,
} from '../types/portal';
import { getTodayNepalAd } from './bsDate';
import { sanitizeContactPhone } from './phone';
import {
  createJobAdmin,
  createPostAdmin,
  createTenderAdmin,
  db,
  uploadBlogCoverAdmin,
} from './firebase';

const CITY_TO_DISTRICT: Record<string, string> = {
  dhangadhi: 'Kailali',
  attariya: 'Kailali',
  tikapur: 'Kailali',
  pokhara: 'Kaski',
  lekhnath: 'Kaski',
  biratnagar: 'Morang',
  birendranagar: 'Surkhet',
  butwal: 'Rupandehi',
  bhairahawa: 'Rupandehi',
  siddharthanagar: 'Rupandehi',
  tilottama: 'Rupandehi',
  nepalgunj: 'Banke',
  kohalpur: 'Banke',
  itahari: 'Sunsari',
  dharan: 'Sunsari',
  inaruwa: 'Sunsari',
  bharatpur: 'Chitwan',
  narayangadh: 'Chitwan',
  ratnanagar: 'Chitwan',
  janakpur: 'Dhanusha',
  janakpurdham: 'Dhanusha',
  birgunj: 'Parsa',
  hetauda: 'Makwanpur',
  damak: 'Jhapa',
  birtamod: 'Jhapa',
  birtamode: 'Jhapa',
  bhadrapur: 'Jhapa',
  mechinagar: 'Jhapa',
  tulsipur: 'Dang',
  ghorahi: 'Dang',
  lamahi: 'Dang',
  banepa: 'Kavrepalanchok',
  dhulikhel: 'Kavrepalanchok',
  panauti: 'Kavrepalanchok',
  patan: 'Lalitpur',
  jawlakhel: 'Lalitpur',
  jawalakhel: 'Lalitpur',
  pulchowk: 'Lalitpur',
  kupondole: 'Lalitpur',
  thimi: 'Bhaktapur',
  mahendranagar: 'Kanchanpur',
  bhimdatta: 'Kanchanpur',
  rajbiraj: 'Saptari',
  lahan: 'Siraha',
  gaighat: 'Udayapur',
  triyuga: 'Udayapur',
  tansen: 'Palpa',
  waling: 'Syangja',
  putalibazar: 'Syangja',
  besishahar: 'Lamjung',
  damauli: 'Tanahun',
  kalaiya: 'Bara',
  simara: 'Bara',
  jitpur: 'Bara',
  gaur: 'Rautahat',
  malangwa: 'Sarlahi',
  jaleshwar: 'Mahottari',
  bardibas: 'Mahottari',
  bidur: 'Nuwakot',
  dhunche: 'Rasuwa',
  chautara: 'Sindhupalchok',
  charikot: 'Dolakha',
  manthali: 'Ramechhap',
  sindhulimadhi: 'Sindhuli',
  dipayal: 'Doti',
  amargadhi: 'Dadeldhura',
  khalanga: 'Jajarkot',
  chainpur: 'Bajhang',
  martadi: 'Bajura',
  mangalsen: 'Achham',
  sandhikharka: 'Arghakhanchi',
  tamghas: 'Gulmi',
  beni: 'Myagdi',
  kusma: 'Parbat',
  baglung: 'Baglung',
  phidim: 'Panchthar',
  taplejung: 'Taplejung',
  dhankuta: 'Dhankuta',
  khandbari: 'Sankhuwasabha',
  salleri: 'Solukhumbu',
  diktel: 'Khotang',
  okhaldhunga: 'Okhaldhunga',
  nationwide: 'Nepal',
  remote: 'Nepal',
  'all nepal': 'Nepal',
  nepal: 'Nepal',
};

export function normalizeNepalLocation(loc: string): string {
  const cleaned = (loc || '').trim();
  if (!cleaned) return 'Kathmandu';
  const lower = cleaned.toLowerCase();

  if (CITY_TO_DISTRICT[lower]) return CITY_TO_DISTRICT[lower];

  const exactDistrict = NEPAL_DISTRICTS.find((d) => d.toLowerCase() === lower);
  if (exactDistrict) return exactDistrict;

  for (const [city, dist] of Object.entries(CITY_TO_DISTRICT)) {
    if (lower.includes(city)) return dist;
  }
  const partialDistrict = NEPAL_DISTRICTS.find((d) => lower.includes(d.toLowerCase()));
  if (partialDistrict) return partialDistrict;

  return 'Kathmandu';
}

export function normalizeJobCategory(cat: string): JobCategory {
  const lower = (cat || '').trim().toLowerCase();
  const exact = JOB_CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (exact) return exact;
  if (/software|tech|developer|engineer|cyber|data|it\b|web/.test(lower)) return 'IT';
  if (/bank|finance|account|audit|microfinance|insurance|credit/.test(lower))
    return 'Banking & Finance';
  if (/teach|school|college|university|academic|education/.test(lower)) return 'Education';
  if (/health|medical|nurs|doctor|pharma|hospital|clinic/.test(lower)) return 'Health';
  if (/ngo|ingo|un\b|development|humanitarian|meal|project/.test(lower)) return 'NGO/INGO';
  if (/civil|electrical|mechanical|hydropower|architect|survey/.test(lower)) return 'Engineering';
  if (/sales|marketing|business development|brand|digital/.test(lower)) return 'Sales & Marketing';
  if (/hotel|tourism|hospitality|chef|travel|resort/.test(lower)) return 'Hospitality';
  if (/gov|lok sewa|psc|municipality|ministry|public service/.test(lower)) return 'Government';
  if (
    /skilled\s*&?\s*field|driver|rider|delivery|security\s*guard|cook|kitchen\s*helper|helper|cleaner|electrician|plumber|mechanic|carpenter|mason|welder|tailor|waiter|peon|factory|warehouse|labour|labor|ड्राइभर|सुरक्षा\s*गार्ड|कुक|सहायक|इलेक्ट्रिसियन|प्लम्बर/.test(
      lower
    )
  ) {
    return 'Skilled & Field';
  }
  return 'Other';
}

export function normalizeTenderSector(sec: string): TenderSector {
  const lower = (sec || '').trim().toLowerCase();
  const exact = TENDER_SECTORS.find((s) => s.toLowerCase() === lower);
  if (exact) return exact;
  if (/road|bridge|building|construct|infra|water|irrigation|civil/.test(lower))
    return 'Construction & Infrastructure';
  if (/it\b|software|telecom|network|server|computer|ict/.test(lower)) return 'IT & Telecom';
  if (/health|medical|hospital|medicine|lab|equipment/.test(lower)) return 'Health & Medical';
  if (/consult|audit|design|supervis|survey|service|study/.test(lower))
    return 'Consulting & Services';
  if (/solar|energy|hydro|electric|power|grid/.test(lower)) return 'Energy & Hydropower';
  if (/school|college|education|training|book/.test(lower)) return 'Education';
  return 'Supply & Procurement';
}

export function normalizeBlogCategory(cat: string): BlogCategory {
  const lower = (cat || '').trim().toLowerCase();
  const exact = BLOG_CATEGORIES.find((c) => c.toLowerCase() === lower);
  if (exact) return exact;
  if (/cv|resume|bio-?data|cover letter/.test(lower)) return 'CV & Cover Letter';
  if (/interview|exam|viva/.test(lower)) return 'Interview Tips';
  if (/scam|safe|fraud|verify/.test(lower)) return 'Job Search Safety';
  if (/tender|bolpatra|e-?gp|ppmo|bid/.test(lower)) return 'Tenders & e-GP';
  return 'Career Advice';
}

function normalizeJobType(val?: string): JobType {
  const lower = (val || '').trim().toLowerCase();
  if (lower.includes('part')) return 'Part-time';
  if (lower.includes('contract')) return 'Contract';
  if (lower.includes('intern')) return 'Internship';
  if (lower.includes('remote')) return 'Remote';
  return 'Full-time';
}

function normalizeExperienceLevel(val?: string): ExperienceLevel {
  const lower = (val || '').trim().toLowerCase();
  if (lower.includes('entry') || lower.includes('fresher') || lower.includes('junior'))
    return 'Entry Level';
  if (lower.includes('senior') || lower.includes('lead')) return 'Senior Level';
  if (lower.includes('exec') || lower.includes('director') || lower.includes('chief'))
    return 'Executive';
  if (lower.includes('mid')) return 'Mid Level';
  return 'Not specified';
}

function toIsoTimestamp(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export function slugifyText(input: string, maxLen = 80): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  return slug.length >= 3 ? slug : `item-${Date.now().toString(36)}`;
}

export async function computeDedupeHashBrowser(
  title: string,
  organization: string,
  deadlineAd: string
): Promise<string> {
  const norm = [title, organization, deadlineAd]
    .map((s) => s.trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|');
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(norm);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part =
    (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  return part.repeat(4).slice(0, 64);
}

function mapDraftDoc(id: string, raw: Record<string, unknown>): StagingDraft {
  return {
    id,
    type: (raw.type === 'tender' || raw.type === 'blog' ? raw.type : 'job') as DraftContentType,
    status: (raw.status === 'approved' || raw.status === 'rejected' || raw.status === 'draft'
      ? raw.status
      : 'pending') as DraftStatus,
    confidence_score: (raw.confidence_score === 'green' || raw.confidence_score === 'red'
      ? raw.confidence_score
      : 'yellow') as DraftConfidence,
    confidence_notes: Array.isArray(raw.confidence_notes)
      ? raw.confidence_notes.map(String)
      : [],
    source_url: String(raw.source_url || ''),
    source_name: String(raw.source_name || ''),
    dedupe_hash: String(raw.dedupe_hash || id),
    title: String(raw.title || ''),
    organization: String(raw.organization || ''),
    location: String(raw.location || 'Kathmandu'),
    category: String(raw.category || 'Other'),
    deadline_ad: String(raw.deadline_ad || ''),
    deadline_bs: raw.deadline_bs ? String(raw.deadline_bs) : undefined,
    summary_en: String(raw.summary_en || ''),
    summary_np: String(raw.summary_np || ''),
    requirements: Array.isArray(raw.requirements) ? raw.requirements.map(String) : [],
    requirements_text: raw.requirements_text ? String(raw.requirements_text) : undefined,
    about_company: raw.about_company ? String(raw.about_company) : undefined,
    job_type: raw.job_type ? String(raw.job_type) : undefined,
    experience_level: raw.experience_level ? String(raw.experience_level) : undefined,
    vacancy_count: raw.vacancy_count ? String(raw.vacancy_count) : undefined,
    gender: raw.gender ? String(raw.gender) : undefined,
    experience_years: raw.experience_years ? String(raw.experience_years) : undefined,
    salary: raw.salary ? String(raw.salary) : undefined,
    notice_number: raw.notice_number ? String(raw.notice_number) : undefined,
    estimated_budget: raw.estimated_budget ? String(raw.estimated_budget) : undefined,
    how_to_apply: String(raw.how_to_apply || ''),
    contact_phone: raw.contact_phone ? String(raw.contact_phone) : undefined,
    apply_url: raw.apply_url ? String(raw.apply_url) : undefined,
    document_links: Array.isArray(raw.document_links)
      ? (raw.document_links as Array<Record<string, unknown>>)
          .filter((d) => d && typeof d.url === 'string')
          .map((d) => ({
            id: d.id ? String(d.id) : undefined,
            label: String(d.label || 'Document'),
            url: String(d.url),
            kind: d.kind ? String(d.kind) : undefined,
            doc_type: d.doc_type ? String(d.doc_type) : undefined,
            file_ext: d.file_ext ? String(d.file_ext) : undefined,
            access_note: d.access_note ? String(d.access_note) : undefined,
          }))
      : undefined,
    reference_links: Array.isArray(raw.reference_links)
      ? (raw.reference_links as Array<Record<string, unknown>>)
          .filter((d) => d && typeof d.url === 'string')
          .map((d) => ({
            id: d.id ? String(d.id) : undefined,
            label: String(d.label || 'Reference'),
            url: String(d.url),
            kind: d.kind ? String(d.kind) : undefined,
            doc_type: d.doc_type ? String(d.doc_type) : undefined,
            file_ext: d.file_ext ? String(d.file_ext) : undefined,
          }))
      : undefined,
    reference_number: raw.reference_number ? String(raw.reference_number) : undefined,
    notice_subtype: raw.notice_subtype ? String(raw.notice_subtype) : undefined,
    application_email: raw.application_email ? String(raw.application_email) : undefined,
    closing_time: raw.closing_time ? String(raw.closing_time) : undefined,
    issuing_organization: raw.issuing_organization ? String(raw.issuing_organization) : undefined,
    access_note: raw.access_note ? String(raw.access_note) : undefined,
    missing_apply_url: Boolean(raw.missing_apply_url),
    missing_docs: Boolean(raw.missing_docs),
    missing_ref_no: Boolean(raw.missing_ref_no),
    ocr_low_confidence: Boolean(raw.ocr_low_confidence),
    seo_title: String(raw.seo_title || ''),
    meta_description: String(raw.meta_description || ''),
    slug: String(raw.slug || ''),
    keywords: Array.isArray(raw.keywords) ? raw.keywords.map(String) : [],
    logo_url: raw.logo_url ? String(raw.logo_url) : undefined,
    cover_image_url: raw.cover_image_url ? String(raw.cover_image_url) : undefined,
    social_card_url: raw.social_card_url ? String(raw.social_card_url) : undefined,
    social_caption_fb: String(raw.social_caption_fb || ''),
    social_caption_tg: String(raw.social_caption_tg || ''),
    rejection_reason: raw.rejection_reason ? String(raw.rejection_reason) : undefined,
    published_doc_id: raw.published_doc_id ? String(raw.published_doc_id) : undefined,
    created_at: toIsoTimestamp(raw.created_at),
    reviewed_at: toIsoTimestamp(raw.reviewed_at),
  };
}

export async function fetchAllDraftsAdmin(): Promise<StagingDraft[]> {
  const snap = await getDocs(collection(db, 'drafts'));
  const list = snap.docs.map((d) => mapDraftDoc(d.id, d.data() as Record<string, unknown>));
  return list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
}

async function isAlreadyLive(
  type: DraftContentType,
  dedupeHash: string
): Promise<boolean> {
  if (type === 'job') {
    const snap = await getDocs(collection(db, 'jobs'));
    for (const d of snap.docs) {
      const data = d.data();
      const h = await computeDedupeHashBrowser(
        String(data.title || ''),
        String(data.company || ''),
        String(data.deadline || '')
      );
      if (h === dedupeHash) return true;
    }
  } else if (type === 'tender') {
    const snap = await getDocs(collection(db, 'tenders'));
    for (const d of snap.docs) {
      const data = d.data();
      const h = await computeDedupeHashBrowser(
        String(data.title || ''),
        String(data.organization || ''),
        String(data.closingDate || '')
      );
      if (h === dedupeHash) return true;
    }
  } else {
    const snap = await getDocs(collection(db, 'posts'));
    for (const d of snap.docs) {
      const data = d.data();
      const h = await computeDedupeHashBrowser(String(data.title || ''), 'JobsGhar Editorial', '');
      if (h === dedupeHash) return true;
    }
  }
  return false;
}

/**
 * Creates a draft keyed strictly by its SHA-256 dedupe_hash (`drafts/{dedupe_hash}`).
 * Skips insertion if a draft with the same hash already exists in `drafts` or live collections.
 */
export async function createDraftAdmin(
  input: Omit<StagingDraft, 'id' | 'created_at' | 'reviewed_at'>
): Promise<{ draft: StagingDraft | null; duplicate: boolean }> {
  const dedupeHash =
    input.dedupe_hash && /^[a-f0-9]{64}$/.test(input.dedupe_hash)
      ? input.dedupe_hash
      : await computeDedupeHashBrowser(input.title, input.organization, input.deadline_ad || '');

  // Check drafts/{dedupe_hash} first (O(1) lookup)
  const draftRef = doc(db, 'drafts', dedupeHash);
  const existingSnap = await getDoc(draftRef);
  if (existingSnap.exists()) {
    return { draft: null, duplicate: true };
  }

  // Check live collection for duplicates
  if (await isAlreadyLive(input.type, dedupeHash)) {
    return { draft: null, duplicate: true };
  }

  const slug = slugifyText(input.slug || input.title);
  const payload: Record<string, unknown> = {
    type: input.type,
    status: 'pending',
    confidence_score: input.confidence_score || 'yellow',
    confidence_notes: (input.confidence_notes || []).slice(0, 20),
    source_url: input.source_url || 'https://jobsghar.com',
    source_name: input.source_name || 'Manual Import',
    dedupe_hash: dedupeHash,
    title: input.title.trim().slice(0, 200),
    organization: input.organization.trim().slice(0, 160),
    location: input.location.trim().slice(0, 120) || 'Kathmandu',
    category: input.category.trim().slice(0, 80) || 'Other',
    deadline_ad: input.deadline_ad || '',
    summary_en: input.summary_en.trim().slice(0, input.type === 'blog' ? 28000 : 15000),
    summary_np: (input.summary_np || '').trim().slice(0, 4000),
    requirements: (input.requirements || []).filter(Boolean).slice(0, 30),
    how_to_apply: (input.how_to_apply || '').trim().slice(0, 1450),
    seo_title: (input.seo_title || input.title).trim().slice(0, 80),
    meta_description: (input.meta_description || input.summary_en).trim().slice(0, 200),
    slug,
    keywords: (input.keywords || []).filter(Boolean).slice(0, 20),
    social_caption_fb: (input.social_caption_fb || '').slice(0, 2500),
    social_caption_tg: (input.social_caption_tg || '').slice(0, 2500),
    created_at: serverTimestamp(),
  };

  if (input.deadline_bs) payload.deadline_bs = input.deadline_bs.slice(0, 40);
  if (input.requirements_text) payload.requirements_text = input.requirements_text.slice(0, 4800);
  if (input.about_company) payload.about_company = input.about_company.slice(0, 2800);
  if (input.job_type) payload.job_type = input.job_type.slice(0, 40);
  if (input.experience_level) payload.experience_level = input.experience_level.slice(0, 40);
  if (input.vacancy_count) payload.vacancy_count = input.vacancy_count.slice(0, 40);
  if (input.gender) payload.gender = input.gender.slice(0, 40);
  if (input.experience_years) payload.experience_years = input.experience_years.slice(0, 40);
  if (input.salary) payload.salary = input.salary.slice(0, 80);
  if (input.notice_number) payload.notice_number = input.notice_number.slice(0, 80);
  if (input.estimated_budget) payload.estimated_budget = input.estimated_budget.slice(0, 80);
  if (input.contact_phone) payload.contact_phone = input.contact_phone.trim().slice(0, 20);
  if (input.logo_url) payload.logo_url = input.logo_url;
  if (input.cover_image_url) payload.cover_image_url = input.cover_image_url;
  if (input.social_card_url) payload.social_card_url = input.social_card_url;

  await setDoc(draftRef, payload);
  return {
    duplicate: false,
    draft: {
      ...input,
      id: dedupeHash,
      status: 'pending',
      dedupe_hash: dedupeHash,
      slug,
      created_at: new Date().toISOString(),
    },
  };
}

export async function updateDraftAdmin(draft: StagingDraft): Promise<void> {
  const payload: Record<string, unknown> = {
    type: draft.type,
    status: draft.status,
    confidence_score: draft.confidence_score,
    confidence_notes: draft.confidence_notes.slice(0, 20),
    source_url: draft.source_url,
    source_name: draft.source_name,
    dedupe_hash: draft.dedupe_hash,
    title: draft.title.trim().slice(0, 200),
    organization: draft.organization.trim().slice(0, 160),
    location: draft.location.trim().slice(0, 120),
    category: draft.category.trim().slice(0, 80),
    deadline_ad: draft.deadline_ad || '',
    summary_en: draft.summary_en.trim().slice(0, draft.type === 'blog' ? 28000 : 15000),
    summary_np: draft.summary_np.trim().slice(0, 4000),
    requirements: draft.requirements.filter(Boolean).slice(0, 30),
    how_to_apply: draft.how_to_apply.trim().slice(0, 1450),
    seo_title: draft.seo_title.trim().slice(0, 80),
    meta_description: draft.meta_description.trim().slice(0, 200),
    slug: slugifyText(draft.slug || draft.title),
    keywords: draft.keywords.filter(Boolean).slice(0, 20),
    social_caption_fb: draft.social_caption_fb.slice(0, 2500),
    social_caption_tg: draft.social_caption_tg.slice(0, 2500),
  };
  if (draft.deadline_bs) payload.deadline_bs = draft.deadline_bs.slice(0, 40);
  if (draft.requirements_text !== undefined)
    payload.requirements_text = draft.requirements_text.slice(0, 4800);
  if (draft.about_company !== undefined) payload.about_company = draft.about_company.slice(0, 2800);
  if (draft.job_type !== undefined) payload.job_type = draft.job_type.slice(0, 40);
  if (draft.experience_level !== undefined)
    payload.experience_level = draft.experience_level.slice(0, 40);
  if (draft.vacancy_count !== undefined) payload.vacancy_count = draft.vacancy_count.slice(0, 40);
  if (draft.gender !== undefined) payload.gender = draft.gender.slice(0, 40);
  if (draft.experience_years !== undefined)
    payload.experience_years = draft.experience_years.slice(0, 40);
  if (draft.salary !== undefined) payload.salary = draft.salary.slice(0, 80);
  if (draft.notice_number !== undefined) payload.notice_number = draft.notice_number.slice(0, 80);
  if (draft.estimated_budget !== undefined)
    payload.estimated_budget = draft.estimated_budget.slice(0, 80);
  if (draft.contact_phone !== undefined)
    payload.contact_phone = draft.contact_phone.trim().slice(0, 20);
  if (draft.apply_url !== undefined) payload.apply_url = draft.apply_url.trim().slice(0, 500);
  if (draft.document_links !== undefined)
    payload.document_links = draft.document_links
      .filter((d): d is ExtractedLink => Boolean(d && d.url && d.url.trim()))
      .slice(0, 20);
  if (draft.reference_links !== undefined)
    payload.reference_links = draft.reference_links
      .filter((d): d is ExtractedLink => Boolean(d && d.url && d.url.trim()))
      .slice(0, 20);
  if (draft.reference_number !== undefined)
    payload.reference_number = draft.reference_number.trim().slice(0, 80);
  if (draft.notice_subtype !== undefined)
    payload.notice_subtype = draft.notice_subtype.trim().slice(0, 40);
  if (draft.application_email !== undefined)
    payload.application_email = draft.application_email.trim().slice(0, 160);
  if (draft.closing_time !== undefined)
    payload.closing_time = draft.closing_time.trim().slice(0, 40);
  if (draft.issuing_organization !== undefined)
    payload.issuing_organization = draft.issuing_organization.trim().slice(0, 160);
  if (draft.access_note !== undefined)
    payload.access_note = draft.access_note.trim().slice(0, 240);
  if (draft.logo_url !== undefined) payload.logo_url = draft.logo_url;
  if (draft.cover_image_url !== undefined) payload.cover_image_url = draft.cover_image_url;
  if (draft.social_card_url !== undefined) payload.social_card_url = draft.social_card_url;
  await updateDoc(doc(db, 'drafts', draft.id), payload);
}

/**
 * Converts a data:image/* cover URL (including SVG) into a Firestore `images` doc
 * returning `/img/{imageId}` (which satisfies `isValidPostCoverUrl` in firestore.rules).
 */
async function persistBlogCoverToImagesCollection(
  coverUrl: string | undefined,
  title: string,
  user: User
): Promise<string | undefined> {
  if (!coverUrl) return undefined;
  const trimmed = coverUrl.trim();
  if (/^\/img\/[a-zA-Z0-9_-]{3,140}$/.test(trimmed)) return trimmed;
  if (/^https:\/\//.test(trimmed)) return trimmed;

  const dataMatch = /^data:image\/(webp|png|jpeg|svg\+xml);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
  if (!dataMatch) return undefined;

  let contentType: 'image/webp' | 'image/png' | 'image/jpeg' = 'image/jpeg';
  let dataBase64 = dataMatch[2];

  if (dataMatch[1].toLowerCase() === 'svg+xml') {
    // Rasterize SVG data URL to JPEG via offscreen canvas so it passes isValidImage
    if (typeof document === 'undefined') return undefined;
    try {
      const jpegB64 = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 960;
          canvas.height = 540;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('No canvas context'));
          ctx.fillStyle = 'var(--color-primary-soft)';
          ctx.fillRect(0, 0, 960, 540);
          ctx.drawImage(img, 0, 0, 960, 540);
          const out = canvas.toDataURL('image/jpeg', 0.82);
          resolve(out.split(',')[1] || '');
        };
        img.onerror = () => reject(new Error('SVG rasterize failed'));
        img.src = trimmed;
      });
      if (!jpegB64) return undefined;
      contentType = 'image/jpeg';
      dataBase64 = jpegB64;
    } catch {
      return undefined;
    }
  } else {
    contentType = `image/${dataMatch[1].toLowerCase()}` as 'image/webp' | 'image/png' | 'image/jpeg';
  }

  const sizeBytes = Math.ceil((dataBase64.length * 3) / 4);
  if (dataBase64.length > 215000 || sizeBytes > 153600) {
    return undefined;
  }

  const imageId = `blog-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const uploaded = await uploadBlogCoverAdmin(
    { imageId, title, contentType, dataBase64, sizeBytes },
    user
  );
  return uploaded.url;
}

/**
 * Approves a StagingDraft, maps every field strictly to `firestore.rules`,
 * publishes to `jobs`, `tenders`, or `posts`, and marks the draft `approved`.
 */
export async function approveAndPublishDraftAdmin(
  draft: StagingDraft,
  user: User
): Promise<{ liveDocId: string; livePath: string }> {
  const todayAd = getTodayNepalAd();
  const cleanDeadline = (draft.deadline_ad || '').trim();
  if (draft.type === 'job' || draft.type === 'tender') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline)) {
      throw new Error(
        `Please enter a valid ${draft.type === 'tender' ? 'closing date' : 'deadline'} (YYYY-MM-DD) before approving.`
      );
    }
    const deadlineYear = Number(cleanDeadline.slice(0, 4));
    if (deadlineYear >= 2070) {
      throw new Error(
        `The ${draft.type === 'tender' ? 'closing date' : 'deadline'} (${cleanDeadline}) looks like a Nepali BS date. Please enter the AD date (YYYY-MM-DD) before approving.`
      );
    }
  }
  const slug = slugifyText(draft.slug || draft.title);
  const liveId = `${draft.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let livePath = '/';

  // Consultancy notices (draft type "tender") are published under Jobs
  const asConsultancy = draft.type === 'tender' && !SHOW_BUSINESS;

  if (draft.type === 'job' || asConsultancy) {
    const safeLogo =
      draft.logo_url &&
      (/^https:\/\//.test(draft.logo_url) || /^\/logo\/[a-zA-Z0-9_-]{3,140}$/.test(draft.logo_url))
        ? draft.logo_url
        : undefined;
    const summary = draft.summary_en.trim().slice(0, 15000);
    // Jobs have no separate fields for these, so keep them in the description
    const noticeDetails = asConsultancy
      ? [
          draft.reference_number || draft.notice_number
            ? `Reference: ${draft.reference_number || draft.notice_number}`
            : '',
          draft.closing_time?.trim() ? `Closing time: ${draft.closing_time.trim()}` : '',
          ...(draft.document_links || [])
            .filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url))
            .slice(0, 5)
            .map((d) => `${d.label}: ${d.url}`),
          /^mailto:/i.test(draft.apply_url?.trim() || '')
            ? `Apply by email: ${draft.apply_url!.trim().slice(7)}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';
    const fullDescription = asConsultancy
      ? [summary.length < 20 ? `${summary} Official notice.` : summary, noticeDetails]
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 15000)
      : summary;
    const reqText = (
      draft.requirements_text?.trim() ||
      draft.requirements.map((r) => `- ${r}`).join('\n')
    ).slice(0, 4950);
    const applyText = draft.how_to_apply.trim()
      ? draft.how_to_apply.trim().slice(0, 1480)
      : undefined;

    const jobRecord: Job = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 140),
      company: draft.organization.trim().slice(0, 120),
      logoUrl: safeLogo,
      category: asConsultancy ? CONSULTANCY_CATEGORY : normalizeJobCategory(draft.category),
      applicantType: asConsultancy
        ? inferApplicantType(`${draft.title}\n${fullDescription}\n${reqText}`)
        : undefined,
      location: normalizeNepalLocation(draft.location),
      jobType: asConsultancy ? 'Contract' : normalizeJobType(draft.job_type),
      experienceLevel: normalizeExperienceLevel(draft.experience_level),
      vacancyCount: asConsultancy ? undefined : draft.vacancy_count?.trim().slice(0, 40) || undefined,
      genderPreference: asConsultancy ? undefined : draft.gender?.trim().slice(0, 40) || undefined,
      experienceYears: asConsultancy
        ? undefined
        : draft.experience_years?.trim().slice(0, 40) || undefined,
      salary: draft.salary?.trim().slice(0, 80) || undefined,
      description: fullDescription,
      requirementsText: reqText || undefined,
      aboutCompany: draft.about_company?.trim().slice(0, 2950) || undefined,
      howToApply: applyText,
      applyUrl: asConsultancy
        ? // The database only accepts https links here
          [draft.apply_url?.trim(), draft.source_url?.trim()].find(
            (u) => u && /^https:\/\//i.test(u) && u.length <= 300
          )
        : draft.apply_url && /^(https?:\/\/|mailto:)/i.test(draft.apply_url.trim())
          ? draft.apply_url.trim()
          : /^https?:\/\//i.test(draft.source_url)
            ? draft.source_url
            : undefined,
      sourceUrl: /^https?:\/\//i.test(draft.source_url) ? draft.source_url.slice(0, 500) : undefined,
      referenceNumber: (draft.reference_number || draft.notice_number)?.trim().slice(0, 80) || undefined,
      documentLinks:
        draft.document_links && draft.document_links.length > 0
          ? draft.document_links.filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url)).slice(0, 20)
          : undefined,
      closingTime: draft.closing_time?.trim().slice(0, 40) || undefined,
      contactPhone: sanitizeContactPhone(draft.contact_phone),
      deadline: cleanDeadline,
      publishedAt: todayAd,
      status: 'published',
      featured: false,
      submittedVia: 'admin',
      authorId: user.uid,
    };
    await createJobAdmin(jobRecord, user);
    livePath = `/jobs/${slug}`;
  } else if (draft.type === 'tender') {
    const fullDescription = draft.summary_en.trim().slice(0, 15000);
    const tenderRecord: Tender = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 180),
      organization: draft.organization.trim().slice(0, 140),
      sector: normalizeTenderSector(draft.category),
      location: normalizeNepalLocation(draft.location),
      publishedDate: todayAd,
      closingDate: cleanDeadline,
      noticeNumber: (draft.reference_number || draft.notice_number)?.trim().slice(0, 80) || undefined,
      noticeSubtype: draft.notice_subtype?.trim().slice(0, 40) || undefined,
      estimatedBudget: draft.estimated_budget?.trim().slice(0, 80) || undefined,
      description:
        fullDescription.length >= 20 ? fullDescription : `${fullDescription} Official notice.`,
      eligibility:
        draft.requirements.length > 0
          ? draft.requirements.slice(0, 20)
          : ['See the tender details above for eligibility requirements.'],
      noticeUrl: /^https?:\/\//i.test(draft.source_url)
        ? draft.source_url.slice(0, 300)
        : 'https://bolpatra.gov.np/',
      applyUrl:
        draft.apply_url && /^(https?:\/\/|mailto:)/i.test(draft.apply_url.trim())
          ? draft.apply_url.trim().slice(0, 500)
          : undefined,
      documentLinks:
        draft.document_links && draft.document_links.length > 0
          ? draft.document_links.filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url)).slice(0, 20)
          : undefined,
      closingTime: draft.closing_time?.trim().slice(0, 40) || undefined,
      accessNote: draft.access_note?.trim().slice(0, 240) || undefined,
      status: 'published',
      featured: false,
      authorId: user.uid,
    };
    await createTenderAdmin(tenderRecord, user);
    livePath = `/tenders/${slug}`;
  } else {
    const storedCoverUrl = await persistBlogCoverToImagesCollection(
      draft.cover_image_url,
      draft.title,
      user
    );
    const bodyText = draft.summary_en.trim().slice(0, 29500);
    const excerptRaw = (draft.meta_description || draft.summary_en).trim().slice(0, 390);
    const postRecord: BlogPost = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 160),
      excerpt: excerptRaw.length >= 20 ? excerptRaw : `${excerptRaw} — JobsGhar Career Guide.`,
      category: normalizeBlogCategory(draft.category),
      coverImageUrl: storedCoverUrl,
      body: bodyText.length >= 50 ? bodyText : `${bodyText}\n\nPublished via JobsGhar Newsroom.`,
      sourceUrl: /^https?:\/\//i.test(draft.source_url) ? draft.source_url.slice(0, 500) : undefined,
      referenceLinks:
        draft.reference_links && draft.reference_links.length > 0
          ? draft.reference_links.filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url)).slice(0, 20)
          : undefined,
      status: 'published',
      publishedAt: todayAd,
      authorName: 'JobsGhar Editorial',
      authorId: user.uid,
    };
    await createPostAdmin(postRecord, user);
    livePath = `/blog/${slug}`;
  }

  await updateDraftAdmin({ ...draft, status: 'approved' });
  await updateDoc(doc(db, 'drafts', draft.id), {
    status: 'approved',
    published_doc_id: liveId,
    reviewed_at: serverTimestamp(),
  });

  return { liveDocId: liveId, livePath };
}

export async function rejectDraftAdmin(
  draft: StagingDraft,
  reason: string,
  user: User
): Promise<void> {
  let domain = 'unknown';
  try {
    domain = new URL(draft.source_url).hostname.replace(/^www\./, '');
  } catch {
    domain = draft.source_name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-') || 'unknown';
  }

  await updateDoc(doc(db, 'drafts', draft.id), {
    status: 'rejected',
    rejection_reason: reason.trim().slice(0, 120),
    reviewed_at: serverTimestamp(),
  });

  const logId = `sq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'source_quality_log', logId), {
    domain: domain.slice(0, 160),
    source_name: draft.source_name.slice(0, 120),
    reason: reason.trim().slice(0, 120),
    draft_id: draft.id,
    draft_type: draft.type,
    logged_by: user.uid,
    created_at: serverTimestamp(),
  });
}

export async function deleteDraftAdmin(draftId: string): Promise<void> {
  await deleteDoc(doc(db, 'drafts', draftId));
}

export interface AgentSourceStat {
  source_id: string;
  name: string;
  tier: number;
  type: string;
  url: string;
  enabled: boolean;
  http_status: number;
  response_bytes: number;
  raw_links: number;
  links_found: number;
  drafts_created: number;
  discovery_method?: string;
  last_run_at: string;
  last_error?: string;
}

export async function fetchAgentSourceStatsAdmin(): Promise<Record<string, AgentSourceStat>> {
  const snap = await getDocs(collection(db, 'agent_source_stats'));
  const map: Record<string, AgentSourceStat> = {};
  for (const docSnap of snap.docs) {
    const d = docSnap.data();
    map[docSnap.id] = {
      source_id: String(d.source_id || docSnap.id),
      name: String(d.name || docSnap.id),
      tier: Number(d.tier || 2),
      type: String(d.type || 'job'),
      url: String(d.url || ''),
      enabled: d.enabled !== false,
      http_status: Number(d.http_status || 0),
      response_bytes: Number(d.response_bytes || 0),
      raw_links: Number(d.raw_links || 0),
      links_found: Number(d.links_found || 0),
      drafts_created: Number(d.drafts_created || 0),
      discovery_method: typeof d.discovery_method === 'string' ? d.discovery_method : undefined,
      last_run_at: String(d.last_run_at || ''),
      last_error: typeof d.last_error === 'string' && d.last_error ? d.last_error : undefined,
    };
  }
  return map;
}

export interface NewsroomRunSummary {
  finished_at: string;
  mode: string;
  only_blogs: boolean;
  jobs_staged: number;
  tenders_staged: number;
  blogs_staged: number;
  total_staged: number;
  skipped: number;
}

export async function fetchLatestNewsroomRunAdmin(): Promise<NewsroomRunSummary | null> {
  const snap = await getDoc(doc(db, 'newsroom_runs', 'latest'));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    finished_at: String(d.finished_at || ''),
    mode: String(d.mode || 'prod'),
    only_blogs: Boolean(d.only_blogs),
    jobs_staged: Number(d.jobs_staged || 0),
    tenders_staged: Number(d.tenders_staged || 0),
    blogs_staged: Number(d.blogs_staged || 0),
    total_staged: Number(d.total_staged || 0),
    skipped: Number(d.skipped || 0),
  };
}


