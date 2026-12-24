import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Landmark, RotateCcw, Save, Sparkles } from 'lucide-react';
import type { LocalizedCvText } from '../../types/cv';
import {
  formatAdminCvWriteError,
  saveCvSettingsAdmin,
  type CvSettingsDoc,
} from '../../lib/cvTemplateStore';
import { SITE_COPY } from '../../lib/i18n';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';
import { Button } from '../ui/button';

interface GalleryTextDraft {
  galleryTitle: LocalizedCvText;
  galleryHelp: LocalizedCvText;
  governmentCard: {
    title: LocalizedCvText;
    line: LocalizedCvText;
    note: LocalizedCvText;
  };
  modernCard: {
    title: LocalizedCvText;
    line: LocalizedCvText;
  };
  atsTip: LocalizedCvText;
}

function getDefaultGalleryText(): GalleryTextDraft {
  const enG = SITE_COPY.en.resumeBuilder.gallery;
  const neG = SITE_COPY.ne.resumeBuilder.gallery;
  return {
    galleryTitle: { en: enG.title, ne: neG.title },
    galleryHelp: { en: enG.helpText, ne: neG.helpText },
    governmentCard: {
      title: { en: enG.govGroupTitle, ne: neG.govGroupTitle },
      line: { en: enG.govGroupSubtitle, ne: neG.govGroupSubtitle },
      note: { en: enG.govNoticeNote, ne: neG.govNoticeNote },
    },
    modernCard: {
      title: { en: enG.modernGroupTitle, ne: neG.modernGroupTitle },
      line: { en: enG.modernGroupSubtitle, ne: neG.modernGroupSubtitle },
    },
    atsTip: { en: enG.atsTipLine, ne: neG.atsTipLine },
  };
}

function mergeDraftFromSettings(settings: CvSettingsDoc | null): GalleryTextDraft {
  const def = getDefaultGalleryText();
  return {
    galleryTitle: settings?.galleryTitle ? { ...settings.galleryTitle } : def.galleryTitle,
    galleryHelp: settings?.galleryHelp ? { ...settings.galleryHelp } : def.galleryHelp,
    governmentCard: settings?.governmentCard
      ? {
          title: { ...settings.governmentCard.title },
          line: { ...settings.governmentCard.line },
          note: { ...settings.governmentCard.note },
        }
      : def.governmentCard,
    modernCard: settings?.modernCard
      ? {
          title: { ...settings.modernCard.title },
          line: { ...settings.modernCard.line },
        }
      : def.modernCard,
    atsTip: settings?.atsTip ? { ...settings.atsTip } : def.atsTip,
  };
}

