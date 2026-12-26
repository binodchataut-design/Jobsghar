import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Loader2,
  LogOut,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import type { EmployerProfile, ExperienceLevel, JobType } from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import { addDaysAd, daysBetweenAd, fromNepaliDigits } from '../lib/bsDate';
import { isValidCallWindow } from '../lib/callHours';
import { canSaveContactFlags } from '../lib/interestHelpers';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { sanitizeContactPhone } from '../lib/phone';
import { useNepaliTyping } from '../lib/nepaliTyping';
import { trackPostJobSubmitted } from '../lib/analytics';
import {
  createEmployerProfile,
  fetchOwnEmployerProfile,
  normalizeEmployerPan,
  normalizeEmployerPhone,
} from '../lib/employerProfile';
import {
  normalizeKaamPhone,
  signOutKaamSession,
  subscribeKaamSession,
  type KaamLoginResponse,
  type KaamSessionState,
} from '../lib/kaamAuth';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { Link } from '../lib/router';
import { KaamHero } from '../components/kaam/KaamHero';
import {
  EMPTY_EMPLOYER_BUSINESS_FORM,
  validateEmployerBusinessForm,
  type EmployerBusinessFieldKey,
  type EmployerBusinessFormState,
} from '../components/KaamEmployerBusinessFields';
import { AnimatedCheckBadge, SlideInBlock } from '../components/MotionPrimitives';
import { FacebookIcon, ViberIcon, WhatsAppIcon } from '../components/jobDetail/JobDetailHeader';
import { Icon } from '../components/ui/icon';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';
import { Button, buttonVariants } from '../components/ui/button';
import {
  getInitialPostStep,
  getNextPostStep,
  getPrevPostStep,
  type PostFormStep,
} from '../lib/postFieldStepHelpers';
import {
  BENEFIT_KEYS,
  EXPERIENCE_KEYS,
  FIELD_ELEMENT_IDS,
  PAY_UNIT_KEYS,
  SHIFT_KEYS,
  WORK_TYPE_META,
  isPostFieldWorkTypeKey,
  type BenefitKey,
  type ExperienceKey,
  type FieldErrorKey,
  type PayUnitKey,
  type PhoneMode,
  type ShiftKey,
  type WorkTypeKey,
} from '../components/kaam/post/postFieldTypes';

const LazyPostStepBusiness = lazy(() =>
  import('../components/kaam/post/PostStepBusiness').then((m) => ({
    default: m.PostStepBusiness,
  }))
);
const LazyPostStepWork = lazy(() =>
  import('../components/kaam/post/PostStepWork').then((m) => ({
    default: m.PostStepWork,
  }))
);
const LazyPostStepContact = lazy(() =>
  import('../components/kaam/post/PostStepContact').then((m) => ({
    default: m.PostStepContact,
  }))
);
const LazyKaamAuthModal = lazy(() =>
  import('../components/kaam/auth/KaamAuthModal').then((m) => ({
    default: m.KaamAuthModal,
  }))
);

const FIELD_DRAFT_KEY = 'jobsghar_kaam_employer_job_draft_v2';
const MAX_OPEN_KAAM_JOBS = 10;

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
  phoneMode: PhoneMode;
  otherPhone: string;
  note: string;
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

