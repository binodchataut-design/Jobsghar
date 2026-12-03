import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Upload,
  Trash2,
  ShieldCheck,
  RefreshCw,
  Lock,
  ArrowRight,
} from 'lucide-react';
import type { JobCategory, JobType, ExperienceLevel } from '../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  NEPAL_DISTRICTS,
} from '../types/portal';
import { addDaysAd, adToBs, daysBetweenAd, formatDualDate } from '../lib/bsDate';
import { processCompanyLogoFile, type ProcessedLogo } from '../lib/imageProcessor';
import { describeFirestoreFailure } from '../lib/firestoreErrors';
import { Link } from '../lib/router';
import { CompanyLogo } from '../components/CompanyLogo';
import { FormattingTextarea } from '../components/admin/FormattingTextarea';
import { trackPostJobSubmitted } from '../lib/analytics';

const SUBMISSION_HISTORY_KEY = 'jobsghar_public_job_submissions_v1';
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_SUBMISSIONS_PER_HOUR = 3;
const MIN_FILL_MS = 5000;
const MAX_LOGO_INPUT_BYTES = 2 * 1024 * 1024; // 2 MB before resizing

interface MathChallenge {
  a: number;
  b: number;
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
    // Ignore localStorage write errors in restricted browsing modes
  }
  return next;
}

