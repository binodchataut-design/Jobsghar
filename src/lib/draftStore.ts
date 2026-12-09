import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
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
  type Job,
  type JobCategory,
  type Tender,
  type TenderSector,
} from '../types/portal';
import { addDaysAd, getTodayNepalAd } from './bsDate';
import { createJobAdmin, createPostAdmin, createTenderAdmin, db } from './firebase';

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
  // Fallback deterministic 64-char hex if crypto.subtle unavailable
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part = ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  return part.repeat(4).slice(0, 64);
}

function mapDraftDoc(id: string, raw: Record<string, unknown>): StagingDraft {
  return {
    id,
    type: (raw.type === 'tender' || raw.type === 'blog' ? raw.type : 'job') as DraftContentType,
    status: (raw.status === 'approved' || raw.status === 'rejected'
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
    dedupe_hash: String(raw.dedupe_hash || ''),
    title: String(raw.title || ''),
    organization: String(raw.organization || ''),
    location: String(raw.location || 'Kathmandu'),
    category: String(raw.category || 'Other'),
    deadline_ad: String(raw.deadline_ad || ''),
    deadline_bs: raw.deadline_bs ? String(raw.deadline_bs) : undefined,
    summary_en: String(raw.summary_en || ''),
    summary_np: String(raw.summary_np || ''),
    requirements: Array.isArray(raw.requirements) ? raw.requirements.map(String) : [],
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

export async function createDraftAdmin(
  input: Omit<StagingDraft, 'id' | 'created_at' | 'reviewed_at'> & { id?: string }
): Promise<StagingDraft> {
  const id = input.id || `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const dedupeHash =
    input.dedupe_hash && /^[a-f0-9]{64}$/.test(input.dedupe_hash)
      ? input.dedupe_hash
      : await computeDedupeHashBrowser(input.title, input.organization, input.deadline_ad || '');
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
    summary_en: input.summary_en.trim().slice(0, 12000),
    summary_np: (input.summary_np || '').trim().slice(0, 4000),
    requirements: (input.requirements || []).filter(Boolean).slice(0, 30),
    how_to_apply: (input.how_to_apply || '').trim().slice(0, 3000),
    seo_title: (input.seo_title || input.title).trim().slice(0, 80),
    meta_description: (input.meta_description || input.summary_en).trim().slice(0, 200),
    slug,
    keywords: (input.keywords || []).filter(Boolean).slice(0, 20),
    social_caption_fb: (input.social_caption_fb || '').slice(0, 2500),
    social_caption_tg: (input.social_caption_tg || '').slice(0, 2500),
    created_at: serverTimestamp(),
  };

  if (input.deadline_bs) payload.deadline_bs = input.deadline_bs.slice(0, 40);
  if (input.logo_url) payload.logo_url = input.logo_url;
  if (input.cover_image_url) payload.cover_image_url = input.cover_image_url;
  if (input.social_card_url) payload.social_card_url = input.social_card_url;

  await setDoc(doc(db, 'drafts', id), payload);
  return {
    ...input,
    id,
    status: 'pending',
    dedupe_hash: dedupeHash,
    slug,
    created_at: new Date().toISOString(),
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
    summary_en: draft.summary_en.trim().slice(0, 12000),
    summary_np: draft.summary_np.trim().slice(0, 4000),
    requirements: draft.requirements.filter(Boolean).slice(0, 30),
    how_to_apply: draft.how_to_apply.trim().slice(0, 3000),
    seo_title: draft.seo_title.trim().slice(0, 80),
    meta_description: draft.meta_description.trim().slice(0, 200),
    slug: slugifyText(draft.slug || draft.title),
    keywords: draft.keywords.filter(Boolean).slice(0, 20),
    social_caption_fb: draft.social_caption_fb.slice(0, 2500),
    social_caption_tg: draft.social_caption_tg.slice(0, 2500),
  };
  if (draft.deadline_bs) payload.deadline_bs = draft.deadline_bs.slice(0, 40);
  if (draft.logo_url !== undefined) payload.logo_url = draft.logo_url;
  if (draft.cover_image_url !== undefined) payload.cover_image_url = draft.cover_image_url;
  if (draft.social_card_url !== undefined) payload.social_card_url = draft.social_card_url;
  await updateDoc(doc(db, 'drafts', draft.id), payload);
}

function normalizeDistrict(loc: string): string {
  const lower = loc.trim().toLowerCase();
  const match = NEPAL_DISTRICTS.find((d) => d.toLowerCase() === lower || lower.includes(d.toLowerCase()));
  return match || 'Kathmandu';
}

function normalizeJobCategory(cat: string): JobCategory {
  const lower = cat.trim().toLowerCase();
  const match = JOB_CATEGORIES.find((c) => c.toLowerCase() === lower);
  return match || 'Other';
}

function normalizeTenderSector(sec: string): TenderSector {
  const lower = sec.trim().toLowerCase();
  const match = TENDER_SECTORS.find((s) => s.toLowerCase() === lower);
  return match || 'Consulting & Services';
}

function normalizeBlogCategory(cat: string): BlogCategory {
  const lower = cat.trim().toLowerCase();
  const match = BLOG_CATEGORIES.find((c) => c.toLowerCase() === lower);
  return match || 'Career Advice';
}

/**
 * Approves a StagingDraft, publishes it into the live jobs / tenders / posts collection
 * using JobsGhar's validated admin write helpers, and marks the draft approved.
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
      draft.logo_url && /^https:\/\//.test(draft.logo_url) ? draft.logo_url : undefined;
    const jobRecord: Job = {
      id: liveId,
      slug,
      title: draft.title.trim(),
      company: draft.organization.trim(),
      logoUrl: safeLogo,
      category: normalizeJobCategory(draft.category),
      location: normalizeDistrict(draft.location),
      jobType: 'Full-time',
      experienceLevel: 'Mid Level',
      description: [draft.summary_en.trim(), draft.summary_np.trim()].filter(Boolean).join('\n\n'),
      requirementsText: draft.requirements.map((r) => `- ${r}`).join('\n'),
      howToApply:
        draft.how_to_apply.trim() ||
        `Apply via original notice (${draft.source_name}): ${draft.source_url}`,
      applyUrl: /^https?:\/\//.test(draft.source_url) ? draft.source_url : undefined,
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
    const tenderRecord: Tender = {
      id: liveId,
      slug,
      title: draft.title.trim(),
      organization: draft.organization.trim(),
      sector: normalizeTenderSector(draft.category),
      location: normalizeDistrict(draft.location),
      publishedDate: todayAd,
      closingDate: /^\d{4}-\d{2}-\d{2}$/.test(draft.deadline_ad)
        ? draft.deadline_ad
        : fallbackDeadline,
      description: [draft.summary_en.trim(), draft.summary_np.trim()].filter(Boolean).join('\n\n'),
      eligibility:
        draft.requirements.length > 0
          ? draft.requirements
          : ['See official tender notice for full eligibility requirements.'],
      noticeUrl: /^https?:\/\//.test(draft.source_url) ? draft.source_url : 'https://bolpatra.gov.np',
      status: 'published',
      featured: false,
      authorId: user.uid,
    };
    await createTenderAdmin(tenderRecord, user);
    livePath = `/tenders/${slug}`;
  } else {
    const safeCover =
      draft.cover_image_url && /^https:\/\//.test(draft.cover_image_url)
        ? draft.cover_image_url
        : undefined;
    const bodyText = [
      draft.summary_en.trim(),
      draft.summary_np.trim() ? `## नेपाली सारांश\n\n${draft.summary_np.trim()}` : '',
      draft.requirements.length > 0
        ? `## Key Highlights\n\n${draft.requirements.map((r) => `- ${r}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const postRecord: BlogPost = {
      id: liveId,
      slug,
      title: draft.title.trim(),
      excerpt: (draft.meta_description || draft.summary_en).trim().slice(0, 380),
      category: normalizeBlogCategory(draft.category),
      coverImageUrl: safeCover,
      body: bodyText.length >= 50 ? bodyText : `${bodyText}\n\nPublished via JobsGhar Newsroom.`,
      status: 'published',
      publishedAt: todayAd,
      authorName: 'JobsGhar Editorial',
      authorId: user.uid,
    };
    await createPostAdmin(postRecord, user);
    livePath = `/blog/${slug}`;
  }

  // Persist any inline edits and mark the staging draft approved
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
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function makePreviewSocialCardSvg(badge: string, title: string, org: string, location: string, deadline: string): string {
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 56);
  const safeOrg = org.replace(/[<>&"]/g, '').slice(0, 42);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="675" viewBox="0 0 540 675">
    <rect width="540" height="675" fill="#EAF3FC"/>
    <rect width="540" height="120" fill="#1E4E8C"/>
    <rect x="130" y="38" width="280" height="44" rx="22" fill="#F5A623"/>
    <text x="270" y="66" text-anchor="middle" fill="#1F2A37" font-family="Inter, sans-serif" font-size="16" font-weight="800">${badge}</text>
    <rect x="195" y="150" width="150" height="120" rx="20" fill="#FFFFFF" stroke="#DCEBFA" stroke-width="3"/>
    <text x="270" y="220" text-anchor="middle" fill="#1E4E8C" font-family="Poppins, sans-serif" font-size="40" font-weight="700">${safeOrg.slice(0, 2).toUpperCase()}</text>
    <text x="270" y="330" text-anchor="middle" fill="#1F2A37" font-family="Poppins, sans-serif" font-size="24" font-weight="700">${safeTitle}</text>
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
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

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
        'Official Nepal bank career portal verified (HTTP 200)',
        'No logo file on notice page — generated monogram fallback',
      ],
      source_url: 'https://www.nrb.org.np/category/career/',
      source_name: 'Nepal Rastra Bank',
      dedupe_hash: '',
      title: 'Assistant Director (Economics & Banking Supervision)',
      organization: 'Nepal Rastra Bank',
      location: 'Kathmandu',
      category: 'Banking & Finance',
      deadline_ad: d1,
      deadline_bs: '2083-01-15',
      summary_en:
        'Nepal Rastra Bank invites applications from qualified Nepali citizens for the Officer-level Assistant Director role supporting monetary research, financial regulation, and bank supervision in Kathmandu.',
      summary_np:
        'नेपाल राष्ट्र बैंकले काठमाडौंस्थित केन्द्रीय कार्यालयका लागि सहायक निर्देशक (अर्थशास्त्र तथा बैंकिङ सुपरिवेक्षण) पदमा योग्य नेपाली नागरिकबाट दरखास्त आह्वान गरेको छ।',
      requirements: [
        'Master degree in Economics, Management, or Finance from a recognized university',
        'Age between 21 and 35 years (up to 40 for female candidates)',
        'Strong analytical writing skills in English and Nepali',
      ],
      how_to_apply:
        'Submit your online application through the official Nepal Rastra Bank recruitment portal before the closing date.',
      seo_title: 'Nepal Rastra Bank Assistant Director Vacancy | JobsGhar',
      meta_description:
        'Apply for Assistant Director at Nepal Rastra Bank in Kathmandu. Check eligibility, deadline, and official application steps on JobsGhar.',
      slug: `nrb-assistant-director-kathmandu-${Date.now().toString(36)}`,
      keywords: ['Nepal Rastra Bank vacancy', 'banking jobs Nepal', 'Kathmandu officer job'],
      logo_url: makeMonogramSvgDataUrl('NR', '#1E4E8C'),
      social_card_url: makePreviewSocialCardSvg(
        'HIRING IN NEPAL',
        'Assistant Director (Banking Supervision)',
        'Nepal Rastra Bank',
        'Kathmandu',
        d1
      ),
      social_caption_fb: `Hiring in Nepal: Nepal Rastra Bank is looking for an Assistant Director in Kathmandu.\nDeadline: ${d1}\nView eligibility & apply at the official source via jobsghar.com #JobsInNepal #BankingJobsNepal #JobsGhar`,
      social_caption_tg: `Nepal Rastra Bank — Assistant Director (Kathmandu)\nDeadline: ${d1}\nDetails & official apply link on jobsghar.com`,
    },
    {
      type: 'tender',
      status: 'pending',
      confidence_score: 'yellow',
      confidence_notes: [
        'Official PPMO / Bolpatra notice verified (HTTP 200)',
        'Deadline converted from Nepali BS date — double-check closing date before approval',
      ],
      source_url: 'https://bolpatra.gov.np/egp/',
      source_name: 'PPMO / Bolpatra',
      dedupe_hash: '',
      title: 'Supply and Installation of Solar Street Lights (Ward 1–10)',
      organization: 'Pokhara Metropolitan City',
      location: 'Kaski',
      category: 'Energy & Hydropower',
      deadline_ad: d2,
      deadline_bs: '2083-01-22',
      summary_en:
        'Pokhara Metropolitan City invites sealed electronic bids (NCB) through the PPMO e-GP portal for supplying and installing municipal solar street lighting systems across Wards 1 to 10.',
      summary_np:
        'पोखरा महानगरपालिकाले वडा नं. १ देखि १० सम्म सौर्य सडक बत्ती आपूर्ति तथा जडानका लागि बोलपत्र (e-GP) आह्वान गरेको छ।',
      requirements: [
        'Valid firm registration, PAN/VAT, and latest tax clearance certificate',
        'Minimum 2 years experience in municipal solar or electrical installations',
        'Electronic bid submission exclusively via bolpatra.gov.np',
      ],
      how_to_apply:
        'Download bidding documents and submit sealed e-bids on the PPMO e-GP portal (bolpatra.gov.np).',
      seo_title: 'Pokhara Solar Street Light Tender (e-GP) | JobsGhar',
      meta_description:
        'Pokhara Metropolitan City NCB tender for solar street lights in Kaski. Review eligibility, closing date, and official Bolpatra notice link.',
      slug: `pokhara-solar-street-lights-tender-${Date.now().toString(36)}`,
      keywords: ['Pokhara tender', 'Bolpatra e-GP Nepal', 'solar street light tender'],
      logo_url: makeMonogramSvgDataUrl('PM', '#2F73BF'),
      social_card_url: makePreviewSocialCardSvg(
        'GOVERNMENT / NGO TENDER',
        'Supply & Installation of Solar Street Lights',
        'Pokhara Metropolitan City',
        'Kaski',
        d2
      ),
      social_caption_fb: `Tender Notice: Pokhara Metropolitan City — Supply & Installation of Solar Street Lights (Kaski).\nClosing Date: ${d2}\nFull eligibility & official Bolpatra link at jobsghar.com #NepalTenders #Bolpatra #JobsGhar`,
      social_caption_tg: `Tender: Solar Street Lights — Pokhara Metropolitan City (Kaski)\nClosing: ${d2}\nOfficial e-GP notice via jobsghar.com`,
    },
    {
      type: 'blog',
      status: 'pending',
      confidence_score: 'green',
      confidence_notes: [
        'Original editorial career guide drafted by Writer/SEO agent',
        'Attach a custom 16:9 cover image or keep generated cover before publishing',
      ],
      source_url: 'https://jobsghar.com/resume-builder',
      source_name: 'JobsGhar Editorial Scout',
      dedupe_hash: '',
      title: 'How to Prepare a Clean Lok Sewa Bio-Data & CV in Nepal',
      organization: 'JobsGhar Editorial',
      location: 'Nationwide',
      category: 'CV & Cover Letter',
      deadline_ad: '',
      summary_en:
        'A practical step-by-step guide to formatting your Nepali bio-data and Lok Sewa CV cleanly: what details public service forms expect, passport photo sizing, and common mistakes to avoid when submitting online.',
      summary_np:
        'लोकसेवा तथा सरकारी जागिरका लागि सफा र व्यवस्थित बायोडाटा (CV) कसरी तयार गर्ने भन्ने व्यावहारिक गाइड।',
      requirements: [
        'Include citizenship details, permanent/temporary address, and academic division accurately',
        'Keep formatting plain black-and-white with a 3.5cm × 4.5cm passport photo box',
        'Always cross-check instructions printed in the official vacancy notice',
      ],
      how_to_apply: 'Try the free Lok Sewa templates directly at /resume-builder.',
      seo_title: 'Lok Sewa CV & Nepali Bio-Data Guide | JobsGhar',
      meta_description:
        'Learn how to format a clean Lok Sewa CV and Nepali bio-data in Nepal. Checklist of required details, photo size, and free templates.',
      slug: `lok-sewa-biodata-cv-guide-nepal-${Date.now().toString(36)}`,
      keywords: ['Lok Sewa CV format Nepal', 'Nepali bio-data format', 'CV tips Nepal'],
      cover_image_url: makePreviewSocialCardSvg(
        'CAREER GUIDE',
        'Lok Sewa Bio-Data & CV Guide',
        'JobsGhar Editorial',
        'Nepal',
        'Guide'
      ),
      social_caption_fb:
        'New Guide on JobsGhar: How to prepare a clean Lok Sewa bio-data & CV in Nepal without formatting headaches. Read free at jobsghar.com/blog #LokSewa #CareerNepal #JobsGhar',
      social_caption_tg:
        'Career Guide: How to Prepare a Clean Lok Sewa Bio-Data & CV in Nepal — read on jobsghar.com/blog',
    },
  ];
}
