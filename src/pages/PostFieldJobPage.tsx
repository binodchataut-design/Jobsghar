import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { ExperienceLevel, JobType } from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import { addDaysAd, adToBs, daysBetweenAd, fromNepaliDigits } from '../lib/bsDate';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { sanitizeContactPhone } from '../lib/phone';
import { trackPostJobSubmitted } from '../lib/analytics';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { Link } from '../lib/router';
import { PageHeader } from '../components/PageHeader';
import { AnimatedCheckBadge, SlideInBlock } from '../components/MotionPrimitives';
import { FacebookIcon, ViberIcon, WhatsAppIcon } from '../components/jobDetail/JobDetailHeader';

const FIELD_DRAFT_KEY = 'jobsghar_field_job_draft_v1';
const SUBMISSION_HISTORY_KEY = 'jobsghar_public_job_submissions_v1';
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS_PER_HOUR = 3;
const MIN_FILL_MS = 5000;

type WorkTypeKey =
  | 'driver'
  | 'helper'
  | 'electrician'
  | 'plumber'
  | 'cook'
  | 'securityGuard'
  | 'deliveryRider'
  | 'mason'
  | 'carpenter'
  | 'welder'
  | 'cleaner'
  | 'other';

type PayUnitKey = 'daily' | 'monthly' | 'perJob';
type ShiftKey = 'day' | 'night' | 'fullTime' | 'partTime';
type BenefitKey = 'food' | 'accommodation' | 'transport' | 'overtime' | 'insurance';
type ExperienceKey = 'notNeeded' | 'oneYear' | 'threeYears';

const WORK_TYPE_KEYS: WorkTypeKey[] = [
  'driver',
  'helper',
  'electrician',
  'plumber',
  'cook',
  'securityGuard',
  'deliveryRider',
  'mason',
  'carpenter',
  'welder',
  'cleaner',
  'other',
];

const PAY_UNIT_KEYS: PayUnitKey[] = ['daily', 'monthly', 'perJob'];
const SHIFT_KEYS: ShiftKey[] = ['day', 'night', 'fullTime', 'partTime'];
const BENEFIT_KEYS: BenefitKey[] = [
  'food',
  'accommodation',
  'transport',
  'overtime',
  'insurance',
];
const EXPERIENCE_KEYS: ExperienceKey[] = ['notNeeded', 'oneYear', 'threeYears'];

type FieldErrorKey =
  | 'workType'
  | 'otherWorkType'
  | 'workersCount'
  | 'district'
  | 'area'
  | 'payAmount'
  | 'startDate'
  | 'businessName'
  | 'contactPerson'
  | 'phone'
  | 'pan'
  | 'note'
  | 'mathAnswer';

const FIELD_ELEMENT_IDS: Record<FieldErrorKey, string> = {
  workType: 'field-work-type',
  otherWorkType: 'field-other-work-type',
  workersCount: 'field-workers-count',
  district: 'field-district',
  area: 'field-area',
  payAmount: 'field-pay-amount',
  startDate: 'field-start-date',
  businessName: 'field-business-name',
  contactPerson: 'field-contact-person',
  phone: 'field-phone',
  pan: 'field-pan',
  note: 'field-note',
  mathAnswer: 'field-math-answer',
};

interface MathChallenge {
  a: number;
  b: number;
}

interface FieldDraft {
  workType: WorkTypeKey | '';
  otherWorkType: string;
  workersCount: number;
  district: string;
  area: string;
  payUnit: PayUnitKey;
  payAmount: string;
  payNegotiable: boolean;
  shift: ShiftKey;
  benefits: BenefitKey[];
  experience: ExperienceKey;
  startUrgent: boolean;
  startDate: string;
  businessName: string;
  contactPerson: string;
  phone: string;
  sameWhatsappViber: boolean;
  note: string;
}

function makeMathChallenge(): MathChallenge {
  const a = 2 + Math.floor(Math.random() * 8);
  const b = 2 + Math.floor(Math.random() * 8);
  return { a, b };
}

function getRecentSubmissions(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SUBMISSION_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - ONE_HOUR_MS;
    return parsed.filter((ts): ts is number => typeof ts === 'number' && ts > cutoff);
  } catch {
    return [];
  }
}

function recordSubmissionTimestamp(): number[] {
  if (typeof window === 'undefined') return [];
  const next = [...getRecentSubmissions(), Date.now()];
  try {
    window.localStorage.setItem(SUBMISSION_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore localStorage write errors
  }
  return next;
}

function normalizeNepalMobile(raw: string): { valid: boolean; formatted: string } {
  const ascii = fromNepaliDigits(raw.trim());
  const compact = ascii.replace(/[\s\-()]/g, '');
  const match = /^(?:\+?977)?(9[78]\d{8})$/.exec(compact);
  if (!match) {
    return { valid: false, formatted: '' };
  }
  const tenDigits = match[1];
  return {
    valid: true,
    formatted: compact.startsWith('+977') || compact.startsWith('977') ? `+977 ${tenDigits}` : tenDigits,
  };
}

function normalizePanDigits(raw: string): string {
  return fromNepaliDigits(raw).replace(/\D/g, '').slice(0, 9);
}

function mapShiftToJobType(shift: ShiftKey): JobType {
  if (shift === 'partTime') return 'Part-time';
  return 'Full-time';
}

function mapExperienceLevel(exp: ExperienceKey): ExperienceLevel {
  if (exp === 'oneYear') return 'Mid Level';
  if (exp === 'threeYears') return 'Senior Level';
  return 'Entry Level';
}

function BilingualLabel({
  ne,
  en,
  required,
  htmlFor,
}: {
  ne: string;
  en: string;
  required?: boolean;
  htmlFor?: string;
}) {
  const content = (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-[15px] font-semibold text-[#1F2A37] leading-[1.45] tracking-normal">
        {ne}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </span>
      <span className="text-xs font-medium text-[#5B6B7E]">{en}</span>
    </span>
  );

  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className="block cursor-pointer">
        {content}
      </label>
    );
  }
  return <div>{content}</div>;
}

