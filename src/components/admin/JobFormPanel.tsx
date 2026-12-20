import React, { useState, useMemo, useEffect } from 'react';
import { ArrowLeft, Upload, Link2, Trash2, Check } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Job,
  JobCategory,
  JobType,
  ExperienceLevel,
  RecordStatus,
  CompanyLogoRecord,
  SubmissionContact,
} from '../../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  VACANCY_COUNT_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  EXPERIENCE_YEARS_OPTIONS,
  NEPAL_DISTRICTS,
  getJobRequirementsText,
} from '../../types/portal';
import { addDaysAd, adToBs, getTodayNepalAd } from '../../lib/bsDate';
import { processCompanyLogoFile, slugifyCompanyLogoId } from '../../lib/imageProcessor';
import {
  uploadCompanyLogoAdmin,
  createJobAdmin,
  updateJobAdmin,
  fetchSubmissionContactAdmin,
} from '../../lib/firebase';
import { CompanyLogo } from '../CompanyLogo';
import { FormattingTextarea } from './FormattingTextarea';
import { PanVerificationPanel } from './PanVerificationPanel';

type AdminJobFieldKey =
  | 'title'
  | 'company'
  | 'slug'
  | 'logoUrl'
  | 'category'
  | 'location'
  | 'jobType'
  | 'experienceLevel'
  | 'salary'
  | 'deadline'
  | 'description'
  | 'requirementsText'
  | 'applyUrl'
  | 'contactPhone'
  | 'howToApply'
  | 'companyWebsite'
  | 'aboutCompany'
  | 'panVerified';

const ADMIN_FIELD_IDS: Record<AdminJobFieldKey, string> = {
  title: 'job-title',
  company: 'job-company',
  slug: 'job-slug',
  logoUrl: 'logo-url-input',
  category: 'job-category',
  location: 'job-location',
  jobType: 'job-type',
  experienceLevel: 'job-exp',
  salary: 'job-salary',
  deadline: 'job-deadline',
  description: 'job-desc',
  requirementsText: 'job-requirements',
  applyUrl: 'job-url',
  contactPhone: 'job-contact-phone',
  howToApply: 'job-apply',
  companyWebsite: 'job-company-website',
  aboutCompany: 'job-about-company',
  panVerified: 'job-pan-verified',
};

