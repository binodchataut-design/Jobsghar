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
  StagingDraft,
} from '../types/draft';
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
import { addDaysAd, getTodayNepalAd } from './bsDate';
import { toBase64Utf8 } from './base64';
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
    salary: raw.salary ? String(raw.salary) : undefined,
    notice_number: raw.notice_number ? String(raw.notice_number) : undefined,
    estimated_budget: raw.estimated_budget ? String(raw.estimated_budget) : undefined,
    how_to_apply: String(raw.how_to_apply || ''),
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
    summary_en: input.summary_en.trim().slice(0, 15000),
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
  if (input.salary) payload.salary = input.salary.slice(0, 80);
  if (input.notice_number) payload.notice_number = input.notice_number.slice(0, 80);
  if (input.estimated_budget) payload.estimated_budget = input.estimated_budget.slice(0, 80);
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
    summary_en: draft.summary_en.trim().slice(0, 15000),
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
  if (draft.salary !== undefined) payload.salary = draft.salary.slice(0, 80);
  if (draft.notice_number !== undefined) payload.notice_number = draft.notice_number.slice(0, 80);
  if (draft.estimated_budget !== undefined)
    payload.estimated_budget = draft.estimated_budget.slice(0, 80);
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
          ctx.fillStyle = '#EAF3FC';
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
  const fallbackDeadline = addDaysAd(todayAd, 21);
  const slug = slugifyText(draft.slug || draft.title);
  const liveId = `${draft.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  let livePath = '/';

  if (draft.type === 'job') {
    const safeLogo =
      draft.logo_url &&
      (/^https:\/\//.test(draft.logo_url) || /^\/logo\/[a-zA-Z0-9_-]{3,140}$/.test(draft.logo_url))
        ? draft.logo_url
        : undefined;
    const descCombined = [draft.summary_en.trim(), draft.summary_np.trim()]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 4950);
    const reqText = (
      draft.requirements_text?.trim() ||
      draft.requirements.map((r) => `- ${r}`).join('\n')
    ).slice(0, 4950);
    const applyText = (
      draft.how_to_apply.trim() ||
      `Apply at original source (${draft.source_name}): ${draft.source_url}`
    ).slice(0, 1480);

    const jobRecord: Job = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 140),
      company: draft.organization.trim().slice(0, 120),
      logoUrl: safeLogo,
      category: normalizeJobCategory(draft.category),
      location: normalizeNepalLocation(draft.location),
      jobType: normalizeJobType(draft.job_type),
      experienceLevel: normalizeExperienceLevel(draft.experience_level),
      salary: draft.salary?.trim().slice(0, 80) || undefined,
      description: descCombined,
      requirementsText: reqText || undefined,
      aboutCompany: draft.about_company?.trim().slice(0, 2950) || undefined,
      howToApply: applyText,
      applyUrl: /^https:\/\//.test(draft.source_url) ? draft.source_url : undefined,
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(draft.deadline_ad)
        ? draft.deadline_ad
        : fallbackDeadline,
      publishedAt: todayAd,
      status: 'published',
      featured: false,
      submittedVia: 'admin',
      authorId: user.uid,
    };
    await createJobAdmin(jobRecord, user);
    livePath = `/jobs/${slug}`;
  } else if (draft.type === 'tender') {
    const descCombined = [draft.summary_en.trim(), draft.summary_np.trim()]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 4950);
    const tenderRecord: Tender = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 180),
      organization: draft.organization.trim().slice(0, 140),
      sector: normalizeTenderSector(draft.category),
      location: normalizeNepalLocation(draft.location),
      publishedDate: todayAd,
      closingDate: /^\d{4}-\d{2}-\d{2}$/.test(draft.deadline_ad)
        ? draft.deadline_ad
        : fallbackDeadline,
      noticeNumber: draft.notice_number?.trim().slice(0, 80) || undefined,
      estimatedBudget: draft.estimated_budget?.trim().slice(0, 80) || undefined,
      description: descCombined.length >= 20 ? descCombined : `${descCombined} Official notice.`,
      eligibility:
        draft.requirements.length > 0
          ? draft.requirements.slice(0, 20)
          : ['See official tender notice for complete eligibility requirements.'],
      noticeUrl: /^https?:\/\//.test(draft.source_url)
        ? draft.source_url.slice(0, 300)
        : 'https://bolpatra.gov.np/',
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
    const bodyText = [
      draft.summary_en.trim(),
      draft.summary_np.trim() ? `## नेपाली सारांश\n\n${draft.summary_np.trim()}` : '',
      draft.requirements.length > 0
        ? `## Key Takeaways & Checklist\n\n${draft.requirements.map((r) => `- ${r}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 29500);
    const excerptRaw = (draft.meta_description || draft.summary_en).trim().slice(0, 390);
    const postRecord: BlogPost = {
      id: liveId,
      slug,
      title: draft.title.trim().slice(0, 160),
      excerpt: excerptRaw.length >= 20 ? excerptRaw : `${excerptRaw} — JobsGhar Career Guide.`,
      category: normalizeBlogCategory(draft.category),
      coverImageUrl: storedCoverUrl,
      body: bodyText.length >= 50 ? bodyText : `${bodyText}\n\nPublished via JobsGhar Newsroom.`,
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

function makeMonogramSvgDataUrl(initials: string, bg = '#1E4E8C'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="28" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="Poppins, Inter, sans-serif" font-size="60" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;base64,${toBase64Utf8(svg)}`;
}

function makePreviewSocialCardSvg(
  badge: string,
  title: string,
  org: string,
  location: string,
  deadline: string
): string {
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 52);
  const safeOrg = org.replace(/[<>&"]/g, '').slice(0, 42);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="675" viewBox="0 0 540 675">
    <rect width="540" height="675" fill="#EAF3FC"/>
    <rect width="540" height="120" fill="#1E4E8C"/>
    <rect x="120" y="38" width="300" height="44" rx="22" fill="#F5A623"/>
    <text x="270" y="66" text-anchor="middle" fill="#1F2A37" font-family="Inter, sans-serif" font-size="16" font-weight="800">${badge}</text>
    <rect x="195" y="150" width="150" height="120" rx="20" fill="#FFFFFF" stroke="#DCEBFA" stroke-width="3"/>
    <text x="270" y="220" text-anchor="middle" fill="#1E4E8C" font-family="Poppins, sans-serif" font-size="40" font-weight="700">${safeOrg.slice(0, 2).toUpperCase()}</text>
    <text x="270" y="330" text-anchor="middle" fill="#1F2A37" font-family="Poppins, sans-serif" font-size="22" font-weight="700">${safeTitle}</text>
    <rect x="60" y="380" width="420" height="48" rx="14" fill="#FFFFFF" stroke="#DCEBFA"/>
    <text x="270" y="410" text-anchor="middle" fill="#1E4E8C" font-family="Inter, sans-serif" font-size="16" font-weight="600">${safeOrg}</text>
    <rect x="60" y="444" width="200" height="44" rx="14" fill="#FFFFFF" stroke="#DCEBFA"/>
    <text x="160" y="472" text-anchor="middle" fill="#5B6B7E" font-family="Inter, sans-serif" font-size="14" font-weight="600">${location}</text>
    <rect x="280" y="444" width="200" height="44" rx="14" fill="#FFF7E6" stroke="#F5A623"/>
    <text x="380" y="472" text-anchor="middle" fill="#8A5200" font-family="Inter, sans-serif" font-size="14" font-weight="700">Deadline: ${deadline}</text>
    <rect y="565" width="540" height="110" fill="#1E4E8C"/>
    <text x="270" y="612" text-anchor="middle" fill="#FFFFFF" font-family="Poppins, sans-serif" font-size="24" font-weight="700">JobsGhar · jobsghar.com</text>
    <text x="270" y="644" text-anchor="middle" fill="#DCEBFA" font-family="Inter, sans-serif" font-size="14">Your Career's New Home in Nepal</text>
  </svg>`;
  return `data:image/svg+xml;base64,${toBase64Utf8(svg)}`;
}

function makeBlogCoverSvgDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E4E8C"/><stop offset="100%" stop-color="#2F73BF"/></linearGradient></defs>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="820" cy="110" r="140" fill="#F5A623" opacity="0.22"/>
    <circle cx="140" cy="460" r="180" fill="#EAF3FC" opacity="0.14"/>
    <rect x="260" y="100" width="440" height="340" rx="28" fill="#FFFFFF" opacity="0.96"/>
    <rect x="310" y="150" width="180" height="22" rx="11" fill="#1E4E8C"/>
    <rect x="310" y="196" width="340" height="14" rx="7" fill="#DCEBFA"/>
    <rect x="310" y="226" width="300" height="14" rx="7" fill="#DCEBFA"/>
    <rect x="310" y="274" width="140" height="18" rx="9" fill="#F5A623"/>
    <rect x="310" y="312" width="340" height="14" rx="7" fill="#EAF3FC"/>
    <rect x="310" y="342" width="280" height="14" rx="7" fill="#EAF3FC"/>
  </svg>`;
  return `data:image/svg+xml;base64,${toBase64Utf8(svg)}`;
}

/**
 * Generates 3 deterministic, rich test drafts (1 Job, 1 Tender, 1 Blog) so clicking
 * "Trigger Test Run" twice never creates duplicates (keyed by SHA-256 dedupe_hash).
 */
export function buildSampleTestDrafts(): Array<Omit<StagingDraft, 'id' | 'created_at' | 'reviewed_at'>> {
  const today = getTodayNepalAd();
  const d1 = addDaysAd(today, 18);
  const d2 = addDaysAd(today, 25);

  return [
    {
      type: 'job',
      status: 'pending',
      confidence_score: 'green',
      confidence_notes: [
        'Official Lok Sewa / Nepal public institution notice verified (HTTP 200)',
        'Full responsibilities, qualifications, and employer profile extracted',
      ],
      source_url: 'https://psc.gov.np/',
      source_name: 'Public Service Commission / Lok Sewa Aayog',
      dedupe_hash: '',
      title: 'Section Officer (Administration & Public Management)',
      organization: 'Public Service Commission (Lok Sewa Aayog)',
      location: 'Kathmandu',
      category: 'Government',
      deadline_ad: d1,
      deadline_bs: '2083-01-15',
      job_type: 'Full-time',
      experience_level: 'Entry Level',
      salary: 'As per Nepal Government Officer Level III pay scale',
      notice_number: 'PSC-ADV-2082/83-16681',
      summary_en:
        '### Role Overview\nPublic Service Commission (Lok Sewa Aayog) invites online applications from eligible Nepali citizens for Gazetted Third-Class Section Officer positions under Nepal Administration, Foreign Affairs, and Audit services.\n\n### Key Responsibilities\n- Draft policy notes, official correspondence, and program implementation reports\n- Coordinate public service delivery across federal, provincial, and local offices\n- Supervise administrative staff, budgets, and statutory compliance',
      summary_np:
        'लोक सेवा आयोगले नेपाल प्रशासन, परराष्ट्र र लेखापरीक्षण सेवाअन्तर्गत राजपत्रांकित तृतीय श्रेणी (शाखा अधिकृत) पदका लागि खुला तथा समावेशी प्रतियोगितात्मक परीक्षाको दरखास्त आह्वान गरेको छ।',
      requirements: [
        'Bachelor degree in any discipline from a recognized university',
        'Nepali citizenship; age 21–35 years (up to 40 for female & differently-abled applicants)',
        'Written examination in English and Nepali plus IT skill test and interview',
      ],
      requirements_text:
        '### Academic & Age Eligibility\n- Minimum Bachelor degree (or equivalent) from a recognized university\n- Age between 21 and 35 years as of closing date (40 years for female candidates)\n\n### Examination Stages\n- Stage 1: Preliminary Objective Exam (GK & IQ)\n- Stage 2: Written Papers (Governance, Contemporary Issues, Service-specific)\n- Stage 3: Computer Skill Test, Group Test & Interview',
      about_company:
        'The Public Service Commission (Lok Sewa Aayog) is the constitutional body of Nepal responsible for conducting fair, merit-based civil service examinations and advising the Government of Nepal on civil service appointments.',
      how_to_apply:
        'Register and submit your online application with citizenship, transcript, and passport photo via psconline1.psc.gov.np before the regular closing date.',
      seo_title: 'Lok Sewa Section Officer Vacancy Nepal | JobsGhar',
      meta_description:
        'Apply for Lok Sewa Aayog Section Officer (Gazetted 3rd Class) in Nepal. Check eligibility, exam stages, deadline, and official portal steps.',
      slug: 'lok-sewa-section-officer-vacancy-nepal',
      keywords: ['Lok Sewa vacancy', 'Section Officer Nepal', 'PSC Nepal jobs'],
      logo_url: makeMonogramSvgDataUrl('PS', '#1E4E8C'),
      social_card_url: makePreviewSocialCardSvg(
        'HIRING IN NEPAL',
        'Section Officer (Gazetted 3rd Class)',
        'Public Service Commission (Lok Sewa)',
        'Kathmandu',
        d1
      ),
      social_caption_fb: `Hiring in Nepal: Lok Sewa Aayog has opened Section Officer (Gazetted 3rd Class) applications.\nDeadline: ${d1}\nCheck full eligibility, syllabus overview & official portal link on jobsghar.com #LokSewa #GovernmentJobsNepal #JobsGhar`,
      social_caption_tg: `Lok Sewa Aayog — Section Officer (Kathmandu)\nDeadline: ${d1}\nFull eligibility & official portal on jobsghar.com`,
    },
    {
      type: 'tender',
      status: 'pending',
      confidence_score: 'yellow',
      confidence_notes: [
        'Official Nepal e-GP / Bolpatra notice verified (HTTP 200)',
        'City "Pokhara" auto-normalized to official district "Kaski" on publish',
      ],
      source_url: 'https://bolpatra.gov.np/',
      source_name: 'Nepal e-GP / Bolpatra',
      dedupe_hash: '',
      title: 'Supply and Installation of Municipal Solar Street Lights (Ward 1–10)',
      organization: 'Pokhara Metropolitan City',
      location: 'Pokhara',
      category: 'Energy & Hydropower',
      deadline_ad: d2,
      deadline_bs: '2083-01-22',
      notice_number: 'IFB-PMC-NCB-2082/83-042',
      estimated_budget: 'NPR 18,500,000 (excl. VAT)',
      summary_en:
        '### Scope of Work\nPokhara Metropolitan City invites sealed electronic bids (National Competitive Bidding) via the PPMO e-GP portal for supplying, delivering, installing, and commissioning LED solar street lighting systems across Wards 1 to 10.\n\n### Bid Submission Notes\n- Bidding is conducted strictly electronically through bolpatra.gov.np\n- Pre-bid meeting scheduled 10 days prior to the bid closing date',
      summary_np:
        'पोखरा महानगरपालिकाले वडा नं. १ देखि १० सम्म सौर्य सडक बत्ती आपूर्ति, जडान तथा सञ्चालनका लागि PPMO e-GP (बोलपत्र) मार्फत विद्युतीय बोलपत्र आह्वान गरेको छ।',
      requirements: [
        'Valid firm/company registration, PAN/VAT registration, and latest tax clearance',
        'Minimum 2 years experience in municipal solar or electrical installation works',
        'Bid security deposit as specified in the official e-GP bidding document',
      ],
      how_to_apply:
        'Download the complete bidding document and submit sealed electronic bids exclusively on https://bolpatra.gov.np/ before the closing time.',
      seo_title: 'Pokhara Solar Street Light Tender (e-GP) | JobsGhar',
      meta_description:
        'Pokhara Metropolitan City NCB tender for solar street lights (Kaski). Review IFB number, eligibility, closing date, and official Bolpatra link.',
      slug: 'pokhara-solar-street-lights-egp-tender',
      keywords: ['Pokhara tender', 'Bolpatra e-GP Nepal', 'solar street light tender'],
      logo_url: makeMonogramSvgDataUrl('PM', '#2F73BF'),
      social_card_url: makePreviewSocialCardSvg(
        'GOVERNMENT / NGO TENDER',
        'Municipal Solar Street Lights (Ward 1–10)',
        'Pokhara Metropolitan City',
        'Kaski (Pokhara)',
        d2
      ),
      social_caption_fb: `Tender Notice: Pokhara Metropolitan City — Supply & Installation of Solar Street Lights (Kaski).\nClosing Date: ${d2}\nReview eligibility & official Bolpatra notice link on jobsghar.com #NepalTenders #Bolpatra #JobsGhar`,
      social_caption_tg: `Tender: Solar Street Lights — Pokhara Metropolitan City (Kaski)\nClosing: ${d2}\nOfficial e-GP notice via jobsghar.com`,
    },
    {
      type: 'blog',
      status: 'pending',
      confidence_score: 'green',
      confidence_notes: [
        'Original Nepal career guide drafted from topic-gap discovery',
        '16:9 cover image attached — will be saved to /img/{id} automatically on publish',
      ],
      source_url: 'https://jobsghar.com/resume-builder',
      source_name: 'JobsGhar Editorial Scout',
      dedupe_hash: '',
      title: 'ATS-Friendly CV Writing in Nepal: How Banks & INGOs Screen Resumes',
      organization: 'JobsGhar Editorial',
      location: 'Nepal',
      category: 'CV & Cover Letter',
      deadline_ad: '',
      summary_en:
        '### Why Many Strong Applicants Get Filtered Out Early\nMajor commercial banks, development banks, and INGOs in Nepal receive hundreds of applications per vacancy. Before a human recruiter reads your CV, applicant tracking systems (ATS) and rapid keyword screening look for clear job titles, measurable experience, and clean single-column formatting.\n\n### Practical Formatting Rules for Nepal Job Seekers\n- Use a single-column layout with real selectable text (never upload a screenshot or scanned image of your CV)\n- Match truthful keywords from the vacancy notice (such as Tally, VAT/TDS, KYC/AML, MEAL, or React) in your Skills and Experience bullets\n- Keep your CV to 1–2 A4 pages with clear dates, employer names, and district/location\n\n### Free Tools on JobsGhar\nYou can pick an ATS-friendly template at `/resume-builder` and check your CV keywords against any open vacancy before applying.',
      summary_np:
        'नेपालका वाणिज्य बैंक, एनजीओ/आइएनजीओ तथा ठूला कम्पनीहरूले आवेदन छनोट गर्दा प्रयोग गर्ने ATS प्रणालीका लागि उपयुक्त, सफा र प्रभावकारी बायोडाटा (CV) कसरी तयार गर्ने भन्ने व्यावहारिक गाइड।',
      requirements: [
        'Choose a single-column ATS-friendly template with selectable PDF text',
        'Mirror accurate job-title and skill keywords from the vacancy notice',
        'Highlight quantified achievements and exact years of experience',
        'Always verify spelling, phone number, and email before exporting',
      ],
      how_to_apply: 'Build an ATS-friendly CV for free at https://jobsghar.com/resume-builder',
      seo_title: 'ATS-Friendly CV Writing Guide for Nepal | JobsGhar',
      meta_description:
        'Learn how Nepali banks and INGOs screen CVs with ATS. Practical formatting checklist, keyword tips, and free ATS templates on JobsGhar.',
      slug: 'ats-friendly-cv-writing-guide-nepal',
      keywords: ['ATS CV Nepal', 'banking CV format Nepal', 'free resume builder Nepal'],
      cover_image_url: makeBlogCoverSvgDataUrl(),
      social_card_url: makePreviewSocialCardSvg(
        'CAREER GUIDE · NEPAL',
        'ATS-Friendly CV Writing in Nepal',
        'JobsGhar Editorial',
        'Nepal',
        'Free Guide'
      ),
      social_caption_fb:
        'New Guide on JobsGhar: How Nepali banks and INGOs screen resumes with ATS — and how to format a clean CV that gets shortlisted. Read free at jobsghar.com/blog #CVTipsNepal #JobsInNepal #JobsGhar',
      social_caption_tg:
        'Career Guide: ATS-Friendly CV Writing in Nepal (Banks & INGOs) — read on jobsghar.com/blog',
    },
  ];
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

