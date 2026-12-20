import React, { useState, useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Tender, TenderSector, RecordStatus } from '../../types/portal';
import { TENDER_SECTORS, NEPAL_DISTRICTS } from '../../types/portal';
import { adToBs, getTodayNepalAd } from '../../lib/bsDate';
import { createTenderAdmin, updateTenderAdmin } from '../../lib/firebase';
import { FormattingTextarea } from './FormattingTextarea';
import { LinesEditor } from './LinesEditor';

function generateTenderSlug(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'tender-notice';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${clean}-${num}`;
}

export function TenderFormPanel({
  editingTender,
  user,
  onSaved,
  onCancel,
}: {
  editingTender: Tender | null;
  user: User;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const isEditing = Boolean(editingTender);
  const todayAd = getTodayNepalAd();

  const [title, setTitle] = useState(editingTender?.title || '');
  const [slug, setSlug] = useState(editingTender?.slug || '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [organization, setOrganization] = useState(editingTender?.organization || '');
  const [sector, setSector] = useState<TenderSector>(
    editingTender?.sector || 'Construction & Infrastructure'
  );
  const [location, setLocation] = useState(editingTender?.location || 'Kathmandu');
  const [publishedDate, setPublishedDate] = useState(editingTender?.publishedDate || todayAd);
  const [closingDate, setClosingDate] = useState(editingTender?.closingDate || todayAd);
  const [noticeNumber, setNoticeNumber] = useState(editingTender?.noticeNumber || '');
  const [estimatedBudget, setEstimatedBudget] = useState(editingTender?.estimatedBudget || '');
  const [description, setDescription] = useState(editingTender?.description || '');
  const [eligibility, setEligibility] = useState<string[]>(
    editingTender?.eligibility?.length ? editingTender.eligibility : ['']
  );
  const [noticeUrl, setNoticeUrl] = useState(editingTender?.noticeUrl || '');
  const [status, setStatus] = useState<RecordStatus>(editingTender?.status || 'published');
  const [featured, setFeatured] = useState<boolean>(editingTender?.featured ?? false);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const publishedBs = useMemo(() => (publishedDate ? adToBs(publishedDate) : null), [publishedDate]);
  const closingBs = useMemo(() => (closingDate ? adToBs(closingDate) : null), [closingDate]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing && !slugTouched) {
      setSlug(val.trim() ? generateTenderSlug(val) : '');
    }
  };

  const validate = (): string[] => {
    const errs: string[] = [];
    if (title.trim().length < 5) {
      errs.push('Please enter a tender title (at least 5 characters).');
    }
    if (organization.trim().length < 2) {
      errs.push('Please enter the issuing organization name.');
    }
    const cleanSlug = (slug || generateTenderSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (cleanSlug.length < 3 || !/^[a-z0-9-]+$/.test(cleanSlug)) {
      errs.push('The web link slug should only use lowercase letters, numbers, and hyphens.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedDate)) {
      errs.push('Please choose a valid published date.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(closingDate)) {
      errs.push('Please choose a valid closing date.');
    }
    if (description.trim().length < 20) {
      errs.push('Please write a tender description of at least 20 characters.');
    }
    if (description.trim().length > 15000) {
      errs.push('Tender description must be 15,000 characters or shorter.');
    }
    const cleanElig = eligibility.map((e) => e.trim()).filter(Boolean);
    if (cleanElig.length === 0) {
      errs.push('Please add at least one eligibility requirement line.');
    }
    if (!/^https?:\/\/.+/.test(noticeUrl.trim())) {
      errs.push('Please enter a valid link to the original notice starting with https:// or http://.');
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSaving(true);

    const finalSlug = (slug || generateTenderSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const tenderPayload: Tender = {
      id: editingTender?.id || finalSlug,
      slug: editingTender?.slug || finalSlug,
      title: title.trim(),
      organization: organization.trim(),
      sector,
      location,
      publishedDate,
      closingDate,
      noticeNumber: noticeNumber.trim() || undefined,
      estimatedBudget: estimatedBudget.trim() || undefined,
      description: description.trim(),
      eligibility: eligibility.map((el) => el.trim()).filter(Boolean),
      noticeUrl: noticeUrl.trim(),
      status,
      featured,
    };

    try {
      if (isEditing) {
        await updateTenderAdmin(tenderPayload);
        onSaved(`Updated "${tenderPayload.title}".`);
      } else {
        await createTenderAdmin(tenderPayload, user);
        onSaved(`Created "${tenderPayload.title}".`);
      }
    } catch (err) {
      setErrors([
        err instanceof Error
          ? `Could not save tender: ${err.message}`
          : 'Could not save tender. Please check your entries and try again.',
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-primary-line">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Tenders list</span>
        </button>
        <h2 className="font-heading text-xl font-bold text-primary-dark">
          {isEditing ? 'Edit Tender Notice' : 'Add New Tender Notice'}
        </h2>
      </div>

      {errors.length > 0 && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
          <p className="text-sm font-semibold text-rose-900">Please fix the following:</p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 space-y-1">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="tender-title" className="block text-sm font-medium text-[#1F2A37]">
            Tender Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="tender-title"
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g., Upgrading of Rural Feeder Road"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tender-org" className="block text-sm font-medium text-[#1F2A37]">
            Issuing Organization <span className="text-rose-600">*</span>
          </label>
          <input
            id="tender-org"
            type="text"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            placeholder="e.g., Bagmati Provincial Health Supply Center"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>
      </div>

      {/* Slug */}
      <div className="space-y-1.5">
        <label htmlFor="tender-slug" className="block text-sm font-medium text-[#1F2A37]">
          Web Link Slug {isEditing ? '(locked for existing URLs)' : '(auto-generated)'}
        </label>
        <div className="flex items-center rounded-xl bg-primary-soft border border-primary-line overflow-hidden focus-within:border-primary-hover focus-within:bg-white">
          <span className="px-3 py-2.5 text-xs text-muted bg-[#F2F7FD] border-r border-primary-line shrink-0">
            /tenders/
          </span>
          <input
            id="tender-slug"
            type="text"
            disabled={isEditing}
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
            }}
            placeholder="rural-road-upgrading-9012"
            className="w-full px-3 py-2.5 bg-transparent text-sm text-[#1F2A37] focus:outline-none disabled:opacity-65"
          />
        </div>
      </div>

      {/* Sector & District */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="tender-sector" className="block text-sm font-medium text-[#1F2A37]">
            Sector <span className="text-rose-600">*</span>
          </label>
          <select
            id="tender-sector"
            value={sector}
            onChange={(e) => setSector(e.target.value as TenderSector)}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
          >
            {TENDER_SECTORS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tender-location" className="block text-sm font-medium text-[#1F2A37]">
            District <span className="text-rose-600">*</span>
          </label>
          <select
            id="tender-location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
          >
            {NEPAL_DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Published Date & Closing Date with live BS display */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="tender-pub" className="block text-sm font-medium text-[#1F2A37]">
            Published Date (AD) <span className="text-rose-600">*</span>
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              id="tender-pub"
              type="date"
              value={publishedDate}
              onChange={(e) => setPublishedDate(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
            />
            {publishedBs && (
              <span className="text-xs font-medium text-primary tabular-nums">
                {publishedBs.formattedEn} ({publishedBs.formattedNe})
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tender-close" className="block text-sm font-medium text-[#1F2A37]">
            Closing Date (AD) <span className="text-rose-600">*</span>
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              id="tender-close"
              type="date"
              value={closingDate}
              onChange={(e) => setClosingDate(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
            />
            {closingBs && (
              <span className="text-xs font-semibold text-primary-dark tabular-nums">
                {closingBs.formattedEn} ({closingBs.formattedNe})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Notice Number, Budget, Notice URL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="tender-num" className="block text-sm font-medium text-[#1F2A37]">
            Notice Number (Optional)
          </label>
          <input
            id="tender-num"
            type="text"
            value={noticeNumber}
            onChange={(e) => setNoticeNumber(e.target.value)}
            placeholder="e.g., BPRIP/NCB/083-84/12"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tender-budget" className="block text-sm font-medium text-[#1F2A37]">
            Estimated Budget (Optional)
          </label>
          <input
            id="tender-budget"
            type="text"
            value={estimatedBudget}
            onChange={(e) => setEstimatedBudget(e.target.value)}
            placeholder="e.g., NPR 4,85,00,000"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="tender-url" className="block text-sm font-medium text-[#1F2A37]">
          Link to Original Notice <span className="text-rose-600">*</span>
        </label>
        <input
          id="tender-url"
          type="url"
          value={noticeUrl}
          onChange={(e) => setNoticeUrl(e.target.value)}
          placeholder="https://bolpatra.gov.np/egp"
          className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
        />
      </div>

      <FormattingTextarea
        id="tender-desc"
        label="Tender Description"
        required
        maxLength={15000}
        value={description}
        onChange={setDescription}
        placeholder="Describe the scope of work, procurement items, and bid details..."
      />

      <LinesEditor
        label="Eligibility Lines"
        addLabel="Add eligibility line"
        lines={eligibility}
        onChange={setEligibility}
        placeholder="Eligibility requirement"
        maxLines={20}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center pt-2 border-t border-primary-line">
        <div className="space-y-1.5">
          <label htmlFor="tender-status" className="block text-sm font-medium text-[#1F2A37]">
            Status
          </label>
          <select
            id="tender-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as RecordStatus)}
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
            Feature this tender notice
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
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish / Save Tender'}
        </button>
      </div>
    </form>
  );
}
