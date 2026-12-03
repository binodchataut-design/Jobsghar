import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type {
  CvDocumentData,
  CvExperienceItem,
  CvEducationItem,
  CvLanguageItem,
  CvLanguageLevel,
  CvTrainingItem,
  CvProjectItem,
  CvVolunteeringItem,
  CvReferenceItem,
} from '../../types/cv';
import { CV_LANGUAGE_LEVELS, CV_MONTHS } from '../../types/cv';
import { NEPAL_DISTRICTS } from '../../types/portal';
import { analyzeSummaryQuality } from '../../lib/cvTextCleanup';
import { SmartCvTextarea } from './SmartCvTextarea';
import { CvLoksewaSections } from './CvLoksewaSections';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function moveItem<T>(arr: T[], index: number, direction: -1 | 1): T[] {
  const nextIdx = index + direction;
  if (nextIdx < 0 || nextIdx >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(index, 1);
  copy.splice(nextIdx, 0, item);
  return copy;
}

function SectionAccordion({
  title,
  meta,
  open,
  onToggle,
  children,
}: {
  title: string;
  meta?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-[#E2ECF7] shadow-[0_2px_12px_rgba(30,78,140,0.04)] overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FBFF] transition-colors cursor-pointer"
      >
        <div className="min-w-0 flex items-baseline gap-2.5 flex-wrap">
          <h2 className="font-heading text-base font-bold text-[#1E4E8C]">{title}</h2>
          {meta && <span className="text-xs text-[#5B6B7E] tabular-nums">{meta}</span>}
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#2F73BF] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#5B6B7E] shrink-0" />
        )}
      </button>
      {open && <div className="px-5 pb-5 pt-2 border-t border-[#F0F5FB] space-y-4">{children}</div>}
    </section>
  );
}

