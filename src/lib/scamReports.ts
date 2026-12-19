export const SCAM_REPORT_REASONS = [
  'asked_money',
  'advance_fee',
  'fake_company',
  'foreign_job_fee',
  'wrong_details',
  'other',
] as const;

export type ScamReportReason = (typeof SCAM_REPORT_REASONS)[number];
export type ScamReportSection = 'jobs' | 'kaam';
export type ScamReportStatus = 'new' | 'checked' | 'action_taken';

export interface ScamReportInput {
  jobId?: string;
  jobTitle: string;
  company: string;
  section: ScamReportSection;
  reason: ScamReportReason | string;
  details?: string;
  reporterPhone?: string;
  honeypot?: string;
}

export interface ScamReportRecord {
  id: string;
  jobId?: string;
  jobTitle: string;
  company: string;
  section: ScamReportSection;
  reason: ScamReportReason;
  details?: string;
  reporterPhone?: string;
  status: ScamReportStatus;
  createdAt: string;
}

export type ScamRiskLevel = 'low' | 'medium' | 'high';

export const SCAM_CHECKER_ITEM_IDS = [
  'asked_pay_before_start',
  'advance_reg_training_visa_fee',
  'whatsapp_telegram_only',
  'no_address_or_pan',
  'salary_too_high',
  'asked_id_bank_otp',
  'foreign_job_unlicensed',
  'pressure_today',
] as const;

export type ScamCheckerItemId = (typeof SCAM_CHECKER_ITEM_IDS)[number];

export function evaluateScamRisk(checkedCount: number): ScamRiskLevel {
  const safeCount = Number.isFinite(checkedCount) ? Math.max(0, Math.floor(checkedCount)) : 0;
  if (safeCount === 0) return 'low';
  if (safeCount === 1) return 'medium';
  return 'high';
}

export type ScamReportValidationResult =
  | {
      ok: true;
      payload: {
        jobId?: string;
        jobTitle: string;
        company: string;
        section: ScamReportSection;
        reason: ScamReportReason;
        details?: string;
        reporterPhone?: string;
      };
    }
  | {
      ok: false;
      errorKey:
        | 'invalid_reason'
        | 'missing_title'
        | 'title_too_long'
        | 'company_too_long'
        | 'job_id_too_long'
        | 'details_too_long'
        | 'phone_too_long'
        | 'invalid_section';
    };

const VALID_REASON_SET = new Set<string>(SCAM_REPORT_REASONS);

export function isValidScamReportReason(reason: unknown): reason is ScamReportReason {
  return typeof reason === 'string' && VALID_REASON_SET.has(reason);
}

export function validateScamReportInput(input: ScamReportInput): ScamReportValidationResult {
  if (input.section !== 'jobs' && input.section !== 'kaam') {
    return { ok: false, errorKey: 'invalid_section' };
  }
  if (!isValidScamReportReason(input.reason)) {
    return { ok: false, errorKey: 'invalid_reason' };
  }

  const jobTitle = (input.jobTitle || '').trim();
  if (!jobTitle) {
    return { ok: false, errorKey: 'missing_title' };
  }
  if (jobTitle.length > 200) {
    return { ok: false, errorKey: 'title_too_long' };
  }

  const company = (input.company || '').trim();
  if (company.length > 200) {
    return { ok: false, errorKey: 'company_too_long' };
  }

  const jobId = (input.jobId || '').trim();
  if (jobId.length > 128) {
    return { ok: false, errorKey: 'job_id_too_long' };
  }

  const details = (input.details || '').trim();
  if (details.length > 500) {
    return { ok: false, errorKey: 'details_too_long' };
  }

  const reporterPhone = (input.reporterPhone || '').trim();
  if (reporterPhone.length > 20) {
    return { ok: false, errorKey: 'phone_too_long' };
  }

  return {
    ok: true,
    payload: {
      ...(jobId ? { jobId } : {}),
      jobTitle,
      company,
      section: input.section,
      reason: input.reason,
      ...(details ? { details } : {}),
      ...(reporterPhone ? { reporterPhone } : {}),
    },
  };
}

const COOLDOWN_STORAGE_KEY = 'jobsghar_scam_report_timestamps_v1';
const MAX_REPORTS_PER_HOUR = 3;
const ONE_HOUR_MS = 60 * 60 * 1000;

function readRecentReportTimestamps(nowMs: number): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is number => typeof t === 'number' && Number.isFinite(t))
      .filter((t) => nowMs - t < ONE_HOUR_MS && t <= nowMs + 60_000);
  } catch {
    return [];
  }
}

