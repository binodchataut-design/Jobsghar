import React, { useEffect, useRef, useState } from 'react';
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
  User,
  FileText,
  Briefcase,
  GraduationCap,
  Wrench,
  Languages,
  Award,
  FolderGit2,
  HeartHandshake,
  Users,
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
import { CV_LANGUAGE_LEVELS, CV_MONTHS, DEFAULT_CV_SECTION_ORDER } from '../../types/cv';
import { NEPAL_DISTRICTS } from '../../types/portal';
import { analyzeSummaryQuality } from '../../lib/cvTextCleanup';
import {
  SITE_COPY,
  formatStatNumber,
  translateLocation,
  useSiteLanguage,
} from '../../lib/i18n';
import { type IconBadgeTone } from '../IconBadge';
import { IconPod } from '../ui/icon-pod';
import { SmartCvTextarea } from './SmartCvTextarea';
import { CvLoksewaSections } from './CvLoksewaSections';

const MONTH_NE: Record<string, string> = {
  Jan: 'जनवरी',
  Feb: 'फेब्रुअरी',
  Mar: 'मार्च',
  Apr: 'अप्रिल',
  May: 'मे',
  Jun: 'जुन',
  Jul: 'जुलाई',
  Aug: 'अगस्ट',
  Sep: 'सेप्टेम्बर',
  Oct: 'अक्टोबर',
  Nov: 'नोभेम्बर',
  Dec: 'डिसेम्बर',
};

const LANG_LEVEL_NE: Record<CvLanguageLevel, string> = {
  Native: 'मातृभाषा',
  Fluent: 'धाराप्रवाह',
  'Professional Working': 'व्यावसायिक दक्षता',
  Conversational: 'संवाद योग्य',
  Basic: 'आधारभूत',
};

const PRESET_LANG_NE: Record<string, string> = {
  Nepali: 'नेपाली',
  English: 'अंग्रेजी',
  Hindi: 'हिन्दी',
};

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

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function resolveSectionOrder(sectionOrder?: string[]): string[] {
  const baseOrder: string[] = [...DEFAULT_CV_SECTION_ORDER];
  const custom = Array.isArray(sectionOrder) ? sectionOrder : [];
  return [
    ...custom.filter((k) => baseOrder.includes(k)),
    ...baseOrder.filter((k) => !custom.includes(k)),
  ];
}

function getFirstIncompleteSection(cv: CvDocumentData): string {
  if (!cv.personal.fullName.trim() || (!cv.personal.phone.trim() && !cv.personal.email.trim())) {
    return 'personal';
  }
  const ordered = resolveSectionOrder(cv.sectionOrder);
  for (const key of ordered) {
    if (key === 'summary' && !cv.summary.trim()) return 'summary';
    if (
      key === 'experience' &&
      !cv.experiences.some((e) => e.jobTitle.trim() || e.organization.trim())
    ) {
      return 'experience';
    }
    if (key === 'education' && !cv.education.some((e) => e.degree.trim() || e.institution.trim())) {
      return 'education';
    }
    if (key === 'skills' && cv.skills.filter((s) => s.trim()).length === 0) {
      return 'skills';
    }
    if (key === 'languages' && !cv.languages.some((l) => l.name.trim())) {
      return 'languages';
    }
  }
  return 'personal';
}