function ReorderDeleteControls({
  index,
  total,
  label,
  onMoveUp,
  onMoveDown,
  onDelete,
}: {
  index: number;
  total: number;
  label: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        disabled={index === 0}
        onClick={onMoveUp}
        aria-label={`Move ${label} up`}
        className="p-1.5 rounded-lg text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={onMoveDown}
        aria-label={`Move ${label} down`}
        className="p-1.5 rounded-lg text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Remove ${label}`}
        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function CvFormEditor({
  cv,
  onChange,
}: {
  cv: CvDocumentData;
  onChange: React.Dispatch<React.SetStateAction<CvDocumentData>>;
}) {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    personal: true,
    summary: true,
    experience: true,
    education: false,
    skills: false,
    extras: false,
    references: false,
  });

  const [skillInput, setSkillInput] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  if (cv.template === 'loksewa') {
    return <CvLoksewaSections cv={cv} onChange={onChange} />;
  }

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updatePersonal = <K extends keyof CvDocumentData['personal']>(
    field: K,
    value: CvDocumentData['personal'][K]
  ) => {
    onChange((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        [field]: value,
      },
    }));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setPhotoBusy(true);
    try {
      const { processCvPhotoFile } = await import('../../lib/cvPrint');
      const dataUrl = await processCvPhotoFile(file);
      onChange((prev) => ({
        ...prev,
        personal: {
          ...prev.personal,
          photoDataUrl: dataUrl,
          showPhoto: true,
        },
      }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process photo.');
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const addExperience = () => {
    const item: CvExperienceItem = {
      id: makeId('exp'),
      jobTitle: '',
      organization: '',
      location: '',
      startMonth: 'Jan',
      startYear: String(new Date().getFullYear()),
      endMonth: '',
      endYear: '',
      isCurrent: false,
      description: '',
    };
    onChange((prev) => ({ ...prev, experiences: [...prev.experiences, item] }));
  };

  const updateExperience = (id: string, patch: Partial<CvExperienceItem>) => {
    onChange((prev) => ({
      ...prev,
      experiences: prev.experiences.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addEducation = () => {
    const item: CvEducationItem = {
      id: makeId('edu'),
      degree: '',
      institution: '',
      startYear: '',
      endYear: '',
      grade: '',
    };
    onChange((prev) => ({ ...prev, education: [...prev.education, item] }));
  };

  const updateEducation = (id: string, patch: Partial<CvEducationItem>) => {
    onChange((prev) => ({
      ...prev,
      education: prev.education.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleAddSkill = () => {
    const tokens = skillInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    onChange((prev) => {
      const existingLower = new Set(prev.skills.map((s) => s.toLowerCase()));
      const additions = tokens.filter((t) => !existingLower.has(t.toLowerCase()));
      return { ...prev, skills: [...prev.skills, ...additions] };
    });
    setSkillInput('');
  };

  const addLanguage = (presetName = '') => {
    const item: CvLanguageItem = {
      id: makeId('lang'),
      name: presetName,
      level: presetName === 'Nepali' ? 'Native' : 'Fluent',
      speaking: 'Good',
      reading: 'Good',
      writing: 'Good',
    };
    onChange((prev) => ({ ...prev, languages: [...prev.languages, item] }));
  };

  const addTraining = () => {
    const item: CvTrainingItem = {
      id: makeId('trn'),
      title: '',
      provider: '',
      year: '',
      notes: '',
    };
    onChange((prev) => ({ ...prev, trainings: [...prev.trainings, item] }));
  };

  const addProject = () => {
    const item: CvProjectItem = {
      id: makeId('prj'),
      name: '',
      roleOrYear: '',
      url: '',
      description: '',
    };
    onChange((prev) => ({ ...prev, projects: [...prev.projects, item] }));
  };

  const addVolunteering = () => {
    const item: CvVolunteeringItem = {
      id: makeId('vol'),
      title: '',
      organization: '',
      year: '',
      description: '',
    };
    onChange((prev) => ({ ...prev, volunteering: [...prev.volunteering, item] }));
  };

  const addReference = () => {
    const item: CvReferenceItem = {
      id: makeId('ref'),
      name: '',
      title: '',
      organization: '',
      phone: '',
      email: '',
    };
    onChange((prev) => ({
      ...prev,
      referencesAvailableOnRequest: false,
      references: [...prev.references, item],
    }));
  };

  const summaryQuality = analyzeSummaryQuality(cv.summary);

  return (
    <div className="space-y-4">
      {/* 1. Personal Details */}
      <SectionAccordion
        title="1. Personal Details"
        meta={cv.personal.fullName.trim() || 'Name, contact & photo'}
        open={openSections.personal}
        onToggle={() => toggleSection('personal')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="cv-full-name" className="block text-xs font-medium text-[#1F2A37]">
              Full Name
            </label>
            <input
              id="cv-full-name"
              type="text"
              value={cv.personal.fullName}
              onChange={(e) => updatePersonal('fullName', e.target.value)}
              placeholder="e.g., Sita Sharma / सीता शर्मा"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-headline" className="block text-xs font-medium text-[#1F2A37]">
              Job Title / Headline
            </label>
            <input
              id="cv-headline"
              type="text"
              value={cv.personal.headline}
              onChange={(e) => updatePersonal('headline', e.target.value)}
              placeholder="e.g., Accounts Officer / Software Engineer"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-phone" className="block text-xs font-medium text-[#1F2A37]">
              Phone Number
            </label>
            <input
              id="cv-phone"
              type="tel"
              value={cv.personal.phone}
              onChange={(e) => updatePersonal('phone', e.target.value)}
              placeholder="e.g., +977 9841000000"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-email" className="block text-xs font-medium text-[#1F2A37]">
              Email Address
            </label>
            <input
              id="cv-email"
              type="email"
              value={cv.personal.email}
              onChange={(e) => updatePersonal('email', e.target.value)}
              placeholder="e.g., name@example.com"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-district" className="block text-xs font-medium text-[#1F2A37]">
              District (Nepal)
            </label>
            <select
              id="cv-district"
              value={cv.personal.district}
              onChange={(e) => updatePersonal('district', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            >
              <option value="">Select district (optional)</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-address" className="block text-xs font-medium text-[#1F2A37]">
              Street / Tole / Municipality
            </label>
            <input
              id="cv-address"
              type="text"
              value={cv.personal.addressText}
              onChange={(e) => updatePersonal('addressText', e.target.value)}
              placeholder="e.g., New Baneshwor-10"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="cv-portfolio" className="block text-xs font-medium text-[#1F2A37]">
            LinkedIn or Portfolio Link (Optional)
          </label>
          <input
            id="cv-portfolio"
            type="url"
            value={cv.personal.portfolioUrl}
            onChange={(e) => updatePersonal('portfolioUrl', e.target.value)}
            placeholder="https://linkedin.com/in/your-name"
            className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
          />
        </div>

        {/* Optional Photo */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E4E8C]">
              Profile Photo (Optional, resized to 300×300 max)
            </span>
            {cv.personal.photoDataUrl && (
              <label className="inline-flex items-center gap-2 text-xs text-[#1F2A37] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cv.personal.showPhoto}
                  onChange={(e) => updatePersonal('showPhoto', e.target.checked)}
                  className="rounded border-[#DCE8F6] text-[#1E4E8C]"
                />
                <span>Show photo on CV</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {cv.personal.photoDataUrl && (
              <img
                src={cv.personal.photoDataUrl}
                alt="Uploaded CV portrait preview"
                className="w-12 h-12 rounded-xl object-cover border border-[#DCE8F6]"
              />
            )}
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#4A90D9] text-xs font-semibold text-[#1E4E8C] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{photoBusy ? 'Resizing photo...' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={photoBusy}
                onChange={handlePhotoUpload}
                className="sr-only"
              />
            </label>
            {cv.personal.photoDataUrl && (
              <button
                type="button"
                onClick={() => updatePersonal('photoDataUrl', '')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-xs font-medium text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
          {photoError && <p className="text-xs text-rose-600">{photoError}</p>}
        </div>

        {/* Optional DOB & Nationality */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-2.5">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F2A37] cursor-pointer">
            <input
              type="checkbox"
              checked={cv.personal.showPersonalExtras}
              onChange={(e) => updatePersonal('showPersonalExtras', e.target.checked)}
              className="rounded border-[#DCE8F6] text-[#1E4E8C]"
            />
            <span>Show Date of Birth &amp; Nationality on CV (hidden by default)</span>
          </label>

          {cv.personal.showPersonalExtras && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="cv-dob" className="block text-xs font-medium text-[#1F2A37]">
                  Date of Birth
                </label>
                <input
                  id="cv-dob"
                  type="text"
                  value={cv.personal.dateOfBirth}
                  onChange={(e) => updatePersonal('dateOfBirth', e.target.value)}
                  placeholder="e.g., 1997-04-18 / २०५४-०१-०५"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="cv-nationality"
                  className="block text-xs font-medium text-[#1F2A37]"
                >
                  Nationality
                </label>
                <input
                  id="cv-nationality"
                  type="text"
                  value={cv.personal.nationality}
                  onChange={(e) => updatePersonal('nationality', e.target.value)}
                  placeholder="e.g., Nepali"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
                />
              </div>
            </div>
          )}
        </div>
      </SectionAccordion>

      {/* 2. Professional Summary */}
      <SectionAccordion
        title="2. Professional Summary"
        meta={`${summaryQuality.chars} chars · ${summaryQuality.label}`}
        open={openSections.summary}
        onToggle={() => toggleSection('summary')}
      >
        <SmartCvTextarea
          id="cv-summary"
          label="Career Overview (English or नेपाली)"
          value={cv.summary}
          onChangeValue={(next) => onChange((prev) => ({ ...prev, summary: next }))}
          rows={4}
          allowBullets={false}
          singleParagraph={false}
          placeholder="Summarize your years of experience, core strengths, and the type of role you are targeting in Nepal..."
          headerRight={
            <span
              className={`text-xs tabular-nums ${
                summaryQuality.status === 'ideal' || summaryQuality.status === 'acceptable'
                  ? 'text-emerald-700 font-semibold'
                  : summaryQuality.status === 'long'
                    ? 'text-amber-700 font-semibold'
                    : 'text-[#5B6B7E]'
              }`}
            >
              {summaryQuality.chars} chars
            </span>
          }
          footerHint={
            <div className="space-y-1.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {summaryQuality.status === 'ideal' || summaryQuality.status === 'acceptable' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{summaryQuality.label}:</span>
                  </span>
                ) : summaryQuality.status === 'long' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{summaryQuality.label}:</span>
                  </span>
                ) : null}
                <span className="text-[#5B6B7E]">{summaryQuality.hint}</span>
              </div>

              {summaryQuality.hasAllCapsWarning && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Avoid ALL-CAPS text in your summary — use normal sentence case for better
                    readability.
                  </span>
                </p>
              )}
            </div>
          }
        />
      </SectionAccordion>

      {/* 3. Work Experience */}
      <SectionAccordion
        title="3. Work Experience"
        meta={`${cv.experiences.length} ${cv.experiences.length === 1 ? 'role' : 'roles'}`}
        open={openSections.experience}
        onToggle={() => toggleSection('experience')}
      >
        <div className="space-y-4">
          {cv.experiences.map((exp, idx) => (
            <div
              key={exp.id}
              className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E4E8C]">
                  Experience #{idx + 1}
                  {exp.jobTitle.trim() ? ` — ${exp.jobTitle.trim()}` : ''}
                </span>
                <ReorderDeleteControls
                  index={idx}
                  total={cv.experiences.length}
                  label={`experience ${idx + 1}`}
                  onMoveUp={() =>
                    onChange((prev) => ({
                      ...prev,
                      experiences: moveItem(prev.experiences, idx, -1),
                    }))
                  }
                  onMoveDown={() =>
                    onChange((prev) => ({
                      ...prev,
                      experiences: moveItem(prev.experiences, idx, 1),
                    }))
                  }
                  onDelete={() =>
                    onChange((prev) => ({
                      ...prev,
                      experiences: prev.experiences.filter((x) => x.id !== exp.id),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={exp.jobTitle}
                  onChange={(e) => updateExperience(exp.id, { jobTitle: e.target.value })}
                  placeholder="Job Title (e.g., Accounts Officer)"
                  aria-label="Job Title"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={exp.organization}
                  onChange={(e) => updateExperience(exp.id, { organization: e.target.value })}
                  placeholder="Organization / Company"
                  aria-label="Organization"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={exp.location}
                  onChange={(e) => updateExperience(exp.id, { location: e.target.value })}
                  placeholder="Location (e.g., Kathmandu)"
                  aria-label="Location"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                />
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1F2A37] cursor-pointer px-1">
                  <input
                    type="checkbox"
                    checked={exp.isCurrent}
                    onChange={(e) => updateExperience(exp.id, { isCurrent: e.target.checked })}
                    className="rounded border-[#DCE8F6] text-[#1E4E8C]"
                  />
                  <span>Currently working here (Present)</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <select
                  value={exp.startMonth}
                  onChange={(e) => updateExperience(exp.id, { startMonth: e.target.value })}
                  aria-label="Start month"
                  className="px-2.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                >
                  <option value="">Start month</option>
                  {CV_MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={exp.startYear}
                  onChange={(e) => updateExperience(exp.id, { startYear: e.target.value })}
                  placeholder="Start year"
                  aria-label="Start year"
                  className="px-2.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                {!exp.isCurrent ? (
                  <>
                    <select
                      value={exp.endMonth}
                      onChange={(e) => updateExperience(exp.id, { endMonth: e.target.value })}
                      aria-label="End month"
                      className="px-2.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    >
                      <option value="">End month</option>
                      {CV_MONTHS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={exp.endYear}
                      onChange={(e) => updateExperience(exp.id, { endYear: e.target.value })}
                      placeholder="End year"
                      aria-label="End year"
                      className="px-2.5 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    />
                  </>
                ) : (
                  <div className="col-span-2 flex items-center px-3 py-2 rounded-xl bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C]">
                    To: Present
                  </div>
                )}
              </div>

              <SmartCvTextarea
                label="Key responsibilities & achievements (paragraphs or bullet points)"
                value={exp.description}
                onChangeValue={(next) => updateExperience(exp.id, { description: next })}
                rows={4}
                placeholder={'• Managed daily operations...\n• Improved turnaround time by 20%...'}
                className="bg-white"
              />
            </div>
          ))}

          <button
            type="button"
            onClick={addExperience}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Work Experience
          </button>
        </div>
      </SectionAccordion>

      {/* 4. Education */}
      <SectionAccordion
        title="4. Education"
        meta={`${cv.education.length} ${cv.education.length === 1 ? 'entry' : 'entries'}`}
        open={openSections.education}
        onToggle={() => toggleSection('education')}
      >
        <div className="space-y-4">
          {cv.education.map((edu, idx) => (
            <div
              key={edu.id}
              className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E4E8C]">
                  Education #{idx + 1}
                  {edu.degree.trim() ? ` — ${edu.degree.trim()}` : ''}
                </span>
                <ReorderDeleteControls
                  index={idx}
                  total={cv.education.length}
                  label={`education ${idx + 1}`}
                  onMoveUp={() =>
                    onChange((prev) => ({
                      ...prev,
                      education: moveItem(prev.education, idx, -1),
                    }))
                  }
                  onMoveDown={() =>
                    onChange((prev) => ({
                      ...prev,
                      education: moveItem(prev.education, idx, 1),
                    }))
                  }
                  onDelete={() =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.filter((x) => x.id !== edu.id),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={edu.degree}
                  onChange={(e) => updateEducation(edu.id, { degree: e.target.value })}
                  placeholder="Degree (e.g., Bachelor of Business Studies / +2 Science / SEE)"
                  aria-label="Degree"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.institution}
                  onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                  placeholder="Institution / Board (e.g., TU, KU, PU, NEB)"
                  aria-label="Institution or Board"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={edu.startYear}
                  onChange={(e) => updateEducation(edu.id, { startYear: e.target.value })}
                  placeholder="Start year (e.g., 2019)"
                  aria-label="Education start year"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.endYear}
                  onChange={(e) => updateEducation(edu.id, { endYear: e.target.value })}
                  placeholder="End year (e.g., 2023 or Running)"
                  aria-label="Education end year"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.grade}
                  onChange={(e) => updateEducation(edu.id, { grade: e.target.value })}
                  placeholder="GPA / Division (Optional)"
                  aria-label="Grade or GPA"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addEducation}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Education
          </button>
        </div>
      </SectionAccordion>

      {/* 5. Skills & Languages */}
      <SectionAccordion
        title="5. Skills & Languages"
        meta={`${cv.skills.length} skills · ${cv.languages.length} languages`}
        open={openSections.skills}
        onToggle={() => toggleSection('skills')}
      >
        <div className="space-y-5">
          {/* Skills Tag Input */}
          <div className="space-y-2.5">
            <label htmlFor="cv-skill-input" className="block text-xs font-semibold text-[#1E4E8C]">
              Skills
            </label>
            <div className="flex gap-2">
              <input
                id="cv-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="Type a skill (or comma-separated list) and press Add"
                className="flex-1 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add
              </button>
            </div>

            {cv.skills.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {cv.skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EAF3FC] text-[#1E4E8C] text-xs font-medium"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          skills: prev.skills.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label={`Remove skill ${skill}`}
                      className="text-[#2F73BF] hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Languages */}
          <div className="space-y-3 pt-3 border-t border-[#F0F5FB]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1E4E8C]">Languages</span>
              <div className="flex flex-wrap gap-1.5">
                {['Nepali', 'English', 'Hindi'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => addLanguage(preset)}
                    className="px-2.5 py-1 rounded-lg bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#4A90D9] text-xs text-[#1E4E8C] cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {cv.languages.map((lang, idx) => (
                <div key={lang.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="text"
                    value={lang.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        languages: prev.languages.map((l) =>
                          l.id === lang.id ? { ...l, name: e.target.value } : l
                        ),
                      }))
                    }
                    placeholder="Language (e.g., Nepali, Newari, Maithili)"
                    aria-label="Language name"
                    className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9]"
                  />
                  <select
                    value={lang.level}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        languages: prev.languages.map((l) =>
                          l.id === lang.id
                            ? { ...l, level: e.target.value as CvLanguageLevel }
                            : l
                        ),
                      }))
                    }
                    aria-label="Proficiency level"
                    className="px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  >
                    {CV_LANGUAGE_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                  <ReorderDeleteControls
                    index={idx}
                    total={cv.languages.length}
                    label={`language ${idx + 1}`}
                    onMoveUp={() =>
                      onChange((prev) => ({
                        ...prev,
                        languages: moveItem(prev.languages, idx, -1),
                      }))
                    }
                    onMoveDown={() =>
                      onChange((prev) => ({
                        ...prev,
                        languages: moveItem(prev.languages, idx, 1),
                      }))
                    }
                    onDelete={() =>
                      onChange((prev) => ({
                        ...prev,
                        languages: prev.languages.filter((l) => l.id !== lang.id),
                      }))
                    }
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addLanguage('')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Other Language
            </button>
          </div>
        </div>
      </SectionAccordion>

      {/* 6. Training, Projects & Volunteering */}
      <SectionAccordion
        title="6. Training, Projects & Achievements"
        meta={`${cv.trainings.length + cv.projects.length + cv.volunteering.length} optional items`}
        open={openSections.extras}
        onToggle={() => toggleSection('extras')}
      >
        <div className="space-y-6">
          {/* Training & Certifications */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1E4E8C] uppercase tracking-wide">
                Training &amp; Certifications
              </h3>
              <button
                type="button"
                onClick={addTraining}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Training
              </button>
            </div>
            {cv.trainings.map((trn, idx) => (
              <div
                key={trn.id}
                className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E4E8C]">Training #{idx + 1}</span>
                  <ReorderDeleteControls
                    index={idx}
                    total={cv.trainings.length}
                    label={`training ${idx + 1}`}
                    onMoveUp={() =>
                      onChange((prev) => ({
                        ...prev,
                        trainings: moveItem(prev.trainings, idx, -1),
                      }))
                    }
                    onMoveDown={() =>
                      onChange((prev) => ({
                        ...prev,
                        trainings: moveItem(prev.trainings, idx, 1),
                      }))
                    }
                    onDelete={() =>
                      onChange((prev) => ({
                        ...prev,
                        trainings: prev.trainings.filter((t) => t.id !== trn.id),
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={trn.title}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        trainings: prev.trainings.map((t) =>
                          t.id === trn.id ? { ...t, title: e.target.value } : t
                        ),
                      }))
                    }
                    placeholder="Course / Certificate Name"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={trn.year}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        trainings: prev.trainings.map((t) =>
                          t.id === trn.id ? { ...t, year: e.target.value } : t
                        ),
                      }))
                    }
                    placeholder="Year (e.g., 2023)"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                </div>
                <input
                  type="text"
                  value={trn.provider}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      trainings: prev.trainings.map((t) =>
                        t.id === trn.id ? { ...t, provider: e.target.value } : t
                      ),
                    }))
                  }
                  placeholder="Training Institute / Platform"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={trn.notes}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      trainings: prev.trainings.map((t) =>
                        t.id === trn.id ? { ...t, notes: e.target.value } : t
                      ),
                    }))
                  }
                  placeholder="Optional details or duration"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="space-y-3 pt-4 border-t border-[#F0F5FB]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1E4E8C] uppercase tracking-wide">Projects</h3>
              <button
                type="button"
                onClick={addProject}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>
            {cv.projects.map((prj, idx) => (
              <div
                key={prj.id}
                className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E4E8C]">Project #{idx + 1}</span>
                  <ReorderDeleteControls
                    index={idx}
                    total={cv.projects.length}
                    label={`project ${idx + 1}`}
                    onMoveUp={() =>
                      onChange((prev) => ({
                        ...prev,
                        projects: moveItem(prev.projects, idx, -1),
                      }))
                    }
                    onMoveDown={() =>
                      onChange((prev) => ({
                        ...prev,
                        projects: moveItem(prev.projects, idx, 1),
                      }))
                    }
                    onDelete={() =>
                      onChange((prev) => ({
                        ...prev,
                        projects: prev.projects.filter((p) => p.id !== prj.id),
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={prj.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === prj.id ? { ...p, name: e.target.value } : p
                        ),
                      }))
                    }
                    placeholder="Project Title"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={prj.roleOrYear}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === prj.id ? { ...p, roleOrYear: e.target.value } : p
                        ),
                      }))
                    }
                    placeholder="Role or Year (e.g., Lead / 2024)"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                </div>
                <input
                  type="url"
                  value={prj.url}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      projects: prev.projects.map((p) =>
                        p.id === prj.id ? { ...p, url: e.target.value } : p
                      ),
                    }))
                  }
                  placeholder="Optional link (https://...)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <SmartCvTextarea
                  label="Project description"
                  value={prj.description}
                  onChangeValue={(next) =>
                    onChange((prev) => ({
                      ...prev,
                      projects: prev.projects.map((p) =>
                        p.id === prj.id ? { ...p, description: next } : p
                      ),
                    }))
                  }
                  rows={2}
                  placeholder="Brief description of what you built or achieved"
                  className="bg-white text-xs"
                />
              </div>
            ))}
          </div>

          {/* Volunteering & Achievements */}
          <div className="space-y-3 pt-4 border-t border-[#F0F5FB]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#1E4E8C] uppercase tracking-wide">
                Volunteering &amp; Achievements
              </h3>
              <button
                type="button"
                onClick={addVolunteering}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>
            {cv.volunteering.map((vol, idx) => (
              <div
                key={vol.id}
                className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E4E8C]">Item #{idx + 1}</span>
                  <ReorderDeleteControls
                    index={idx}
                    total={cv.volunteering.length}
                    label={`item ${idx + 1}`}
                    onMoveUp={() =>
                      onChange((prev) => ({
                        ...prev,
                        volunteering: moveItem(prev.volunteering, idx, -1),
                      }))
                    }
                    onMoveDown={() =>
                      onChange((prev) => ({
                        ...prev,
                        volunteering: moveItem(prev.volunteering, idx, 1),
                      }))
                    }
                    onDelete={() =>
                      onChange((prev) => ({
                        ...prev,
                        volunteering: prev.volunteering.filter((v) => v.id !== vol.id),
                      }))
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={vol.title}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        volunteering: prev.volunteering.map((v) =>
                          v.id === vol.id ? { ...v, title: e.target.value } : v
                        ),
                      }))
                    }
                    placeholder="Title / Award / Role"
                    className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={vol.year}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        volunteering: prev.volunteering.map((v) =>
                          v.id === vol.id ? { ...v, year: e.target.value } : v
                        ),
                      }))
                    }
                    placeholder="Year"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                </div>
                <input
                  type="text"
                  value={vol.organization}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      volunteering: prev.volunteering.map((v) =>
                        v.id === vol.id ? { ...v, organization: e.target.value } : v
                      ),
                    }))
                  }
                  placeholder="Organization / Event"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <SmartCvTextarea
                  label="Short description"
                  value={vol.description}
                  onChangeValue={(next) =>
                    onChange((prev) => ({
                      ...prev,
                      volunteering: prev.volunteering.map((v) =>
                        v.id === vol.id ? { ...v, description: next } : v
                      ),
                    }))
                  }
                  rows={2}
                  placeholder="Short description"
                  className="bg-white text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </SectionAccordion>

      {/* 7. References */}
      <SectionAccordion
        title="7. References (Optional)"
        meta={
          cv.referencesAvailableOnRequest
            ? 'Available on request'
            : `${cv.references.length} listed`
        }
        open={openSections.references}
        onToggle={() => toggleSection('references')}
      >
        <div className="space-y-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F2A37] cursor-pointer">
            <input
              type="checkbox"
              checked={cv.referencesAvailableOnRequest}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  referencesAvailableOnRequest: e.target.checked,
                }))
              }
              className="rounded border-[#DCE8F6] text-[#1E4E8C]"
            />
            <span>Show &quot;References available on request&quot;</span>
          </label>

          {!cv.referencesAvailableOnRequest && (
            <div className="space-y-3">
              {cv.references.map((ref, idx) => (
                <div
                  key={ref.id}
                  className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1E4E8C]">
                      Reference #{idx + 1}
                    </span>
                    <ReorderDeleteControls
                      index={idx}
                      total={cv.references.length}
                      label={`reference ${idx + 1}`}
                      onMoveUp={() =>
                        onChange((prev) => ({
                          ...prev,
                          references: moveItem(prev.references, idx, -1),
                        }))
                      }
                      onMoveDown={() =>
                        onChange((prev) => ({
                          ...prev,
                          references: moveItem(prev.references, idx, 1),
                        }))
                      }
                      onDelete={() =>
                        onChange((prev) => ({
                          ...prev,
                          references: prev.references.filter((r) => r.id !== ref.id),
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={ref.name}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          references: prev.references.map((r) =>
                            r.id === ref.id ? { ...r, name: e.target.value } : r
                          ),
                        }))
                      }
                      placeholder="Referee Full Name"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    />
                    <input
                      type="text"
                      value={ref.title}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          references: prev.references.map((r) =>
                            r.id === ref.id ? { ...r, title: e.target.value } : r
                          ),
                        }))
                      }
                      placeholder="Position / Title"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    />
                    <input
                      type="text"
                      value={ref.organization}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          references: prev.references.map((r) =>
                            r.id === ref.id ? { ...r, organization: e.target.value } : r
                          ),
                        }))
                      }
                      placeholder="Organization"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    />
                    <input
                      type="text"
                      value={ref.phone}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          references: prev.references.map((r) =>
                            r.id === ref.id ? { ...r, phone: e.target.value } : r
                          ),
                        }))
                      }
                      placeholder="Phone"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    />
                  </div>
                  <input
                    type="email"
                    value={ref.email}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        references: prev.references.map((r) =>
                          r.id === ref.id ? { ...r, email: e.target.value } : r
                        ),
                      }))
                    }
                    placeholder="Email"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={addReference}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Reference
              </button>
            </div>
          )}
        </div>
      </SectionAccordion>
    </div>
  );
}