export function PostFieldJobPage({ todayAd }: { todayAd: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].postFieldJob;

  const formLoadedAtRef = useRef<number>(Date.now());
  const draftHydratedRef = useRef(false);

  const [workType, setWorkType] = useState<WorkTypeKey | ''>('');
  const [otherWorkType, setOtherWorkType] = useState('');
  const [workersCount, setWorkersCount] = useState<number>(1);
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [payUnit, setPayUnit] = useState<PayUnitKey>('monthly');
  const [payAmount, setPayAmount] = useState('');
  const [payNegotiable, setPayNegotiable] = useState(false);
  const [shift, setShift] = useState<ShiftKey>('fullTime');
  const [benefits, setBenefits] = useState<BenefitKey[]>([]);
  const [experience, setExperience] = useState<ExperienceKey>('notNeeded');
  const [startUrgent, setStartUrgent] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [sameWhatsappViber, setSameWhatsappViber] = useState(true);
  // Keep PAN only in local component state and pass to submit function (Prompt 2 adds private storage)
  const [panNumber, setPanNumber] = useState('');
  const [note, setNote] = useState('');

  // Anti-spam controls
  const [honeypot, setHoneypot] = useState('');
  const [mathChallenge, setMathChallenge] = useState<MathChallenge | null>(null);
  const [mathAnswer, setMathAnswer] = useState('');
  const [recentCount, setRecentCount] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldErrorKey, string>>>({});
  const [technicalError, setTechnicalError] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [submittedJob, setSubmittedJob] = useState<{
    slug: string;
    title: string;
    workTypeLabel: string;
    placeLabel: string;
    businessName: string;
    referenceNumber: string;
    locationLabel: string;
    salaryLabel: string;
  } | null>(null);

  // Hydrate draft & anti-spam timers client-side to keep SSR HTML consistent
  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    setMathChallenge(makeMathChallenge());
    setRecentCount(getRecentSubmissions().length);

    try {
      const raw = window.localStorage.getItem(FIELD_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FieldDraft>;
        if (parsed.workType && WORK_TYPE_KEYS.includes(parsed.workType)) {
          setWorkType(parsed.workType);
        }
        if (typeof parsed.otherWorkType === 'string') setOtherWorkType(parsed.otherWorkType);
        if (
          typeof parsed.workersCount === 'number' &&
          parsed.workersCount >= 1 &&
          parsed.workersCount <= 99
        ) {
          setWorkersCount(Math.floor(parsed.workersCount));
        }
        if (typeof parsed.district === 'string' && NEPAL_DISTRICTS.includes(parsed.district)) {
          setDistrict(parsed.district);
        }
        if (typeof parsed.area === 'string') setArea(parsed.area);
        if (parsed.payUnit && PAY_UNIT_KEYS.includes(parsed.payUnit)) {
          setPayUnit(parsed.payUnit);
        }
        if (typeof parsed.payAmount === 'string') setPayAmount(parsed.payAmount);
        if (typeof parsed.payNegotiable === 'boolean') setPayNegotiable(parsed.payNegotiable);
        if (parsed.shift && SHIFT_KEYS.includes(parsed.shift)) {
          setShift(parsed.shift);
        }
        if (Array.isArray(parsed.benefits)) {
          setBenefits(
            parsed.benefits.filter((b): b is BenefitKey => BENEFIT_KEYS.includes(b))
          );
        }
        if (parsed.experience && EXPERIENCE_KEYS.includes(parsed.experience)) {
          setExperience(parsed.experience);
        }
        if (typeof parsed.startUrgent === 'boolean') setStartUrgent(parsed.startUrgent);
        if (typeof parsed.startDate === 'string') setStartDate(parsed.startDate);
        if (typeof parsed.businessName === 'string') setBusinessName(parsed.businessName);
        if (typeof parsed.contactPerson === 'string') setContactPerson(parsed.contactPerson);
        if (typeof parsed.phone === 'string') setPhone(parsed.phone);
        if (typeof parsed.sameWhatsappViber === 'boolean') {
          setSameWhatsappViber(parsed.sameWhatsappViber);
        }
        if (typeof parsed.note === 'string') setNote(parsed.note.slice(0, 300));
      }
    } catch {
      // Ignore invalid or inaccessible localStorage drafts
    } finally {
      draftHydratedRef.current = true;
    }
  }, []);

  // Persist non-sensitive form draft on changes
  useEffect(() => {
    if (!draftHydratedRef.current || submittedJob) return;
    const draft: FieldDraft = {
      workType,
      otherWorkType,
      workersCount,
      district,
      area,
      payUnit,
      payAmount,
      payNegotiable,
      shift,
      benefits,
      experience,
      startUrgent,
      startDate,
      businessName,
      contactPerson,
      phone,
      sameWhatsappViber,
      note,
    };
    try {
      window.localStorage.setItem(FIELD_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore localStorage quota/private mode errors
    }
  }, [
    workType,
    otherWorkType,
    workersCount,
    district,
    area,
    payUnit,
    payAmount,
    payNegotiable,
    shift,
    benefits,
    experience,
    startUrgent,
    startDate,
    businessName,
    contactPerson,
    phone,
    sameWhatsappViber,
    note,
    submittedJob,
  ]);

  const startDateBs = useMemo(() => (startDate ? adToBs(startDate) : null), [startDate]);

  const clearFieldError = (key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleBenefit = (key: BenefitKey) => {
    setBenefits((prev) => (prev.includes(key) ? prev.filter((b) => b !== key) : [...prev, key]));
  };

  const resetForm = () => {
    try {
      window.localStorage.removeItem(FIELD_DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
    setWorkType('');
    setOtherWorkType('');
    setWorkersCount(1);
    setDistrict('');
    setArea('');
    setPayUnit('monthly');
    setPayAmount('');
    setPayNegotiable(false);
    setShift('fullTime');
    setBenefits([]);
    setExperience('notNeeded');
    setStartUrgent(true);
    setStartDate('');
    setBusinessName('');
    setContactPerson('');
    setPhone('');
    setSameWhatsappViber(true);
    setPanNumber('');
    setNote('');
    setHoneypot('');
    setMathAnswer('');
    setMathChallenge(makeMathChallenge());
    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmittedJob(null);
    formLoadedAtRef.current = Date.now();
    setRecentCount(getRecentSubmissions().length);
  };

  const validate = (): {
    formErrs: string[];
    fieldErrs: Partial<Record<FieldErrorKey, string>>;
  } => {
    const formErrs: string[] = [];
    const fieldErrs: Partial<Record<FieldErrorKey, string>> = {};

    if (Date.now() - formLoadedAtRef.current < MIN_FILL_MS) {
      formErrs.push(copy.errors.tooFast);
    }

    const recent = getRecentSubmissions();
    setRecentCount(recent.length);
    if (recent.length >= MAX_SUBMISSIONS_PER_HOUR) {
      const oldest = Math.min(...recent);
      const waitMinutes = Math.max(1, Math.ceil((oldest + ONE_HOUR_MS - Date.now()) / 60000));
      formErrs.push(
        copy.errors.rateLimit(
          formatStatNumber(MAX_SUBMISSIONS_PER_HOUR, lang),
          formatStatNumber(waitMinutes, lang),
          waitMinutes !== 1
        )
      );
    }

    if (!workType) {
      fieldErrs.workType = copy.errors.workType;
    } else if (workType === 'other') {
      const customLen = otherWorkType.trim().length;
      if (customLen < 2 || customLen > 60) {
        fieldErrs.otherWorkType = copy.errors.otherWorkType;
      }
    }

    if (!Number.isInteger(workersCount) || workersCount < 1 || workersCount > 99) {
      fieldErrs.workersCount = copy.errors.workersCount;
    }

    if (!district || !NEPAL_DISTRICTS.includes(district)) {
      fieldErrs.district = copy.errors.district;
    }

    const cleanArea = area.trim();
    if (cleanArea.length > 80) {
      fieldErrs.area = copy.errors.area;
    }

    if (!payNegotiable) {
      const numericPay = Number(fromNepaliDigits(payAmount).replace(/[, ]/g, '').trim());
      if (!payAmount.trim() || !Number.isFinite(numericPay) || numericPay <= 0) {
        fieldErrs.payAmount = copy.errors.payAmount;
      }
    }

    if (!startUrgent) {
      const cleanDate = startDate.trim();
      if (
        !cleanDate ||
        !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ||
        daysBetweenAd(todayAd, cleanDate) < 0
      ) {
        fieldErrs.startDate = copy.errors.startDate;
      }
    }

    const cleanBusiness = businessName.trim();
    if (cleanBusiness.length < 2 || cleanBusiness.length > 120) {
      fieldErrs.businessName = copy.errors.businessName;
    }

    const cleanContactPerson = contactPerson.trim();
    if (cleanContactPerson.length < 2 || cleanContactPerson.length > 80) {
      fieldErrs.contactPerson = copy.errors.contactPerson;
    }

    if (!normalizeNepalMobile(phone).valid) {
      fieldErrs.phone = copy.errors.phone;
    }

    const cleanPan = normalizePanDigits(panNumber);
    if (!/^\d{9}$/.test(cleanPan)) {
      fieldErrs.pan = copy.errors.pan;
    }

    if (note.trim().length > 300) {
      fieldErrs.note = copy.errors.note;
    }

    if (!mathChallenge) {
      fieldErrs.mathAnswer = copy.errors.mathLoading;
    } else {
      const expected = mathChallenge.a + mathChallenge.b;
      const parsedAnswer = Number(fromNepaliDigits(mathAnswer.trim()));
      if (!mathAnswer.trim() || Number.isNaN(parsedAnswer) || parsedAnswer !== expected) {
        fieldErrs.mathAnswer = copy.errors.mathWrong(
          formatStatNumber(mathChallenge.a, lang),
          formatStatNumber(mathChallenge.b, lang)
        );
      }
    }

    return { formErrs, fieldErrs };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (honeypot.trim().length > 0) {
      setTechnicalError('');
      setFieldErrors({});
      setFormErrors([copy.errors.honeypot]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const { formErrs, fieldErrs } = validate();
    const errorKeys = Object.keys(fieldErrs) as FieldErrorKey[];
    if (formErrs.length > 0 || errorKeys.length > 0) {
      setTechnicalError('');
      setFormErrors(formErrs);
      setFieldErrors(fieldErrs);
      if (fieldErrs.mathAnswer) {
        setMathChallenge(makeMathChallenge());
        setMathAnswer('');
      }
      if (formErrs.length > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const firstEl = document.getElementById(FIELD_ELEMENT_IDS[errorKeys[0]]);
        firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstEl?.focus();
      }
      return;
    }

    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmitting(true);

    const roleLabelEn =
      workType === 'other'
        ? otherWorkType.trim()
        : workType
          ? copy.workTypes[workType].en
          : 'Worker';
    const roleLabelNe =
      workType === 'other'
        ? otherWorkType.trim()
        : workType
          ? copy.workTypes[workType].ne
          : 'कामदार';

    const cleanArea = area.trim();
    const placeInTitle = cleanArea || district;
    const publicTitle = `${roleLabelEn} needed - ${placeInTitle}`.slice(0, 140);

    const formattedSalary = payNegotiable
      ? 'Negotiable'
      : `NPR ${Number(fromNepaliDigits(payAmount).replace(/[, ]/g, '').trim()).toLocaleString('en-US')} / ${copy.payUnits[payUnit].en}`.slice(
          0,
          80
        );

    const shiftLabelEn = copy.shifts[shift].en;
    const shiftLabelNe = copy.shifts[shift].ne;
    const expLabelEn = copy.experiences[experience].en;
    const expLabelNe = copy.experiences[experience].ne;

    const startLineEn = startUrgent ? 'Urgent - start immediately' : `Start date: ${startDate}`;
    const startLineNe = startUrgent
      ? 'तुरुन्तै सुरु गर्नुपर्ने'
      : `सुरु हुने मिति: ${startDate}`;

    const benefitNamesEn = benefits.map((b) => copy.benefits[b].en);
    const benefitNamesNe = benefits.map((b) => copy.benefits[b].ne);

    const phoneParsed = normalizeNepalMobile(phone);
    const cleanPhone = sanitizeContactPhone(phoneParsed.formatted) || phoneParsed.formatted;
    const cleanBusiness = businessName.trim();
    const cleanContact = contactPerson.trim();
    const cleanNote = note.trim();
    // Hold PAN strictly in a local variable; never written into the public job record
    const localPanNumber = normalizePanDigits(panNumber);

    const locationSummary = cleanArea ? `${cleanArea}, ${district}` : district;
    const descLines: string[] = [
      `${cleanBusiness} is looking for ${workersCount} ${roleLabelEn}${workersCount > 1 ? 's' : ''} (${roleLabelNe}) in ${locationSummary}.`,
      '',
      `- Workers needed: ${workersCount} (${workersCount} जना)`,
      `- Work location: ${locationSummary}`,
      `- Shift: ${shiftLabelEn} (${shiftLabelNe})`,
      `- Pay: ${formattedSalary}`,
      `- Joining: ${startLineEn} (${startLineNe})`,
    ];
    if (benefitNamesEn.length > 0) {
      descLines.push(`- Benefits: ${benefitNamesEn.join(', ')} (${benefitNamesNe.join(', ')})`);
    }
    descLines.push(
      `- Contact person: ${cleanContact}${sameWhatsappViber ? ' (Call, WhatsApp & Viber available)' : ' (Phone call only)'}`
    );
    if (cleanNote) {
      descLines.push('', `Additional note: ${cleanNote}`);
    }

    const reqLines: string[] = [
      `- Role: ${roleLabelEn} (${roleLabelNe})`,
      `- Experience: ${expLabelEn} (${expLabelNe})`,
      `- Shift: ${shiftLabelEn}`,
      `- Location: ${locationSummary}`,
    ];

    const howToApplyText = sameWhatsappViber
      ? `Call or message ${cleanContact} (${cleanBusiness}) at ${cleanPhone} on Phone, WhatsApp, or Viber.`
      : `Call ${cleanContact} (${cleanBusiness}) directly at ${cleanPhone}.`;

    const resolvedJobType = mapShiftToJobType(shift);
    const resolvedExperience = mapExperienceLevel(experience);
    const resolvedDeadline = addDaysAd(todayAd, 30);

    try {
      const { submitPublicJobToFirestore } = await import('../lib/firebase');
      const saved = await submitPublicJobToFirestore({
        title: publicTitle,
        company: cleanBusiness,
        category: 'Skilled & Field',
        location: district,
        jobType: resolvedJobType,
        experienceLevel: resolvedExperience,
        salary: formattedSalary,
        description: descLines.join('\n').slice(0, 5000),
        requirementsText: reqLines.join('\n').slice(0, 5000),
        howToApply: howToApplyText.slice(0, 1500),
        deadline: resolvedDeadline,
        deadlineAuto: true,
        todayAd,
        submittedVia: 'field-form',
        contactName: cleanContact,
        contactPhone: cleanPhone,
        publicContactPhone: cleanPhone,
        panNumber: localPanNumber,
      });

      if (!saved || !saved.jobId) {
        throw new Error('Missing saved job document ID from Firestore.');
      }

      const updated = recordSubmissionTimestamp();
      setRecentCount(updated.length);
      try {
        window.localStorage.removeItem(FIELD_DRAFT_KEY);
      } catch {
        // Ignore storage errors
      }
      trackPostJobSubmitted({
        category: 'Skilled & Field',
        location: district,
        jobType: resolvedJobType,
      });
      setSubmittedJob({
        slug: saved.slug,
        title: publicTitle,
        workTypeLabel: lang === 'ne' ? roleLabelNe : roleLabelEn,
        placeLabel: placeInTitle,
        businessName: cleanBusiness,
        referenceNumber: saved.jobId.slice(-8),
        locationLabel: locationSummary,
        salaryLabel: formattedSalary,
      });
      setLinkCopied(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('[JobsGhar] Failed to save Skilled & Field job submission:', err);
      const { reason, technicalLine } = describeFirestoreFailure(err, 'public');
      setFormErrors([reason]);
      setTechnicalError(technicalLine);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedJob) {
    const jobUrl = `https://jobsghar.com/jobs/${submittedJob.slug}`;
    const shareMessage = copy.shareMessage(submittedJob.workTypeLabel, submittedJob.placeLabel);
    const fullShareText = `${shareMessage} — ${jobUrl}`;
    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(fullShareText)}`;
    const viberShareUrl = `viber://forward?text=${encodeURIComponent(fullShareText)}`;
    const facebookShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(jobUrl)}&quote=${encodeURIComponent(shareMessage)}`;
    const messengerShareUrl = `fb-messenger://share/?link=${encodeURIComponent(jobUrl)}`;

    const handleCopyShareLink = async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(jobUrl);
          setLinkCopied(true);
          window.setTimeout(() => setLinkCopied(false), 2400);
        }
      } catch {
        // Ignore clipboard denial
      }
    };

    return (
      <div className="page-container py-10 sm:py-14">
        <div className="max-w-2xl mx-auto ui-card shadow-[0_6px_28px_rgba(30,78,140,0.06)] p-6 sm:p-10 text-center space-y-6">
          <div className="flex justify-center">
            <AnimatedCheckBadge />
          </div>

          <SlideInBlock className="space-y-3">
            <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#1E4E8C] leading-[1.45] tracking-normal">
              {copy.successTitleNe}
            </h1>
            <p className="text-sm sm:text-base font-medium text-[#2F73BF]">
              {copy.successTitleEn}
            </p>
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] text-sm font-semibold text-[#1E4E8C]">
              <span>{copy.referenceLabel}</span>
              <span className="font-mono font-bold text-[#1F2A37]">
                {submittedJob.referenceNumber}
              </span>
            </div>
            <p className="text-sm text-[#5B6B7E] leading-[1.45]">
              {submittedJob.title} — {submittedJob.businessName}
            </p>
          </SlideInBlock>

          {/* 5-channel Share Panel */}
          <SlideInBlock
            delay={0.08}
            className="rounded-2xl border border-[#0F766E]/25 bg-[#F0FDF9] p-4 sm:p-5 text-left space-y-3"
          >
            <div className="space-y-0.5 text-center">
              <p className="font-heading text-sm sm:text-base font-bold text-[#0F766E] leading-[1.45]">
                {copy.shareHeadingNe}
              </p>
              <p className="text-xs sm:text-sm font-medium text-[#1F2A37]/80">
                {copy.shareHeadingEn}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <WhatsAppIcon />
                <span>{copy.whatsappShareEn}</span>
              </a>

              <a
                href={viberShareUrl}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#7360F2] hover:bg-[#5F4CE0] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <ViberIcon />
                <span>{copy.viberShareEn}</span>
              </a>

              <a
                href={facebookShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#1877F2] hover:bg-[#1464D0] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <FacebookIcon />
                <span>{copy.facebookShareEn}</span>
              </a>

              <a
                href={messengerShareUrl}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#0084FF] hover:bg-[#006FE0] text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.messengerShareEn}</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#0F766E]/35 hover:border-[#0F766E] text-[#0F766E] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                {linkCopied ? (
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                )}
                <span>{linkCopied ? copy.copiedShareEn : copy.copyShareEn}</span>
              </button>
            </div>
          </SlideInBlock>

          <SlideInBlock
            delay={0.14}
            className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3"
          >
            {recentCount < MAX_SUBMISSIONS_PER_HOUR && (
              <button
                type="button"
                onClick={resetForm}
                className="btn-primary min-h-[48px] justify-center"
              >
                <span>
                  {copy.postAnotherNe} • {copy.postAnotherEn}
                </span>
              </button>
            )}

            <Link to="/kaam" className="btn-secondary min-h-[48px] justify-center">
              <span>{lang === 'ne' ? copy.browseJobsNe : copy.browseJobsEn}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </SlideInBlock>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container py-7 sm:py-10">
      <div className="max-w-2xl mx-auto space-y-5">
        <PageHeader
          icon={<Wrench className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
          tagline={copy.subtitleEn}
          title={copy.title}
          subtitle={copy.subtitle}
          topBar={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2F73BF] leading-[1.45]">
                {copy.eyebrow}
              </span>
              <Link
                to="/post-job"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-[#D3E4F6] text-xs font-semibold text-[#1E4E8C] hover:border-[#2F73BF] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{copy.backToChooser}</span>
              </Link>
            </div>
          }
        >
          <p className="text-xs sm:text-sm font-medium text-[#1E4E8C] bg-white/95 border border-[#D3E4F6] rounded-xl px-4 py-2.5 leading-[1.45]">
            {copy.titleEn}
          </p>
        </PageHeader>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-4 sm:p-7 space-y-6"
        >
          {/* Offscreen anti-bot trap */}
          <div aria-hidden="true" className="absolute -left-[9999px] opacity-0 pointer-events-none">
            <label htmlFor="hp_trap_field_x9">Leave blank</label>
            <input
              id="hp_trap_field_x9"
              name="hp_trap_field_x9"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          {formErrors.length > 0 && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5"
            >
              <p className="text-sm font-semibold text-rose-900 leading-[1.45]">
                {copy.checkErrorsHeading}
              </p>
              <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 space-y-1 leading-[1.45]">
                {formErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
              {technicalError && (
                <p className="text-xs font-mono text-rose-700 pt-1.5 mt-1.5 border-t border-rose-200 break-words">
                  {copy.technicalCode} {technicalError}
                </p>
              )}
            </div>
          )}

          {/* 1. Work Type Tap Chips */}
          <div id="field-work-type" tabIndex={-1} className="space-y-2.5 outline-none">
            <BilingualLabel
              ne={copy.workTypeLabelNe}
              en={copy.workTypeLabelEn}
              required
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {WORK_TYPE_KEYS.map((key) => {
                const selected = workType === key;
                const item = copy.workTypes[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setWorkType(key);
                      clearFieldError('workType');
                      if (key !== 'other') clearFieldError('otherWorkType');
                    }}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer active:scale-[0.98] ${
                      selected
                        ? 'bg-[#1E4E8C] border-[#1E4E8C] text-white shadow-sm'
                        : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-[#2F73BF] hover:bg-[#EAF3FC]/70'
                    }`}
                  >
                    <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                      {item.ne}
                    </span>
                    <span
                      className={`block text-[11px] font-medium ${
                        selected ? 'text-[#DCEBFA]' : 'text-[#5B6B7E]'
                      }`}
                    >
                      {item.en}
                    </span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.workType && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.workType}
              </p>
            )}

            {workType === 'other' && (
              <div className="pt-1 space-y-1.5">
                <BilingualLabel
                  htmlFor="field-other-work-type"
                  ne={copy.otherWorkTypeLabelNe}
                  en={copy.otherWorkTypeLabelEn}
                  required
                />
                <input
                  id="field-other-work-type"
                  type="text"
                  maxLength={60}
                  value={otherWorkType}
                  aria-invalid={Boolean(fieldErrors.otherWorkType)}
                  onChange={(e) => {
                    setOtherWorkType(e.target.value);
                    clearFieldError('otherWorkType');
                  }}
                  placeholder={copy.otherWorkTypePlaceholder}
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                    fieldErrors.otherWorkType
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                  }`}
                />
                {fieldErrors.otherWorkType && (
                  <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                    {fieldErrors.otherWorkType}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 2. Workers Count Stepper */}
          <div className="space-y-2">
            <BilingualLabel
              htmlFor="field-workers-count"
              ne={copy.workersCountLabelNe}
              en={copy.workersCountLabelEn}
            />
            <div className="inline-flex items-center gap-2 p-1.5 rounded-2xl bg-[#F8FBFF] border border-[#D3E4F6]">
              <button
                type="button"
                aria-label={copy.workersDecreaseAria}
                onClick={() => {
                  setWorkersCount((c) => Math.max(1, c - 1));
                  clearFieldError('workersCount');
                }}
                disabled={workersCount <= 1}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-[#D3E4F6] text-[#1E4E8C] hover:border-[#2F73BF] disabled:opacity-40 cursor-pointer active:scale-95 transition-all"
              >
                <Minus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
              <input
                id="field-workers-count"
                type="number"
                min={1}
                max={99}
                inputMode="numeric"
                value={workersCount}
                onChange={(e) => {
                  const n = Math.floor(Number(e.target.value));
                  if (Number.isFinite(n)) {
                    setWorkersCount(Math.min(99, Math.max(1, n)));
                  } else {
                    setWorkersCount(1);
                  }
                  clearFieldError('workersCount');
                }}
                className="w-16 min-h-[44px] text-center bg-transparent text-base font-bold text-[#1E4E8C] tabular-nums focus:outline-none"
              />
              <button
                type="button"
                aria-label={copy.workersIncreaseAria}
                onClick={() => {
                  setWorkersCount((c) => Math.min(99, c + 1));
                  clearFieldError('workersCount');
                }}
                disabled={workersCount >= 99}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] text-[#1E4E8C] hover:border-[#2F73BF] disabled:opacity-40 cursor-pointer active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
            {fieldErrors.workersCount && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.workersCount}
              </p>
            )}
          </div>

          {/* 3. District + Area / Ward */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <BilingualLabel
                htmlFor="field-district"
                ne={copy.districtLabelNe}
                en={copy.districtLabelEn}
                required
              />
              <select
                id="field-district"
                value={district}
                aria-invalid={Boolean(fieldErrors.district)}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  clearFieldError('district');
                }}
                className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                  fieldErrors.district
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                }`}
              >
                <option value="">{copy.districtSelectPlaceholder}</option>
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {translateLocation(d, 'ne')} — {d}
                  </option>
                ))}
              </select>
              {fieldErrors.district && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.district}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <BilingualLabel
                htmlFor="field-area"
                ne={copy.areaLabelNe}
                en={copy.areaLabelEn}
              />
              <input
                id="field-area"
                type="text"
                maxLength={80}
                value={area}
                aria-invalid={Boolean(fieldErrors.area)}
                onChange={(e) => {
                  setArea(e.target.value);
                  clearFieldError('area');
                }}
                placeholder={copy.areaPlaceholder}
                className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                  fieldErrors.area
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                }`}
              />
              {fieldErrors.area && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.area}
                </p>
              )}
            </div>
          </div>

          {/* 4. Pay */}
          <div className="space-y-2.5">
            <BilingualLabel ne={copy.payLabelNe} en={copy.payLabelEn} required={!payNegotiable} />
            <div className="grid grid-cols-3 gap-2">
              {PAY_UNIT_KEYS.map((unitKey) => {
                const selected = payUnit === unitKey;
                const unit = copy.payUnits[unitKey];
                return (
                  <button
                    key={unitKey}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPayUnit(unitKey)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#2F73BF] border-[#2F73BF] text-white'
                        : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-[#2F73BF]'
                    }`}
                  >
                    <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                      {unit.ne}
                    </span>
                    <span
                      className={`block text-[11px] font-medium ${
                        selected ? 'text-[#DCEBFA]' : 'text-[#5B6B7E]'
                      }`}
                    >
                      {unit.en}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#1E4E8C] pointer-events-none">
                  NPR
                </span>
                <input
                  id="field-pay-amount"
                  type="text"
                  inputMode="numeric"
                  disabled={payNegotiable}
                  value={payAmount}
                  aria-invalid={Boolean(fieldErrors.payAmount)}
                  onChange={(e) => {
                    const cleaned = fromNepaliDigits(e.target.value).replace(/[^0-9]/g, '');
                    setPayAmount(cleaned);
                    clearFieldError('payAmount');
                  }}
                  placeholder={copy.payAmountPlaceholder}
                  className={`w-full min-h-[46px] pl-12 pr-3.5 py-2.5 rounded-xl border text-sm font-medium focus:outline-none ${
                    payNegotiable
                      ? 'bg-slate-100 border-[#E2ECF7] text-[#5B6B7E]'
                      : fieldErrors.payAmount
                        ? 'bg-[#F8FBFF] focus:bg-white border-rose-400 focus:border-rose-500'
                        : 'bg-[#F8FBFF] focus:bg-white border-[#D3E4F6] focus:border-[#2F73BF]'
                  }`}
                />
              </div>

              <label className="min-h-[46px] px-3.5 py-2 rounded-xl bg-[#EAF3FC]/70 border border-[#D3E4F6] flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={payNegotiable}
                  onChange={(e) => {
                    setPayNegotiable(e.target.checked);
                    if (e.target.checked) clearFieldError('payAmount');
                  }}
                  className="w-5 h-5 accent-[#1E4E8C] rounded shrink-0"
                />
                <span className="leading-[1.4] tracking-normal">
                  <span className="text-sm font-semibold text-[#1E4E8C]">{copy.negotiableLabelNe}</span>{' '}
                  <span className="text-xs text-[#5B6B7E]">({copy.negotiableLabelEn})</span>
                </span>
              </label>
            </div>
            {fieldErrors.payAmount && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.payAmount}
              </p>
            )}
          </div>

          {/* 5. Shift Chips */}
          <div className="space-y-2">
            <BilingualLabel ne={copy.shiftLabelNe} en={copy.shiftLabelEn} />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SHIFT_KEYS.map((key) => {
                const selected = shift === key;
                const s = copy.shifts[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setShift(key)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#1E4E8C] border-[#1E4E8C] text-white'
                        : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-[#2F73BF]'
                    }`}
                  >
                    <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                      {s.ne}
                    </span>
                    <span
                      className={`block text-[11px] font-medium ${
                        selected ? 'text-[#DCEBFA]' : 'text-[#5B6B7E]'
                      }`}
                    >
                      {s.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6. Benefits Chips (Optional) */}
          <div className="space-y-2">
            <BilingualLabel ne={copy.benefitsLabelNe} en={copy.benefitsLabelEn} />
            <div className="flex flex-wrap gap-2">
              {BENEFIT_KEYS.map((key) => {
                const selected = benefits.includes(key);
                const b = copy.benefits[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleBenefit(key)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border inline-flex items-center gap-2 transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C] font-semibold'
                        : 'bg-white border-[#D3E4F6] text-[#1F2A37] hover:border-[#2F73BF]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        selected ? 'text-[#2F73BF]' : 'text-[#9CB3CC]'
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span className="text-sm leading-[1.4] tracking-normal">{b.ne}</span>
                    <span className="text-[11px] text-[#5B6B7E]">{b.en}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. Experience */}
          <div className="space-y-2">
            <BilingualLabel ne={copy.experienceLabelNe} en={copy.experienceLabelEn} />
            <div className="grid grid-cols-3 gap-2">
              {EXPERIENCE_KEYS.map((key) => {
                const selected = experience === key;
                const exp = copy.experiences[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setExperience(key)}
                    className={`min-h-[46px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#2F73BF] border-[#2F73BF] text-white'
                        : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-[#2F73BF]'
                    }`}
                  >
                    <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                      {exp.ne}
                    </span>
                    <span
                      className={`block text-[11px] font-medium ${
                        selected ? 'text-[#DCEBFA]' : 'text-[#5B6B7E]'
                      }`}
                    >
                      {exp.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8. Start: Urgent Toggle OR Date */}
          <div className="space-y-2.5">
            <BilingualLabel ne={copy.startLabelNe} en={copy.startLabelEn} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
              <button
                type="button"
                aria-pressed={startUrgent}
                onClick={() => {
                  const next = !startUrgent;
                  setStartUrgent(next);
                  if (next) clearFieldError('startDate');
                }}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                  startUrgent
                    ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C]'
                    : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37]'
                }`}
              >
                <div>
                  <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                    {copy.urgentStartLabelNe}
                  </span>
                  <span className="block text-xs text-[#5B6B7E]">{copy.urgentStartLabelEn}</span>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                    startUrgent ? 'bg-[#2F73BF]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      startUrgent ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              <div className="space-y-1">
                <label
                  htmlFor="field-start-date"
                  className="block text-xs font-medium text-[#5B6B7E] leading-[1.4]"
                >
                  {copy.startDateLabelNe} ({copy.startDateLabelEn})
                </label>
                <input
                  id="field-start-date"
                  type="date"
                  min={todayAd}
                  value={startDate}
                  aria-invalid={Boolean(fieldErrors.startDate)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    if (val) setStartUrgent(false);
                    clearFieldError('startDate');
                  }}
                  className={`w-full min-h-[46px] px-3.5 py-2 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                    fieldErrors.startDate
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                  }`}
                />
                {!startUrgent && startDateBs && (
                  <p className="text-xs font-medium text-[#2F73BF] tabular-nums">
                    वि.सं.: {startDateBs.formattedNe} ({startDateBs.formattedEn})
                  </p>
                )}
              </div>
            </div>
            {fieldErrors.startDate && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.startDate}
              </p>
            )}
          </div>

          {/* 9. Business / Shop Name & Contact Person Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2ECF7]">
            <div className="space-y-1.5">
              <BilingualLabel
                htmlFor="field-business-name"
                ne={copy.businessNameLabelNe}
                en={copy.businessNameLabelEn}
                required
              />
              <input
                id="field-business-name"
                type="text"
                maxLength={120}
                value={businessName}
                aria-invalid={Boolean(fieldErrors.businessName)}
                onChange={(e) => {
                  setBusinessName(e.target.value);
                  clearFieldError('businessName');
                }}
                placeholder={copy.businessNamePlaceholder}
                className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                  fieldErrors.businessName
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                }`}
              />
              {fieldErrors.businessName && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.businessName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <BilingualLabel
                htmlFor="field-contact-person"
                ne={copy.contactPersonLabelNe}
                en={copy.contactPersonLabelEn}
                required
              />
              <input
                id="field-contact-person"
                type="text"
                maxLength={80}
                value={contactPerson}
                aria-invalid={Boolean(fieldErrors.contactPerson)}
                onChange={(e) => {
                  setContactPerson(e.target.value);
                  clearFieldError('contactPerson');
                }}
                placeholder={copy.contactPersonPlaceholder}
                className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm focus:outline-none ${
                  fieldErrors.contactPerson
                    ? 'border-rose-400 focus:border-rose-500'
                    : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                }`}
              />
              {fieldErrors.contactPerson && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.contactPerson}
                </p>
              )}
            </div>
          </div>

          {/* 10. Phone + Same Number on WhatsApp / Viber */}
          <div className="space-y-2.5">
            <BilingualLabel
              htmlFor="field-phone"
              ne={copy.phoneLabelNe}
              en={copy.phoneLabelEn}
              required
            />
            <input
              id="field-phone"
              type="tel"
              maxLength={20}
              value={phone}
              aria-invalid={Boolean(fieldErrors.phone)}
              onChange={(e) => {
                setPhone(e.target.value);
                clearFieldError('phone');
              }}
              placeholder={copy.phonePlaceholder}
              className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm font-medium tabular-nums focus:outline-none ${
                fieldErrors.phone
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-[#D3E4F6] focus:border-[#2F73BF]'
              }`}
            />
            {fieldErrors.phone && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.phone}
              </p>
            )}

            <label className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC]/65 border border-[#D3E4F6] flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sameWhatsappViber}
                onChange={(e) => setSameWhatsappViber(e.target.checked)}
                className="w-5 h-5 accent-[#1E4E8C] rounded shrink-0"
              />
              <span className="leading-[1.4] tracking-normal">
                <span className="text-sm font-semibold text-[#1E4E8C]">
                  {copy.sameWhatsappViberNe}
                </span>{' '}
                <span className="text-xs text-[#5B6B7E]">({copy.sameWhatsappViberEn})</span>
              </span>
            </label>
          </div>

          {/* 11. PAN Number (Required, 9 digits, private) */}
          <div className="rounded-2xl border border-[#D3E4F6] bg-[#EAF3FC]/55 p-4 space-y-2">
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-1" strokeWidth={1.9} aria-hidden="true" />
              <BilingualLabel
                htmlFor="field-pan"
                ne={copy.panLabelNe}
                en={copy.panLabelEn}
                required
              />
            </div>
            <input
              id="field-pan"
              type="text"
              inputMode="numeric"
              maxLength={9}
              value={panNumber}
              aria-invalid={Boolean(fieldErrors.pan)}
              onChange={(e) => {
                setPanNumber(normalizePanDigits(e.target.value));
                clearFieldError('pan');
              }}
              placeholder={copy.panPlaceholder}
              className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white border text-sm font-semibold tracking-wider tabular-nums focus:outline-none ${
                fieldErrors.pan
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-[#D3E4F6] focus:border-[#2F73BF]'
              }`}
            />
            <p className="text-xs text-[#1E4E8C] leading-[1.45] tracking-normal">
              {copy.panHelperNe}{' '}
              <span className="text-[#5B6B7E]">({copy.panHelperEn})</span>
            </p>
            {fieldErrors.pan && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.pan}
              </p>
            )}
          </div>

          {/* 12. Optional Note (Max 300 chars) */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <BilingualLabel htmlFor="field-note" ne={copy.noteLabelNe} en={copy.noteLabelEn} />
              <span className="text-xs font-medium text-[#5B6B7E] tabular-nums shrink-0">
                {note.length} / 300
              </span>
            </div>
            <textarea
              id="field-note"
              rows={3}
              maxLength={300}
              value={note}
              aria-invalid={Boolean(fieldErrors.note)}
              onChange={(e) => {
                setNote(e.target.value.slice(0, 300));
                clearFieldError('note');
              }}
              placeholder={copy.notePlaceholder}
              className={`w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] focus:bg-white border text-sm leading-[1.45] focus:outline-none ${
                fieldErrors.note
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-[#D3E4F6] focus:border-[#2F73BF]'
              }`}
            />
            {fieldErrors.note && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.note}
              </p>
            )}
          </div>

          {/* Security Math Check */}
          <div
            className={`rounded-2xl border bg-[#F8FBFF] p-4 space-y-2 ${
              fieldErrors.mathAnswer ? 'border-rose-400' : 'border-[#D3E4F6]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#2F73BF] shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <BilingualLabel
                    htmlFor="field-math-answer"
                    ne={copy.robotCheckNe}
                    en={copy.robotCheckEn}
                    required
                  />
                  <p className="text-sm font-semibold text-[#1E4E8C] mt-0.5 tabular-nums">
                    {mathChallenge
                      ? copy.mathQuestion(
                          formatStatNumber(mathChallenge.a, lang),
                          formatStatNumber(mathChallenge.b, lang)
                        )
                      : copy.mathLoading}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  id="field-math-answer"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={mathAnswer}
                  aria-invalid={Boolean(fieldErrors.mathAnswer)}
                  onChange={(e) => {
                    setMathAnswer(fromNepaliDigits(e.target.value).replace(/[^0-9]/g, ''));
                    clearFieldError('mathAnswer');
                  }}
                  placeholder="?"
                  className={`w-24 min-h-[44px] px-3 py-2 rounded-xl bg-white border text-sm font-semibold text-center tabular-nums focus:outline-none ${
                    fieldErrors.mathAnswer
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-[#D3E4F6] focus:border-[#2F73BF]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setMathChallenge(makeMathChallenge());
                    setMathAnswer('');
                    clearFieldError('mathAnswer');
                  }}
                  aria-label="New math question"
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-[#D3E4F6] hover:border-[#2F73BF] text-[#5B6B7E] hover:text-[#1E4E8C] cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
            {fieldErrors.mathAnswer && (
              <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                {fieldErrors.mathAnswer}
              </p>
            )}
          </div>

          {/* Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#E2ECF7]">
            <p className="text-xs text-[#5B6B7E] leading-[1.45]">
              {copy.termsNoteNe} <span className="block">{copy.termsNoteEn}</span>
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary min-h-[48px] px-6 justify-center shrink-0"
            >
              <span>
                {submitting
                  ? `${copy.submittingBtnNe} (${copy.submittingBtnEn})`
                  : `${copy.submitBtnNe} • ${copy.submitBtnEn}`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