function SectionAccordion({
  title,
  meta,
  icon,
  tone = 'blue',
  open,
  onToggle,
  canReorder = false,
  isFirst = false,
  isLast = false,
  onMoveUp,
  onMoveDown,
  moveUpLabel,
  moveDownLabel,
  children,
}: {
  title: string;
  meta?: string;
  icon: React.ReactNode;
  tone?: IconBadgeTone;
  open: boolean;
  onToggle: () => void;
  canReorder?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  moveUpLabel?: string;
  moveDownLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="group bg-surface rounded-2xl border border-primary-line shadow-[0_2px_12px_rgba(30,78,140,0.04)] overflow-hidden">
      <div className="flex items-center justify-between gap-1 px-3 sm:px-4 py-2.5">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex-1 min-w-0 min-h-[44px] px-1.5 py-1 flex items-center gap-3 text-left rounded-xl hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors cursor-pointer"
        >
          <IconPod tone={tone === 'amber' ? 'warm' : 'cool'} size="sm">
            {icon}
          </IconPod>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h2 className="font-heading text-sm sm:text-base font-bold text-primary-text truncate">
                {title}
              </h2>
              {meta && (
                <span className="text-xs font-medium text-muted tabular-nums">{meta}</span>
              )}
            </div>
          </div>
          <span className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#5B6B7E] shrink-0">
            {open ? (
              <ChevronUp className="w-4 h-4 text-[#2F73BF]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {canReorder && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              disabled={isFirst}
              onClick={onMoveUp}
              aria-label={moveUpLabel}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
            >
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={onMoveDown}
              aria-label={moveDownLabel}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
            >
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="cv-accordion-panel" data-open={open ? 'true' : 'false'}>
        <div>
          {open && (
            <div className="px-4 sm:px-5 pb-5 pt-2.5 border-t border-[#F0F5FB] space-y-4">
              {children}
            </div>
          )}
        </div>
      </div>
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
  lang,
}: {
  index: number;
  total: number;
  label: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  lang: 'en' | 'ne';
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        disabled={index === 0}
        onClick={onMoveUp}
        aria-label={lang === 'ne' ? `${label} माथि सार्नुहोस्` : `Move ${label} up`}
        className="p-2 rounded-lg text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={onMoveDown}
        aria-label={lang === 'ne' ? `${label} तल सार्नुहोस्` : `Move ${label} down`}
        className="p-2 rounded-lg text-[#5B6B7E] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={lang === 'ne' ? `${label} हटाउनुहोस्` : `Remove ${label}`}
        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function CvFormEditor({
  cv,
  onChange,
  hydrated = true,
  disablePhotoUpload = false,
}: {
  cv: CvDocumentData;
  onChange: React.Dispatch<React.SetStateAction<CvDocumentData>>;
  hydrated?: boolean;
  disablePhotoUpload?: boolean;
}) {
  const { lang } = useSiteLanguage();
  const ed = SITE_COPY[lang].resumeBuilder.editor;
  const ws = SITE_COPY[lang].resumeBuilder.workspace;
  const common = SITE_COPY[lang].common;

  const [openOrder, setOpenOrder] = useState<string[]>(() => [getFirstIncompleteSection(cv)]);
  const didAutoOpenRef = useRef(false);

  useEffect(() => {
    if (hydrated && !didAutoOpenRef.current) {
      didAutoOpenRef.current = true;
      setOpenOrder([getFirstIncompleteSection(cv)]);
    }
  }, [hydrated, cv]);

  const [skillInput, setSkillInput] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  if (
    cv.template === 'loksewa' ||
    cv.template === 'govt-table' ||
    cv.template === 'govt-biodata' ||
    cv.template === 'govt-compact'
  ) {
    return <CvLoksewaSections cv={cv} onChange={onChange} />;
  }

  const toggleSection = (key: string) => {
    setOpenOrder((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].slice(-2)
    );
  };

  const isSectionOpen = (key: string) => openOrder.includes(key);

  const orderedSectionKeys = resolveSectionOrder(cv.sectionOrder);

  const moveSectionOrder = (key: string, direction: -1 | 1) => {
    const current = resolveSectionOrder(cv.sectionOrder);
    const idx = current.indexOf(key);
    if (idx === -1) return;
    const next = moveItem(current, idx, direction);
    onChange((prev) => ({ ...prev, sectionOrder: next }));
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
      setPhotoError(
        err instanceof Error
          ? err.message
          : lang === 'ne'
            ? 'फोटो तयार गर्न सकिएन।'
            : 'Unable to process photo.'
      );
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

  const summaryQuality = analyzeSummaryQuality(cv.summary, lang);
  const summaryWords = countWords(cv.summary);

  const strengthChecks = [
    { ok: cv.personal.fullName.trim().length > 0, tip: ws.strengthCheckName },
    {
      ok: Boolean(cv.personal.phone.trim() || cv.personal.email.trim()),
      tip: ws.strengthCheckContact,
    },
    { ok: cv.summary.trim().length > 0, tip: ws.strengthCheckSummary },
    {
      ok: cv.experiences.some((e) => e.jobTitle.trim() || e.organization.trim()),
      tip: ws.strengthCheckExperience,
    },
    {
      ok: cv.education.some((e) => e.degree.trim() || e.institution.trim()),
      tip: ws.strengthCheckEducation,
    },
    { ok: cv.skills.filter((s) => s.trim()).length >= 5, tip: ws.strengthCheckSkills },
  ];
  const strengthDone = strengthChecks.filter((c) => c.ok).length;
  const strengthPct = Math.round((strengthDone / strengthChecks.length) * 100);
  const nextMissing = strengthChecks.find((c) => !c.ok);

  return (
    <div className="space-y-4">
      {/* Slim Resume Strength Progress Bar */}
      <div className="bg-surface rounded-2xl border border-primary-line px-4 py-3 shadow-[0_2px_10px_rgba(30,78,140,0.03)] space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-[#1E4E8C]">{ws.strengthTitle}</span>
          <span className="text-xs font-bold text-[#2F73BF] tabular-nums">
            {formatStatNumber(strengthPct, lang)}%
          </span>
        </div>
        <div
          className="h-2 w-full rounded-full bg-[#EAF3FC] overflow-hidden"
          role="progressbar"
          aria-valuenow={strengthPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={ws.strengthTitle}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#2F73BF] to-[#1E4E8C] transition-[width] duration-200"
            style={{ width: `${strengthPct}%` }}
          />
        </div>
        <p className="text-xs text-[#5B6B7E]">
          {nextMissing ? ws.strengthNextTip(nextMissing.tip) : ws.strengthCompleteTip}
        </p>
      </div>

      {/* 1. Personal Details */}
      <SectionAccordion
        title={ed.sec1Title}
        meta={cv.personal.fullName.trim() || ws.emptyHint}
        icon={<User className="w-5 h-5" aria-hidden="true" />}
        tone="blue"
        open={isSectionOpen('personal')}
        onToggle={() => toggleSection('personal')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="cv-full-name" className="block text-xs font-medium text-ink">
              {ed.fullName}
            </label>
            <input
              id="cv-full-name"
              type="text"
              value={cv.personal.fullName}
              onChange={(e) => updatePersonal('fullName', e.target.value)}
              placeholder={ed.fullNamePh}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-headline" className="block text-xs font-medium text-ink">
              {ed.headline}
            </label>
            <input
              id="cv-headline"
              type="text"
              value={cv.personal.headline}
              onChange={(e) => updatePersonal('headline', e.target.value)}
              placeholder={ed.headlinePh}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-phone" className="block text-xs font-medium text-ink">
              {ed.phone}
            </label>
            <input
              id="cv-phone"
              type="tel"
              value={cv.personal.phone}
              onChange={(e) => updatePersonal('phone', e.target.value)}
              placeholder={ed.phonePh}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-email" className="block text-xs font-medium text-ink">
              {ed.email}
            </label>
            <input
              id="cv-email"
              type="email"
              value={cv.personal.email}
              onChange={(e) => updatePersonal('email', e.target.value)}
              placeholder={ed.emailPh}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-district" className="block text-xs font-medium text-ink">
              {ed.district}
            </label>
            <select
              id="cv-district"
              value={cv.personal.district}
              onChange={(e) => updatePersonal('district', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            >
              <option value="">{ed.selectDistrict}</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {translateLocation(d, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="cv-address" className="block text-xs font-medium text-ink">
              {ed.address}
            </label>
            <input
              id="cv-address"
              type="text"
              value={cv.personal.addressText}
              onChange={(e) => updatePersonal('addressText', e.target.value)}
              placeholder={ed.addressPh}
              className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="cv-portfolio" className="block text-xs font-medium text-ink">
            {ed.portfolio}
          </label>
          <input
            id="cv-portfolio"
            type="url"
            value={cv.personal.portfolioUrl}
            onChange={(e) => updatePersonal('portfolioUrl', e.target.value)}
            placeholder={ed.portfolioPh}
            className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
          />
        </div>

        {/* Optional Photo */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E4E8C]">{ed.photoLabel}</span>
            {cv.personal.photoDataUrl && (
              <label className="inline-flex items-center gap-2 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={cv.personal.showPhoto}
                  onChange={(e) => updatePersonal('showPhoto', e.target.checked)}
                  className="rounded border-primary-line text-[#1E4E8C]"
                />
                <span>{ed.showPhoto}</span>
              </label>
            )}
          </div>

          {disablePhotoUpload ? (
            <p className="text-xs text-[#5B6B7E] bg-primary-soft border border-primary-line rounded-xl px-3 py-2">
              Sample CVs use the neutral avatar automatically. Photo uploads are disabled for samples.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {cv.personal.photoDataUrl && (
                <img
                  src={cv.personal.photoDataUrl}
                  alt={ed.photoLabel}
                  className="w-12 h-12 rounded-xl object-cover border border-primary-line"
                />
              )}
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary-soft border border-primary-line hover:border-[#4A90D9] text-xs font-semibold text-[#1E4E8C] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{photoBusy ? ed.resizingPhoto : ed.uploadPhoto}</span>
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
                  {common.remove}
                </button>
              )}
            </div>
          )}
          {photoError && <p className="text-xs text-rose-600">{photoError}</p>}
        </div>

        {/* Optional DOB & Nationality */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-2.5">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={cv.personal.showPersonalExtras}
              onChange={(e) => updatePersonal('showPersonalExtras', e.target.checked)}
              className="rounded border-primary-line text-[#1E4E8C]"
            />
            <span>{ed.showExtras}</span>
          </label>

          {cv.personal.showPersonalExtras && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="cv-dob" className="block text-xs font-medium text-ink">
                  {ed.dob}
                </label>
                <input
                  id="cv-dob"
                  type="text"
                  value={cv.personal.dateOfBirth}
                  onChange={(e) => updatePersonal('dateOfBirth', e.target.value)}
                  placeholder={ed.dobPh}
                  className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="cv-nationality"
                  className="block text-xs font-medium text-ink"
                >
                  {ed.nationality}
                </label>
                <input
                  id="cv-nationality"
                  type="text"
                  value={cv.personal.nationality}
                  onChange={(e) => updatePersonal('nationality', e.target.value)}
                  placeholder={ed.nationalityPh}
                  className="w-full px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
                />
              </div>
            </div>
          )}
        </div>
      </SectionAccordion>

      {orderedSectionKeys.map((sectionKey, sectionIdx) => {
        const isFirst = sectionIdx === 0;
        const isLast = sectionIdx === orderedSectionKeys.length - 1;
        const reorderProps = {
          canReorder: true,
          isFirst,
          isLast,
          onMoveUp: () => moveSectionOrder(sectionKey, -1),
          onMoveDown: () => moveSectionOrder(sectionKey, 1),
        };

        switch (sectionKey) {
          case 'summary':
            return (
              <SectionAccordion
                key="summary"
                title={ed.sec2Title}
                meta={
                  cv.summary.trim()
                    ? `${formatStatNumber(summaryQuality.chars, lang)} ${ed.charsWord}`
                    : ws.emptyHint
                }
                icon={<FileText className="w-5 h-5" aria-hidden="true" />}
                tone="indigo"
                open={isSectionOpen('summary')}
                onToggle={() => toggleSection('summary')}
                moveUpLabel={ws.moveSectionUp(ed.sec2Title)}
                moveDownLabel={ws.moveSectionDown(ed.sec2Title)}
                {...reorderProps}
              >
                <SmartCvTextarea
                  id="cv-summary"
                  label={ed.careerOverview}
                  value={cv.summary}
                  onChangeValue={(next) => onChange((prev) => ({ ...prev, summary: next }))}
                  rows={4}
                  allowBullets={false}
                  singleParagraph={false}
                  placeholder={ed.summaryPh}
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
                      {formatStatNumber(summaryQuality.chars, lang)} {ed.charsWord} ·{' '}
                      {formatStatNumber(summaryWords, lang)} {ws.wordsWord}
                    </span>
                  }
                  footerHint={
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {summaryQuality.status === 'ideal' ||
                          summaryQuality.status === 'acceptable' ? (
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
                        <span className="text-[#5B6B7E] tabular-nums">
                          {ws.summarySuggestedRange}
                        </span>
                      </div>

                      {summaryQuality.hasAllCapsWarning && (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{ed.allCapsWarning}</span>
                        </p>
                      )}
                    </div>
                  }
                />
              </SectionAccordion>
            );

          case 'experience':
            return (
              <SectionAccordion
                key="experience"
                title={ed.sec3Title}
                meta={
                  cv.experiences.length > 0
                    ? `${formatStatNumber(cv.experiences.length, lang)} ${
                        cv.experiences.length === 1 ? ed.roleSingular : ed.rolesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<Briefcase className="w-5 h-5" aria-hidden="true" />}
                tone="blue"
                open={isSectionOpen('experience')}
                onToggle={() => toggleSection('experience')}
                moveUpLabel={ws.moveSectionUp(ed.sec3Title)}
                moveDownLabel={ws.moveSectionDown(ed.sec3Title)}
                {...reorderProps}
              >
                <div className="space-y-4">
                  {cv.experiences.map((exp, idx) => {
                    const expChars = exp.description.trim().length;
                    const expWords = countWords(exp.description);
                    return (
                      <div
                        key={exp.id}
                        className="rounded-xl border border-primary-line bg-primary-soft p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1E4E8C]">
                            {ed.experienceNum}
                            {formatStatNumber(idx + 1, lang)}
                            {exp.jobTitle.trim() ? ` — ${exp.jobTitle.trim()}` : ''}
                          </span>
                          <ReorderDeleteControls
                            index={idx}
                            total={cv.experiences.length}
                            label={`${ed.experienceNum}${idx + 1}`}
                            lang={lang}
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
                            placeholder={ed.jobTitlePh}
                            aria-label={ed.jobTitlePh}
                            className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                          />
                          <input
                            type="text"
                            value={exp.organization}
                            onChange={(e) =>
                              updateExperience(exp.id, { organization: e.target.value })
                            }
                            placeholder={ed.orgPh}
                            aria-label={ed.orgPh}
                            className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                          />
                          <input
                            type="text"
                            value={exp.location}
                            onChange={(e) => updateExperience(exp.id, { location: e.target.value })}
                            placeholder={ed.locationPh}
                            aria-label={ed.locationPh}
                            className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                          />
                          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer px-1">
                            <input
                              type="checkbox"
                              checked={exp.isCurrent}
                              onChange={(e) =>
                                updateExperience(exp.id, { isCurrent: e.target.checked })
                              }
                              className="rounded border-primary-line text-[#1E4E8C]"
                            />
                            <span>{ed.currentlyWorking}</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <select
                            value={exp.startMonth}
                            onChange={(e) =>
                              updateExperience(exp.id, { startMonth: e.target.value })
                            }
                            aria-label={ed.startMonth}
                            className="px-2.5 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                          >
                            <option value="">{ed.startMonth}</option>
                            {CV_MONTHS.map((m) => (
                              <option key={m} value={m}>
                                {lang === 'ne' ? MONTH_NE[m] || m : m}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={exp.startYear}
                            onChange={(e) =>
                              updateExperience(exp.id, { startYear: e.target.value })
                            }
                            placeholder={ed.startYearPh}
                            aria-label={ed.startYearPh}
                            className="px-2.5 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                          />
                          {!exp.isCurrent ? (
                            <>
                              <select
                                value={exp.endMonth}
                                onChange={(e) =>
                                  updateExperience(exp.id, { endMonth: e.target.value })
                                }
                                aria-label={ed.endMonth}
                                className="px-2.5 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                              >
                                <option value="">{ed.endMonth}</option>
                                {CV_MONTHS.map((m) => (
                                  <option key={m} value={m}>
                                    {lang === 'ne' ? MONTH_NE[m] || m : m}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={exp.endYear}
                                onChange={(e) =>
                                  updateExperience(exp.id, { endYear: e.target.value })
                                }
                                placeholder={ed.endYearPh}
                                aria-label={ed.endYearPh}
                                className="px-2.5 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                              />
                            </>
                          ) : (
                            <div className="col-span-2 flex items-center px-3 py-2 rounded-xl bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C]">
                              {ed.toPresent}
                            </div>
                          )}
                        </div>

                        <SmartCvTextarea
                          label={ed.expDescLabel}
                          value={exp.description}
                          onChangeValue={(next) => updateExperience(exp.id, { description: next })}
                          rows={4}
                          placeholder={ed.expDescPh}
                          className="bg-surface"
                          footerHint={
                            <p className="text-xs text-[#5B6B7E] tabular-nums">
                              {ws.expDescCounter(
                                formatStatNumber(expChars, lang),
                                formatStatNumber(expWords, lang)
                              )}
                            </p>
                          }
                        />
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={addExperience}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {ed.addExperience}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'education':
            return (
              <SectionAccordion
                key="education"
                title={ed.sec4Title}
                meta={
                  cv.education.length > 0
                    ? `${formatStatNumber(cv.education.length, lang)} ${
                        cv.education.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<GraduationCap className="w-5 h-5" aria-hidden="true" />}
                tone="teal"
                open={isSectionOpen('education')}
                onToggle={() => toggleSection('education')}
                moveUpLabel={ws.moveSectionUp(ed.sec4Title)}
                moveDownLabel={ws.moveSectionDown(ed.sec4Title)}
                {...reorderProps}
              >
                <div className="space-y-4">
                  {cv.education.map((edu, idx) => (
                    <div
                      key={edu.id}
                      className="rounded-xl border border-primary-line bg-primary-soft p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1E4E8C]">
                          {ed.educationNum}
                          {formatStatNumber(idx + 1, lang)}
                          {edu.degree.trim() ? ` — ${edu.degree.trim()}` : ''}
                        </span>
                        <ReorderDeleteControls
                          index={idx}
                          total={cv.education.length}
                          label={`${ed.educationNum}${idx + 1}`}
                          lang={lang}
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
                          placeholder={ed.degreePh}
                          aria-label={ed.degreePh}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                        />
                        <input
                          type="text"
                          value={edu.institution}
                          onChange={(e) => updateEducation(edu.id, { institution: e.target.value })}
                          placeholder={ed.institutionPh}
                          aria-label={ed.institutionPh}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={edu.startYear}
                          onChange={(e) => updateEducation(edu.id, { startYear: e.target.value })}
                          placeholder={ed.eduStartPh}
                          aria-label={ed.eduStartPh}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                        />
                        <input
                          type="text"
                          value={edu.endYear}
                          onChange={(e) => updateEducation(edu.id, { endYear: e.target.value })}
                          placeholder={ed.eduEndPh}
                          aria-label={ed.eduEndPh}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                        />
                        <input
                          type="text"
                          value={edu.grade}
                          onChange={(e) => updateEducation(edu.id, { grade: e.target.value })}
                          placeholder={ed.gradePh}
                          aria-label={ed.gradePh}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                        />
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addEducation}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {ed.addEducation}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'skills':
            return (
              <SectionAccordion
                key="skills"
                title={ws.sectionSkillsTitle}
                meta={
                  cv.skills.length > 0
                    ? `${formatStatNumber(cv.skills.length, lang)} ${
                        cv.skills.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<Wrench className="w-5 h-5" aria-hidden="true" />}
                tone="amber"
                open={isSectionOpen('skills')}
                onToggle={() => toggleSection('skills')}
                moveUpLabel={ws.moveSectionUp(ws.sectionSkillsTitle)}
                moveDownLabel={ws.moveSectionDown(ws.sectionSkillsTitle)}
                {...reorderProps}
              >
                <div className="space-y-2.5">
                  <label
                    htmlFor="cv-skill-input"
                    className="block text-xs font-semibold text-[#1E4E8C]"
                  >
                    {ed.skillsLabel}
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
                      placeholder={ed.skillPh}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-surface"
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {common.add}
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
                            aria-label={`${common.remove} ${skill}`}
                            className="p-0.5 text-[#2F73BF] hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </SectionAccordion>
            );

          case 'languages':
            return (
              <SectionAccordion
                key="languages"
                title={ws.sectionLanguagesTitle}
                meta={
                  cv.languages.length > 0
                    ? `${formatStatNumber(cv.languages.length, lang)} ${
                        cv.languages.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<Languages className="w-5 h-5" aria-hidden="true" />}
                tone="indigo"
                open={isSectionOpen('languages')}
                onToggle={() => toggleSection('languages')}
                moveUpLabel={ws.moveSectionUp(ws.sectionLanguagesTitle)}
                moveDownLabel={ws.moveSectionDown(ws.sectionLanguagesTitle)}
                {...reorderProps}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1E4E8C]">
                      {ed.languagesLabel}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {['Nepali', 'English', 'Hindi'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => addLanguage(preset)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-primary-soft border border-primary-line hover:border-[#4A90D9] text-xs text-[#1E4E8C] cursor-pointer"
                        >
                          + {lang === 'ne' ? PRESET_LANG_NE[preset] || preset : preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {cv.languages.map((langItem, idx) => (
                      <div
                        key={langItem.id}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={langItem.name}
                          onChange={(e) =>
                            onChange((prev) => ({
                              ...prev,
                              languages: prev.languages.map((l) =>
                                l.id === langItem.id ? { ...l, name: e.target.value } : l
                              ),
                            }))
                          }
                          placeholder={ed.languagePh}
                          aria-label={ed.languagesLabel}
                          className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-[#4A90D9]"
                        />
                        <select
                          value={langItem.level}
                          onChange={(e) =>
                            onChange((prev) => ({
                              ...prev,
                              languages: prev.languages.map((l) =>
                                l.id === langItem.id
                                  ? { ...l, level: e.target.value as CvLanguageLevel }
                                  : l
                              ),
                            }))
                          }
                          aria-label={ed.languagesLabel}
                          className="px-3 py-2 rounded-xl bg-primary-soft border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                        >
                          {CV_LANGUAGE_LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lang === 'ne' ? LANG_LEVEL_NE[lvl] : lvl}
                            </option>
                          ))}
                        </select>
                        <ReorderDeleteControls
                          index={idx}
                          total={cv.languages.length}
                          label={`${ed.languagesLabel} ${idx + 1}`}
                          lang={lang}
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
                              languages: prev.languages.filter((l) => l.id !== langItem.id),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addLanguage('')}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {ed.addOtherLanguage}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'trainings':
            return (
              <SectionAccordion
                key="trainings"
                title={ws.sectionTrainingsTitle}
                meta={
                  cv.trainings.length > 0
                    ? `${formatStatNumber(cv.trainings.length, lang)} ${
                        cv.trainings.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<Award className="w-5 h-5" aria-hidden="true" />}
                tone="amber"
                open={isSectionOpen('trainings')}
                onToggle={() => toggleSection('trainings')}
                moveUpLabel={ws.moveSectionUp(ws.sectionTrainingsTitle)}
                moveDownLabel={ws.moveSectionDown(ws.sectionTrainingsTitle)}
                {...reorderProps}
              >
                <div className="space-y-3">
                  {cv.trainings.map((trn, idx) => (
                    <div
                      key={trn.id}
                      className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1E4E8C]">
                          {ed.trainingNum}
                          {formatStatNumber(idx + 1, lang)}
                        </span>
                        <ReorderDeleteControls
                          index={idx}
                          total={cv.trainings.length}
                          label={`${ed.trainingNum}${idx + 1}`}
                          lang={lang}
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
                          placeholder={ed.coursePh}
                          className="sm:col-span-2 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                          placeholder={ed.yearPh}
                          className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                        placeholder={ed.providerPh}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                        placeholder={ed.trainingNotesPh}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addTraining}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" /> {ed.addTraining}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'projects':
            return (
              <SectionAccordion
                key="projects"
                title={ws.sectionProjectsTitle}
                meta={
                  cv.projects.length > 0
                    ? `${formatStatNumber(cv.projects.length, lang)} ${
                        cv.projects.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<FolderGit2 className="w-5 h-5" aria-hidden="true" />}
                tone="blue"
                open={isSectionOpen('projects')}
                onToggle={() => toggleSection('projects')}
                moveUpLabel={ws.moveSectionUp(ws.sectionProjectsTitle)}
                moveDownLabel={ws.moveSectionDown(ws.sectionProjectsTitle)}
                {...reorderProps}
              >
                <div className="space-y-3">
                  {cv.projects.map((prj, idx) => (
                    <div
                      key={prj.id}
                      className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1E4E8C]">
                          {ed.projectNum}
                          {formatStatNumber(idx + 1, lang)}
                        </span>
                        <ReorderDeleteControls
                          index={idx}
                          total={cv.projects.length}
                          label={`${ed.projectNum}${idx + 1}`}
                          lang={lang}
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
                          placeholder={ed.projectTitlePh}
                          className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                          placeholder={ed.roleOrYearPh}
                          className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                        placeholder={ed.optionalLinkPh}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                      />
                      <SmartCvTextarea
                        label={ed.projectDescLabel}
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
                        placeholder={ed.projectDescPh}
                        className="bg-surface text-xs"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addProject}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" /> {ed.addProject}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'volunteering':
            return (
              <SectionAccordion
                key="volunteering"
                title={ws.sectionVolunteeringTitle}
                meta={
                  cv.volunteering.length > 0
                    ? `${formatStatNumber(cv.volunteering.length, lang)} ${
                        cv.volunteering.length === 1 ? ed.entrySingular : ed.entriesPlural
                      }`
                    : ws.emptyHint
                }
                icon={<HeartHandshake className="w-5 h-5" aria-hidden="true" />}
                tone="rose"
                open={isSectionOpen('volunteering')}
                onToggle={() => toggleSection('volunteering')}
                moveUpLabel={ws.moveSectionUp(ws.sectionVolunteeringTitle)}
                moveDownLabel={ws.moveSectionDown(ws.sectionVolunteeringTitle)}
                {...reorderProps}
              >
                <div className="space-y-3">
                  {cv.volunteering.map((vol, idx) => (
                    <div
                      key={vol.id}
                      className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#1E4E8C]">
                          {ed.itemNum}
                          {formatStatNumber(idx + 1, lang)}
                        </span>
                        <ReorderDeleteControls
                          index={idx}
                          total={cv.volunteering.length}
                          label={`${ed.itemNum}${idx + 1}`}
                          lang={lang}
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
                          placeholder={ed.awardTitlePh}
                          className="sm:col-span-2 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                          placeholder={ed.yearSimplePh}
                          className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                        placeholder={ed.eventPh}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                      />
                      <SmartCvTextarea
                        label={ed.shortDescLabel}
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
                        placeholder={ed.shortDescLabel}
                        className="bg-surface text-xs"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addVolunteering}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" /> {ed.addItem}
                  </button>
                </div>
              </SectionAccordion>
            );

          case 'references':
            return (
              <SectionAccordion
                key="references"
                title={ed.sec7Title}
                meta={
                  cv.referencesAvailableOnRequest
                    ? ed.availableOnRequestMeta
                    : cv.references.length > 0
                      ? ed.listedMeta(formatStatNumber(cv.references.length, lang))
                      : ws.emptyHint
                }
                icon={<Users className="w-5 h-5" aria-hidden="true" />}
                tone="teal"
                open={isSectionOpen('references')}
                onToggle={() => toggleSection('references')}
                moveUpLabel={ws.moveSectionUp(ed.sec7Title)}
                moveDownLabel={ws.moveSectionDown(ed.sec7Title)}
                {...reorderProps}
              >
                <div className="space-y-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cv.referencesAvailableOnRequest}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          referencesAvailableOnRequest: e.target.checked,
                        }))
                      }
                      className="rounded border-primary-line text-[#1E4E8C]"
                    />
                    <span>{ed.showReferencesAvailable}</span>
                  </label>

                  {!cv.referencesAvailableOnRequest && (
                    <div className="space-y-3">
                      {cv.references.map((ref, idx) => (
                        <div
                          key={ref.id}
                          className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#1E4E8C]">
                              {ed.referenceNum}
                              {formatStatNumber(idx + 1, lang)}
                            </span>
                            <ReorderDeleteControls
                              index={idx}
                              total={cv.references.length}
                              label={`${ed.referenceNum}${idx + 1}`}
                              lang={lang}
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
                              placeholder={ed.refNamePh}
                              className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                              placeholder={ed.refTitlePh}
                              className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                              placeholder={ed.refOrgPh}
                              className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                              placeholder={ed.refPhonePh}
                              className="px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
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
                            placeholder={ed.refEmailPh}
                            className="w-full px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs focus:outline-none focus:border-[#4A90D9]"
                          />
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={addReference}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        {ed.addReference}
                      </button>
                    </div>
                  )}
                </div>
              </SectionAccordion>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}