export function PostFieldJobPage({ todayAd }: { todayAd: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].postFieldJob;
  const employerCopy = SITE_COPY[lang].kaam.employer;
  const common = SITE_COPY[lang].common;
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  const draftHydratedRef = useRef(false);

  // Auth + employer profile state
  const [session, setSession] = useState<KaamSessionState>({
    ready: false,
    uid: null,
    role: null,
    isSignedInAccount: false,
    isEmployee: false,
    isEmployer: false,
    phone: '',
    maskedPhone: '',
    name: '',
    isMock: false,
  });
  const employerUid = session.isEmployer ? session.uid : null;
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [openJobsCount, setOpenJobsCount] = useState<number | null>(null);
  const [openJobsError, setOpenJobsError] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signup' | 'signin'>('signup');
  const pendingSubmissionRef = useRef<{ resolvedPhone: string } | null>(null);

  // Step wizard state
  const [step, setStep] = useState<PostFormStep>(1);
  const [optionalExpanded, setOptionalExpanded] = useState(false);

  // Business state for post-first flow (when not signed in)
  const [businessForm, setBusinessForm] = useState<EmployerBusinessFormState>(
    EMPTY_EMPLOYER_BUSINESS_FORM
  );
  const [businessFieldErrors, setBusinessFieldErrors] = useState<
    Partial<Record<EmployerBusinessFieldKey, string>>
  >({});

  // Form fields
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
  const [phoneMode, setPhoneMode] = useState<PhoneMode>('business');
  const [otherPhone, setOtherPhone] = useState('');
  const [note, setNote] = useState('');
  const [callFromMin, setCallFromMin] = useState<number>(480);
  const [callToMin, setCallToMin] = useState<number>(1200);
  const [contactCall, setContactCall] = useState<boolean>(true);
  const [contactWhatsapp, setContactWhatsapp] = useState<boolean>(true);
  const [acceptInterest, setAcceptInterest] = useState<boolean>(true);

  const [honeypot, setHoneypot] = useState('');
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
    status: 'published' | 'pending';
  } | null>(null);

  const hasSignedInProfile = Boolean(employerUid && profile);

  // Subscribe to Kaam auth session (Employer / Employee)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unsub = subscribeKaamSession((next) => {
      setSession(next);
      if (!next.isEmployer) {
        setProfile(null);
        setOpenJobsCount(null);
        setOpenJobsError('');
      }
    });
    return unsub;
  }, []);

  // Load employer profile & open job count once signed in as employer
  useEffect(() => {
    if (!employerUid) return;
    let active = true;
    setProfileLoading(true);
    setAuthError('');
    setOpenJobsError('');

    fetchOwnEmployerProfile(employerUid)
      .then(async (existing) => {
        if (!active) return;
        setProfile(existing);
        if (existing) {
          setStep((prev) => (prev === 1 ? 2 : prev));
          setDistrict((prev) => prev || existing.district || '');
          try {
            const { fetchEmployerOpenKaamJobCount } = await import('../lib/firebase');
            const count = await fetchEmployerOpenKaamJobCount(employerUid, todayAd);
            if (!active) return;
            setOpenJobsCount(count);
          } catch (err) {
            if (!active) return;
            console.error('[JobsGhar] Failed to load open Kaam job count:', err);
            setOpenJobsError(copy.openJobsLoadError);
            setOpenJobsCount(null);
          }
        } else {
          setOpenJobsCount(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        const detail = describeFirestoreFailure(err, 'public');
        setAuthError(detail.reason);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, [employerUid, todayAd, copy.openJobsLoadError]);

  // Hydrate draft client-side to keep SSR HTML consistent
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FIELD_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FieldDraft>;
        if (parsed.workType && isPostFieldWorkTypeKey(parsed.workType)) {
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
          setBenefits(parsed.benefits.filter((b): b is BenefitKey => BENEFIT_KEYS.includes(b)));
        }
        if (parsed.experience && EXPERIENCE_KEYS.includes(parsed.experience)) {
          setExperience(parsed.experience);
        }
        if (typeof parsed.startUrgent === 'boolean') setStartUrgent(parsed.startUrgent);
        if (typeof parsed.startDate === 'string') setStartDate(parsed.startDate);
        if (parsed.phoneMode === 'business' || parsed.phoneMode === 'other') {
          setPhoneMode(parsed.phoneMode);
        }
        if (typeof parsed.otherPhone === 'string') setOtherPhone(parsed.otherPhone);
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
      phoneMode,
      otherPhone,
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
    phoneMode,
    otherPhone,
    note,
    submittedJob,
  ]);

  // Support browser back button across wizard steps without losing state
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (e: PopStateEvent) => {
      const stateStep = (e.state as { kaamPostStep?: PostFormStep } | null)?.kaamPostStep;
      if (stateStep === 1 || stateStep === 2 || stateStep === 3) {
        setStep(hasSignedInProfile && stateStep === 1 ? 2 : stateStep);
      } else {
        setStep(getInitialPostStep(hasSignedInProfile));
      }
      setFormErrors([]);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [hasSignedInProfile]);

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

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    pendingSubmissionRef.current = null;
    try {
      await signOutKaamSession();
      setStep(1);
    } finally {
      setAuthBusy(false);
    }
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
    setDistrict(profile?.district || '');
    setArea('');
    setPayUnit('monthly');
    setPayAmount('');
    setPayNegotiable(false);
    setShift('fullTime');
    setBenefits([]);
    setExperience('notNeeded');
    setStartUrgent(true);
    setStartDate('');
    setPhoneMode('business');
    setOtherPhone('');
    setNote('');
    setHoneypot('');
    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmittedJob(null);
    setOptionalExpanded(false);
    setStep(getInitialPostStep(Boolean(employerUid && profile)));
  };

  const isLimitReached = openJobsCount !== null && openJobsCount >= MAX_OPEN_KAAM_JOBS;

  const validateStep1 = (): boolean => {
    if (profile) return true;
    const nextBizErrors = validateEmployerBusinessForm(businessForm, {
      businessName: employerCopy.errors.businessName,
      contactName: employerCopy.errors.contactName,
      phone: employerCopy.errors.phone,
      pan: employerCopy.errors.pan,
      district: employerCopy.errors.district,
    });
    if (!employerUid) {
      try {
        normalizeKaamPhone(businessForm.phone);
      } catch {
        nextBizErrors.phone = employerCopy.errors.mobile;
      }
    }
    setBusinessFieldErrors(nextBizErrors);
    const bizErrKeys = Object.keys(nextBizErrors) as EmployerBusinessFieldKey[];
    if (bizErrKeys.length > 0) {
      setFormErrors([]);
      const firstId = `post-biz-${
        bizErrKeys[0] === 'businessName'
          ? 'business-name'
          : bizErrKeys[0] === 'contactName'
            ? 'contact-name'
            : bizErrKeys[0] === 'panNumber'
              ? 'pan'
              : bizErrKeys[0]
      }`;
      const el = document.getElementById(firstId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    const fieldErrs: Partial<Record<FieldErrorKey, string>> = {};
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
    if (area.trim().length > 80) {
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
    if (note.trim().length > 300) {
      fieldErrs.note = copy.errors.note;
    }

    setFieldErrors(fieldErrs);
    const errorKeys = Object.keys(fieldErrs) as FieldErrorKey[];
    if (errorKeys.length > 0) {
      if (fieldErrs.startDate || fieldErrs.note) {
        setOptionalExpanded(true);
      }
      setFormErrors([]);
      window.setTimeout(() => {
        const firstEl = document.getElementById(FIELD_ELEMENT_IDS[errorKeys[0]]);
        firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstEl?.focus();
      }, 30);
      return false;
    }
    return true;
  };

  const validateStep3 = (): { ok: boolean; resolvedPhone: string } => {
    const formErrs: string[] = [];
    const fieldErrs: Partial<Record<FieldErrorKey, string>> = {};

    if (openJobsCount !== null && openJobsCount >= MAX_OPEN_KAAM_JOBS) {
      formErrs.push(copy.errors.openJobsLimit);
    }
    if (!isValidCallWindow(callFromMin, callToMin)) {
      formErrs.push('सुरु हुने समय अन्त्य हुने समयभन्दा अगाडि हुनुपर्छ।');
    }
    if (!canSaveContactFlags({ contactCall, contactWhatsapp, acceptInterest })) {
      formErrs.push('कम्तीमा एउटा सम्पर्क माध्यम खुला राख्नुहोस्।');
    }

    let resolvedPhone = '';
    const activeBizPhone = profile?.phone || businessForm.phone;
    if (phoneMode === 'business') {
      const bizPhone = normalizeEmployerPhone(activeBizPhone);
      if (bizPhone.valid) {
        resolvedPhone = sanitizeContactPhone(bizPhone.formatted) || bizPhone.formatted;
      } else {
        fieldErrs.otherPhone = copy.errors.otherPhone;
      }
    } else {
      const customPhone = normalizeEmployerPhone(otherPhone);
      if (customPhone.valid) {
        resolvedPhone = sanitizeContactPhone(customPhone.formatted) || customPhone.formatted;
      } else {
        fieldErrs.otherPhone = copy.errors.otherPhone;
      }
    }

    setFieldErrors((prev) => ({ ...prev, otherPhone: fieldErrs.otherPhone }));
    setFormErrors(formErrs);

    if (formErrs.length > 0 || fieldErrs.otherPhone) {
      if (formErrs.length > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (fieldErrs.otherPhone) {
        const el = document.getElementById('field-other-phone');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
      }
      return { ok: false, resolvedPhone: '' };
    }
    return { ok: true, resolvedPhone };
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!validateStep1()) return;
      const next = getNextPostStep(1);
      setStep(next);
      if (typeof window !== 'undefined') {
        window.history.pushState({ kaamPostStep: next }, '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    if (step === 2) {
      if (!validateStep2()) return;
      const next = getNextPostStep(2);
      setStep(next);
      if (typeof window !== 'undefined') {
        window.history.pushState({ kaamPostStep: next }, '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handlePrevStep = () => {
    const prev = getPrevPostStep(step, hasSignedInProfile);
    if (prev !== step) {
      setFormErrors([]);
      setStep(prev);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const finalizeJobSubmission = async (
    targetUid: string,
    resolvedPhone: string,
    verifiedPhone?: string
  ) => {
    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmitting(true);

    try {
      const cleanDigits = (
        verifiedPhone ||
        session.phone ||
        fromNepaliDigits(businessForm.phone).replace(/\D/g, '').slice(-10)
      ).slice(-10);

      // Ensure employer profile exists (never create duplicate)
      let activeProfile = profile || (await fetchOwnEmployerProfile(targetUid));
      if (!activeProfile) {
        const cleanBiz = businessForm.businessName.trim();
        const cleanContact = businessForm.contactName.trim();
        const cleanPan = normalizeEmployerPan(businessForm.panNumber);
        if (!cleanBiz || !cleanContact || !businessForm.district || !cleanPan) {
          setStep(1);
          return;
        }
        await createEmployerProfile(targetUid, {
          businessName: cleanBiz,
          contactName: cleanContact,
          phone: cleanDigits,
          panNumber: cleanPan,
          district: businessForm.district,
        });
        activeProfile = {
          id: targetUid,
          businessName: cleanBiz,
          contactName: cleanContact,
          phone: cleanDigits,
          panNumber: cleanPan,
          district: businessForm.district,
          verified: false,
        };
      }
      setProfile(activeProfile);

      // Create the job (published if PAN verified, pending if unverified)
      const { fetchEmployerOpenKaamJobCount, submitVerifiedEmployerKaamJobToFirestore } =
        await import('../lib/firebase');

      const freshCount = await fetchEmployerOpenKaamJobCount(targetUid, todayAd);
      setOpenJobsCount(freshCount);
      if (freshCount >= MAX_OPEN_KAAM_JOBS) {
        setFormErrors([copy.errors.openJobsLimit]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const roleLabelEn =
        workType === 'other'
          ? otherWorkType.trim()
          : workType
            ? WORK_TYPE_META[workType].en
            : 'Worker';
      const roleLabelNe =
        workType === 'other'
          ? otherWorkType.trim()
          : workType
            ? WORK_TYPE_META[workType].ne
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

      const cleanBusiness = activeProfile.businessName.trim();
      const cleanNote = note.trim();
      const locationSummary = cleanArea ? `${cleanArea}, ${district}` : district;

      // Never embed phone numbers or private contact names in public job text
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
      if (cleanNote) {
        descLines.push('', `Additional note: ${cleanNote}`);
      }

      const reqLines: string[] = [
        `- Role: ${roleLabelEn} (${roleLabelNe})`,
        `- Experience: ${expLabelEn} (${expLabelNe})`,
        `- Shift: ${shiftLabelEn}`,
        `- Location: ${locationSummary}`,
      ];

      const howToApplyText = `Contact ${cleanBusiness} directly on JobsGhar Kaam (Call or WhatsApp).`;
      const resolvedJobType = mapShiftToJobType(shift);
      const resolvedExperience = mapExperienceLevel(experience);
      const resolvedDeadline = addDaysAd(todayAd, 30);

      const saved = await submitVerifiedEmployerKaamJobToFirestore({
        employerUid: targetUid,
        businessName: cleanBusiness,
        contactName: activeProfile.contactName,
        contactPhone: resolvedPhone,
        title: publicTitle,
        location: district,
        jobType: resolvedJobType,
        experienceLevel: resolvedExperience,
        salary: formattedSalary,
        description: descLines.join('\n').slice(0, 5000),
        requirementsText: reqLines.join('\n').slice(0, 5000),
        howToApply: howToApplyText.slice(0, 1500),
        deadline: resolvedDeadline,
        todayAd,
        panVerified: Boolean(activeProfile.verified),
        contactCall,
        contactWhatsapp,
        acceptInterest,
        callFromMin,
        callToMin,
      });

      if (!saved || !saved.jobId) {
        throw new Error('Missing saved job document ID from Firestore.');
      }

      setOpenJobsCount(freshCount + 1);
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
        status: saved.status,
      });
      setLinkCopied(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('[JobsGhar] Failed to save Kaam job:', err);
      const { reason, technicalLine } = describeFirestoreFailure(err, 'public');
      setFormErrors([reason]);
      setTechnicalError(technicalLine);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (step < 3) {
      handleNextStep();
      return;
    }

    if (honeypot.trim().length > 0) {
      setTechnicalError('');
      setFieldErrors({});
      setFormErrors([copy.errors.honeypot]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    const step3Check = validateStep3();
    if (!step3Check.ok) {
      return;
    }

    const resolvedPhone = step3Check.resolvedPhone;

    // Require Reverse SMS + 6-digit PIN employer auth only at publish step if signed out
    if (!employerUid) {
      pendingSubmissionRef.current = { resolvedPhone };
      setAuthModalTab('signup');
      setAuthModalOpen(true);
      return;
    }

    await finalizeJobSubmission(employerUid, resolvedPhone);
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
        <div className="max-w-2xl mx-auto rounded-2xl border border-primary-line bg-surface p-6 sm:p-10 text-center space-y-6">
          <div className="flex justify-center">
            <AnimatedCheckBadge />
          </div>

          <SlideInBlock className="space-y-3">
            <h1 lang="ne" className="font-heading text-xl sm:text-2xl font-bold text-primary-text leading-[1.45] tracking-normal">
              {submittedJob.status === 'pending'
                ? 'तपाईंको जागिर जाँचका लागि पठाइयो। तपाईंको PAN प्रमाणित भएपछि जागिर देखिन्छ।'
                : copy.successTitleNe}
            </h1>
            {submittedJob.status === 'pending' && (
              <p lang="ne" className="text-sm sm:text-base text-ink leading-[1.6]">
                जागिर पाएपछि बन्द गर्न वा परिवर्तन गर्न &apos;मेरो जागिर व्यवस्थापन&apos; मा आफ्नो मोबाइल
                नम्बर र ६ अंकको PIN ले जानुहोस्।
              </p>
            )}
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm font-semibold text-primary-text">
              <span lang={lang === 'ne' ? 'ne' : undefined}>{copy.referenceLabel}</span>
              <span className="font-mono font-bold text-ink">
                {submittedJob.referenceNumber}
              </span>
            </div>
            <p className="text-sm text-muted leading-[1.45]">
              {submittedJob.title} — {submittedJob.businessName}
            </p>
          </SlideInBlock>

          {submittedJob.status === 'published' && (
            <SlideInBlock
              delay={0.08}
              className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 text-left space-y-3"
            >
              <div className="space-y-0.5 text-center">
                <p className="font-heading text-sm sm:text-base font-bold text-primary-text leading-[1.45] tracking-normal">
                  {copy.shareHeadingNe}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'toneSoft', tone: 'green', size: 'lg' })}
                >
                  <WhatsAppIcon />
                  <span>{copy.whatsappShareEn}</span>
                </a>

                <a
                  href={viberShareUrl}
                  className={buttonVariants({ variant: 'toneSoft', tone: 'violet', size: 'lg' })}
                >
                  <ViberIcon />
                  <span>{copy.viberShareEn}</span>
                </a>

                <a
                  href={facebookShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'toneSoft', tone: 'blue', size: 'lg' })}
                >
                  <FacebookIcon />
                  <span>{copy.facebookShareEn}</span>
                </a>

                <a
                  href={messengerShareUrl}
                  className={buttonVariants({ variant: 'toneSoft', tone: 'cyan', size: 'lg' })}
                >
                  <Icon icon={MessageCircle} size="md" />
                  <span>{copy.messengerShareEn}</span>
                </a>

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={() => void handleCopyShareLink()}
                  className="col-span-2 sm:col-span-1"
                  leadingIcon={
                    linkCopied ? (
                      <Icon icon={Check} size="md" tone="green" />
                    ) : (
                      <Icon icon={Copy} size="md" />
                    )
                  }
                >
                  <span>{linkCopied ? copy.copiedShareEn : copy.copyShareEn}</span>
                </Button>
              </div>
            </SlideInBlock>
          )}

          <SlideInBlock
            delay={0.14}
            className="pt-1 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3"
          >
            {submittedJob.status === 'published' && (
              <Link
                to={`/jobs/${submittedJob.slug}`}
                className={buttonVariants({ variant: 'primary', size: 'lg' })}
              >
                <span>{copy.viewPostedJobBtn}</span>
                <Icon icon={ArrowRight} size="md" />
              </Link>
            )}

            <Link
              to="/kaam/employer/jobs"
              className={buttonVariants({
                variant: submittedJob.status === 'pending' ? 'primary' : 'secondary',
                size: 'lg',
              })}
            >
              <span>मेरो जागिर व्यवस्थापन</span>
              {submittedJob.status === 'pending' && (
                <Icon icon={ArrowRight} size="md" />
              )}
            </Link>

            {(openJobsCount === null || openJobsCount < MAX_OPEN_KAAM_JOBS) && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={resetForm}
              >
                <span>{copy.postAnotherNe}</span>
              </Button>
            )}

            <Link to="/kaam" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <span>{copy.browseJobsNe}</span>
            </Link>
          </SlideInBlock>
        </div>
      </div>
    );
  }

  const progressPct = hasSignedInProfile
    ? step === 2
      ? '50%'
      : '100%'
    : step === 1
      ? '33.33%'
      : step === 2
        ? '66.66%'
        : '100%';

  return (
    <div className="page-container py-6 sm:py-9">
      <div className="max-w-2xl mx-auto space-y-5">
        <KaamHero
          compact
          variant="employer"
          eyebrow={copy.eyebrow}
          titleNe={copy.title}
          subtitle={copy.subtitle}
          switchLink={{
            to: '/post-job',
            label: `← ${copy.backToChooser}`,
          }}
        />

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 text-sm text-rose-900 font-medium leading-[1.5]"
          >
            {authError}
          </div>
        )}

        {!session.ready || (employerUid && profileLoading) ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
            <span>{copy.checkingAccount}</span>
          </div>
        ) : session.isEmployee ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-6 sm:p-8 space-y-4">
            <div className="flex items-start gap-3">
              <IconPod
                size="md"
                tone={ICON_TONE_META.verified.tone}
                look={ICON_TONE_META.verified.look}
                icon={ShieldCheck}
                className="shrink-0"
              />
              <div className="space-y-1.5">
                <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.4]">
                  {lang === 'ne'
                    ? 'तपाईं कामदार खातामा साइन इन हुनुहुन्छ'
                    : 'Signed in as a Worker'}
                </h2>
                <p className="text-sm text-muted leading-[1.5]">
                  {lang === 'ne'
                    ? 'जागिर पोस्ट गर्न रोजगारदाता (Employer) मोबाइल नम्बरबाट साइन इन हुनुपर्छ।'
                    : 'Posting a Kaam job requires an Employer account. Sign out first to switch.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                leadingIcon={<Icon icon={LogOut} size="md" />}
              >
                <span>{lang === 'ne' ? 'साइन आउट गरी रोजगारदाता खाता खोल्नुहोस्' : 'Sign Out & Post as Employer'}</span>
              </Button>
              <Link to="/kaam/profile" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <span>{lang === 'ne' ? 'कामदार प्रोफाइलमा जानुहोस्' : 'Go to Worker Profile'}</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Step indicator directly under compact hero: dots in blue, amber, cyan */}
            <div className="space-y-2.5 px-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm font-semibold">
                {!hasSignedInProfile && (
                  <>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        step === 1 ? 'text-navy font-bold' : 'text-muted'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold tabular-nums tone-tile-blue ${
                          step === 1 ? 'ring-2 ring-[var(--tone-blue-fg)]/45' : ''
                        }`}
                      >
                        १
                      </span>
                      <span>व्यवसाय</span>
                    </span>
                    <span aria-hidden="true" className="text-muted">·</span>
                  </>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    step === 2 ? 'text-navy font-bold' : 'text-muted'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold tabular-nums tone-tile-amber ${
                      step === 2 ? 'ring-2 ring-[var(--tone-amber-fg)]/45' : ''
                    }`}
                  >
                    २
                  </span>
                  <span>काम</span>
                </span>
                <span aria-hidden="true" className="text-muted">·</span>
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    step === 3 ? 'text-navy font-bold' : 'text-muted'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold tabular-nums tone-tile-cyan ${
                      step === 3 ? 'ring-2 ring-[var(--tone-cyan-fg)]/45' : ''
                    }`}
                  >
                    ३
                  </span>
                  <span>सम्पर्क</span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-primary-soft overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
                  style={{ width: progressPct }}
                />
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-2xl border border-primary-line bg-surface p-4 sm:p-7 space-y-5"
            >

            {/* Signed-in Business Strip */}
            {employerUid && profile && (
              <div className="rounded-2xl border border-primary-line bg-primary-soft p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading text-sm sm:text-base font-bold text-ink break-words">
                      {profile.businessName}
                    </p>
                    {profile.verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--tone-green-bg)] border border-[var(--tone-green-fg)]/25 text-[var(--tone-green-fg)] text-xs font-semibold shrink-0">
                        <Icon icon={ShieldCheck} size="xs" tone="green" />
                        <span>{copy.panVerifiedBadge}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/30 text-[var(--tone-amber-fg)] text-xs font-semibold shrink-0">
                        <Icon icon={Clock} size="xs" tone="amber" />
                        <span>PAN जाँचमा</span>
                      </span>
                    )}
                  </div>
                  {openJobsCount !== null && (
                    <p className="text-xs font-medium text-muted tabular-nums">
                      {copy.openJobsQuotaLabel(openJobsCount, MAX_OPEN_KAAM_JOBS)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/kaam/employer/jobs"
                    className={buttonVariants({ variant: 'secondary', size: 'lg' })}
                  >
                    मेरो जागिर व्यवस्थापन
                  </Link>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={authBusy}
                    onClick={() => void handleSignOut()}
                    leadingIcon={<Icon icon={LogOut} size="sm" />}
                  >
                    <span>{SITE_COPY[lang].kaam.employer.signOutBtn}</span>
                  </Button>
                </div>
              </div>
            )}

            {openJobsError && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--tone-amber-fg)]/35 bg-[var(--tone-amber-bg)] p-3.5 text-xs sm:text-sm text-[var(--tone-amber-fg)]"
              >
                {openJobsError}
              </div>
            )}

            {isLimitReached && (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--tone-amber-fg)]/35 bg-[var(--tone-amber-bg)] p-4 flex items-start gap-3"
              >
                <IconPod
                  size="sm"
                  tone={ICON_TONE_META.deadline.tone}
                  look={ICON_TONE_META.deadline.look}
                  icon={AlertTriangle}
                  className="mt-0.5"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--tone-amber-fg)] leading-[1.45]">
                    {copy.limitReachedTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-ink leading-[1.5]">
                    {copy.limitReachedBody}
                  </p>
                </div>
              </div>
            )}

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
                className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 rounded-2xl p-4 space-y-1.5"
              >
                <p className="text-sm font-semibold text-rose-900 leading-[1.45]">
                  {copy.checkErrorsHeading}
                </p>
                <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 dark:text-rose-200 space-y-1 leading-[1.45]">
                  {formErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
                {technicalError && (
                  <p className="text-xs font-mono text-rose-700 dark:text-rose-300 pt-1.5 mt-1.5 border-t border-rose-200 break-words">
                    {copy.technicalCode} {technicalError}
                  </p>
                )}
              </div>
            )}

            {/* Step Content (Lazy-loaded per step) */}
            <Suspense
              fallback={
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted">
                  <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
                  <span>लोड हुँदैछ...</span>
                </div>
              }
            >
              {step === 1 && !hasSignedInProfile && (
                <LazyPostStepBusiness
                  businessForm={businessForm}
                  businessFieldErrors={businessFieldErrors}
                  onChangeBusinessForm={setBusinessForm}
                  onClearBusinessError={(field) =>
                    setBusinessFieldErrors((prev) => ({ ...prev, [field]: undefined }))
                  }
                  lang={lang}
                  nepaliTypingEnabled={nepaliTypingEnabled}
                  onToggleNepaliTyping={toggleNepaliTyping}
                  getNepaliPreview={getNepaliPreview}
                />
              )}

              {step === 2 && (
                <LazyPostStepWork
                  todayAd={todayAd}
                  lang={lang}
                  nepaliTypingEnabled={nepaliTypingEnabled}
                  onToggleNepaliTyping={toggleNepaliTyping}
                  getNepaliPreview={getNepaliPreview}
                  workType={workType}
                  setWorkType={setWorkType}
                  otherWorkType={otherWorkType}
                  setOtherWorkType={setOtherWorkType}
                  workersCount={workersCount}
                  setWorkersCount={setWorkersCount}
                  setWorkersCountDirect={setWorkersCount}
                  district={district}
                  setDistrict={setDistrict}
                  area={area}
                  setArea={setArea}
                  payUnit={payUnit}
                  setPayUnit={setPayUnit}
                  payAmount={payAmount}
                  setPayAmount={setPayAmount}
                  payNegotiable={payNegotiable}
                  setPayNegotiable={setPayNegotiable}
                  shift={shift}
                  setShift={setShift}
                  benefits={benefits}
                  onToggleBenefit={toggleBenefit}
                  experience={experience}
                  setExperience={setExperience}
                  startUrgent={startUrgent}
                  setStartUrgent={setStartUrgent}
                  startDate={startDate}
                  setStartDate={setStartDate}
                  note={note}
                  setNote={setNote}
                  fieldErrors={fieldErrors}
                  clearFieldError={clearFieldError}
                  optionalExpanded={optionalExpanded}
                  setOptionalExpanded={setOptionalExpanded}
                />
              )}

              {step === 3 && (
                <LazyPostStepContact
                  lang={lang}
                  isSignedIn={Boolean(employerUid)}
                  businessPhoneDisplay={profile?.phone || businessForm.phone}
                  phoneMode={phoneMode}
                  setPhoneMode={setPhoneMode}
                  otherPhone={otherPhone}
                  setOtherPhone={setOtherPhone}
                  contactCall={contactCall}
                  contactWhatsapp={contactWhatsapp}
                  acceptInterest={acceptInterest}
                  onChangeContactFlags={(next) => {
                    setContactCall(next.contactCall);
                    setContactWhatsapp(next.contactWhatsapp);
                    setAcceptInterest(next.acceptInterest);
                  }}
                  callFromMin={callFromMin}
                  callToMin={callToMin}
                  onChangeCallHours={(nextFrom, nextTo) => {
                    setCallFromMin(nextFrom);
                    setCallToMin(nextTo);
                  }}
                  onOpenSignIn={() => {
                    pendingSubmissionRef.current = null;
                    setAuthModalTab('signin');
                    setAuthModalOpen(true);
                  }}
                  fieldErrors={fieldErrors}
                  clearFieldError={clearFieldError}
                />
              )}
            </Suspense>

            {/* Sticky Bottom Bar */}
            <PostFieldStickyBar>
              {(step === 3 || (step === 2 && !hasSignedInProfile)) ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={submitting}
                  onClick={handlePrevStep}
                  leadingIcon={<Icon icon={ArrowLeft} size="md" />}
                >
                  <span>पछाडि</span>
                </Button>
              ) : (
                <span />
              )}

              {step < 3 ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={isLimitReached}
                  onClick={handleNextStep}
                >
                  <span>अर्को</span>
                  <Icon icon={ArrowRight} size="md" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="finish"
                  size="lg"
                  loading={submitting}
                  disabled={isLimitReached}
                >
                  <span>{submitting ? copy.submittingBtnNe : 'जागिर पोस्ट गर्नुहोस्'}</span>
                </Button>
              )}
            </PostFieldStickyBar>
          </form>
          </>
        )}
      </div>

      {authModalOpen && (
        <Suspense fallback={null}>
          <LazyKaamAuthModal
            open={authModalOpen}
            initialTab={authModalTab}
            defaultRole="employer"
            lockedRole="employer"
            initialPhone={businessForm.phone}
            initialName={businessForm.contactName}
            title={
              authModalTab === 'signup'
                ? lang === 'ne'
                  ? 'जागिर पोस्ट गर्न नम्बर प्रमाणित गर्नुहोस्'
                  : 'Verify mobile to post job'
                : lang === 'ne'
                  ? 'रोजगारदाता साइन इन'
                  : 'Employer Sign In'
            }
            onClose={() => {
              pendingSubmissionRef.current = null;
              setAuthModalOpen(false);
            }}
            onSuccess={(res: KaamLoginResponse) => {
              const pending = pendingSubmissionRef.current;
              pendingSubmissionRef.current = null;
              setAuthModalOpen(false);
              if (pending) {
                void finalizeJobSubmission(res.uid, pending.resolvedPhone, res.phone);
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

function PostFieldStickyBar({ children }: { children: React.ReactNode }) {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const el = barRef.current;
    if (!el) return;
    const sync = () => {
      root.style.setProperty('--jg-sticky-bar-h', `${el.offsetHeight}px`);
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.setProperty('--jg-sticky-bar-h', '0px');
    };
  }, []);

  return (
    <div
      ref={barRef}
      style={{ bottom: 'var(--jg-cookie-h, 0px)' }}
      className="sticky z-20 -mx-4 sm:-mx-7 px-4 sm:px-7 py-3 bg-surface/95 backdrop-blur border-t border-primary-line rounded-b-2xl flex items-center justify-between gap-3"
    >
      {children}
    </div>
  );
}