function recordReportTimestamp(nowMs: number): void {
  if (typeof window === 'undefined') return;
  try {
    const recent = readRecentReportTimestamps(nowMs);
    recent.push(nowMs);
    window.localStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function mapScamReportError(err: unknown, lang: 'en' | 'ne'): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  if (code.includes('permission-denied')) {
    return lang === 'ne'
      ? 'रिपोर्ट पठाउन अनुमति मिलेन (Firestore नियमहरू अझै प्रकाशित नभएको हुन सक्छ)। कृपया पछि फेरि प्रयास गर्नुहोस्।'
      : 'रिपोर्ट पठाउन अनुमति मिलेन — Could not submit right now (Firestore rules may not be published yet).';
  }

  if (code.includes('unavailable') || code.includes('network')) {
    return lang === 'ne'
      ? 'इन्टरनेट जडान जाँच गरी फेरि प्रयास गर्नुहोस्।'
      : 'इन्टरनेट समस्या भयो — Network error. Please check your connection and try again.';
  }

  return lang === 'ne'
    ? 'रिपोर्ट पठाउन सकिएन। कृपया केही बेरपछि फेरि प्रयास गर्नुहोस्।'
    : 'रिपोर्ट पठाउन सकिएन — Could not submit your report right now. Please try again.';
}

function getValidationErrorMessage(
  errorKey: Extract<ScamReportValidationResult, { ok: false }>['errorKey'],
  lang: 'en' | 'ne'
): string {
  if (errorKey === 'invalid_reason') {
    return lang === 'ne'
      ? 'कृपया रिपोर्टको कारण छान्नुहोस्।'
      : 'कृपया कारण छान्नुहोस् — Please choose a reason for your report.';
  }
  if (errorKey === 'details_too_long') {
    return lang === 'ne'
      ? 'विवरण ५०० अक्षरभन्दा कम राख्नुहोस्।'
      : 'विवरण ५०० अक्षरभित्र राख्नुहोस् — Details must be 500 characters or fewer.';
  }
  if (errorKey === 'phone_too_long') {
    return lang === 'ne'
      ? 'फोन नम्बर २० अक्षरभन्दा कम राख्नुहोस्।'
      : 'फोन नम्बर छोटो राख्नुहोस् — Phone number must be 20 characters or fewer.';
  }
  return lang === 'ne'
    ? 'कृपया विवरण जाँच गरी फेरि प्रयास गर्नुहोस्।'
    : 'कृपया विवरण जाँच गर्नुहोस् — Please check the form fields and try again.';
}

export type SubmitScamReportResult =
  | { ok: true; silentlyIgnored?: boolean }
  | { ok: false; error: string };

export async function submitScamReport(
  input: ScamReportInput,
  lang: 'en' | 'ne' = 'ne'
): Promise<SubmitScamReportResult> {
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: true, silentlyIgnored: true };
  }

  const validated = validateScamReportInput(input);
  if (!validated.ok) {
    return { ok: false, error: getValidationErrorMessage(validated.errorKey, lang) };
  }

  const nowMs = Date.now();
  const recent = readRecentReportTimestamps(nowMs);
  if (recent.length >= MAX_REPORTS_PER_HOUR) {
    return {
      ok: false,
      error:
        lang === 'ne'
          ? 'तपाईंले एक घण्टामा धेरै रिपोर्ट पठाउनुभयो। कृपया केही बेरपछि प्रयास गर्नुहोस्।'
          : 'धेरै रिपोर्ट पठाइयो — You have reached the limit of 3 reports per hour. Please try again later.',
    };
  }

  try {
    const [{ addDoc, collection, serverTimestamp }, { db }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);

    await addDoc(collection(db, 'scamReports'), {
      ...validated.payload,
      status: 'new',
      createdAt: serverTimestamp(),
    });

    recordReportTimestamp(nowMs);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mapScamReportError(err, lang) };
  }
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

export async function fetchScamReportsAdmin(): Promise<ScamReportRecord[]> {
  const [{ collection, getDocs, orderBy, query }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('./firebase'),
  ]);

  const snap = await getDocs(
    query(collection(db, 'scamReports'), orderBy('createdAt', 'desc'))
  );

  return snap.docs.map((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    const rawStatus = d.status;
    const status: ScamReportStatus =
      rawStatus === 'checked' || rawStatus === 'action_taken' ? rawStatus : 'new';
    const rawReason = d.reason;
    const reason: ScamReportReason = isValidScamReportReason(rawReason) ? rawReason : 'other';
    const section: ScamReportSection = d.section === 'kaam' ? 'kaam' : 'jobs';

    return {
      id: docSnap.id,
      jobId: typeof d.jobId === 'string' ? d.jobId : undefined,
      jobTitle: typeof d.jobTitle === 'string' ? d.jobTitle : '',
      company: typeof d.company === 'string' ? d.company : '',
      section,
      reason,
      details: typeof d.details === 'string' ? d.details : undefined,
      reporterPhone: typeof d.reporterPhone === 'string' ? d.reporterPhone : undefined,
      status,
      createdAt: toIsoString(d.createdAt),
    };
  });
}

export async function updateScamReportStatusAdmin(
  reportId: string,
  status: ScamReportStatus
): Promise<void> {
  const [{ doc, updateDoc }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('./firebase'),
  ]);
  await updateDoc(doc(db, 'scamReports', reportId), { status });
}

export async function deleteScamReportAdmin(reportId: string): Promise<void> {
  const [{ deleteDoc, doc }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('./firebase'),
  ]);
  await deleteDoc(doc(db, 'scamReports', reportId));
}