export function PostJobPage({ todayAd }: { todayAd: string }) {
  const minDeadline = useMemo(() => addDaysAd(todayAd, 1), [todayAd]);
  const maxDeadline = useMemo(() => addDaysAd(todayAd, 90), [todayAd]);
  const defaultDeadline = useMemo(() => addDaysAd(todayAd, 14), [todayAd]);

  const formLoadedAtRef = useRef<number>(Date.now());

  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [logo, setLogo] = useState<ProcessedLogo | null>(null);
  const [processingLogo, setProcessingLogo] = useState(false);
  const [logoMessage, setLogoMessage] = useState('');

  const [category, setCategory] = useState<JobCategory>('IT');
  const [location, setLocation] = useState('Kathmandu');
  const [jobType, setJobType] = useState<JobType>('Full-time');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('Mid Level');
  const [salary, setSalary] = useState('');
  const [description, setDescription] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [howToApply, setHowToApply] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [aboutCompany, setAboutCompany] = useState('');
  const [deadline, setDeadline] = useState(defaultDeadline);

  // Private employer verification fields (stored only in submissionContacts)
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Spam protection controls
  const [honeypot, setHoneypot] = useState('');
  const [mathChallenge, setMathChallenge] = useState<MathChallenge | null>(null);
  const [mathAnswer, setMathAnswer] = useState('');
  const [recentCount, setRecentCount] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [technicalError, setTechnicalError] = useState('');
  const [submittedJob, setSubmittedJob] = useState<{
    title: string;
    company: string;
    referenceNumber: string;
  } | null>(null);

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
    setMathChallenge(makeMathChallenge());
    setRecentCount(getRecentSubmissions().length);
  }, []);

  const deadlineBs = useMemo(() => (deadline ? adToBs(deadline) : null), [deadline]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrors([]);
    setLogoMessage('');
    setProcessingLogo(true);
    try {
      const processed = await processCompanyLogoFile(file, {
        maxInputBytes: MAX_LOGO_INPUT_BYTES,
      });
      setLogo(processed);
      const kb = Math.round((processed.sizeBytes / 1024) * 10) / 10;
      setLogoMessage(`Logo ready (${kb} KB WebP)`);
    } catch (err) {
      setErrors([
        err instanceof Error
          ? err.message
          : 'Could not prepare that logo image. Please choose a PNG, JPG, or WebP file under 2 MB.',
      ]);
    } finally {
      setProcessingLogo(false);
      e.target.value = '';
    }
  };

  const resetForAnother = () => {
    setTitle('');
    setCompany('');
    setLogo(null);
    setLogoMessage('');
    setCategory('IT');
    setLocation('Kathmandu');
    setJobType('Full-time');
    setExperienceLevel('Mid Level');
    setSalary('');
    setDescription('');
    setRequirementsText('');
    setApplyUrl('');
    setHowToApply('');
    setCompanyWebsite('');
    setAboutCompany('');
    setDeadline(defaultDeadline);
    setContactEmail('');
    setContactPhone('');
    setHoneypot('');
    setMathAnswer('');
    setMathChallenge(makeMathChallenge());
    setErrors([]);
    setTechnicalError('');
    setSubmittedJob(null);
    formLoadedAtRef.current = Date.now();
    setRecentCount(getRecentSubmissions().length);
  };

  const validate = (): string[] => {
    const errs: string[] = [];

    if (Date.now() - formLoadedAtRef.current < MIN_FILL_MS) {
      errs.push('Please take a few seconds to review your job details before submitting.');
    }

    const recent = getRecentSubmissions();
    setRecentCount(recent.length);
    if (recent.length >= MAX_SUBMISSIONS_PER_HOUR) {
      const oldest = Math.min(...recent);
      const waitMinutes = Math.max(1, Math.ceil((oldest + ONE_HOUR_MS - Date.now()) / 60000));
      errs.push(
        `You have reached the limit of ${MAX_SUBMISSIONS_PER_HOUR} job submissions per hour from this browser. Please try again in about ${waitMinutes} minute${waitMinutes === 1 ? '' : 's'}.`
      );
    }

    const cleanTitle = title.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 140) {
      errs.push('Please enter a job title between 3 and 140 characters.');
    }

    const cleanCompany = company.trim();
    if (cleanCompany.length < 2 || cleanCompany.length > 120) {
      errs.push('Please enter your company or organization name (2 to 120 characters).');
    }

    if (!JOB_CATEGORIES.includes(category)) {
      errs.push('Please select a valid job category.');
    }

    if (!NEPAL_DISTRICTS.includes(location)) {
      errs.push('Please select a Nepal district from the list.');
    }

    if (salary.trim().length > 80) {
      errs.push('Salary text should be 80 characters or shorter.');
    }

    const cleanDesc = description.trim();
    if (cleanDesc.length < 20) {
      errs.push('Please write a clear job description (at least 20 characters).');
    } else if (cleanDesc.length > 5000) {
      errs.push('Job description must be 5,000 characters or shorter.');
    }

    const cleanReqs = requirementsText.trim();
    if (cleanReqs.length < 10) {
      errs.push('Please enter job requirements (at least 10 characters).');
    } else if (cleanReqs.length > 5000) {
      errs.push('Requirements must be 5,000 characters or shorter.');
    }

    const cleanApplyUrl = applyUrl.trim();
    if (cleanApplyUrl && (!/^https:\/\/.+/.test(cleanApplyUrl) || cleanApplyUrl.length > 300)) {
      errs.push('Apply Link must start with https:// (up to 300 characters), or leave it blank.');
    }

    const cleanHowToApply = howToApply.trim();
    if (cleanHowToApply && (cleanHowToApply.length < 5 || cleanHowToApply.length > 1500)) {
      errs.push('How to Apply instructions must be between 5 and 1,500 characters.');
    }

    if (!cleanApplyUrl && !cleanHowToApply) {
      errs.push('Please provide either an Apply Link (https://...) or How to Apply instructions.');
    }

    const cleanWebsite = companyWebsite.trim();
    if (cleanWebsite && (!/^https:\/\/.+/.test(cleanWebsite) || cleanWebsite.length > 300)) {
      errs.push('Company Website must start with https:// (up to 300 characters), or leave it blank.');
    }

    const cleanAboutCompany = aboutCompany.trim();
    if (cleanAboutCompany.length > 3000) {
      errs.push('About the Company must be 3,000 characters or shorter.');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      errs.push('Please select a valid application deadline date.');
    } else {
      const diff = daysBetweenAd(todayAd, deadline);
      if (diff < 1) {
        errs.push('Application deadline must be a future date (at least tomorrow).');
      } else if (diff > 90) {
        errs.push('Application deadline can be at most 90 days ahead.');
      }
    }

    const cleanContactEmail = contactEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContactEmail) || cleanContactEmail.length > 120) {
      errs.push('Please enter a valid private contact email for our review team.');
    }

    const cleanContactPhone = contactPhone.trim();
    const digitsOnly = cleanContactPhone.replace(/\D/g, '');
    if (!/^[0-9+()\-\s]{7,30}$/.test(cleanContactPhone) || digitsOnly.length < 7) {
      errs.push('Please enter a valid contact phone number (at least 7 digits).');
    }

    if (!mathChallenge) {
      errs.push('Verification check is loading. Please try submitting again.');
    } else {
      const expected = mathChallenge.a + mathChallenge.b;
      const parsedAnswer = Number(mathAnswer.trim());
      if (!mathAnswer.trim() || Number.isNaN(parsedAnswer) || parsedAnswer !== expected) {
        errs.push(
          `Please answer the verification check correctly (${mathChallenge.a} + ${mathChallenge.b}).`
        );
      }
    }

    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Never show a fake success screen if the trap input was filled
    if (honeypot.trim().length > 0) {
      setTechnicalError('');
      setErrors(['We could not submit your job. Please reload the page and try again.']);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setTechnicalError('');
      setErrors(validationErrors);
      if (mathChallenge && Number(mathAnswer.trim()) !== mathChallenge.a + mathChallenge.b) {
        setMathChallenge(makeMathChallenge());
        setMathAnswer('');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setErrors([]);
    setTechnicalError('');
    setSubmitting(true);

    try {
      const { submitPublicJobToFirestore } = await import('../lib/firebase');
      const saved = await submitPublicJobToFirestore({
        title,
        company,
        category,
        location,
        jobType,
        experienceLevel,
        salary,
        description,
        requirementsText,
        howToApply,
        applyUrl,
        aboutCompany,
        companyWebsite,
        deadline,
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
      trackPostJobSubmitted({ category, location, jobType });
      setSubmittedJob({
        title: title.trim(),
        company: company.trim(),
        referenceNumber: saved.jobId.slice(-8),
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('[JobsGhar] Failed to save public job submission:', err);
      const { reason, technicalLine } = describeFirestoreFailure(err, 'public');
      setErrors([reason]);
      setTechnicalError(technicalLine);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedJob) {
    const deadlineInfo = formatDualDate(deadline);
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_6px_28px_rgba(30,78,140,0.06)] p-7 sm:p-11 text-center space-y-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="w-9 h-9" />
          </div>

          <div className="space-y-3">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C]">
              Thank you! Your job is pending review
            </h1>
            <p className="font-nepali text-sm sm:text-base text-[#2F73BF]">
              तपाईंको रोजगारी सूचना प्राप्त भयो। समीक्षा पछि २४ घण्टाभित्र प्रकाशित गरिनेछ।
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] border border-[#D4E6FA] text-sm font-semibold text-[#1E4E8C]">
              <span>Reference number:</span>
              <span className="font-mono tracking-wider font-bold text-[#1F2A37]">
                {submittedJob.referenceNumber}
              </span>
            </div>
            <p className="text-sm sm:text-base text-[#5B6B7E] max-w-xl mx-auto leading-relaxed">
              We have received{' '}
              <span className="font-semibold text-[#1F2A37]">{submittedJob.title}</span> at{' '}
              <span className="font-semibold text-[#1F2A37]">{submittedJob.company}</span>
              {deadlineInfo.ad ? ` (deadline ${deadlineInfo.ad})` : ''}. Our team reviews every
              listing to keep JobsGhar spam-free, and approved jobs usually go live within 24 hours.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
            >
              <span>Browse Live Jobs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            {recentCount < MAX_SUBMISSIONS_PER_HOUR && (
              <button
                type="button"
                onClick={resetForAnother}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-sm font-semibold transition-colors cursor-pointer"
              >
                Post Another Job
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
      {/* Header & Free Note */}
      <div className="bg-gradient-to-br from-[#EAF3FC] via-white to-[#F4F9FE] rounded-3xl border border-[#DCE8F6] p-6 sm:p-8 space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2F73BF]">
          <Briefcase className="w-4 h-4" />
          <span>EMPLOYERS IN NEPAL</span>
        </div>
        <h1 className="font-heading text-2xl sm:text-4xl font-bold text-[#1E4E8C] leading-tight">
          Post a Job for Free
        </h1>
        <p className="text-sm sm:text-base font-medium text-[#1F2A37] bg-white/90 border border-[#D4E6FA] rounded-2xl px-4 py-3">
          Posting is free. Jobs are reviewed by our team and usually go live within 24 hours.
        </p>
      </div>

      {/* Main Submission Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-5 sm:p-8 space-y-6"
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

        {errors.length > 0 && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5"
          >
            <p className="text-sm font-semibold text-rose-900">
              Please check the following before submitting:
            </p>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 space-y-1">
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
            {technicalError && (
              <p className="text-xs font-mono text-rose-700 pt-1.5 mt-1.5 border-t border-rose-200 break-words">
                Technical code: {technicalError}
              </p>
            )}
          </div>
        )}

        {/* Section 1: Basic Job Details */}
        <div className="space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C] border-b border-[#E2ECF7] pb-2">
            1. Job Details
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="post-job-title" className="block text-sm font-medium text-[#1F2A37]">
                Job Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="post-job-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Accounts Officer"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-company" className="block text-sm font-medium text-[#1F2A37]">
                Company Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="post-job-company"
                type="text"
                maxLength={120}
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Lumbini Traders Pvt. Ltd."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
              />
            </div>
          </div>

          {/* Optional Company Logo Upload */}
          <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <CompanyLogo
                  company={company || 'JobsGhar'}
                  logoUrl={logo?.previewDataUrl}
                />
                <div>
                  <p className="text-sm font-semibold text-[#1F2A37]">
                    Company Logo (Optional)
                  </p>
                  <p className="text-xs text-[#5B6B7E]">
                    Upload PNG, JPG, or WebP (max 2 MB). Resized automatically to a crisp small
                    WebP badge.
                  </p>
                </div>
              </div>

              {logo && (
                <button
                  type="button"
                  onClick={() => {
                    setLogo(null);
                    setLogoMessage('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DCE8F6] text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer self-start sm:self-center shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove logo
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-sm font-medium text-[#1E4E8C] cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>
                  {processingLogo ? 'Resizing image...' : 'Choose logo image (PNG/JPG/WebP)'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={processingLogo}
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
              {logoMessage && (
                <span className="text-xs font-medium text-emerald-700">{logoMessage}</span>
              )}
            </div>
          </div>

          {/* Category, District, Job Type, Experience Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="post-job-category" className="block text-sm font-medium text-[#1F2A37]">
                Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="post-job-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as JobCategory)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              >
                {JOB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-location" className="block text-sm font-medium text-[#1F2A37]">
                District <span className="text-rose-600">*</span>
              </label>
              <select
                id="post-job-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              >
                {NEPAL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-type" className="block text-sm font-medium text-[#1F2A37]">
                Job Type <span className="text-rose-600">*</span>
              </label>
              <select
                id="post-job-type"
                value={jobType}
                onChange={(e) => setJobType(e.target.value as JobType)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              >
                {JOB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-exp" className="block text-sm font-medium text-[#1F2A37]">
                Experience Level <span className="text-rose-600">*</span>
              </label>
              <select
                id="post-job-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Salary & Deadline */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="post-job-salary" className="block text-sm font-medium text-[#1F2A37]">
                Salary (Optional)
              </label>
              <input
                id="post-job-salary"
                type="text"
                maxLength={80}
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="e.g., NPR 40,000 – 55,000 / month"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="post-job-deadline" className="block text-sm font-medium text-[#1F2A37]">
                Application Deadline <span className="text-rose-600">*</span>{' '}
                <span className="text-xs font-normal text-[#5B6B7E]">(within 90 days)</span>
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  id="post-job-deadline"
                  type="date"
                  min={minDeadline}
                  max={maxDeadline}
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
                {deadlineBs && (
                  <span className="text-xs font-medium text-[#2F73BF] tabular-nums">
                    BS: {deadlineBs.formattedEn}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Role Description & Requirements */}
        <div className="space-y-5 pt-2">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C] border-b border-[#E2ECF7] pb-2">
            2. Role Description &amp; Requirements
          </h2>

          <FormattingTextarea
            id="post-job-desc"
            label="Job Description"
            required
            maxLength={5000}
            value={description}
            onChange={setDescription}
            placeholder="Describe key responsibilities, work location details, and team expectations..."
          />

          <FormattingTextarea
            id="post-job-requirements"
            label="Requirements"
            required
            maxLength={5000}
            rows={7}
            value={requirementsText}
            onChange={setRequirementsText}
            placeholder="Paste or type required education, experience, skills, or bullet points..."
          />
        </div>

        {/* Section 3: How Candidates Apply */}
        <div className="space-y-4 pt-2">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C] border-b border-[#E2ECF7] pb-2">
            3. How Candidates Should Apply
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="post-job-url" className="block text-sm font-medium text-[#1F2A37]">
              Apply Link <span className="text-xs font-normal text-[#2F73BF]">(Recommended, optional)</span>
            </label>
            <input
              id="post-job-url"
              type="url"
              maxLength={300}
              value={applyUrl}
              onChange={(e) => setApplyUrl(e.target.value)}
              placeholder="https://company.com.np/careers/apply"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
            <p className="text-xs text-[#5B6B7E]">
              Paste the link to your online application page. You can also add instructions below.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="post-job-apply" className="block text-sm font-medium text-[#1F2A37]">
              How to Apply{' '}
              <span className="text-xs font-normal text-[#5B6B7E]">
                (Optional if Apply Link is given)
              </span>
            </label>
            <textarea
              id="post-job-apply"
              rows={3}
              maxLength={1500}
              value={howToApply}
              onChange={(e) => setHowToApply(e.target.value)}
              placeholder="Explain what documents candidates should prepare or how to apply..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
        </div>

        {/* Section 4: About the Company */}
        <div className="space-y-4 pt-2">
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C] border-b border-[#E2ECF7] pb-2">
            4. About the Company (Optional)
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="post-company-website" className="block text-sm font-medium text-[#1F2A37]">
              Company Website (Optional)
            </label>
            <input
              id="post-company-website"
              type="url"
              maxLength={300}
              value={companyWebsite}
              onChange={(e) => setCompanyWebsite(e.target.value)}
              placeholder="https://company.com.np"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <FormattingTextarea
            id="post-about-company"
            label="About the Company (Optional)"
            maxLength={3000}
            rows={4}
            value={aboutCompany}
            onChange={setAboutCompany}
            placeholder="Share a brief overview of your organization, culture, or mission..."
          />
        </div>

        {/* Section 5: Private Verification Contact */}
        <div className="rounded-2xl border border-[#D4E6FA] bg-[#EAF3FC]/55 p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#1E4E8C]">
                5. Employer Verification Contact (Private)
              </h2>
              <p className="text-xs text-[#5B6B7E]">
                These details are never shown publicly on the website or search engines. Our team
                only uses them if we need to verify your posting before publishing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="post-contact-email"
                className="block text-sm font-medium text-[#1F2A37]"
              >
                Your Contact Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="post-contact-email"
                type="email"
                maxLength={120}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="hr.manager@company.com.np"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="post-contact-phone"
                className="block text-sm font-medium text-[#1F2A37]"
              >
                Your Phone Number <span className="text-rose-600">*</span>
              </label>
              <input
                id="post-contact-phone"
                type="tel"
                maxLength={30}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="e.g., +977 9800000000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
              />
            </div>
          </div>
        </div>

        {/* Section 6: Simple Robot Verification */}
        <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#2F73BF] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <label
                htmlFor="post-math-answer"
                className="block text-sm font-semibold text-[#1F2A37]"
              >
                Quick check (I am not a robot) <span className="text-rose-600">*</span>
              </label>
              <p className="text-xs text-[#5B6B7E]">
                {mathChallenge
                  ? `What is ${mathChallenge.a} + ${mathChallenge.b}?`
                  : 'Preparing verification check...'}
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
              onChange={(e) => setMathAnswer(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="Answer"
              className="w-24 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] text-sm font-semibold text-center tabular-nums focus:outline-none focus:border-[#4A90D9]"
            />
            <button
              type="button"
              onClick={() => {
                setMathChallenge(makeMathChallenge());
                setMathAnswer('');
              }}
              aria-label="New math question"
              title="New question"
              className="p-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[#5B6B7E] hover:text-[#1E4E8C] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#E2ECF7]">
          <p className="text-xs text-[#5B6B7E]">
            By submitting, you confirm this is a real job opening in Nepal and agree to our{' '}
            <Link to="/terms" className="text-[#2F73BF] hover:underline font-medium">
              Terms
            </Link>
            .
          </p>

          <button
            type="submit"
            disabled={submitting || processingLogo}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting ? 'Submitting job...' : 'Submit Job for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
