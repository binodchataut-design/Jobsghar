import { APPLICANT_TYPES, applicantLabel } from '../lib/features';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Briefcase,
  Building2,
  Wrench,
  Upload,
  Trash2,
  ShieldCheck,
  RefreshCw,
  Lock,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import type { Job, JobCategory, JobType, ExperienceLevel } from '../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  NEPAL_DISTRICTS,
} from '../types/portal';
import { addDaysAd, adToBs, daysBetweenAd } from '../lib/bsDate';
import { processCompanyLogoFile, type ProcessedLogo } from '../lib/imageProcessor';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { Link, useRouter } from '../lib/router';
import {
  SITE_COPY,
  formatLocalizedDate,
  formatStatNumber,
  toLocalizedDigits,
  translateExperienceLevel,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { CompanyLogo } from '../components/CompanyLogo';
import {
  FormattingTextarea,
  type FormattingTextareaLabels,
} from '../components/admin/FormattingTextarea';
import { trackPostJobSubmitted } from '../lib/analytics';
import { PageHeader } from '../components/PageHeader';
import { AnimatedCheckBadge, SlideInBlock } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { Icon } from '../components/ui/icon';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';
import { Button, buttonVariants } from '../components/ui/button';

const SUBMISSION_HISTORY_KEY = 'jobsghar_public_job_submissions_v1';
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS_PER_HOUR = 3;
const MIN_FILL_MS = 5000;
const MAX_LOGO_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB before resizing

interface MathChallenge {
  a: number;
  b: number;
}

type FieldKey =
  | 'title'
  | 'company'
  | 'logo'
  | 'category'
  | 'location'
  | 'jobType'
  | 'experienceLevel'
  | 'salary'
  | 'deadline'
  | 'description'
  | 'requirementsText'
  | 'applyUrl'
  | 'howToApply'
  | 'companyWebsite'
  | 'aboutCompany'
  | 'contactEmail'
  | 'contactPhone'
  | 'mathAnswer';

const FIELD_ELEMENT_IDS: Record<FieldKey, string> = {
  title: 'post-job-title',
  company: 'post-job-company',
  logo: 'post-job-logo',
  category: 'post-job-category',
  location: 'post-job-location',
  jobType: 'post-job-type',
  experienceLevel: 'post-job-exp',
  salary: 'post-job-salary',
  deadline: 'post-job-deadline',
  description: 'post-job-desc',
  requirementsText: 'post-job-requirements',
  applyUrl: 'post-job-url',
  howToApply: 'post-job-apply',
  companyWebsite: 'post-company-website',
  aboutCompany: 'post-about-company',
  contactEmail: 'post-contact-email',
  contactPhone: 'post-contact-phone',
  mathAnswer: 'post-math-answer',
};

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
    // Ignore localStorage write errors in restricted browsing modes
  }
  return next;
}

function inputBorderClass(hasError: boolean, bgClass = 'bg-primary-soft focus:bg-surface'): string {
  return `w-full px-3.5 py-2.5 rounded-xl ${bgClass} border text-sm focus:outline-none ${
    hasError
      ? 'border-rose-400 focus:border-rose-500'
      : 'border-primary-line focus:border-primary-hover'
  }`;
}

