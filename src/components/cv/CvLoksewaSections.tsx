import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  CopyCheck,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import type {
  CvDocumentData,
  CvEducationItem,
  CvExperienceItem,
  CvGovernmentAddress,
  CvGovernmentDetails,
  CvLanguageItem,
  CvLanguageLevel,
  CvLanguageSkillRating,
  CvTrainingDeliveredItem,
  CvTrainingItem,
} from '../../types/cv';
import {
  CV_LANGUAGE_RATINGS,
  NEPAL_PROVINCES,
} from '../../types/cv';
import { NEPAL_DISTRICTS } from '../../types/portal';
import { adToBs, bsToAd } from '../../lib/bsDate';
import { hasExcessiveAllCaps } from '../../lib/cvTextCleanup';
import { SmartCvTextarea } from './SmartCvTextarea';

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

function SectionCard({
  title,
  subtitle,
  open,
  onToggle,
  children,
}: {
  title: string;
  subtitle?: string;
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
          <h2 className="font-heading text-base font-bold text-[#1E4E8C] font-nepali">{title}</h2>
          {subtitle && <span className="text-xs text-[#6B7A8C] tabular-nums">{subtitle}</span>}
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[#4A90D9] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#6B7A8C] shrink-0" />
        )}
      </button>
      {open && <div className="px-5 pb-5 pt-2 border-t border-[#F0F5FB] space-y-4">{children}</div>}
    </section>
  );
}