export function ResumeGalleryTextSubTab({
  user,
  settings,
  onSavedSettings,
  onToast,
  onDirtyChange,
}: {
  user: User;
  settings: CvSettingsDoc | null;
  onSavedSettings: (updated: CvSettingsDoc) => void;
  onToast: (type: 'success' | 'error', msg: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const defaults = getDefaultGalleryText();
  const [draft, setDraft] = useState<GalleryTextDraft>(() => mergeDraftFromSettings(settings));
  const [previewLang, setPreviewLang] = useState<'en' | 'ne'>('en');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraft(mergeDraftFromSettings(settings));
    setDirty(false);
  }, [settings]);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const updateDraft = (updater: (prev: GalleryTextDraft) => GalleryTextDraft) => {
    setDraft(updater);
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveCvSettingsAdmin(
        {
          ...(settings || {}),
          galleryTitle: draft.galleryTitle,
          galleryHelp: draft.galleryHelp,
          governmentCard: draft.governmentCard,
          modernCard: draft.modernCard,
          atsTip: draft.atsTip,
        },
        user.uid
      );
      onSavedSettings(updated);
      setDirty(false);
      onToast('success', 'Saved gallery text settings.');
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  const renderDualField = ({
    label,
    value,
    maxLength,
    multiline = false,
    onChange,
    onReset,
  }: {
    label: string;
    value: LocalizedCvText;
    maxLength: number;
    multiline?: boolean;
    onChange: (next: LocalizedCvText) => void;
    onReset: () => void;
  }) => (
    <div className="bg-surface rounded-2xl border border-primary-line p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-[#1E4E8C]">{label}</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onReset}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset to default</span>
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-[#5B6B7E] mb-1">English</label>
          {multiline ? (
            <textarea
              rows={2}
              maxLength={maxLength}
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-primary-line text-sm"
            />
          ) : (
            <input
              type="text"
              maxLength={maxLength}
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
            />
          )}
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#5B6B7E] mb-1">
            Nepali (नेपाली)
          </label>
          {multiline ? (
            <textarea
              rows={2}
              maxLength={maxLength}
              value={value.ne}
              onChange={(e) => onChange({ ...value, ne: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
            />
          ) : (
            <input
              type="text"
              maxLength={maxLength}
              value={value.ne}
              onChange={(e) => onChange({ ...value, ne: e.target.value })}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
            />
          )}
        </div>
      </div>
    </div>
  );

  const nepaliCls = previewLang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : '';

  return (
    <div className="space-y-6">
      {/* Live Preview of Gallery Top Section */}
      <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-[#1E4E8C]">
            Live Preview — Gallery Top Section
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface border border-primary-line">
            {(['en', 'ne'] as const).map((l) => (
              <Button
                key={l}
                type="button"
                variant={previewLang === l ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setPreviewLang(l)}
              >
                {l === 'en' ? 'English' : 'नेपाली'}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className={`font-heading text-lg font-bold text-[#1E4E8C] ${nepaliCls}`}>
            {draft.galleryTitle[previewLang]}
          </h4>
          <p className={`text-sm text-[#5B6B7E] ${nepaliCls}`}>{draft.galleryHelp[previewLang]}</p>
          <p className={`text-xs text-[#5B6B7E] ${nepaliCls}`}>{draft.atsTip[previewLang]}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-surface p-4 border border-primary-line border-l-4 border-l-[#F5A623] shadow-xs">
            <div className="flex items-start gap-3">
              <IconPod size="md" look="soft" tone="amber" icon={Landmark} />
              <div className="space-y-1">
                <span className={`font-heading text-sm font-bold text-ink ${nepaliCls}`}>
                  {draft.governmentCard.title[previewLang]}
                </span>
                <p className={`text-xs text-muted ${nepaliCls}`}>
                  {draft.governmentCard.line[previewLang]}
                </p>
                <p className={`text-[11px] text-muted italic ${nepaliCls}`}>
                  {draft.governmentCard.note[previewLang]}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-surface p-4 border border-primary-line shadow-xs">
            <div className="flex items-start gap-3">
              <IconPod size="md" look="soft" tone={ICON_TONE_META.guides.tone} icon={Sparkles} />
              <div className="space-y-1">
                <span className={`font-heading text-sm font-bold text-ink ${nepaliCls}`}>
                  {draft.modernCard.title[previewLang]}
                </span>
                <p className={`text-xs text-[#5B6B7E] ${nepaliCls}`}>
                  {draft.modernCard.line[previewLang]}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Editable Dual-Language Fields */}
      <div className="space-y-4">
        {renderDualField({
          label: 'Gallery Heading',
          value: draft.galleryTitle,
          maxLength: 120,
          onChange: (next) => updateDraft((p) => ({ ...p, galleryTitle: next })),
          onReset: () => updateDraft((p) => ({ ...p, galleryTitle: defaults.galleryTitle })),
        })}

        {renderDualField({
          label: 'Gallery Subtitle / Help Line',
          value: draft.galleryHelp,
          maxLength: 240,
          multiline: true,
          onChange: (next) => updateDraft((p) => ({ ...p, galleryHelp: next })),
          onReset: () => updateDraft((p) => ({ ...p, galleryHelp: defaults.galleryHelp })),
        })}

        {renderDualField({
          label: 'ATS Tip Line',
          value: draft.atsTip,
          maxLength: 240,
          multiline: true,
          onChange: (next) => updateDraft((p) => ({ ...p, atsTip: next })),
          onReset: () => updateDraft((p) => ({ ...p, atsTip: defaults.atsTip })),
        })}

        {renderDualField({
          label: 'Government Group Card — Title',
          value: draft.governmentCard.title,
          maxLength: 80,
          onChange: (next) =>
            updateDraft((p) => ({ ...p, governmentCard: { ...p.governmentCard, title: next } })),
          onReset: () =>
            updateDraft((p) => ({
              ...p,
              governmentCard: { ...p.governmentCard, title: defaults.governmentCard.title },
            })),
        })}

        {renderDualField({
          label: 'Government Group Card — Subtitle',
          value: draft.governmentCard.line,
          maxLength: 180,
          multiline: true,
          onChange: (next) =>
            updateDraft((p) => ({ ...p, governmentCard: { ...p.governmentCard, line: next } })),
          onReset: () =>
            updateDraft((p) => ({
              ...p,
              governmentCard: { ...p.governmentCard, line: defaults.governmentCard.line },
            })),
        })}

        {renderDualField({
          label: 'Government Group — Vacancy Notice Disclaimer Note',
          value: draft.governmentCard.note,
          maxLength: 200,
          multiline: true,
          onChange: (next) =>
            updateDraft((p) => ({ ...p, governmentCard: { ...p.governmentCard, note: next } })),
          onReset: () =>
            updateDraft((p) => ({
              ...p,
              governmentCard: { ...p.governmentCard, note: defaults.governmentCard.note },
            })),
        })}

        {renderDualField({
          label: 'Modern Group Card — Title',
          value: draft.modernCard.title,
          maxLength: 80,
          onChange: (next) =>
            updateDraft((p) => ({ ...p, modernCard: { ...p.modernCard, title: next } })),
          onReset: () =>
            updateDraft((p) => ({
              ...p,
              modernCard: { ...p.modernCard, title: defaults.modernCard.title },
            })),
        })}

        {renderDualField({
          label: 'Modern Group Card — Subtitle',
          value: draft.modernCard.line,
          maxLength: 180,
          multiline: true,
          onChange: (next) =>
            updateDraft((p) => ({ ...p, modernCard: { ...p.modernCard, line: next } })),
          onReset: () =>
            updateDraft((p) => ({
              ...p,
              modernCard: { ...p.modernCard, line: defaults.modernCard.line },
            })),
        })}
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save gallery text'}</span>
        </Button>
        {dirty && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}
      </div>
    </div>
  );
}