function generateJobSlug(title: string): string {
  const clean =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'job-opening';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${clean}-${num}`;
}

function fieldInputClass(hasError: boolean, bgClass = 'bg-primary-soft focus:bg-white'): string {
  return `w-full px-3.5 py-2.5 rounded-xl ${bgClass} border text-sm focus:outline-none ${
    hasError
      ? 'border-rose-400 focus:border-rose-500'
      : 'border-primary-line focus:border-primary-hover'
  }`;
}

export function JobFormPanel({
  editingJob,
  user,
  savedLogos,
  logosLoadWarning = false,
  onLogoUploaded,
  onSaved,
  onCancel,
}: {
  editingJob: Job | null;
  user: User;
  savedLogos: CompanyLogoRecord[];
  logosLoadWarning?: boolean;
  onLogoUploaded: (logo: CompanyLogoRecord) => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const isEditing = Boolean(editingJob);
  const todayAd = getTodayNepalAd();

  const [title, setTitle] = useState(editingJob?.title || '');
  const [slug, setSlug] = useState(editingJob?.slug || '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [company, setCompany] = useState(editingJob?.company || '');
  const [logoUrl, setLogoUrl] = useState(editingJob?.logoUrl || '');
  const [logoMode, setLogoMode] = useState<'upload' | 'link'>(
    editingJob?.logoUrl && editingJob.logoUrl.startsWith('http') ? 'link' : 'upload'
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoInfo, setLogoInfo] = useState('');

  // Optional fields start blank for new jobs; defaults applied on save
  const [category, setCategory] = useState<JobCategory | ''>(
    editingJob?.category && editingJob.category !== 'Other' ? editingJob.category : ''
  );
  const [location, setLocation] = useState(
    editingJob?.location && editingJob.location !== 'Nepal' ? editingJob.location : ''
  );
  const [jobType, setJobType] = useState<JobType | ''>(editingJob?.jobType || '');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel | ''>(
    editingJob?.experienceLevel && editingJob.experienceLevel !== 'Not specified'
      ? editingJob.experienceLevel
      : ''
  );
  const [vacancyCount, setVacancyCount] = useState(editingJob?.vacancyCount || '');
  const [genderPreference, setGenderPreference] = useState(editingJob?.genderPreference || '');
  const [experienceYears, setExperienceYears] = useState(editingJob?.experienceYears || '');
  const [salary, setSalary] = useState(editingJob?.salary || '');
  const [description, setDescription] = useState(editingJob?.description || '');
  const [requirementsText, setRequirementsText] = useState(() =>
    editingJob ? getJobRequirementsText(editingJob) : ''
  );
  const [applyUrl, setApplyUrl] = useState(editingJob?.applyUrl || '');
  const [contactPhone, setContactPhone] = useState(editingJob?.contactPhone || '');
  const [howToApply, setHowToApply] = useState(editingJob?.howToApply || '');
  const [companyWebsite, setCompanyWebsite] = useState(editingJob?.companyWebsite || '');
  const [aboutCompany, setAboutCompany] = useState(editingJob?.aboutCompany || '');
  const [deadline, setDeadline] = useState(
    editingJob && !editingJob.deadlineAuto ? editingJob.deadline || '' : ''
  );
  const isFieldFormJob = editingJob?.submittedVia === 'field-form';
  const isKaamJob =
    category === 'Skilled & Field' ||
    editingJob?.submittedVia === 'field-form' ||
    editingJob?.submittedVia === 'kaam-employer';
  const [status, setStatus] = useState<RecordStatus>(editingJob?.status || 'published');
  const [featured, setFeatured] = useState<boolean>(editingJob?.featured ?? false);
  const [panVerified, setPanVerified] = useState<boolean>(Boolean(editingJob?.panVerified));
  const [panContact, setPanContact] = useState<SubmissionContact | null>(null);
  const [panLoading, setPanLoading] = useState<boolean>(false);
  const [panLoadError, setPanLoadError] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AdminJobFieldKey, string>>>({});

  useEffect(() => {
    if (!editingJob?.id || editingJob.submittedVia !== 'field-form') {
      setPanContact(null);
      setPanLoading(false);
      setPanLoadError('');
      return;
    }
    let active = true;
    setPanLoading(true);
    setPanLoadError('');
    fetchSubmissionContactAdmin(editingJob.id)
      .then((contact) => {
        if (!active) return;
        setPanContact(contact);
      })
      .catch((err) => {
        if (!active) return;
        setPanLoadError(
          err instanceof Error ? err.message : 'Unable to load private PAN details.'
        );
      })
      .finally(() => {
        if (active) setPanLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editingJob?.id, editingJob?.submittedVia]);

  const deadlineBs = useMemo(() => (deadline ? adToBs(deadline) : null), [deadline]);

  const clearFieldError = (key: AdminJobFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  // Remember logos per company name: matching logos first, then other saved logos
  const companyLogos = useMemo(() => {
    const key = company.trim().toLowerCase();
    const matching = key
      ? savedLogos.filter(
          (l) => l.companyKey === key || l.companyKey.includes(key) || key.includes(l.companyKey)
        )
      : [];
    const others = savedLogos.filter((l) => !matching.some((m) => m.id === l.id));
    return { matching, others };
  }, [savedLogos, company]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    clearFieldError('title');
    if (!isEditing && !slugTouched) {
      setSlug(val.trim() ? generateJobSlug(val) : '');
      clearFieldError('slug');
    }
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (company.trim().length < 2) {
      setFieldErrors((prev) => ({
        ...prev,
        company: 'Please enter the Company Name first before uploading a logo.',
      }));
      e.target.value = '';
      return;
    }

    clearFieldError('logoUrl');
    setFormError('');
    setLogoInfo('');
    setUploadingLogo(true);
    try {
      const processed = await processCompanyLogoFile(file);
      const logoId = slugifyCompanyLogoId(company);
      const record = await uploadCompanyLogoAdmin(
        {
          logoId,
          companyName: company.trim(),
          contentType: processed.contentType,
          dataBase64: processed.base64,
          sizeBytes: processed.sizeBytes,
        },
        user
      );
      setLogoUrl(record.url);
      onLogoUploaded(record);
      setLogoInfo(`Uploaded WebP logo (${Math.round((processed.sizeBytes / 1024) * 10) / 10} KB)`);
    } catch (err) {
      setFieldErrors((prev) => ({
        ...prev,
        logoUrl:
          err instanceof Error
            ? err.message
            : 'Could not upload the logo image. Please try another file.',
      }));
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const validate = (): Partial<Record<AdminJobFieldKey, string>> => {
    const errs: Partial<Record<AdminJobFieldKey, string>> = {};

    if (title.trim().length < 3 || title.trim().length > 140) {
      errs.title = 'Please enter a job title (3 to 140 characters).';
    }
    if (company.trim().length < 2 || company.trim().length > 120) {
      errs.company = 'Please enter the company or organization name (2 to 120 characters).';
    }

    const cleanSlug = (slug || generateJobSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (cleanSlug.length < 3 || cleanSlug.length > 160 || !/^[a-z0-9-]+$/.test(cleanSlug)) {
      errs.slug = 'The web link slug must be 3 to 160 lowercase letters, numbers, or hyphens.';
    }

    if (!isKaamJob && logoUrl.trim()) {
      const l = logoUrl.trim();
      const validLocal = /^\/logo\/[a-zA-Z0-9_-]+$/.test(l);
      const validHttp = /^https?:\/\/.+/.test(l);
      if ((!validLocal && !validHttp) || l.length > 500) {
        errs.logoUrl =
          'The logo link must start with https:// or be an uploaded /logo/... image (up to 500 chars).';
      }
    }

    if (category && !JOB_CATEGORIES.includes(category)) {
      errs.category = 'Please choose a valid job category.';
    }

    if (location && location !== 'Nepal' && !NEPAL_DISTRICTS.includes(location)) {
      errs.location = 'Please choose a valid Nepal district, or leave blank for Nationwide.';
    }

    if (jobType && !JOB_TYPES.includes(jobType)) {
      errs.jobType = 'Please choose a valid job type.';
    }

    if (
      experienceLevel &&
      experienceLevel !== 'Not specified' &&
      !EXPERIENCE_LEVELS.includes(experienceLevel)
    ) {
      errs.experienceLevel = 'Please choose a valid experience level.';
    }

    if (salary.trim().length > 80) {
      errs.salary = 'Salary text must be 80 characters or shorter.';
    }

    const cleanDeadline = deadline.trim();
    if (cleanDeadline && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline)) {
      errs.deadline = 'Please pick a valid application deadline date, or leave blank.';
    }

    if (description.trim().length > 15000) {
      errs.description = 'Job description must be 15,000 characters or shorter.';
    }

    if (requirementsText.trim().length > 5000) {
      errs.requirementsText = 'Requirements must be 5,000 characters or shorter.';
    }

    const cleanApplyUrl = applyUrl.trim();
    if (
      cleanApplyUrl &&
      (!/^https:\/\/.+/.test(cleanApplyUrl) ||
        cleanApplyUrl.length < 10 ||
        cleanApplyUrl.length > 300)
    ) {
      errs.applyUrl = 'Apply Link must start with https:// (10 to 300 characters), or leave blank.';
    }

    const cleanPhone = contactPhone.trim();
    if (
      cleanPhone &&
      (cleanPhone.length < 7 ||
        cleanPhone.length > 20 ||
        !/^[0-9+\-\s]+$/.test(cleanPhone) ||
        cleanPhone.replace(/\D/g, '').length < 7)
    ) {
      errs.contactPhone =
        'Employer phone must be 7 to 20 characters using digits, spaces, +, or - only.';
    }

    if (howToApply.trim().length > 1500) {
      errs.howToApply = 'How to Apply instructions must be 1,500 characters or shorter.';
    }

    if (!isKaamJob) {
      const cleanWebsite = companyWebsite.trim();
      if (
        cleanWebsite &&
        (!/^https:\/\/.+/.test(cleanWebsite) ||
          cleanWebsite.length < 10 ||
          cleanWebsite.length > 300)
      ) {
        errs.companyWebsite =
          'Company Website must start with https:// (10 to 300 characters), or leave blank.';
      }

      if (aboutCompany.trim().length > 3000) {
        errs.aboutCompany = 'About the Company must be 3,000 characters or shorter.';
      }
    }

    if (isFieldFormJob && status === 'published' && !panVerified) {
      errs.panVerified =
        'Cannot publish a Skilled & Field job until PAN is checked on IRD and "PAN verified" is ticked.';
    }

    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    const errorKeys = Object.keys(validationErrors) as AdminJobFieldKey[];
    if (errorKeys.length > 0) {
      setFormError(
        validationErrors.panVerified
          ? validationErrors.panVerified
          : ''
      );
      setFieldErrors(validationErrors);
      const firstEl = document.getElementById(ADMIN_FIELD_IDS[errorKeys[0]]);
      firstEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstEl?.focus();
      return;
    }

    setFormError('');
    setFieldErrors({});
    setSaving(true);

    const finalSlug = (slug || generateJobSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const publishedAt = editingJob?.publishedAt || todayAd;
    const isAutoDeadline = !deadline.trim();
    const resolvedDeadline =
      deadline.trim() ||
      (editingJob?.deadlineAuto && editingJob.deadline
        ? editingJob.deadline
        : addDaysAd(publishedAt, 30));

    const jobPayload: Job = {
      id: editingJob?.id || finalSlug,
      slug: editingJob?.slug || finalSlug,
      title: title.trim(),
      company: company.trim(),
      logoUrl: isKaamJob ? undefined : logoUrl.trim() || undefined,
      category: category || 'Other',
      location: location || 'Nepal',
      jobType: jobType || 'Full-time',
      experienceLevel: experienceLevel || 'Not specified',
      vacancyCount: vacancyCount.trim() || undefined,
      genderPreference: genderPreference.trim() || undefined,
      experienceYears: experienceYears.trim() || undefined,
      salary: salary.trim() || undefined,
      description: description.trim(),
      requirementsText: requirementsText.trim() || undefined,
      howToApply: howToApply.trim() || undefined,
      applyUrl: applyUrl.trim() || undefined,
      contactPhone: contactPhone.trim() || undefined,
      aboutCompany: isKaamJob ? undefined : aboutCompany.trim() || undefined,
      companyWebsite: isKaamJob ? undefined : companyWebsite.trim() || undefined,
      deadline: resolvedDeadline,
      deadlineAuto: isAutoDeadline,
      publishedAt,
      status,
      featured,
      ...(isFieldFormJob
        ? { panVerified }
        : editingJob?.submittedVia === 'kaam-employer' &&
            typeof editingJob.panVerified === 'boolean'
          ? { panVerified: editingJob.panVerified }
          : {}),
    };

    try {
      if (isEditing) {
        await updateJobAdmin(jobPayload);
        onSaved(`Updated "${jobPayload.title}".`);
      } else {
        await createJobAdmin(jobPayload, user);
        onSaved(`Created "${jobPayload.title}".`);
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? `Could not save job: ${err.message}`
          : 'Could not save job. Please check your entries and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-primary-line">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Jobs list</span>
        </button>
        <h2 className="font-heading text-xl font-bold text-primary-dark">
          {isEditing ? 'Edit Job' : 'Add New Job'}
        </h2>
      </div>

      <p className="text-sm text-muted bg-primary-soft border border-primary-line rounded-2xl px-4 py-3">
        Only the job title and company name are needed. Add more details to get more applications.
      </p>

      {formError && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4">
          <p className="text-sm font-semibold text-rose-900">{formError}</p>
        </div>
      )}

      {/* Basic Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="job-title" className="block text-sm font-medium text-[#1F2A37]">
            Job Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="job-title"
            type="text"
            maxLength={140}
            value={title}
            aria-invalid={Boolean(fieldErrors.title)}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g., Branch Operations Officer"
            className={fieldInputClass(Boolean(fieldErrors.title))}
          />
          {fieldErrors.title && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-company" className="block text-sm font-medium text-[#1F2A37]">
            Company / Organization Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="job-company"
            type="text"
            maxLength={120}
            value={company}
            aria-invalid={Boolean(fieldErrors.company)}
            onChange={(e) => {
              setCompany(e.target.value);
              clearFieldError('company');
            }}
            placeholder="e.g., Himalayan Sunrise Bank Ltd."
            className={fieldInputClass(Boolean(fieldErrors.company))}
          />
          {fieldErrors.company && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.company}
            </p>
          )}
        </div>
      </div>

      {/* Auto-generated Slug */}
      <div className="space-y-1.5">
        <label htmlFor="job-slug" className="block text-sm font-medium text-[#1F2A37]">
          Web Link Slug{' '}
          <span className="text-xs font-normal text-muted">
            {isEditing ? '(locked for existing URLs)' : '(auto-generated, optional)'}
          </span>
        </label>
        <div
          className={`flex items-center rounded-xl bg-primary-soft border overflow-hidden focus-within:bg-white ${
            fieldErrors.slug
              ? 'border-rose-400 focus-within:border-rose-500'
              : 'border-primary-line focus-within:border-primary-hover'
          }`}
        >
          <span className="px-3 py-2.5 text-xs text-muted bg-[#F2F7FD] border-r border-primary-line shrink-0">
            /jobs/
          </span>
          <input
            id="job-slug"
            type="text"
            disabled={isEditing}
            value={slug}
            aria-invalid={Boolean(fieldErrors.slug)}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
              clearFieldError('slug');
            }}
            placeholder="branch-operations-officer-4821"
            className="w-full px-3 py-2.5 bg-transparent text-sm text-[#1F2A37] focus:outline-none disabled:opacity-65"
          />
        </div>
        {fieldErrors.slug && (
          <p role="alert" className="text-xs text-rose-600">
            {fieldErrors.slug}
          </p>
        )}
      </div>

      {/* Company Logo Section (hidden for Kaam jobs) */}
      {!isKaamJob && (
      <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <CompanyLogo company={company || 'JobsGhar'} logoUrl={logoUrl || undefined} />
            <div>
              <p className="text-sm font-semibold text-[#1F2A37]">
                Company Logo <span className="text-xs font-normal text-muted">(optional)</span>
              </p>
              <p className="text-xs text-muted">
                Upload PNG/JPG/WebP (resized to 160x160 WebP under 30 KB) or paste a link. If left
                blank, a colored first-letter circle is shown automatically.
              </p>
            </div>
          </div>

          {logoUrl && (
            <button
              type="button"
              onClick={() => {
                setLogoUrl('');
                setLogoInfo('');
                clearFieldError('logoUrl');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-primary-line text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer self-start sm:self-center shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove logo
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setLogoMode('upload')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              logoMode === 'upload'
                ? 'bg-primary-dark text-white'
                : 'bg-white border border-primary-line text-[#1F2A37]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Logo File
          </button>
          <button
            type="button"
            onClick={() => setLogoMode('link')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              logoMode === 'link'
                ? 'bg-primary-dark text-white'
                : 'bg-white border border-primary-line text-[#1F2A37]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Paste Image Link
          </button>
        </div>

        {logoMode === 'upload' ? (
          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-primary-line hover:border-primary-hover text-sm font-medium text-primary-dark cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{uploadingLogo ? 'Optimizing & uploading...' : 'Choose PNG, JPG, or WebP'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingLogo}
                onChange={handleLogoFileChange}
                className="sr-only"
              />
            </label>
            {logoInfo && <p className="text-xs text-emerald-700 font-medium">{logoInfo}</p>}
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="logo-url-input" className="block text-xs font-medium text-muted">
              Image URL (https://... or /logo/...)
            </label>
            <input
              id="logo-url-input"
              type="text"
              value={logoUrl}
              aria-invalid={Boolean(fieldErrors.logoUrl)}
              onChange={(e) => {
                setLogoUrl(e.target.value);
                clearFieldError('logoUrl');
              }}
              placeholder="https://example.com/company-logo.png"
              className={fieldInputClass(Boolean(fieldErrors.logoUrl), 'bg-white')}
            />
          </div>
        )}

        {fieldErrors.logoUrl && (
          <p role="alert" className="text-xs text-rose-600">
            {fieldErrors.logoUrl}
          </p>
        )}

        {logosLoadWarning && (
          <div
            role="status"
            className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            Saved logos could not be loaded, you can still upload a new logo
          </div>
        )}

        {/* Saved Company Logos Picker */}
        {(companyLogos.matching.length > 0 || companyLogos.others.length > 0) && (
          <div className="space-y-2 pt-2 border-t border-primary-line">
            <p className="text-xs font-semibold text-primary-dark">
              {companyLogos.matching.length > 0
                ? `Saved logos matching "${company.trim()}"`
                : 'Previously uploaded company logos'}
            </p>
            <div className="flex flex-wrap gap-2">
              {[...companyLogos.matching, ...companyLogos.others].slice(0, 10).map((item) => {
                const selected = logoUrl === item.url;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLogoUrl(item.url);
                      clearFieldError('logoUrl');
                    }}
                    className={`inline-flex items-center gap-2 p-1.5 pr-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                      selected
                        ? 'border-primary-dark bg-primary-soft text-primary-dark font-semibold'
                        : 'border-primary-line bg-white text-[#1F2A37] hover:border-primary-hover'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.companyName}
                      className="w-7 h-7 rounded-lg object-contain bg-white border border-primary-line"
                    />
                    <span className="max-w-[130px] truncate">{item.companyName}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-primary-dark" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Category, Location, Job Type, Experience Level */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="job-category" className="block text-sm font-medium text-[#1F2A37]">
            Category <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-category"
            value={category}
            aria-invalid={Boolean(fieldErrors.category)}
            onChange={(e) => {
              setCategory(e.target.value as JobCategory | '');
              clearFieldError('category');
            }}
            className={fieldInputClass(Boolean(fieldErrors.category), 'bg-primary-soft')}
          >
            <option value="">Other (default)</option>
            {JOB_CATEGORIES.filter((c) => c !== 'Other').map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.category}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-location" className="block text-sm font-medium text-[#1F2A37]">
            District <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-location"
            value={location}
            aria-invalid={Boolean(fieldErrors.location)}
            onChange={(e) => {
              setLocation(e.target.value);
              clearFieldError('location');
            }}
            className={fieldInputClass(Boolean(fieldErrors.location), 'bg-primary-soft')}
          >
            <option value="">Nationwide (default)</option>
            {NEPAL_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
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
          <label htmlFor="job-type" className="block text-sm font-medium text-[#1F2A37]">
            Job Type <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-type"
            value={jobType}
            aria-invalid={Boolean(fieldErrors.jobType)}
            onChange={(e) => {
              setJobType(e.target.value as JobType | '');
              clearFieldError('jobType');
            }}
            className={fieldInputClass(Boolean(fieldErrors.jobType), 'bg-primary-soft')}
          >
            <option value="">Full-time (default)</option>
            {JOB_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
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
          <label htmlFor="job-exp" className="block text-sm font-medium text-[#1F2A37]">
            Experience Level{' '}
            <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-exp"
            value={experienceLevel}
            aria-invalid={Boolean(fieldErrors.experienceLevel)}
            onChange={(e) => {
              setExperienceLevel(e.target.value as ExperienceLevel | '');
              clearFieldError('experienceLevel');
            }}
            className={fieldInputClass(Boolean(fieldErrors.experienceLevel), 'bg-primary-soft')}
          >
            <option value="">Not specified</option>
            {EXPERIENCE_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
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

      {/* Optional details: Number of positions, Gender, Years of experience */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="job-openings" className="block text-sm font-medium text-[#1F2A37]">
            Number of positions{' '}
            <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          {(() => {
            const isStd = (VACANCY_COUNT_OPTIONS as readonly string[]).includes(vacancyCount);
            const isMore = Boolean(vacancyCount) && !isStd;
            return (
              <div className="space-y-2">
                <select
                  id="job-openings"
                  value={isMore ? '__more__' : vacancyCount}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '__more__') setVacancyCount('11');
                    else setVacancyCount(v);
                  }}
                  className={fieldInputClass(false, 'bg-primary-soft')}
                >
                  <option value="">Not specified</option>
                  {VACANCY_COUNT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                  <option value="__more__">More than 10</option>
                </select>
                {isMore && (
                  <input
                    type="number"
                    min={11}
                    max={9999}
                    value={vacancyCount}
                    onChange={(e) => setVacancyCount(e.target.value)}
                    placeholder="Enter number (e.g. 15)"
                    aria-label="Number of positions (more than 10)"
                    className={fieldInputClass(false)}
                  />
                )}
              </div>
            );
          })()}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-gender" className="block text-sm font-medium text-[#1F2A37]">
            Gender <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-gender"
            value={genderPreference}
            onChange={(e) => setGenderPreference(e.target.value)}
            className={fieldInputClass(false, 'bg-primary-soft')}
          >
            <option value="">Not specified</option>
            {GENDER_PREFERENCE_OPTIONS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
            {genderPreference &&
              !(GENDER_PREFERENCE_OPTIONS as readonly string[]).includes(genderPreference) && (
                <option value={genderPreference}>{genderPreference}</option>
              )}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-exp-years" className="block text-sm font-medium text-[#1F2A37]">
            Years of experience{' '}
            <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <select
            id="job-exp-years"
            value={experienceYears}
            onChange={(e) => setExperienceYears(e.target.value)}
            className={fieldInputClass(false, 'bg-primary-soft')}
          >
            <option value="">Not specified</option>
            {EXPERIENCE_YEARS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            {experienceYears &&
              !(EXPERIENCE_YEARS_OPTIONS as readonly string[]).includes(experienceYears) && (
                <option value={experienceYears}>{experienceYears}</option>
              )}
          </select>
        </div>
      </div>

      {/* Salary & Deadline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="job-salary" className="block text-sm font-medium text-[#1F2A37]">
            Salary <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <input
            id="job-salary"
            type="text"
            maxLength={80}
            value={salary}
            aria-invalid={Boolean(fieldErrors.salary)}
            onChange={(e) => {
              setSalary(e.target.value);
              clearFieldError('salary');
            }}
            placeholder="e.g., NPR 55,000 – 75,000 / month"
            className={fieldInputClass(Boolean(fieldErrors.salary))}
          />
          {fieldErrors.salary && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.salary}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-deadline" className="block text-sm font-medium text-[#1F2A37]">
            Application Deadline{' '}
            <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              id="job-deadline"
              type="date"
              value={deadline}
              aria-invalid={Boolean(fieldErrors.deadline)}
              onChange={(e) => {
                setDeadline(e.target.value);
                clearFieldError('deadline');
              }}
              className={`px-3.5 py-2.5 rounded-xl bg-primary-soft border text-sm focus:outline-none focus:bg-white ${
                fieldErrors.deadline
                  ? 'border-rose-400 focus:border-rose-500'
                  : 'border-primary-line focus:border-primary-hover'
              }`}
            />
            {deadlineBs ? (
              <span className="text-xs font-medium text-primary tabular-nums">
                BS: {deadlineBs.formattedEn}
              </span>
            ) : (
              <span className="text-xs text-muted">
                {editingJob?.deadlineAuto && editingJob.deadline
                  ? `Open until filled (auto-expires ${editingJob.deadline})`
                  : 'Leave blank for "Open until filled" (30 days)'}
              </span>
            )}
          </div>
          {fieldErrors.deadline && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.deadline}
            </p>
          )}
        </div>
      </div>

      {/* Description */}
      <FormattingTextarea
        id="job-desc"
        label="Job Description"
        optional
        maxLength={15000}
        value={description}
        error={fieldErrors.description}
        onChange={(val) => {
          setDescription(val);
          clearFieldError('description');
        }}
        placeholder="Describe the role, responsibilities, and team..."
      />

      {/* Requirements */}
      <FormattingTextarea
        id="job-requirements"
        label="Requirements"
        optional
        maxLength={5000}
        rows={7}
        value={requirementsText}
        error={fieldErrors.requirementsText}
        onChange={(val) => {
          setRequirementsText(val);
          clearFieldError('requirementsText');
        }}
        placeholder="Paste or type qualifications, skills, experience, or bullet points..."
      />

      {/* How to Apply */}
      <div className="space-y-4 pt-2 border-t border-primary-line">
        <div className="space-y-1.5">
          <label htmlFor="job-url" className="block text-sm font-medium text-[#1F2A37]">
            Apply Link <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <input
            id="job-url"
            type="url"
            maxLength={300}
            value={applyUrl}
            aria-invalid={Boolean(fieldErrors.applyUrl)}
            onChange={(e) => {
              setApplyUrl(e.target.value);
              clearFieldError('applyUrl');
            }}
            placeholder="https://company.com.np/careers/apply"
            className={fieldInputClass(Boolean(fieldErrors.applyUrl))}
          />
          {fieldErrors.applyUrl ? (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.applyUrl}
            </p>
          ) : (
            <p className="text-xs text-muted">
              Paste the link to your online application page, or add instructions below.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-contact-phone" className="block text-sm font-medium text-[#1F2A37]">
            Employer phone (optional)
          </label>
          <input
            id="job-contact-phone"
            type="text"
            maxLength={20}
            value={contactPhone}
            aria-invalid={Boolean(fieldErrors.contactPhone)}
            onChange={(e) => {
              setContactPhone(e.target.value);
              clearFieldError('contactPhone');
            }}
            placeholder="e.g., 9801234567 or +977 9801234567"
            className={fieldInputClass(Boolean(fieldErrors.contactPhone))}
          />
          {fieldErrors.contactPhone ? (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.contactPhone}
            </p>
          ) : (
            <p className="text-xs text-muted">
              Shows 1-tap Call, WhatsApp & Viber buttons on the job page (7–20 chars: digits, spaces, +, -).
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="job-apply" className="block text-sm font-medium text-[#1F2A37]">
            How to Apply <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <textarea
            id="job-apply"
            rows={3}
            maxLength={1500}
            value={howToApply}
            aria-invalid={Boolean(fieldErrors.howToApply)}
            onChange={(e) => {
              setHowToApply(e.target.value);
              clearFieldError('howToApply');
            }}
            placeholder="Explain how candidates should apply or what documents are needed..."
            className={fieldInputClass(Boolean(fieldErrors.howToApply))}
          />
          {fieldErrors.howToApply && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.howToApply}
            </p>
          )}
        </div>
      </div>

      {/* About the Company (hidden for Kaam jobs) */}
      {!isKaamJob && (
      <div className="space-y-4 pt-2 border-t border-primary-line">
        <div className="space-y-1.5">
          <label htmlFor="job-company-website" className="block text-sm font-medium text-[#1F2A37]">
            Company Website <span className="text-xs font-normal text-muted">(optional)</span>
          </label>
          <input
            id="job-company-website"
            type="url"
            maxLength={300}
            value={companyWebsite}
            aria-invalid={Boolean(fieldErrors.companyWebsite)}
            onChange={(e) => {
              setCompanyWebsite(e.target.value);
              clearFieldError('companyWebsite');
            }}
            placeholder="https://company.com.np"
            className={fieldInputClass(Boolean(fieldErrors.companyWebsite))}
          />
          {fieldErrors.companyWebsite && (
            <p role="alert" className="text-xs text-rose-600">
              {fieldErrors.companyWebsite}
            </p>
          )}
        </div>

        <FormattingTextarea
          id="job-about-company"
          label="About the Company"
          optional
          maxLength={3000}
          rows={4}
          value={aboutCompany}
          error={fieldErrors.aboutCompany}
          onChange={(val) => {
            setAboutCompany(val);
            clearFieldError('aboutCompany');
          }}
          placeholder="Short description of the company or organization..."
        />
      </div>
      )}

      {isFieldFormJob && (
        <div className="pt-2 border-t border-primary-line">
          <PanVerificationPanel
            panNumber={panContact?.panNumber}
            contactName={panContact?.contactName}
            contactPhone={panContact?.contactPhone}
            loading={panLoading}
            loadError={panLoadError}
            panVerified={panVerified}
            checkboxId="job-pan-verified"
            blockingError={fieldErrors.panVerified}
            onToggleVerified={(checked) => {
              setPanVerified(checked);
              clearFieldError('panVerified');
              if (checked && formError.includes('PAN verified')) {
                setFormError('');
              }
            }}
          />
        </div>
      )}

      {/* Status & Featured */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2 border-t border-primary-line">
        <div className="space-y-1.5">
          <label htmlFor="job-status" className="block text-sm font-medium text-[#1F2A37]">
            Status
          </label>
          <select
            id="job-status"
            value={status}
            onChange={(e) => {
              const nextStatus = e.target.value as RecordStatus;
              setStatus(nextStatus);
              if (nextStatus !== 'published') {
                clearFieldError('panVerified');
                if (formError.includes('PAN verified')) setFormError('');
              }
            }}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
          >
            <option value="published">published (visible to everyone)</option>
            <option value="pending">pending (draft, hidden from visitors)</option>
            <option value="closed">closed (hidden from visitors)</option>
          </select>
        </div>

        <label className="flex items-center gap-3 pt-4 sm:pt-6 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="w-5 h-5 rounded border-primary-line text-primary-dark focus:ring-[var(--color-primary-hover)]"
          />
          <span className="text-sm font-medium text-[#1F2A37]">
            Feature this job on the Home page
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-primary-line">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-[#1F2A37] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || uploadingLogo}
          className="px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish / Save Job'}
        </button>
      </div>
    </form>
  );
}