export function PostJobPage({ todayAd }: { todayAd: string }) {
  const { lang } = useSiteLanguage();
  const { search, navigate } = useRouter();
  const copy = SITE_COPY[lang].postJob;
  const common = SITE_COPY[lang].common;

  const searchParams = useMemo(() => new URLSearchParams(search), [search]);
  const urlCategoryParam = searchParams.get('category') || '';
  const urlTypeParam = searchParams.get('type') || '';
  const isSkilledRedirect = urlCategoryParam === 'Skilled & Field';
  const showOfficeForm =
    urlTypeParam === 'office' ||
    (Boolean(urlCategoryParam) &&
      urlCategoryParam !== 'Skilled & Field' &&
      JOB_CATEGORIES.includes(urlCategoryParam as JobCategory));

  useEffect(() => {
    if (isSkilledRedirect) {
      navigate('/kaam/post', { replace: true });
    }
  }, [isSkilledRedirect, navigate]);

  const minDeadline = useMemo(() => addDaysAd(todayAd, 1), [todayAd]);
  const maxDeadline = useMemo(() => addDaysAd(todayAd, 90), [todayAd]);

  const formLoadedAtRef = useRef<number>(Date.now());

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [logo, setLogo] = useState<ProcessedLogo | null>(null);
  const [processingLogo, setProcessingLogo] = useState(false);
  const [logoSizeKb, setLogoSizeKb] = useState<number | null>(null);

  // Optional fields start blank; sensible defaults are applied on submit
  const [applicantType, setApplicantType] = useState<NonNullable<Job['applicantType']> | ''>('');
  const [category, setCategory] = useState<JobCategory | ''>(() =>
    urlCategoryParam &&
    urlCategoryParam !== 'Skilled & Field' &&
    JOB_CATEGORIES.includes(urlCategoryParam as JobCategory)
      ? (urlCategoryParam as JobCategory)
      : ''
  );
  const [location, setLocation] = useState('');
  const [jobType, setJobType] = useState<JobType | ''>('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel | ''>('');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [howToApply, setHowToApply] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [aboutCompany, setAboutCompany] = useState('');
  const [deadline, setDeadline] = useState('');

  // Optional private employer verification fields (stored only in submissionContacts if provided)
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Spam protection controls
  const [honeypot, setHoneypot] = useState('');
  const [mathChallenge, setMathChallenge] = useState<MathChallenge | null>(null);
  const [mathAnswer, setMathAnswer] = useState('');
  const [recentCount, setRecentCount] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [technicalError, setTechnicalError] = useState('');
  const [submittedJob, setSubmittedJob] = useState<{
    title: string;
    company: string;
    referenceNumber: string;
    isAutoDeadline: boolean;
    deadlineIso: string;
  } | null>(null);

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    setMathChallenge(makeMathChallenge());
    setRecentCount(getRecentSubmissions().length);
  }, [showOfficeForm]);

  const deadlineBs = useMemo(() => (deadline ? adToBs(deadline) : null), [deadline]);

  const textareaLabels = useMemo<FormattingTextareaLabels>(
    () => ({
      optionalTag: common.optionalTag,
      bold: common.toolbarBold,
      bullet: common.toolbarBullet,
      paragraph: common.toolbarParagraph,
      boldTitle: common.toolbarBoldTitle,
      bulletTitle: common.toolbarBulletTitle,
      paragraphTitle: common.toolbarParagraphTitle,
      formatCount: (len, max) => `${formatStatNumber(len, lang)} / ${formatStatNumber(max, lang)}`,
    }),
    [common, lang]
  );

  const clearFieldError = (key: FieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    clearFieldError('logo');
    setFormErrors([]);
    setLogoSizeKb(null);
    setProcessingLogo(true);
    try {
      const processed = await processCompanyLogoFile(file, {
        maxInputBytes: MAX_LOGO_INPUT_BYTES,
      });
      setLogo(processed);
      const kb = Math.round((processed.sizeBytes / 1024) * 10) / 10;
      setLogoSizeKb(kb);
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        logo: err instanceof Error && lang === 'en' ? err.message : copy.errors.logoFallback,
      }));
    } finally {
      setProcessingLogo(false);
      e.target.value = '';
    }
  };

  const resetForAnother = () => {
    setTitle('');
    setCompany('');
    setLogo(null);
    setLogoSizeKb(null);
    setCategory('');
    setLocation('');
    setJobType('');
    setExperienceLevel('');
    setSalary('');
    setDescription('');
    setRequirementsText('');
    setApplyUrl('');
    setHowToApply('');
    setCompanyWebsite('');
    setAboutCompany('');
    setDeadline('');
    setContactEmail('');
    setContactPhone('');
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
    fieldErrs: Partial<Record<FieldKey, string>>;
  } => {
    const formErrs: string[] = [];
    const fieldErrs: Partial<Record<FieldKey, string>> = {};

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

    // Required: Job title (3–140 chars) & Company name (2–120 chars)
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 140) {
      fieldErrs.title = copy.errors.title;
    }

    const cleanCompany = company.trim();
    if (cleanCompany.length < 2 || cleanCompany.length > 120) {
      fieldErrs.company = copy.errors.company;
    }

    // Optional fields: validate ONLY when filled
    if (category && !JOB_CATEGORIES.includes(category)) {
      fieldErrs.category = copy.errors.category;
    }

    if (location && location !== 'Nepal' && !NEPAL_DISTRICTS.includes(location)) {
      fieldErrs.location = copy.errors.location;
    }

    if (jobType && !JOB_TYPES.includes(jobType)) {
      fieldErrs.jobType = copy.errors.jobType;
    }

    if (
      experienceLevel &&
      experienceLevel !== 'Not specified' &&
      !EXPERIENCE_LEVELS.includes(experienceLevel)
    ) {
      fieldErrs.experienceLevel = copy.errors.experienceLevel;
    }

    if (salary.trim().length > 80) {
      fieldErrs.salary = copy.errors.salary;
    }

    const cleanDeadline = deadline.trim();
    if (cleanDeadline) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline)) {
        fieldErrs.deadline = copy.errors.deadlineFormat;
      } else {
        const diff = daysBetweenAd(todayAd, cleanDeadline);
        if (diff < 1) {
          fieldErrs.deadline = copy.errors.deadlinePast;
        } else if (diff > 90) {
          fieldErrs.deadline = copy.errors.deadlineTooFar;
        }
      }
    }

    if (description.trim().length > 5000) {
      fieldErrs.description = copy.errors.description;
    }

    if (requirementsText.trim().length > 5000) {
      fieldErrs.requirementsText = copy.errors.requirementsText;
    }

    const cleanApplyUrl = applyUrl.trim();
    if (
      cleanApplyUrl &&
      (!/^https:\/\/.+/.test(cleanApplyUrl) ||
        cleanApplyUrl.length < 10 ||
        cleanApplyUrl.length > 300)
    ) {
      fieldErrs.applyUrl = copy.errors.applyUrl;
    }

    if (howToApply.trim().length > 1500) {
      fieldErrs.howToApply = copy.errors.howToApply;
    }

    const cleanWebsite = companyWebsite.trim();
    if (
      cleanWebsite &&
      (!/^https:\/\/.+/.test(cleanWebsite) ||
        cleanWebsite.length < 10 ||
        cleanWebsite.length > 300)
    ) {
      fieldErrs.companyWebsite = copy.errors.companyWebsite;
    }

    if (aboutCompany.trim().length > 3000) {
      fieldErrs.aboutCompany = copy.errors.aboutCompany;
    }

    const cleanContactEmail = contactEmail.trim();
    if (
      cleanContactEmail &&
      (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContactEmail) ||
        cleanContactEmail.length < 5 ||
        cleanContactEmail.length > 120)
    ) {
      fieldErrs.contactEmail = copy.errors.contactEmail;
    }

    const cleanContactPhone = contactPhone.trim();
    if (cleanContactPhone) {
      const digitsOnly = cleanContactPhone.replace(/\D/g, '');
      if (!/^[0-9+()\-\s]{7,30}$/.test(cleanContactPhone) || digitsOnly.length < 7) {
        fieldErrs.contactPhone = copy.errors.contactPhone;
      }
    }

    // Anti-spam math check
    if (!mathChallenge) {
      fieldErrs.mathAnswer = copy.errors.mathLoading;
    } else {
      const expected = mathChallenge.a + mathChallenge.b;
      const parsedAnswer = Number(mathAnswer.trim());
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
    const fieldErrorKeys = Object.keys(fieldErrs) as FieldKey[];
    if (formErrs.length > 0 || fieldErrorKeys.length > 0) {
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
        const firstEl = document.getElementById(FIELD_ELEMENT_IDS[fieldErrorKeys[0]]);
        firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstEl?.focus();
      }
      return;
    }

    setFormErrors([]);
    setFieldErrors({});
    setTechnicalError('');
    setSubmitting(true);

    const resolvedCategory: JobCategory = category || 'Other';
    const resolvedLocation = location || 'Nepal';
    const resolvedJobType: JobType = jobType || 'Full-time';
    const resolvedExperienceLevel: ExperienceLevel = experienceLevel || 'Not specified';
    const isAutoDeadline = !deadline.trim();
    const resolvedDeadline = deadline.trim() || addDaysAd(todayAd, 30);

    try {
      const { submitPublicJobToFirestore } = await import('../lib/firebase');
      const saved = await submitPublicJobToFirestore({
        title,
        company,
        category: resolvedCategory,
        applicantType:
          resolvedCategory === 'Consultancy Services'
            ? applicantType || 'Individual or Firm'
            : undefined,
        location: resolvedLocation,
        jobType: resolvedJobType,
        experienceLevel: resolvedExperienceLevel,
        salary,
        description,
        requirementsText,
        howToApply,
        applyUrl,
        aboutCompany,
        companyWebsite,
        deadline: resolvedDeadline,
        deadlineAuto: isAutoDeadline,
        todayAd,
        contactEmail,
        contactPhone,
        logo,
      });

      if (!saved || !saved.jobId) {
        throw new Error('Missing saved job document ID from Firestore.');
      }

      const updated = recordSubmissionTimestamp();
      setRecentCount(updated.length);
      trackPostJobSubmitted({
        category: resolvedCategory,
        location: resolvedLocation,
        jobType: resolvedJobType,
      });
      setSubmittedJob({
        title: title.trim(),
        company: company.trim(),
        referenceNumber: saved.jobId.slice(-8),
        isAutoDeadline,
        deadlineIso: resolvedDeadline,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('[JobsGhar] Failed to save public job submission:', err);
      const { reason, technicalLine } = describeFirestoreFailure(err, 'public');
      setFormErrors([reason]);
      setTechnicalError(technicalLine);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedJob) {
    const deadlineText = submittedJob.isAutoDeadline
      ? copy.deadlineSummaryOpen
      : `${copy.deadlineSummaryPrefix}${formatLocalizedDate(submittedJob.deadlineIso, lang)})`;

    return (
      <div className="page-container py-12 sm:py-16">
        <div className="max-w-3xl mx-auto ui-card shadow-[0_6px_28px_rgba(0,1,94,0.06)] p-7 sm:p-11 text-center space-y-6">
          <div className="flex flex-col items-center gap-4">
            <AnimatedCheckBadge />
            <div className="hidden sm:flex justify-center">
              <LazyIllustration name="jobPosted" eager />
            </div>
          </div>

          <SlideInBlock className="space-y-3">
            <h1 className="page-title text-2xl sm:text-3xl">{copy.successTitle}</h1>
            <p className="text-sm sm:text-base text-primary">{copy.successSubtitle}</p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm font-semibold text-primary-text">
              <span>{copy.referenceNumberLabel}</span>
              <span className="font-mono tracking-wider font-bold text-ink">
                {submittedJob.referenceNumber}
              </span>
            </div>
            <p className="muted-text max-w-xl mx-auto leading-relaxed">
              {copy.successBody(submittedJob.title, submittedJob.company, deadlineText)}
            </p>
          </SlideInBlock>

          <SlideInBlock delay={0.16} className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to="/jobs" className={buttonVariants({ variant: 'primary' })}>
              <span>{copy.browseLiveJobs}</span>
              <Icon icon={ArrowRight} size="sm" />
            </Link>
            {recentCount < MAX_SUBMISSIONS_PER_HOUR && (
              <Button type="button" variant="secondary" onClick={resetForAnother}>
                {copy.postAnotherJob}
              </Button>
            )}
          </SlideInBlock>
        </div>
      </div>
    );
  }

  if (isSkilledRedirect) {
    return (
      <div className="page-container py-16 text-center">
        <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-primary-soft border border-primary-line text-sm font-medium text-primary-text">
          {common.loadingPage}
        </div>
      </div>
    );
  }

  if (!submittedJob && !showOfficeForm) {
    return (
      <div className="page-container py-10 sm:py-14">
        <div className="max-w-4xl mx-auto space-y-7">
          <PageHeader
            icon={<Icon icon={Briefcase} size="lg" className="!text-current" />}
            iconTone={ICON_TONE_META.post.tone}
            tagline={copy.missionTaglineTeam}
            title={copy.chooserTitle}
            subtitle={copy.chooserSubtitle}
            topBar={
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wide">
                <span>{copy.chooserEyebrow}</span>
              </div>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 1: Office / Professional job */}
            <button
              type="button"
              onClick={() => navigate('/post-job?type=office')}
              className="group text-left ui-card p-6 sm:p-8 border-2 border-primary-line hover:border-primary hover:shadow-[0_10px_30px_rgba(0,1,94,0.1)] transition-all flex flex-col justify-between gap-6 cursor-pointer active:scale-[0.99] min-h-[240px]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <IconPod
                    size="lg"
                    tone={ICON_TONE_META.private.tone}
                    look="soft"
                    interactive
                    icon={Building2}
                  />
                  <span className="px-3 py-1 rounded-full bg-primary-soft text-primary-text text-xs font-semibold">
                    {copy.officeCardBadge}
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-heading text-xl font-bold text-primary-text leading-[1.4]">
                    {copy.officeCardTitle}
                  </h2>
                  <p className="text-sm text-muted leading-[1.5]">{copy.officeCardDesc}</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary-dark text-white text-sm font-semibold self-start group-hover:bg-primary transition-colors">
                <span>{copy.officeCardCta}</span>
                <Icon icon={ArrowRight} size="sm" />
              </div>
            </button>

            {/* Card 2: Skilled & Field worker */}
            <Link
              to="/kaam/post"
              className="group text-left ui-card p-6 sm:p-8 border-2 border-primary/40 bg-gradient-to-br from-primary-soft/50 to-primary-soft hover:border-primary-dark hover:shadow-[0_10px_30px_rgba(0,1,94,0.12)] transition-all flex flex-col justify-between gap-6 min-h-[240px]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <IconPod
                    size="lg"
                    tone={ICON_TONE_META.kaam.tone}
                    look="soft"
                    interactive
                    icon={Wrench}
                  />
                  <span className="px-3 py-1 rounded-full bg-surface border border-primary-line text-primary-text text-xs font-semibold">
                    {copy.fieldCardBadge}
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="font-heading text-xl font-bold text-primary-text leading-[1.4]">
                    {copy.fieldCardTitle}
                  </h2>
                  <p className="text-sm text-muted leading-[1.5]">{copy.fieldCardDesc}</p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold self-start group-hover:bg-primary-dark transition-colors">
                <span>{copy.fieldCardCta}</span>
                <Icon icon={ArrowRight} size="sm" />
              </div>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container py-10 sm:py-12">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header & Free Note */}
        <PageHeader
          icon={<Icon icon={Briefcase} size="lg" className="!text-current" />}
          iconTone={ICON_TONE_META.post.tone}
          tagline={copy.missionTaglineTeam}
          title={copy.title}
          subtitle={copy.helperLine}
          topBar={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wide">
                <span>{copy.eyebrow}</span>
              </div>
              <Link
                to="/post-job"
                className={buttonVariants({ variant: 'secondary', size: 'compact' })}
              >
                <Icon icon={ArrowLeft} size="xs" />
                <span>{copy.backToJobType}</span>
              </Link>
            </div>
          }
        >
          <p className="text-sm sm:text-base font-medium text-ink bg-surface/95 border border-primary-line rounded-xl px-4 py-3">
            {copy.freeNote}
          </p>
        </PageHeader>

        {/* Main Submission Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="ui-card shadow-[0_4px_20px_rgba(0,1,94,0.05)] p-5 sm:p-8 space-y-6"
        >
          {/* Anti-bot trap hidden offscreen via CSS without autofill-triggering keywords */}
          <div
            aria-hidden="true"
            className="absolute -left-[9999px] opacity-0 pointer-events-none"
          >
            <label htmlFor="hp_trap_x7">Leave blank</label>
            <input
              id="hp_trap_x7"
              name="hp_trap_x7"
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
              <p className="text-sm font-semibold text-rose-900">{copy.checkErrorsHeading}</p>
              <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 dark:text-rose-200 space-y-1">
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

          {/* Section 1: Basic Job Details */}
          <div className="space-y-4">
            <h2 className="card-title text-primary-text border-b border-primary-line pb-2">
              {copy.sec1Heading}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-title"
                  className="block text-sm font-medium text-ink"
                >
                  {category === 'Consultancy Services'
                    ? translateJobCategory(category, lang)
                    : copy.jobTitleLabel}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  id="post-job-title"
                  type="text"
                  maxLength={140}
                  value={title}
                  aria-invalid={Boolean(fieldErrors.title)}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearFieldError('title');
                  }}
                  placeholder={copy.jobTitlePlaceholder}
                  className={inputBorderClass(Boolean(fieldErrors.title))}
                />
                {fieldErrors.title && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-company"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.companyLabel} <span className="text-rose-600">*</span>
                </label>
                <input
                  id="post-job-company"
                  type="text"
                  maxLength={120}
                  value={company}
                  aria-invalid={Boolean(fieldErrors.company)}
                  onChange={(e) => {
                    setCompany(e.target.value);
                    clearFieldError('company');
                  }}
                  placeholder={copy.companyPlaceholder}
                  className={inputBorderClass(Boolean(fieldErrors.company))}
                />
                {fieldErrors.company && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.company}
                  </p>
                )}
              </div>
            </div>

            {/* Optional Company Logo Upload */}
            <div
              id="post-job-logo"
              className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <CompanyLogo
                    company={company || 'JobsGhar'}
                    logoUrl={logo?.previewDataUrl}
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {copy.logoLabel}{' '}
                      <span className="text-xs font-normal text-muted">
                        {common.optionalTag}
                      </span>
                    </p>
                    <p className="text-xs text-muted">{copy.logoHint}</p>
                  </div>
                </div>

                {logo && (
                  <div className="self-start sm:self-center shrink-0">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setLogo(null);
                        setLogoSizeKb(null);
                        clearFieldError('logo');
                      }}
                      leadingIcon={<Icon icon={Trash2} size="sm" />}
                    >
                      {copy.removeLogo}
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-sm font-medium text-primary-text cursor-pointer active:scale-[0.98] transition-all">
                  <Icon icon={Upload} size="sm" tone="blue" />
                  <span>{processingLogo ? copy.resizingLogo : copy.chooseLogo}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={processingLogo}
                    onChange={handleLogoUpload}
                    className="sr-only"
                  />
                </label>
                {logoSizeKb !== null && (
                  <span className="text-xs font-medium text-emerald-700">
                    {copy.logoReady(toLocalizedDigits(logoSizeKb, lang))}
                  </span>
                )}
              </div>
              {fieldErrors.logo && (
                <p role="alert" className="text-xs text-rose-600">
                  {fieldErrors.logo}
                </p>
              )}
            </div>

            {/* Category, District, Job Type, Experience Level */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-category"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.categoryLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <select
                  id="post-job-category"
                  value={category}
                  aria-invalid={Boolean(fieldErrors.category)}
                  onChange={(e) => {
                    setCategory(e.target.value as JobCategory | '');
                    clearFieldError('category');
                  }}
                  className={inputBorderClass(Boolean(fieldErrors.category), 'bg-primary-soft')}
                >
                  <option value="">{copy.categoryDefault}</option>
                  {JOB_CATEGORIES.filter((c) => c !== 'Other').map((c) => (
                    <option key={c} value={c}>
                      {translateJobCategory(c, lang)}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.category}
                  </p>
                )}
              </div>

              {category === 'Consultancy Services' && (
                <div className="space-y-1.5">
                  <label htmlFor="post-job-applicant" className="block text-sm font-medium text-ink">
                    {lang === 'ne' ? 'कसले आवेदन दिन पाउँछ' : 'Who can apply'}
                  </label>
                  <select
                    id="post-job-applicant"
                    value={applicantType}
                    onChange={(e) => setApplicantType(e.target.value as typeof applicantType)}
                    className={inputBorderClass(false, 'bg-primary-soft')}
                  >
                    {APPLICANT_TYPES.slice().reverse().map((t) => (
                      <option key={t} value={t}>
                        {applicantLabel(t, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-location"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.districtLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <select
                  id="post-job-location"
                  value={location}
                  aria-invalid={Boolean(fieldErrors.location)}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    clearFieldError('location');
                  }}
                  className={inputBorderClass(Boolean(fieldErrors.location), 'bg-primary-soft')}
                >
                  <option value="">{copy.districtDefault}</option>
                  {NEPAL_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {translateLocation(d, lang)}
                    </option>
                  ))}
                </select>
                {fieldErrors.location && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.location}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-type"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.jobTypeLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <select
                  id="post-job-type"
                  value={jobType}
                  aria-invalid={Boolean(fieldErrors.jobType)}
                  onChange={(e) => {
                    setJobType(e.target.value as JobType | '');
                    clearFieldError('jobType');
                  }}
                  className={inputBorderClass(Boolean(fieldErrors.jobType), 'bg-primary-soft')}
                >
                  <option value="">{copy.jobTypeDefault}</option>
                  {JOB_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {translateJobType(t, lang)}
                    </option>
                  ))}
                </select>
                {fieldErrors.jobType && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.jobType}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-exp"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.experienceLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <select
                  id="post-job-exp"
                  value={experienceLevel}
                  aria-invalid={Boolean(fieldErrors.experienceLevel)}
                  onChange={(e) => {
                    setExperienceLevel(e.target.value as ExperienceLevel | '');
                    clearFieldError('experienceLevel');
                  }}
                  className={inputBorderClass(Boolean(fieldErrors.experienceLevel), 'bg-primary-soft')}
                >
                  <option value="">{copy.experienceDefault}</option>
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {translateExperienceLevel(lvl, lang)}
                    </option>
                  ))}
                </select>
                {fieldErrors.experienceLevel && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.experienceLevel}
                  </p>
                )}
              </div>
            </div>

            {/* Salary & Deadline */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-salary"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.salaryLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <input
                  id="post-job-salary"
                  type="text"
                  maxLength={80}
                  value={salary}
                  aria-invalid={Boolean(fieldErrors.salary)}
                  onChange={(e) => {
                    setSalary(e.target.value);
                    clearFieldError('salary');
                  }}
                  placeholder={copy.salaryPlaceholder}
                  className={inputBorderClass(Boolean(fieldErrors.salary))}
                />
                {fieldErrors.salary && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.salary}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="post-job-deadline"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.deadlineLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    id="post-job-deadline"
                    type="date"
                    min={minDeadline}
                    max={maxDeadline}
                    value={deadline}
                    aria-invalid={Boolean(fieldErrors.deadline)}
                    onChange={(e) => {
                      setDeadline(e.target.value);
                      clearFieldError('deadline');
                    }}
                    className={`px-3.5 py-2.5 rounded-xl bg-primary-soft border text-sm focus:outline-none focus:bg-surface ${
                      fieldErrors.deadline
                        ? 'border-rose-400 focus:border-rose-500'
                        : 'border-primary-line focus:border-primary-hover'
                    }`}
                  />
                  {deadlineBs ? (
                    <span className="text-xs font-medium text-primary tabular-nums">
                      {copy.bsDatePrefix}{' '}
                      {lang === 'ne' ? deadlineBs.formattedNe : deadlineBs.formattedEn}
                    </span>
                  ) : (
                    <span className="text-xs text-muted">{copy.deadlineBlankHint}</span>
                  )}
                </div>
                {fieldErrors.deadline && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.deadline}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Role Description & Requirements */}
          <div className="space-y-5 pt-2">
            <h2 className="card-title text-primary-text border-b border-primary-line pb-2">
              {copy.sec2Heading}{' '}
              <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
            </h2>

            <FormattingTextarea
              id="post-job-desc"
              label={copy.descriptionLabel}
              optional
              labels={textareaLabels}
              maxLength={5000}
              value={description}
              error={fieldErrors.description}
              onChange={(val) => {
                setDescription(val);
                clearFieldError('description');
              }}
              placeholder={copy.descriptionPlaceholder}
            />

            <FormattingTextarea
              id="post-job-requirements"
              label={copy.requirementsLabel}
              optional
              labels={textareaLabels}
              maxLength={5000}
              rows={7}
              value={requirementsText}
              error={fieldErrors.requirementsText}
              onChange={(val) => {
                setRequirementsText(val);
                clearFieldError('requirementsText');
              }}
              placeholder={copy.requirementsPlaceholder}
            />
          </div>

          {/* Section 3: How Candidates Apply */}
          <div className="space-y-4 pt-2">
            <h2 className="card-title text-primary-text border-b border-primary-line pb-2">
              {copy.sec3Heading}{' '}
              <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="post-job-url" className="block text-sm font-medium text-ink">
                {copy.applyUrlLabel}{' '}
                <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
              </label>
              <input
                id="post-job-url"
                type="url"
                maxLength={300}
                value={applyUrl}
                aria-invalid={Boolean(fieldErrors.applyUrl)}
                onChange={(e) => {
                  setApplyUrl(e.target.value);
                  clearFieldError('applyUrl');
                }}
                placeholder={copy.applyUrlPlaceholder}
                className={inputBorderClass(Boolean(fieldErrors.applyUrl))}
              />
              {fieldErrors.applyUrl ? (
                <p role="alert" className="text-xs text-rose-600">
                  {fieldErrors.applyUrl}
                </p>
              ) : (
                <p className="text-xs text-muted">{copy.applyUrlHint}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-apply" className="block text-sm font-medium text-ink">
                {copy.howToApplyLabel}{' '}
                <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
              </label>
              <textarea
                id="post-job-apply"
                rows={3}
                maxLength={1500}
                value={howToApply}
                aria-invalid={Boolean(fieldErrors.howToApply)}
                onChange={(e) => {
                  setHowToApply(e.target.value);
                  clearFieldError('howToApply');
                }}
                placeholder={copy.howToApplyPlaceholder}
                className={inputBorderClass(Boolean(fieldErrors.howToApply))}
              />
              {fieldErrors.howToApply && (
                <p role="alert" className="text-xs text-rose-600">
                  {fieldErrors.howToApply}
                </p>
              )}
            </div>
          </div>

          {/* Section 4: About the Company */}
          <div className="space-y-4 pt-2">
            <h2 className="card-title text-primary-text border-b border-primary-line pb-2">
              {copy.sec4Heading}{' '}
              <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
            </h2>

            <div className="space-y-1.5">
              <label
                htmlFor="post-company-website"
                className="block text-sm font-medium text-ink"
              >
                {copy.companyWebsiteLabel}{' '}
                <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
              </label>
              <input
                id="post-company-website"
                type="url"
                maxLength={300}
                value={companyWebsite}
                aria-invalid={Boolean(fieldErrors.companyWebsite)}
                onChange={(e) => {
                  setCompanyWebsite(e.target.value);
                  clearFieldError('companyWebsite');
                }}
                placeholder={copy.companyWebsitePlaceholder}
                className={inputBorderClass(Boolean(fieldErrors.companyWebsite))}
              />
              {fieldErrors.companyWebsite && (
                <p role="alert" className="text-xs text-rose-600">
                  {fieldErrors.companyWebsite}
                </p>
              )}
            </div>

            <FormattingTextarea
              id="post-about-company"
              label={copy.aboutCompanyLabel}
              optional
              labels={textareaLabels}
              maxLength={3000}
              rows={4}
              value={aboutCompany}
              error={fieldErrors.aboutCompany}
              onChange={(val) => {
                setAboutCompany(val);
                clearFieldError('aboutCompany');
              }}
              placeholder={copy.aboutCompanyPlaceholder}
            />
          </div>

          {/* Section 5: Private Verification Contact */}
          <div className="rounded-2xl border border-primary-line bg-primary-soft/55 p-4 sm:p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <IconPod
                size="sm"
                tone={ICON_TONE_META.post.tone}
                look="soft"
                icon={Lock}
                className="mt-0.5"
              />
              <div>
                <h2 className="font-heading text-base font-bold text-primary-text">
                  {copy.sec5Heading}{' '}
                  <span className="text-xs font-normal text-muted">
                    {copy.privateOptionalTag}
                  </span>
                </h2>
                <p className="text-xs text-muted">{copy.sec5Note}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="post-contact-email"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.contactEmailLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <input
                  id="post-contact-email"
                  type="email"
                  maxLength={120}
                  value={contactEmail}
                  aria-invalid={Boolean(fieldErrors.contactEmail)}
                  onChange={(e) => {
                    setContactEmail(e.target.value);
                    clearFieldError('contactEmail');
                  }}
                  placeholder={copy.contactEmailPlaceholder}
                  className={inputBorderClass(Boolean(fieldErrors.contactEmail), 'bg-surface')}
                />
                {fieldErrors.contactEmail && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.contactEmail}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="post-contact-phone"
                  className="block text-sm font-medium text-ink"
                >
                  {copy.contactPhoneLabel}{' '}
                  <span className="text-xs font-normal text-muted">{common.optionalTag}</span>
                </label>
                <input
                  id="post-contact-phone"
                  type="tel"
                  maxLength={30}
                  value={contactPhone}
                  aria-invalid={Boolean(fieldErrors.contactPhone)}
                  onChange={(e) => {
                    setContactPhone(e.target.value);
                    clearFieldError('contactPhone');
                  }}
                  placeholder={copy.contactPhonePlaceholder}
                  className={inputBorderClass(Boolean(fieldErrors.contactPhone), 'bg-surface')}
                />
                {fieldErrors.contactPhone && (
                  <p role="alert" className="text-xs text-rose-600">
                    {fieldErrors.contactPhone}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Section 6: Simple Robot Verification */}
          <div
            className={`rounded-2xl border bg-primary-soft p-4 sm:p-5 space-y-2 ${
              fieldErrors.mathAnswer ? 'border-rose-400' : 'border-primary-line'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <IconPod
                  size="sm"
                  tone={ICON_TONE_META.verified.tone}
                  look="soft"
                  icon={ShieldCheck}
                  className="mt-0.5"
                />
                <div className="space-y-1">
                  <label
                    htmlFor="post-math-answer"
                    className="block text-sm font-semibold text-ink"
                  >
                    {copy.robotCheckLabel} <span className="text-rose-600">*</span>
                  </label>
                  <p className="text-xs text-muted">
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
                  id="post-math-answer"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={mathAnswer}
                  aria-invalid={Boolean(fieldErrors.mathAnswer)}
                  onChange={(e) => {
                    setMathAnswer(e.target.value.replace(/[^0-9]/g, ''));
                    clearFieldError('mathAnswer');
                  }}
                  placeholder={copy.mathAnswerPlaceholder}
                  className={`w-24 px-3.5 py-2.5 rounded-xl bg-surface border text-sm font-semibold text-center tabular-nums focus:outline-none ${
                    fieldErrors.mathAnswer
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-primary-line focus:border-primary-hover'
                  }`}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => {
                    setMathChallenge(makeMathChallenge());
                    setMathAnswer('');
                    clearFieldError('mathAnswer');
                  }}
                  aria-label={copy.newMathQuestionAria}
                  title={copy.newMathQuestionTitle}
                >
                  <Icon icon={RefreshCw} size="sm" />
                </Button>
              </div>
            </div>
            {fieldErrors.mathAnswer && (
              <p role="alert" className="text-xs text-rose-600">
                {fieldErrors.mathAnswer}
              </p>
            )}
          </div>

          {/* Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-primary-line">
            <p className="text-xs text-muted">
              {copy.termsPrefix}{' '}
              <Link to="/terms" className="text-primary hover:underline font-medium">
                {copy.termsLink}
              </Link>
              {copy.termsSuffix}
            </p>
            <Button
              type="submit"
              variant="finish"
              loading={submitting}
              className="shrink-0"
            >
              {submitting ? copy.submittingBtn : copy.submitBtn}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