function ItemRowControls({
  index,
  total,
  label,
  onUp,
  onDown,
  onRemove,
}: {
  index: number;
  total: number;
  label: string;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        disabled={index === 0}
        onClick={onUp}
        aria-label={`Move ${label} up`}
        className="p-1.5 rounded-lg text-[#6B7A8C] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={onDown}
        aria-label={`Move ${label} down`}
        className="p-1.5 rounded-lg text-[#6B7A8C] hover:text-[#1E4E8C] hover:bg-[#EAF3FC] disabled:opacity-35 cursor-pointer disabled:cursor-default"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function inferRating(lang: CvLanguageItem, field: 'speaking' | 'reading' | 'writing'): CvLanguageSkillRating {
  const explicit = lang[field];
  if (explicit) return explicit;
  if (lang.level === 'Native' || lang.level === 'Fluent') return 'Good';
  if (lang.level === 'Basic') return 'Poor';
  return 'Average';
}

export function CvLoksewaSections({
  cv,
  onChange,
}: {
  cv: CvDocumentData;
  onChange: React.Dispatch<React.SetStateAction<CvDocumentData>>;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({
    personal: true,
    family: true,
    address: false,
    education: false,
    trainings: false,
    experience: false,
    languages: false,
    keyExp: false,
    attachments: false,
  });

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [dobError, setDobError] = useState('');
  const [citDateError, setCitDateError] = useState('');

  const gov = cv.government;

  const toggle = (key: string) => setOpen((prev) => ({ ...prev, [key]: !prev[key] }));

  const updatePersonal = <K extends keyof CvDocumentData['personal']>(
    field: K,
    value: CvDocumentData['personal'][K]
  ) => {
    onChange((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
  };

  const updateGov = <K extends keyof CvGovernmentDetails>(
    field: K,
    value: CvGovernmentDetails[K]
  ) => {
    onChange((prev) => ({
      ...prev,
      government: { ...prev.government, [field]: value },
    }));
  };

  const updateAddress = (
    kind: 'permanentAddress' | 'temporaryAddress',
    patch: Partial<CvGovernmentAddress>
  ) => {
    onChange((prev) => ({
      ...prev,
      government: {
        ...prev.government,
        [kind]: {
          ...prev.government[kind],
          ...patch,
        },
      },
    }));
  };

  const handleDobAdChange = (val: string) => {
    setDobError('');
    const converted = adToBs(val);
    onChange((prev) => ({
      ...prev,
      personal: { ...prev.personal, dateOfBirth: val },
      government: {
        ...prev.government,
        dobBs: converted ? converted.formattedIso : prev.government.dobBs,
      },
    }));
    if (val.trim().length >= 8 && !converted) {
      setDobError('Enter AD as YYYY-MM-DD (1943-04-14 to 2034-04-13) for auto BS conversion.');
    }
  };

  const handleDobBsChange = (val: string) => {
    setDobError('');
    const convertedAd = bsToAd(val);
    onChange((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        dateOfBirth: convertedAd ?? prev.personal.dateOfBirth,
      },
      government: { ...prev.government, dobBs: val },
    }));
    if (val.trim().length >= 8 && !convertedAd) {
      setDobError('Enter valid BS date as YYYY-MM-DD (2000-01-01 to 2090-12-30) for AD conversion.');
    }
  };

  const handleCitBsChange = (val: string) => {
    setCitDateError('');
    const convertedAd = bsToAd(val);
    onChange((prev) => ({
      ...prev,
      government: {
        ...prev.government,
        citizenshipIssueDateBs: val,
        citizenshipIssueDateAd: convertedAd ?? prev.government.citizenshipIssueDateAd,
      },
    }));
    if (val.trim().length >= 8 && !convertedAd) {
      setCitDateError('Use BS format YYYY-MM-DD (e.g. 2075-05-12) for auto AD conversion.');
    }
  };

  const handleCitAdChange = (val: string) => {
    setCitDateError('');
    const convertedBs = adToBs(val);
    onChange((prev) => ({
      ...prev,
      government: {
        ...prev.government,
        citizenshipIssueDateAd: val,
        citizenshipIssueDateBs: convertedBs ? convertedBs.formattedIso : prev.government.citizenshipIssueDateBs,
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
        personal: { ...prev.personal, photoDataUrl: dataUrl, showPhoto: true },
      }));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process photo.');
    } finally {
      setPhotoBusy(false);
      e.target.value = '';
    }
  };

  const copyPermanentToTemporary = () => {
    onChange((prev) => ({
      ...prev,
      government: {
        ...prev.government,
        temporaryAddress: { ...prev.government.permanentAddress },
      },
    }));
  };

  const keyStmtTrimmed = gov.keyExperienceStatement.trim();
  const keyStmtWords = keyStmtTrimmed ? keyStmtTrimmed.split(/\s+/).filter(Boolean).length : 0;
  const keyStmtAllCaps = hasExcessiveAllCaps(keyStmtTrimmed);

  return (
    <div className="space-y-4">
      {/* Notice Banner */}
      <div className="rounded-2xl border border-[#D4E6FA] bg-[#EAF3FC] px-4 py-3 text-xs text-[#1E4E8C] leading-relaxed">
        <strong>Government CV Mode:</strong> Common sections (English name, phone, email, DOB,
        education, trainings, experience, and languages) automatically carry over if you switch
        templates. All data stays strictly in your browser.
      </div>

      {/* A. Personal Details (Loksewa Bilingual + Citizenship) */}
      <SectionCard
        title="1. व्यक्तिगत विवरण / Personal & Citizenship Details"
        subtitle={cv.personal.fullName.trim() || gov.fullNameNepali.trim() || 'Bilingual name, DOB (AD/BS) & citizenship'}
        open={open.personal}
        onToggle={() => toggle('personal')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="lok-name-en" className="block text-xs font-medium text-[#1F2A37]">
              Full Name (English)
            </label>
            <input
              id="lok-name-en"
              type="text"
              value={cv.personal.fullName}
              onChange={(e) => updatePersonal('fullName', e.target.value)}
              placeholder="e.g., Sita Sharma"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-name-ne" className="block text-xs font-medium text-[#1F2A37] font-nepali">
              पूरा नाम (नेपालीमा / Devanagari)
            </label>
            <input
              id="lok-name-ne"
              type="text"
              value={gov.fullNameNepali}
              onChange={(e) => updateGov('fullNameNepali', e.target.value)}
              placeholder="जस्तै: सीता शर्मा"
              className="font-nepali w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-headline" className="block text-xs font-medium text-[#1F2A37]">
              Applied Post / Position (Optional)
            </label>
            <input
              id="lok-headline"
              type="text"
              value={cv.personal.headline}
              onChange={(e) => updatePersonal('headline', e.target.value)}
              placeholder="e.g., Nayab Subba / Section Officer / Accounts Officer"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-gender" className="block text-xs font-medium text-[#1F2A37]">
              Gender (लिङ्ग)
            </label>
            <select
              id="lok-gender"
              value={gov.gender}
              onChange={(e) =>
                updateGov('gender', e.target.value as CvGovernmentDetails['gender'])
              }
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            >
              <option value="">Select gender</option>
              <option value="Male">Male / पुरुष</option>
              <option value="Female">Female / महिला</option>
              <option value="Other">Other / अन्य</option>
            </select>
          </div>

          {/* DOB AD <-> BS */}
          <div className="space-y-1">
            <label htmlFor="lok-dob-ad" className="block text-xs font-medium text-[#1F2A37]">
              Date of Birth (AD · YYYY-MM-DD)
            </label>
            <input
              id="lok-dob-ad"
              type="date"
              value={/^\d{4}-\d{2}-\d{2}$/.test(cv.personal.dateOfBirth) ? cv.personal.dateOfBirth : ''}
              onChange={(e) => handleDobAdChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm tabular-nums focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-dob-bs" className="block text-xs font-medium text-[#1F2A37]">
              Date of Birth (BS · जन्म मिति वि.सं.)
            </label>
            <input
              id="lok-dob-bs"
              type="text"
              value={gov.dobBs}
              onChange={(e) => handleDobBsChange(e.target.value)}
              placeholder="YYYY-MM-DD (e.g. 2054-01-05)"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm tabular-nums focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          {dobError && (
            <p className="sm:col-span-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
              {dobError}
            </p>
          )}

          {/* Citizenship fields */}
          <div className="space-y-1">
            <label htmlFor="lok-cit-no" className="block text-xs font-medium text-[#1F2A37]">
              Citizenship Number (नागरिकता नं.)
            </label>
            <input
              id="lok-cit-no"
              type="text"
              value={gov.citizenshipNumber}
              onChange={(e) => updateGov('citizenshipNumber', e.target.value)}
              placeholder="e.g., 27-01-74-01234"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm tabular-nums focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-cit-dist" className="block text-xs font-medium text-[#1F2A37]">
              Citizenship Issuing District (जारी जिल्ला)
            </label>
            <select
              id="lok-cit-dist"
              value={gov.citizenshipDistrict}
              onChange={(e) => updateGov('citizenshipDistrict', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            >
              <option value="">Select issuing district</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-cit-bs" className="block text-xs font-medium text-[#1F2A37]">
              Citizenship Issue Date (BS · जारी मिति वि.सं.)
            </label>
            <input
              id="lok-cit-bs"
              type="text"
              value={gov.citizenshipIssueDateBs}
              onChange={(e) => handleCitBsChange(e.target.value)}
              placeholder="YYYY-MM-DD (e.g. 2072-03-15)"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm tabular-nums focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-cit-ad" className="block text-xs font-medium text-[#1F2A37]">
              Citizenship Issue Date (AD · Auto-synced)
            </label>
            <input
              id="lok-cit-ad"
              type="date"
              value={
                /^\d{4}-\d{2}-\d{2}$/.test(gov.citizenshipIssueDateAd)
                  ? gov.citizenshipIssueDateAd
                  : ''
              }
              onChange={(e) => handleCitAdChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm tabular-nums focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>

          {citDateError && (
            <p className="sm:col-span-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
              {citDateError}
            </p>
          )}

          <div className="space-y-1">
            <label htmlFor="lok-marital" className="block text-xs font-medium text-[#1F2A37]">
              Marital Status (वैवाहिक स्थिति)
            </label>
            <select
              id="lok-marital"
              value={gov.maritalStatus}
              onChange={(e) =>
                updateGov('maritalStatus', e.target.value as CvGovernmentDetails['maritalStatus'])
              }
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            >
              <option value="">Select marital status</option>
              <option value="Single">Single / अविवाहित</option>
              <option value="Married">Married / विवाहित</option>
              <option value="Widowed">Widowed / विधवा/विधुर</option>
              <option value="Divorced">Divorced / पारपाचुके</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lok-nationality" className="block text-xs font-medium text-[#1F2A37]">
              Nationality (राष्ट्रियता)
            </label>
            <input
              id="lok-nationality"
              type="text"
              value={cv.personal.nationality}
              onChange={(e) => updatePersonal('nationality', e.target.value)}
              placeholder="Nepali"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
        </div>

        {/* Passport Photo Upload */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1E4E8C]">
              Passport-size Photo (Optional — leaves blank photo box if omitted)
            </span>
            {cv.personal.photoDataUrl && (
              <label className="inline-flex items-center gap-2 text-xs text-[#1F2A37] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cv.personal.showPhoto}
                  onChange={(e) => updatePersonal('showPhoto', e.target.checked)}
                  className="rounded border-[#DCE8F6] text-[#1E4E8C]"
                />
                <span>Show uploaded photo</span>
              </label>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {cv.personal.photoDataUrl && (
              <img
                src={cv.personal.photoDataUrl}
                alt="Passport photo preview"
                className="w-12 h-14 rounded-lg object-cover border border-[#DCE8F6]"
              />
            )}
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#4A90D9] text-xs font-semibold text-[#1E4E8C] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{photoBusy ? 'Resizing photo...' : 'Upload Passport Photo'}</span>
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

        {/* Inclusion Fields (hidden behind toggle by default) */}
        <div className="pt-3 border-t border-[#F0F5FB] space-y-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1F2A37] cursor-pointer">
            <input
              type="checkbox"
              checked={gov.showInclusionFields}
              onChange={(e) => updateGov('showInclusionFields', e.target.checked)}
              className="rounded border-[#DCE8F6] text-[#1E4E8C]"
            />
            <span>Only if the vacancy asks for it (Include ethnic / inclusion &amp; disability fields)</span>
          </label>

          {gov.showInclusionFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6]">
              <div className="space-y-1">
                <label htmlFor="lok-inclusion" className="block text-xs font-medium text-[#1F2A37]">
                  Ethnic / Inclusion Group (समावेशी समूह)
                </label>
                <input
                  id="lok-inclusion"
                  type="text"
                  value={gov.inclusionGroup}
                  onChange={(e) => updateGov('inclusionGroup', e.target.value)}
                  placeholder="e.g., Women, Aadibasi Janajati, Madhesi, Dalit, Open"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="lok-disability" className="block text-xs font-medium text-[#1F2A37]">
                  Disability Status (अपाङ्गता विवरण)
                </label>
                <input
                  id="lok-disability"
                  type="text"
                  value={gov.disabilityStatus}
                  onChange={(e) => updateGov('disabilityStatus', e.target.value)}
                  placeholder="e.g., None / Applicable category"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      {/* B. Family Details */}
      <SectionCard
        title="2. पारिवारिक विवरण / Family Details"
        subtitle="Father, Mother, Grandfather & Spouse"
        open={open.family}
        onToggle={() => toggle('family')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="lok-father" className="block text-xs font-medium text-[#1F2A37]">
              Father&apos;s Name (बुबाको नाम)
            </label>
            <input
              id="lok-father"
              type="text"
              value={gov.fatherName}
              onChange={(e) => updateGov('fatherName', e.target.value)}
              placeholder="Father's full name"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="lok-mother" className="block text-xs font-medium text-[#1F2A37]">
              Mother&apos;s Name (आमाको नाम)
            </label>
            <input
              id="lok-mother"
              type="text"
              value={gov.motherName}
              onChange={(e) => updateGov('motherName', e.target.value)}
              placeholder="Mother's full name"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="lok-grandfather" className="block text-xs font-medium text-[#1F2A37]">
              Grandfather&apos;s Name (बाजेको नाम)
            </label>
            <input
              id="lok-grandfather"
              type="text"
              value={gov.grandfatherName}
              onChange={(e) => updateGov('grandfatherName', e.target.value)}
              placeholder="Grandfather's full name"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="lok-spouse" className="block text-xs font-medium text-[#1F2A37]">
              Spouse&apos;s Name (पति/पत्नीको नाम · Optional)
            </label>
            <input
              id="lok-spouse"
              type="text"
              value={gov.spouseName}
              onChange={(e) => updateGov('spouseName', e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
        </div>
      </SectionCard>

      {/* C. Permanent & Temporary Address + Contact */}
      <SectionCard
        title="3. ठेगाना तथा सम्पर्क / Permanent, Temporary Address & Contact"
        subtitle={cv.personal.phone.trim() || 'Province, District, Local Level, Ward & Mobile'}
        open={open.address}
        onToggle={() => toggle('address')}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1">
            <label htmlFor="lok-mobile" className="block text-xs font-medium text-[#1F2A37]">
              Mobile Number (मोबाइल नं.)
            </label>
            <input
              id="lok-mobile"
              type="tel"
              value={cv.personal.phone}
              onChange={(e) => updatePersonal('phone', e.target.value)}
              placeholder="+977 9841000000"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="lok-email" className="block text-xs font-medium text-[#1F2A37]">
              Email Address (इमेल)
            </label>
            <input
              id="lok-email"
              type="email"
              value={cv.personal.email}
              onChange={(e) => updatePersonal('email', e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm focus:outline-none focus:border-[#4A90D9] focus:bg-white"
            />
          </div>
        </div>

        {/* Permanent Address */}
        <div className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 space-y-3">
          <h3 className="text-xs font-bold text-[#1E4E8C] font-nepali">
            स्थायी ठेगाना / Permanent Address
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={gov.permanentAddress.province}
              onChange={(e) => updateAddress('permanentAddress', { province: e.target.value })}
              aria-label="Permanent Province"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">Province</option>
              {NEPAL_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={gov.permanentAddress.district}
              onChange={(e) => updateAddress('permanentAddress', { district: e.target.value })}
              aria-label="Permanent District"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">District</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={gov.permanentAddress.localLevel}
              onChange={(e) => updateAddress('permanentAddress', { localLevel: e.target.value })}
              placeholder="Municipality / Rural Mun."
              aria-label="Permanent Local Level"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={gov.permanentAddress.wardNo}
              onChange={(e) => updateAddress('permanentAddress', { wardNo: e.target.value })}
              placeholder="Ward No. (वडा नं.)"
              aria-label="Permanent Ward Number"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
            <input
              type="text"
              value={gov.permanentAddress.tole}
              onChange={(e) => updateAddress('permanentAddress', { tole: e.target.value })}
              placeholder="Tole / Village (टोल/गाउँ)"
              aria-label="Permanent Tole"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
          </div>
        </div>

        {/* Temporary Address */}
        <div className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#1E4E8C] font-nepali">
              अस्थायी ठेगाना / Temporary Address
            </h3>
            <button
              type="button"
              onClick={copyPermanentToTemporary}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[11px] font-semibold text-[#1E4E8C] cursor-pointer"
            >
              <CopyCheck className="w-3.5 h-3.5" />
              <span>Same as permanent</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={gov.temporaryAddress.province}
              onChange={(e) => updateAddress('temporaryAddress', { province: e.target.value })}
              aria-label="Temporary Province"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">Province</option>
              {NEPAL_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={gov.temporaryAddress.district}
              onChange={(e) => updateAddress('temporaryAddress', { district: e.target.value })}
              aria-label="Temporary District"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">District</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={gov.temporaryAddress.localLevel}
              onChange={(e) => updateAddress('temporaryAddress', { localLevel: e.target.value })}
              placeholder="Municipality / Rural Mun."
              aria-label="Temporary Local Level"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={gov.temporaryAddress.wardNo}
              onChange={(e) => updateAddress('temporaryAddress', { wardNo: e.target.value })}
              placeholder="Ward No. (वडा नं.)"
              aria-label="Temporary Ward Number"
              className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
            <input
              type="text"
              value={gov.temporaryAddress.tole}
              onChange={(e) => updateAddress('temporaryAddress', { tole: e.target.value })}
              placeholder="Tole / Street (टोल)"
              aria-label="Temporary Tole"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
            />
          </div>
        </div>
      </SectionCard>

      {/* D. Education Table */}
      <SectionCard
        title="4. शैक्षिक योग्यता / Educational Qualifications Table"
        subtitle={`${cv.education.length} ${cv.education.length === 1 ? 'row' : 'rows'}`}
        open={open.education}
        onToggle={() => toggle('education')}
      >
        <div className="space-y-3">
          {cv.education.map((edu, idx) => (
            <div key={edu.id} className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1E4E8C]">
                  Qualification #{idx + 1}
                  {edu.degree.trim() ? ` — ${edu.degree.trim()}` : ''}
                </span>
                <ItemRowControls
                  index={idx}
                  total={cv.education.length}
                  label={`education row ${idx + 1}`}
                  onUp={() =>
                    onChange((prev) => ({ ...prev, education: moveItem(prev.education, idx, -1) }))
                  }
                  onDown={() =>
                    onChange((prev) => ({ ...prev, education: moveItem(prev.education, idx, 1) }))
                  }
                  onRemove={() =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.filter((x) => x.id !== edu.id),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={edu.degree}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, degree: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Level / Degree (SEE, +2, Bachelor, Master)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.institution}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, institution: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Institution / Board (TU, KU, PU, NEB)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={edu.faculty ?? ''}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, faculty: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Faculty / Major Subject"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.endYear}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, endYear: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Passed Year (BS or AD)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={edu.grade}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      education: prev.education.map((x) =>
                        x.id === edu.id ? { ...x, grade: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="Division / % / GPA"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              const item: CvEducationItem = {
                id: makeId('edu'),
                degree: '',
                institution: '',
                faculty: '',
                startYear: '',
                endYear: '',
                grade: '',
              };
              onChange((prev) => ({ ...prev, education: [...prev.education, item] }));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Education Row
          </button>
        </div>
      </SectionCard>

      {/* E. Trainings Received & Training Delivered */}
      <SectionCard
        title="5. तालिम विवरण / Training Received & Delivered"
        subtitle={`${cv.trainings.length} received · ${gov.trainingsDelivered.length} delivered`}
        open={open.trainings}
        onToggle={() => toggle('trainings')}
      >
        {/* Training Received */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#1E4E8C] font-nepali">
              प्राप्त तालिम / Training Received
            </h3>
            <button
              type="button"
              onClick={() => {
                const item: CvTrainingItem = {
                  id: makeId('trn'),
                  title: '',
                  provider: '',
                  year: '',
                  duration: '',
                  notes: '',
                };
                onChange((prev) => ({ ...prev, trainings: [...prev.trainings, item] }));
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Training
            </button>
          </div>

          {cv.trainings.map((trn, idx) => (
            <div key={trn.id} className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E4E8C]">Training #{idx + 1}</span>
                <ItemRowControls
                  index={idx}
                  total={cv.trainings.length}
                  label={`training ${idx + 1}`}
                  onUp={() =>
                    onChange((prev) => ({ ...prev, trainings: moveItem(prev.trainings, idx, -1) }))
                  }
                  onDown={() =>
                    onChange((prev) => ({ ...prev, trainings: moveItem(prev.trainings, idx, 1) }))
                  }
                  onRemove={() =>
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
                  value={trn.provider}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      trainings: prev.trainings.map((t) =>
                        t.id === trn.id ? { ...t, provider: e.target.value } : t
                      ),
                    }))
                  }
                  placeholder="Training Provider / Organization"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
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
                  placeholder="Training Subject / Title"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={trn.duration ?? trn.year}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      trainings: prev.trainings.map((t) =>
                        t.id === trn.id ? { ...t, duration: e.target.value } : t
                      ),
                    }))
                  }
                  placeholder="Duration / Date (e.g., 30 days · 2080)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Training Delivered (Optional) */}
        <div className="space-y-3 pt-3 border-t border-[#F0F5FB]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#1E4E8C] font-nepali">
              प्रदान गरिएको तालिम / Training Delivered (Optional)
            </h3>
            <button
              type="button"
              onClick={() => {
                const item: CvTrainingDeliveredItem = {
                  id: makeId('trnd'),
                  subject: '',
                  organization: '',
                  durationOrDate: '',
                  location: '',
                };
                updateGov('trainingsDelivered', [...gov.trainingsDelivered, item]);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FC] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Delivered Training
            </button>
          </div>

          {gov.trainingsDelivered.map((item, idx) => (
            <div key={item.id} className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E4E8C]">
                  Delivered Training #{idx + 1}
                </span>
                <ItemRowControls
                  index={idx}
                  total={gov.trainingsDelivered.length}
                  label={`delivered training ${idx + 1}`}
                  onUp={() =>
                    updateGov('trainingsDelivered', moveItem(gov.trainingsDelivered, idx, -1))
                  }
                  onDown={() =>
                    updateGov('trainingsDelivered', moveItem(gov.trainingsDelivered, idx, 1))
                  }
                  onRemove={() =>
                    updateGov(
                      'trainingsDelivered',
                      gov.trainingsDelivered.filter((x) => x.id !== item.id)
                    )
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={item.subject}
                  onChange={(e) =>
                    updateGov(
                      'trainingsDelivered',
                      gov.trainingsDelivered.map((x) =>
                        x.id === item.id ? { ...x, subject: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Subject / Topic Facilitated"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={item.organization}
                  onChange={(e) =>
                    updateGov(
                      'trainingsDelivered',
                      gov.trainingsDelivered.map((x) =>
                        x.id === item.id ? { ...x, organization: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Host Organization / Participants"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={item.durationOrDate}
                  onChange={(e) =>
                    updateGov(
                      'trainingsDelivered',
                      gov.trainingsDelivered.map((x) =>
                        x.id === item.id ? { ...x, durationOrDate: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Duration / Date (BS or AD)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
                <input
                  type="text"
                  value={item.location}
                  onChange={(e) =>
                    updateGov(
                      'trainingsDelivered',
                      gov.trainingsDelivered.map((x) =>
                        x.id === item.id ? { ...x, location: e.target.value } : x
                      )
                    )
                  }
                  placeholder="Location"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                />
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* F. Work Experience Table (Most Recent First) */}
      <SectionCard
        title="6. कार्य अनुभव / Work Experience Table (Most recent first)"
        subtitle={`${cv.experiences.length} ${cv.experiences.length === 1 ? 'row' : 'rows'}`}
        open={open.experience}
        onToggle={() => toggle('experience')}
      >
        <div className="space-y-3">
          {cv.experiences.map((exp, idx) => {
            const derivedRange =
              exp.dateRangeOverride ??
              [
                [exp.startMonth, exp.startYear].filter(Boolean).join(' '),
                exp.isCurrent ? 'Present' : [exp.endMonth, exp.endYear].filter(Boolean).join(' '),
              ]
                .filter(Boolean)
                .join(' – ');

            return (
              <div key={exp.id} className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E4E8C]">
                    Experience #{idx + 1}
                    {exp.jobTitle.trim() ? ` — ${exp.jobTitle.trim()}` : ''}
                  </span>
                  <ItemRowControls
                    index={idx}
                    total={cv.experiences.length}
                    label={`experience row ${idx + 1}`}
                    onUp={() =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: moveItem(prev.experiences, idx, -1),
                      }))
                    }
                    onDown={() =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: moveItem(prev.experiences, idx, 1),
                      }))
                    }
                    onRemove={() =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: prev.experiences.filter((x) => x.id !== exp.id),
                      }))
                    }
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={exp.organization}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((x) =>
                          x.id === exp.id ? { ...x, organization: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Organization / Office Name"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={exp.jobTitle}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((x) =>
                          x.id === exp.id ? { ...x, jobTitle: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Position / Level (पद/तह)"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={derivedRange}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((x) =>
                          x.id === exp.id ? { ...x, dateRangeOverride: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="From – To Dates in BS or AD (e.g., 2079-01-01 to Present)"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        experiences: prev.experiences.map((x) =>
                          x.id === exp.id ? { ...x, location: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Duty Station / District (कार्यस्थल)"
                    className="px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs font-medium text-[#1F2A37]">Service Type:</label>
                  {(['Government', 'Non-Government'] as const).map((sec) => (
                    <label
                      key={sec}
                      className="inline-flex items-center gap-1.5 text-xs text-[#1F2A37] cursor-pointer"
                    >
                      <input
                        type="radio"
                        name={`sector-${exp.id}`}
                        checked={(exp.employmentSector || 'Non-Government') === sec}
                        onChange={() =>
                          onChange((prev) => ({
                            ...prev,
                            experiences: prev.experiences.map((x) =>
                              x.id === exp.id ? { ...x, employmentSector: sec } : x
                            ),
                          }))
                        }
                        className="text-[#1E4E8C]"
                      />
                      <span>{sec === 'Government' ? 'Government / सरकारी' : 'Non-Government / गैर-सरकारी'}</span>
                    </label>
                  ))}
                </div>

                <SmartCvTextarea
                  label="Brief Duties (मुख्य कार्य जिम्मेवारी)"
                  value={exp.description}
                  onChangeValue={(next) =>
                    onChange((prev) => ({
                      ...prev,
                      experiences: prev.experiences.map((x) =>
                        x.id === exp.id ? { ...x, description: next } : x
                      ),
                    }))
                  }
                  rows={3}
                  placeholder="Concise summary of key responsibilities handled..."
                  className="bg-white"
                />
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const item: CvExperienceItem = {
                id: makeId('exp'),
                jobTitle: '',
                organization: '',
                location: '',
                startMonth: '',
                startYear: '',
                endMonth: '',
                endYear: '',
                isCurrent: false,
                dateRangeOverride: '',
                employmentSector: 'Non-Government',
                description: '',
              };
              onChange((prev) => ({ ...prev, experiences: [...prev.experiences, item] }));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Work Experience
          </button>
        </div>
      </SectionCard>

      {/* G. Language Skills Table (Speaking / Reading / Writing: Good / Average / Poor) */}
      <SectionCard
        title="7. भाषिक ज्ञान / Language Skills Table"
        subtitle={`${cv.languages.length} languages`}
        open={open.languages}
        onToggle={() => toggle('languages')}
      >
        <div className="flex flex-wrap gap-2">
          {['Nepali', 'English', 'Hindi', 'Newari', 'Maithili'].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                const level: CvLanguageLevel = preset === 'Nepali' ? 'Native' : 'Fluent';
                const item: CvLanguageItem = {
                  id: makeId('lang'),
                  name: preset,
                  level,
                  speaking: 'Good',
                  reading: 'Good',
                  writing: 'Good',
                };
                onChange((prev) => ({ ...prev, languages: [...prev.languages, item] }));
              }}
              className="px-2.5 py-1 rounded-lg bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#4A90D9] text-xs text-[#1E4E8C] cursor-pointer"
            >
              + {preset}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {cv.languages.map((lang, idx) => (
            <div key={lang.id} className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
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
                  placeholder="Language (e.g., Nepali)"
                  aria-label="Language name"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCE8F6] text-sm font-medium focus:outline-none focus:border-[#4A90D9]"
                />
                <ItemRowControls
                  index={idx}
                  total={cv.languages.length}
                  label={`language ${idx + 1}`}
                  onUp={() =>
                    onChange((prev) => ({ ...prev, languages: moveItem(prev.languages, idx, -1) }))
                  }
                  onDown={() =>
                    onChange((prev) => ({ ...prev, languages: moveItem(prev.languages, idx, 1) }))
                  }
                  onRemove={() =>
                    onChange((prev) => ({
                      ...prev,
                      languages: prev.languages.filter((l) => l.id !== lang.id),
                    }))
                  }
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {(['speaking', 'reading', 'writing'] as const).map((skillKey) => (
                  <div key={skillKey} className="space-y-1">
                    <label className="block text-[11px] font-medium text-[#6B7A8C] capitalize">
                      {skillKey}
                    </label>
                    <select
                      value={inferRating(lang, skillKey)}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          languages: prev.languages.map((l) =>
                            l.id === lang.id
                              ? { ...l, [skillKey]: e.target.value as CvLanguageSkillRating }
                              : l
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9]"
                    >
                      {CV_LANGUAGE_RATINGS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => {
              const item: CvLanguageItem = {
                id: makeId('lang'),
                name: '',
                level: 'Conversational',
                speaking: 'Average',
                reading: 'Average',
                writing: 'Average',
              };
              onChange((prev) => ({ ...prev, languages: [...prev.languages, item] }));
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Language Row
          </button>
        </div>
      </SectionCard>

      {/* H. Key Experience and Qualifications Statement */}
      <SectionCard
        title="8. मुख्य अनुभव तथा योग्यता विवरण / Key Experience & Qualifications"
        subtitle={`${keyStmtWords} words`}
        open={open.keyExp}
        onToggle={() => toggle('keyExp')}
      >
        <SmartCvTextarea
          id="lok-key-statement"
          label="Statement of Key Experience & Qualifications (नेपाली वा अंग्रेजी)"
          value={gov.keyExperienceStatement}
          onChangeValue={(next) => updateGov('keyExperienceStatement', next)}
          rows={5}
          placeholder="Write a clear narrative summarizing your relevant administrative, technical, or field qualifications for the post..."
          footerHint={
            <div className="space-y-1 pt-0.5">
              <p className="text-xs text-[#6B7A8C] flex items-center gap-1.5 tabular-nums">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4A90D9] shrink-0" />
                <span>
                  {keyStmtWords} words ·{' '}
                  {keyStmtWords > 320
                    ? 'Getting long — keep under ~300 words so it fits cleanly within one page.'
                    : 'One-page hint: aim for 100 to 250 words for clear executive readability.'}
                </span>
              </p>
              {keyStmtAllCaps && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Avoid ALL-CAPS text — normal sentence case looks much more formal.</span>
                </p>
              )}
            </div>
          }
        />
      </SectionCard>

      {/* I. Declaration Date & Attachments Checklist */}
      <SectionCard
        title="9. संलग्न कागजात तथा घोषणा / Attachments Checklist & Declaration"
        subtitle={`${gov.attachments.filter((a) => a.checked).length} of ${gov.attachments.length} ticked`}
        open={open.attachments}
        onToggle={() => toggle('attachments')}
      >
        <div className="space-y-2.5">
          <p className="text-xs text-[#6B7A8C]">
            Tick the supporting documents you are attaching with your printed or uploaded CV:
          </p>
          <div className="space-y-2">
            {gov.attachments.map((att) => (
              <label
                key={att.id}
                className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] cursor-pointer hover:border-[#4A90D9]"
              >
                <input
                  type="checkbox"
                  checked={att.checked}
                  onChange={(e) =>
                    updateGov(
                      'attachments',
                      gov.attachments.map((x) =>
                        x.id === att.id ? { ...x, checked: e.target.checked } : x
                      )
                    )
                  }
                  className="mt-0.5 rounded border-[#DCE8F6] text-[#1E4E8C]"
                />
                <div className="text-xs leading-snug">
                  <p className="font-medium text-[#1F2A37] font-nepali">{att.labelNe}</p>
                  <p className="text-[#6B7A8C]">{att.label}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[#F0F5FB] space-y-1">
          <label htmlFor="lok-decl-date" className="block text-xs font-medium text-[#1F2A37]">
            Declaration Date (Optional — leave blank to sign by hand on paper)
          </label>
          <input
            id="lok-decl-date"
            type="text"
            value={gov.declarationDate}
            onChange={(e) => updateGov('declarationDate', e.target.value)}
            placeholder="e.g., २०८३/०८/१६ वा 2026-12-02 (or leave blank)"
            className="w-full px-3 py-2 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-xs focus:outline-none focus:border-[#4A90D9] focus:bg-white"
          />
        </div>
      </SectionCard>
    </div>
  );
}
