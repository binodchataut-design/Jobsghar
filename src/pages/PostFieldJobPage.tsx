import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CallHoursPicker } from '../components/kaam/CallHoursPicker';
import { ContactModePicker } from '../components/kaam/ContactModePicker';
import { isValidCallWindow } from '../lib/callHours';
import { canSaveContactFlags } from '../lib/interestHelpers';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Bike,
  Briefcase,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  ConciergeBell,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Flame,
  Hammer,
  HardHat,
  Home,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Minus,
  Paintbrush,
  Phone,
  Plus,
  Ruler,
  Scissors,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
  Store,
  UtensilsCrossed,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { EmployerProfile, ExperienceLevel, JobType } from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import { addDaysAd, adToBs, daysBetweenAd, fromNepaliDigits } from '../lib/bsDate';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { isLikelyNepalMobile, sanitizeContactPhone } from '../lib/phone';
import { useNepaliTyping } from '../lib/nepaliTyping';
import { trackPostJobSubmitted } from '../lib/analytics';
import {
  createEmployerProfile,
  employerLoginEmail,
  fetchOwnEmployerProfile,
  mapEmployerAuthError,
  normalizeEmployerPan,
  normalizeEmployerPhone,
  registerEmployerAccount,
  signInEmployerWithPhone,
  signOutEmployer,
  subscribeEmployerAuth,
} from '../lib/employerProfile';
import {
  SITE_COPY,
  toLocalizedDigits,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { Link } from '../lib/router';
import { PageHeader } from '../components/PageHeader';
import { NepaliTypingPreview, NepaliTypingToggle } from '../components/NepaliTypingToggle';
import {
  EMPTY_EMPLOYER_BUSINESS_FORM,
  KaamEmployerBusinessFields,
  validateEmployerBusinessForm,
  type EmployerBusinessFieldKey,
  type EmployerBusinessFormState,
} from '../components/KaamEmployerBusinessFields';
import { AnimatedCheckBadge, SlideInBlock } from '../components/MotionPrimitives';
import { FacebookIcon, ViberIcon, WhatsAppIcon } from '../components/jobDetail/JobDetailHeader';

const FIELD_DRAFT_KEY = 'jobsghar_kaam_employer_job_draft_v2';
const MAX_OPEN_KAAM_JOBS = 10;

const POST_FIELD_WORK_TYPES = [
  { key: 'cook', en: 'Cook / Chef', ne: 'कुक', icon: ChefHat },
  { key: 'kitchenHelper', en: 'Kitchen helper', ne: 'भान्सा सहयोगी', icon: UtensilsCrossed },
  { key: 'waiter', en: 'Waiter / Waitress', ne: 'वेटर', icon: ConciergeBell },
  { key: 'housekeeping', en: 'Housekeeping / Room attendant', ne: 'हाउसकिपिङ', icon: BedDouble },
  { key: 'shopHelper', en: 'Shop helper', ne: 'पसल सहयोगी', icon: ShoppingBag },
  { key: 'martHelper', en: 'Mart / supermarket helper', ne: 'मार्ट सहयोगी', icon: Store },
  { key: 'cashier', en: 'Cashier / Billing', ne: 'क्यासियर', icon: CreditCard },
  { key: 'dishwasher', en: 'Dishwasher', ne: 'भाँडा माझ्ने', icon: Sparkles },
  { key: 'barista', en: 'Barista / Tea & coffee maker', ne: 'चिया बनाउने', icon: Coffee },
  { key: 'receptionist', en: 'Hotel receptionist / Front desk', ne: 'रिसेप्सनिस्ट', icon: Building2 },
  { key: 'bakeryStaff', en: 'Bakery / Sweets helper', ne: 'बेकरी सहयोगी', icon: UtensilsCrossed },
  { key: 'driver', en: 'Driver', ne: 'ड्राइभर', icon: Car },
  { key: 'helper', en: 'Helper / Labourer', ne: 'हेल्पर / मजदुर', icon: HardHat },
  { key: 'electrician', en: 'Electrician', ne: 'इलेक्ट्रिसियन', icon: Zap },
  { key: 'plumber', en: 'Plumber', ne: 'प्लम्बर', icon: Wrench },
  { key: 'mason', en: 'Mason', ne: 'डकर्मी / मिस्त्री', icon: Hammer },
  { key: 'carpenter', en: 'Carpenter', ne: 'सिकर्मी', icon: Ruler },
  { key: 'painter', en: 'Painter', ne: 'पेन्टर / रंगरोगन', icon: Paintbrush },
  { key: 'welder', en: 'Welder', ne: 'वेल्डर', icon: Flame },
  { key: 'securityGuard', en: 'Security guard', ne: 'सेक्युरिटी गार्ड', icon: Shield },
  { key: 'deliveryRider', en: 'Delivery rider', ne: 'डेलिभरी राइडर', icon: Bike },
  { key: 'cleaner', en: 'Cleaner', ne: 'सरसफाइ कामदार', icon: Sparkles },
  { key: 'tailor', en: 'Tailor', ne: 'सिलाइ / दर्जी', icon: Scissors },
  { key: 'mechanic', en: 'Mechanic', ne: 'मेकानिक', icon: Settings },
  { key: 'farmWorker', en: 'Farm worker', ne: 'कृषि कामदार', icon: Sprout },
  { key: 'domesticHelper', en: 'Domestic helper', ne: 'घरेलु कामदार', icon: Home },
  { key: 'other', en: 'Other', ne: 'अन्य', icon: Briefcase },
] as const;

type WorkTypeKey = (typeof POST_FIELD_WORK_TYPES)[number]['key'];
type PayUnitKey = 'daily' | 'monthly';
type ShiftKey = 'day' | 'night' | 'fullTime' | 'partTime';
type BenefitKey = 'food' | 'accommodation' | 'uniform' | 'overtime' | 'tips' | 'insurance';
type ExperienceKey = 'notNeeded' | 'oneYear' | 'threeYears';
type PhoneMode = 'business' | 'other';

const WORK_TYPE_KEYS: WorkTypeKey[] = POST_FIELD_WORK_TYPES.map((item) => item.key);
const WORK_TYPE_META: Record<
  WorkTypeKey,
  { en: string; ne: string; icon: LucideIcon }
> = Object.fromEntries(
  POST_FIELD_WORK_TYPES.map((item) => [item.key, { en: item.en, ne: item.ne, icon: item.icon }])
) as Record<WorkTypeKey, { en: string; ne: string; icon: LucideIcon }>;

function isPostFieldWorkTypeKey(value: unknown): value is WorkTypeKey {
  return typeof value === 'string' && value in WORK_TYPE_META;
}

const PAY_UNIT_KEYS: PayUnitKey[] = ['daily', 'monthly'];
const SHIFT_KEYS: ShiftKey[] = ['day', 'night', 'fullTime', 'partTime'];
const BENEFIT_KEYS: BenefitKey[] = [
  'food',
  'accommodation',
  'uniform',
  'overtime',
  'tips',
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
  | 'otherPhone'
  | 'note';

const FIELD_ELEMENT_IDS: Record<FieldErrorKey, string> = {
  workType: 'field-work-type',
  otherWorkType: 'field-other-work-type',
  workersCount: 'field-workers-count',
  district: 'field-district',
  area: 'field-area',
  payAmount: 'field-pay-amount',
  startDate: 'field-start-date',
  otherPhone: 'field-other-phone',
  note: 'field-note',
};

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

function BilingualLabel({
  ne,
  required,
  htmlFor,
}: {
  ne: string;
  en?: string;
  required?: boolean;
  htmlFor?: string;
}) {
  const content = (
    <span className="inline-flex flex-wrap items-baseline gap-x-1">
      <span className="text-[15px] font-semibold text-[#1F2A37] leading-[1.45] tracking-normal">
        {ne}
        {required && <span className="text-rose-600 ml-0.5">*</span>}
      </span>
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
  const employerCopy = SITE_COPY[lang].kaam.employer;
  const common = SITE_COPY[lang].common;
  const {
    enabled: nepaliTypingEnabled,
    toggle: toggleNepaliTyping,
    getPreview: getNepaliPreview,
  } = useNepaliTyping();

  const draftHydratedRef = useRef(false);

  // Auth + employer profile state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [openJobsCount, setOpenJobsCount] = useState<number | null>(null);
  const [openJobsError, setOpenJobsError] = useState('');

  // Business + password state for post-first flow (when not signed in)
  const [businessForm, setBusinessForm] = useState<EmployerBusinessFormState>(
    EMPTY_EMPLOYER_BUSINESS_FORM
  );
  const [businessFieldErrors, setBusinessFieldErrors] = useState<
    Partial<Record<EmployerBusinessFieldKey, string>>
  >({});
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [alreadyRegisteredMode, setAlreadyRegisteredMode] = useState(false);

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

  // Subscribe to non-anonymous employer auth
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unsub = subscribeEmployerAuth((u) => {
      if (u && !u.isAnonymous) {
        setUser(u);
      } else {
        setUser(null);
        setProfile(null);
        setOpenJobsCount(null);
        setOpenJobsError('');
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load employer profile & open job count once signed in
  useEffect(() => {
    if (!user) return;
    let active = true;
    setProfileLoading(true);
    setAuthError('');
    setOpenJobsError('');

    fetchOwnEmployerProfile(user.uid)
      .then(async (existing) => {
        if (!active) return;
        setProfile(existing);
        if (existing) {
          setDistrict((prev) => prev || existing.district || '');
          try {
            const { fetchEmployerOpenKaamJobCount } = await import('../lib/firebase');
            const count = await fetchEmployerOpenKaamJobCount(user.uid, todayAd);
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
  }, [user, todayAd, copy.openJobsLoadError]);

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

  const handleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOutEmployer();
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
  };

  const isLimitReached = openJobsCount !== null && openJobsCount >= MAX_OPEN_KAAM_JOBS;

  const validate = (): {
    formErrs: string[];
    fieldErrs: Partial<Record<FieldErrorKey, string>>;
    resolvedPhone: string;
  } => {
    const formErrs: string[] = [];
    const fieldErrs: Partial<Record<FieldErrorKey, string>> = {};

    if (openJobsCount !== null && openJobsCount >= MAX_OPEN_KAAM_JOBS) {
      formErrs.push(copy.errors.openJobsLimit);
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

    if (note.trim().length > 300) {
      fieldErrs.note = copy.errors.note;
    }

    return { formErrs, fieldErrs, resolvedPhone };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (honeypot.trim().length > 0) {
      setTechnicalError('');
      setFieldErrors({});
      setFormErrors([copy.errors.honeypot]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Validate business details if no profile yet
    let nextBizErrors: Partial<Record<EmployerBusinessFieldKey, string>> = {};
    if (!profile) {
      nextBizErrors = validateEmployerBusinessForm(businessForm, {
        businessName: employerCopy.errors.businessName,
        contactName: employerCopy.errors.contactName,
        phone: employerCopy.errors.phone,
        pan: employerCopy.errors.pan,
        district: employerCopy.errors.district,
      });
      if (!user) {
        try {
          employerLoginEmail(businessForm.phone);
        } catch {
          nextBizErrors.phone = employerCopy.errors.mobile;
        }
      }
    }

    // Validate password if not signed in
    let nextPassErr = '';
    let nextConfirmErr = '';
    if (!user) {
      if (password.length < 8) {
        nextPassErr = employerCopy.errors.passwordMin;
      }
      if (!alreadyRegisteredMode && confirmPassword !== password) {
        nextConfirmErr = employerCopy.errors.passwordMismatch;
      }
    }

    const { formErrs, fieldErrs, resolvedPhone } = validate();
    if (!isValidCallWindow(callFromMin, callToMin)) {
      formErrs.push('सुरु हुने समय अन्त्य हुने समयभन्दा अगाडि हुनुपर्छ। / Start call time must be before end time.');
    }
    if (!canSaveContactFlags({ contactCall, contactWhatsapp, acceptInterest })) {
      formErrs.push('कम्तीमा एउटा सम्पर्क माध्यम खुला राख्नुहोस्। / Keep at least one contact option enabled.');
    }
    const errorKeys = Object.keys(fieldErrs) as FieldErrorKey[];
    const bizErrKeys = Object.keys(nextBizErrors) as EmployerBusinessFieldKey[];

    setBusinessFieldErrors(nextBizErrors);
    setPasswordError(nextPassErr);
    setConfirmPasswordError(nextConfirmErr);

    if (
      bizErrKeys.length > 0 ||
      nextPassErr ||
      nextConfirmErr ||
      formErrs.length > 0 ||
      errorKeys.length > 0
    ) {
      setTechnicalError('');
      setFormErrors(formErrs);
      setFieldErrors(fieldErrs);
      if (formErrs.length > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (bizErrKeys.length > 0) {
        document.getElementById('post-business-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (errorKeys.length > 0) {
        const firstEl = document.getElementById(FIELD_ELEMENT_IDS[errorKeys[0]]);
        firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstEl?.focus();
      } else {
        document.getElementById('post-field-password')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmitting(true);

    try {
      let activeUser = user;
      const cleanDigits = fromNepaliDigits(businessForm.phone).replace(/\D/g, '').slice(-10);

      // Step 1: Create account or sign in inline if not signed in
      if (!activeUser) {
        if (!alreadyRegisteredMode) {
          try {
            activeUser = await registerEmployerAccount(cleanDigits, password);
          } catch (authErr) {
            const code =
              authErr && typeof authErr === 'object' && 'code' in authErr
                ? String((authErr as { code?: unknown }).code || '')
                : '';
            if (code === 'auth/email-already-in-use') {
              setAlreadyRegisteredMode(true);
              setConfirmPassword('');
              setPasswordError('यो नम्बर दर्ता भइसकेको छ — आफ्नो पासवर्ड हाल्नुहोस्');
              document.getElementById('post-field-password')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              document.getElementById('post-field-password')?.focus();
              return;
            }
            setFormErrors([mapEmployerAuthError(code, lang)]);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
          }
        } else {
          try {
            activeUser = await signInEmployerWithPhone(cleanDigits, password);
          } catch (authErr) {
            const code =
              authErr && typeof authErr === 'object' && 'code' in authErr
                ? String((authErr as { code?: unknown }).code || '')
                : '';
            setPasswordError(mapEmployerAuthError(code, lang));
            document.getElementById('post-field-password')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('post-field-password')?.focus();
            return;
          }
        }
        setUser(activeUser);
      }

      // Step 2: Ensure employer doc exists (never create duplicate)
      let activeProfile = profile || (await fetchOwnEmployerProfile(activeUser.uid));
      if (!activeProfile) {
        const cleanBiz = businessForm.businessName.trim();
        const cleanContact = businessForm.contactName.trim();
        const cleanPan = normalizeEmployerPan(businessForm.panNumber);
        await createEmployerProfile(activeUser.uid, {
          businessName: cleanBiz,
          contactName: cleanContact,
          phone: cleanDigits,
          panNumber: cleanPan,
          district: businessForm.district,
        });
        activeProfile = {
          id: activeUser.uid,
          businessName: cleanBiz,
          contactName: cleanContact,
          phone: cleanDigits,
          panNumber: cleanPan,
          district: businessForm.district,
          verified: false,
        };
      }
      setProfile(activeProfile);

      // Step 3: Create the job (published if PAN verified, pending if unverified)
      const { fetchEmployerOpenKaamJobCount, submitVerifiedEmployerKaamJobToFirestore } =
        await import('../lib/firebase');

      const freshCount = await fetchEmployerOpenKaamJobCount(activeUser.uid, todayAd);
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
        employerUid: activeUser.uid,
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
            <h1 className="font-heading text-xl sm:text-2xl font-bold text-primary-dark leading-[1.45] tracking-normal">
              {submittedJob.status === 'pending'
                ? 'तपाईंको जागिर जाँचका लागि पठाइयो। तपाईंको PAN प्रमाणित भएपछि जागिर देखिन्छ।'
                : copy.successTitleNe}
            </h1>
            {submittedJob.status === 'pending' && (
              <p className="text-sm sm:text-base text-[#1F2A37] leading-[1.6]">
                जागिर पाएपछि बन्द गर्न वा परिवर्तन गर्न &apos;मेरो जागिर व्यवस्थापन&apos; मा आफ्नो मोबाइल
                नम्बर र पासवर्डले जानुहोस्।
              </p>
            )}
            <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] text-sm font-semibold text-primary-dark">
              <span>{copy.referenceLabel}</span>
              <span className="font-mono font-bold text-[#1F2A37]">
                {submittedJob.referenceNumber}
              </span>
            </div>
            <p className="text-sm text-muted leading-[1.45]">
              {submittedJob.title} — {submittedJob.businessName}
            </p>
          </SlideInBlock>

          {submittedJob.status === 'published' && (
            /* 5-channel Share Panel */
            <SlideInBlock
              delay={0.08}
              className="rounded-2xl border border-[#0F766E]/25 bg-[#F0FDF9] p-4 sm:p-5 text-left space-y-3"
            >
              <div className="space-y-0.5 text-center">
                <p className="font-heading text-sm sm:text-base font-bold text-[#0F766E] leading-[1.45] tracking-normal">
                  {copy.shareHeadingNe}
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
          )}

          <SlideInBlock
            delay={0.14}
            className="pt-1 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3"
          >
            {submittedJob.status === 'published' && (
              <Link to={`/jobs/${submittedJob.slug}`} className="btn-primary min-h-[48px] justify-center">
                <span>{copy.viewPostedJobBtn}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}

            <Link
              to="/kaam/employer/jobs"
              className={`${
                submittedJob.status === 'pending' ? 'btn-primary' : 'btn-secondary'
              } min-h-[48px] justify-center`}
            >
              <span>मेरो जागिर व्यवस्थापन / Manage my job</span>
              {submittedJob.status === 'pending' && (
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </Link>

            {(openJobsCount === null || openJobsCount < MAX_OPEN_KAAM_JOBS) && (
              <button
                type="button"
                onClick={resetForm}
                className="btn-secondary min-h-[48px] justify-center cursor-pointer"
              >
                <span>{copy.postAnotherNe}</span>
              </button>
            )}

            <Link to="/kaam" className="btn-secondary min-h-[48px] justify-center">
              <span>{copy.browseJobsNe}</span>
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
          title={copy.title}
          subtitle={copy.subtitle}
          topBar={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary leading-[1.45] tracking-normal">
                {copy.eyebrow}
              </span>
              <Link
                to="/post-job"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-[#D3E4F6] text-xs font-semibold text-primary-dark hover:border-primary transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{copy.backToChooser}</span>
              </Link>
            </div>
          }
        />

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 font-medium leading-[1.5]"
          >
            {authError}
          </div>
        )}

        {!authReady || (user && profileLoading) ? (
          <div className="ui-card p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Loader2 className="w-5 h-5 animate-spin text-[#0F766E] shrink-0" aria-hidden="true" />
            <span>{copy.checkingAccount}</span>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-4 sm:p-7 space-y-6"
          >
            {user && profile ? (
              /* Read-only Business Banner when signed in */
              <div
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  profile.verified
                    ? 'border-emerald-200 bg-emerald-50/75'
                    : 'border-[#DCEBFA] bg-[#EAF3FC]/75'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <p
                    className={`text-xs font-semibold ${
                      profile.verified ? 'text-emerald-800' : 'text-primary-dark'
                    }`}
                  >
                    {profile.verified
                      ? copy.verifiedBusinessLabel
                      : 'व्यवसाय विवरण · PAN प्रमाणित भएपछि जागिर प्रकाशित हुन्छ'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] break-words">
                      {profile.businessName}
                    </h2>
                    {profile.verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-semibold shrink-0">
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copy.panVerifiedBadge}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF7E8] border border-[#F5A623]/40 text-[#9A5B00] text-xs font-semibold shrink-0">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>PAN जाँचमा</span>
                      </span>
                    )}
                  </div>
                  {openJobsCount !== null && (
                    <p
                      className={`text-xs font-medium tabular-nums ${
                        profile.verified ? 'text-emerald-900' : 'text-muted'
                      }`}
                    >
                      {copy.openJobsQuotaLabel(openJobsCount, MAX_OPEN_KAAM_JOBS)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/kaam/employer/jobs"
                    className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    मेरो जागिर व्यवस्थापन / Manage my job
                  </Link>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-primary-dark cursor-pointer shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{SITE_COPY[lang].kaam.employer.signOutBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Section (a): Business Details for new/unprofiled employers */
              <div
                id="post-business-section"
                className="rounded-2xl border border-[#DCEBFA] bg-[#F8FBFF] p-4 sm:p-5 space-y-4"
              >
                <div className="space-y-0.5">
                  <h2 className="font-heading text-base sm:text-lg font-bold text-primary-dark leading-[1.4]">
                    क. व्यवसायको विवरण · Business details
                  </h2>
                  <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                    {employerCopy.privacyBadge}
                  </p>
                </div>
                <KaamEmployerBusinessFields
                  form={businessForm}
                  fieldErrors={businessFieldErrors}
                  onChange={setBusinessForm}
                  onClearError={(field) =>
                    setBusinessFieldErrors((prev) => ({ ...prev, [field]: undefined }))
                  }
                  lang={lang}
                  nepaliTypingEnabled={nepaliTypingEnabled}
                  onToggleNepaliTyping={toggleNepaliTyping}
                  getNepaliPreview={getNepaliPreview}
                  nepalMobileSoftHint={common.nepalMobileSoftHint}
                  idPrefix="post-biz"
                  copy={{
                    mobileNe: employerCopy.mobileNe,
                    phonePlaceholder: employerCopy.phonePlaceholder,
                    businessNameNe: employerCopy.businessNameNe,
                    businessNamePlaceholder: employerCopy.businessNamePlaceholder,
                    contactNameNe: employerCopy.contactNameNe,
                    contactNamePlaceholder: employerCopy.contactNamePlaceholder,
                    panNe: employerCopy.panNe,
                    panPlaceholder: employerCopy.panPlaceholder,
                    panHelper: employerCopy.panHelper,
                    districtNe: employerCopy.districtNe,
                    districtPlaceholder: employerCopy.districtPlaceholder,
                  }}
                />
              </div>
            )}

            {openJobsError && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900"
              >
                {openJobsError}
              </div>
            )}

            {isLimitReached && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-300 bg-[#FEF7E8] p-4 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-[#9A5B00] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#7C4800] leading-[1.45]">
                    {copy.limitReachedTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#8A5200] leading-[1.5]">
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

            <div className="rounded-xl border border-[#DCEBFA] bg-[#EAF3FC]/75 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm">
              <ShieldCheck
                className="w-5 h-5 text-primary shrink-0 mt-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="text-primary-dark font-medium leading-[1.5] tracking-normal">
                  {SITE_COPY.ne.kaam.safetyLine}
                </p>
                {lang === 'en' && (
                  <p className="text-muted leading-relaxed">
                    {SITE_COPY.en.kaam.safetyLine}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <NepaliTypingToggle
                enabled={nepaliTypingEnabled}
                onToggle={toggleNepaliTyping}
              />
            </div>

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
                  const item = WORK_TYPE_META[key];
                  const Icon = item.icon;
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
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer active:scale-[0.98] ${
                        selected
                          ? 'bg-primary-dark border-primary-dark text-white shadow-sm'
                          : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-primary hover:bg-[#EAF3FC]/70'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          selected ? 'text-white' : 'text-primary'
                        }`}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                          {item.ne}
                        </span>
                        {lang === 'en' && (
                          <span
                            className={`block text-[11px] leading-tight truncate ${
                              selected ? 'text-white/85' : 'text-muted'
                            }`}
                          >
                            {item.en}
                          </span>
                        )}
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
                        : 'border-[#D3E4F6] focus:border-primary'
                    }`}
                  />
                  <NepaliTypingPreview
                    preview={getNepaliPreview(otherWorkType)}
                    onApply={(txt) => {
                      setOtherWorkType(txt.slice(0, 60));
                      clearFieldError('otherWorkType');
                    }}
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
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-[#D3E4F6] text-primary-dark hover:border-primary disabled:opacity-40 cursor-pointer active:scale-95 transition-all"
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
                  className="w-16 min-h-[44px] text-center bg-transparent text-base font-bold text-primary-dark tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  aria-label={copy.workersIncreaseAria}
                  onClick={() => {
                    setWorkersCount((c) => Math.min(99, c + 1));
                    clearFieldError('workersCount');
                  }}
                  disabled={workersCount >= 99}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] text-primary-dark hover:border-primary disabled:opacity-40 cursor-pointer active:scale-95 transition-all"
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
                      : 'border-[#D3E4F6] focus:border-primary'
                  }`}
                >
                  <option value="">{copy.districtSelectPlaceholder}</option>
                  {NEPAL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {translateLocation(d, 'ne')}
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
                      : 'border-[#D3E4F6] focus:border-primary'
                  }`}
                />
                <NepaliTypingPreview
                  preview={getNepaliPreview(area)}
                  onApply={(txt) => {
                    setArea(txt.slice(0, 80));
                    clearFieldError('area');
                  }}
                />
                {fieldErrors.area && (
                  <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                    {fieldErrors.area}
                  </p>
                )}
              </div>
            </div>

            {/* 4. Pay (Daily / Monthly / Negotiable + amount) */}
            <div className="space-y-2.5">
              <BilingualLabel ne={copy.payLabelNe} en={copy.payLabelEn} required={!payNegotiable} />
              <div className="grid grid-cols-2 gap-2">
                {PAY_UNIT_KEYS.map((unitKey) => {
                  const selected = payUnit === unitKey;
                  const unit = copy.payUnits[unitKey];
                  return (
                    <button
                      key={unitKey}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPayUnit(unitKey)}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                        selected
                          ? 'bg-primary border-primary text-white'
                          : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                        {unit.ne}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-primary-dark pointer-events-none">
                    रु.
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
                    className={`w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl border text-sm font-medium focus:outline-none ${
                      payNegotiable
                        ? 'bg-slate-100 border-[#E2ECF7] text-muted'
                        : fieldErrors.payAmount
                          ? 'bg-[#F8FBFF] focus:bg-white border-rose-400 focus:border-rose-500'
                          : 'bg-[#F8FBFF] focus:bg-white border-[#D3E4F6] focus:border-primary'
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
                    className="w-5 h-5 accent-primary-dark rounded shrink-0"
                  />
                  <span className="text-sm font-semibold text-primary-dark leading-[1.4] tracking-normal">
                    {copy.negotiableLabelNe}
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
                          ? 'bg-primary-dark border-primary-dark text-white'
                          : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                        {s.ne}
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
                          ? 'bg-[#EAF3FC] border-primary text-primary-dark font-semibold'
                          : 'bg-white border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          selected ? 'text-primary' : 'text-[#9CB3CC]'
                        }`}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                      <span className="text-sm leading-[1.4] tracking-normal">{b.ne}</span>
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
                      className={`min-h-[46px] px-2.5 sm:px-3 py-2 rounded-xl border text-center transition-all cursor-pointer ${
                        selected
                          ? 'bg-primary border-primary text-white'
                          : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                      }`}
                    >
                      <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                        {exp.ne}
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
                      ? 'bg-[#EAF3FC] border-primary text-primary-dark'
                      : 'bg-[#F8FBFF] border-[#D3E4F6] text-[#1F2A37]'
                  }`}
                >
                  <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                    {copy.urgentStartLabelNe}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      startUrgent ? 'bg-primary' : 'bg-slate-300'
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
                    className="block text-xs font-medium text-muted leading-[1.4]"
                  >
                    {copy.startDateLabelNe}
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
                        : 'border-[#D3E4F6] focus:border-primary'
                    }`}
                  />
                  {!startUrgent && startDateBs && (
                    <p className="text-xs font-medium text-primary tabular-nums">
                      वि.सं.: {startDateBs.formattedNe}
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

            {/* 9. Short Note (Max 300 chars) */}
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <BilingualLabel htmlFor="field-note" ne={copy.noteLabelNe} en={copy.noteLabelEn} />
                <span className="text-xs font-medium text-muted tabular-nums shrink-0">
                  {toLocalizedDigits(note.length, lang)} / {toLocalizedDigits(300, lang)}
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
                    : 'border-[#D3E4F6] focus:border-primary'
                }`}
              />
              <NepaliTypingPreview
                preview={getNepaliPreview(note)}
                onApply={(txt) => {
                  setNote(txt.slice(0, 300));
                  clearFieldError('note');
                }}
              />
              {fieldErrors.note && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.note}
                </p>
              )}
            </div>

            {/* 10. Phone for this job (Business phone or another number) */}
            <div className="rounded-2xl border border-[#D3E4F6] bg-[#EAF3FC]/55 p-4 space-y-3">
              <div className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-primary-dark shrink-0 mt-1" strokeWidth={1.9} aria-hidden="true" />
                <BilingualLabel ne={copy.phoneForJobNe} en={copy.phoneForJobEn} required />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  aria-pressed={phoneMode === 'business'}
                  onClick={() => {
                    setPhoneMode('business');
                    clearFieldError('otherPhone');
                  }}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    phoneMode === 'business'
                      ? 'bg-primary-dark border-primary-dark text-white shadow-sm'
                      : 'bg-white border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                  }`}
                >
                  <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                    {copy.useBusinessPhoneNe}
                  </span>
                  <span
                    className={`block text-xs font-medium tabular-nums ${
                      phoneMode === 'business' ? 'text-[#DCEBFA]' : 'text-muted'
                    }`}
                  >
                    {profile?.phone || businessForm.phone || '—'}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={phoneMode === 'other'}
                  onClick={() => {
                    setPhoneMode('other');
                    clearFieldError('otherPhone');
                  }}
                  className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    phoneMode === 'other'
                      ? 'bg-primary-dark border-primary-dark text-white shadow-sm'
                      : 'bg-white border-[#D3E4F6] text-[#1F2A37] hover:border-primary'
                  }`}
                >
                  <span className="block text-sm font-semibold leading-[1.4] tracking-normal">
                    {copy.useOtherPhoneNe}
                  </span>
                </button>
              </div>

              {phoneMode === 'other' && (
                <div className="space-y-1.5">
                  <input
                    id="field-other-phone"
                    type="tel"
                    maxLength={20}
                    value={otherPhone}
                    aria-invalid={Boolean(fieldErrors.otherPhone)}
                    onChange={(e) => {
                      setOtherPhone(e.target.value);
                      clearFieldError('otherPhone');
                    }}
                    placeholder={copy.otherPhonePlaceholder}
                    className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white border text-sm font-medium tabular-nums focus:outline-none ${
                      fieldErrors.otherPhone
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-[#D3E4F6] focus:border-primary'
                    }`}
                  />
                  {!fieldErrors.otherPhone &&
                    otherPhone.trim().length > 0 &&
                    !isLikelyNepalMobile(otherPhone) && (
                      <p className="text-xs text-[#9A5B00] leading-[1.45]">
                        {common.nepalMobileSoftHint}
                      </p>
                    )}
                </div>
              )}

              {fieldErrors.otherPhone && (
                <p role="alert" className="text-xs text-rose-600 leading-[1.45]">
                  {fieldErrors.otherPhone}
                </p>
              )}

              <p className="flex items-start gap-1.5 text-xs text-primary-dark leading-[1.45] tracking-normal">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{copy.phonePrivacyNoteNe}</span>
              </p>

              <ContactModePicker
                contactCall={contactCall}
                contactWhatsapp={contactWhatsapp}
                acceptInterest={acceptInterest}
                lang={lang === 'en' ? 'en' : 'np'}
                onChange={(next) => {
                  setContactCall(next.contactCall);
                  setContactWhatsapp(next.contactWhatsapp);
                  setAcceptInterest(next.acceptInterest);
                }}
              />

              {contactCall && (
                <CallHoursPicker
                  idPrefix="post-call-hours"
                  fromMin={callFromMin}
                  toMin={callToMin}
                  lang={lang === 'ne' ? 'ne' : 'en'}
                  onChange={(nextFrom, nextTo) => {
                    setCallFromMin(nextFrom);
                    setCallToMin(nextTo);
                  }}
                />
              )}
            </div>

            {!user && (
              /* Section (c): Password for managing the job later */
              <div className="rounded-2xl border border-[#DCEBFA] bg-[#F8FBFF] p-4 sm:p-5 space-y-4">
                <div className="space-y-1">
                  <h2 className="font-heading text-base font-bold text-primary-dark leading-[1.4]">
                    {alreadyRegisteredMode
                      ? 'यो नम्बर दर्ता भइसकेको छ — आफ्नो पासवर्ड हाल्नुहोस्'
                      : 'ग. पासवर्ड राख्नुहोस् · Set a password'}
                  </h2>
                  <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                    यो पासवर्डले पछि तपाईंले आफ्नो जागिर बन्द वा सम्पादन गर्न सक्नुहुन्छ।
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <BilingualLabel
                      ne={
                        alreadyRegisteredMode
                          ? 'तपाईंको पासवर्ड'
                          : employerCopy.passwordNe
                      }
                      required
                      htmlFor="post-field-password"
                    />
                    <div className="relative">
                      <input
                        id="post-field-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setPasswordError('');
                        }}
                        className="w-full min-h-[48px] pl-4 pr-12 py-2.5 rounded-xl bg-white border border-[#DCE8F6] focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={
                          showPassword
                            ? employerCopy.hidePasswordAria
                            : employerCopy.showPasswordAria
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 inline-flex items-center justify-center rounded-lg text-muted hover:text-primary-dark cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Eye className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {passwordError && (
                      <p role="alert" className="text-xs font-semibold text-rose-700 leading-[1.45]">
                        {passwordError}
                      </p>
                    )}
                  </div>

                  {!alreadyRegisteredMode && (
                    <div className="space-y-1.5">
                      <BilingualLabel
                        ne={employerCopy.confirmPasswordNe}
                        required
                        htmlFor="post-field-confirm-password"
                      />
                      <input
                        id="post-field-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setConfirmPasswordError('');
                        }}
                        className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] focus:border-primary focus:outline-none text-sm sm:text-base text-[#1F2A37]"
                      />
                      {confirmPasswordError && (
                        <p role="alert" className="text-xs font-semibold text-rose-700 leading-[1.45]">
                          {confirmPasswordError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Submit */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#E2ECF7]">
              <p className="text-xs text-muted leading-[1.45]">{copy.termsNoteNe}</p>
              <button
                type="submit"
                disabled={submitting || isLimitReached}
                className="btn-primary min-h-[48px] px-6 justify-center shrink-0 disabled:opacity-50"
              >
                <span>{submitting ? copy.submittingBtnNe : copy.submitBtnNe}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
