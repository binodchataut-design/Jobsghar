import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import type { CvFontFamilyId } from '../../types/cv';
import { normalizeHex } from '../../lib/cvColor';
import { CV_FONT_OPTIONS } from '../../lib/cvFonts';
import {
  formatAdminCvWriteError,
  saveCvSettingsAdmin,
  type CvExtraSkillTerm,
  type CvSettingsDoc,
} from '../../lib/cvTemplateStore';

export function ResumeSettingsSubTab({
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
  const [disabledFontIds, setDisabledFontIds] = useState<CvFontFamilyId[]>(
    () => settings?.disabledFontIds ?? []
  );
  const [extraPaletteColors, setExtraPaletteColors] = useState<string[]>(
    () => settings?.extraPaletteColors ?? []
  );
  const [newColorHex, setNewColorHex] = useState('#0E7490');
  const [colorError, setColorError] = useState('');

  const [matchingEnabled, setMatchingEnabled] = useState<boolean>(
    () => settings?.matchingEnabled ?? true
  );
  const [matchingTopN, setMatchingTopN] = useState<number>(() => settings?.matchingTopN ?? 5);
  const [cvCheckerEnabled, setCvCheckerEnabled] = useState<boolean>(
    () => settings?.cvCheckerEnabled ?? true
  );
  const [cvCheckerMaxMb, setCvCheckerMaxMb] = useState<number>(
    () => settings?.cvCheckerMaxMb ?? 5
  );

  const [extraSkillTerms, setExtraSkillTerms] = useState<CvExtraSkillTerm[]>(
    () => settings?.extraSkillTerms ?? []
  );
  const [newTerm, setNewTerm] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [showBulkImport, setShowBulkImport] = useState(false);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDisabledFontIds(settings?.disabledFontIds ?? []);
    setExtraPaletteColors(settings?.extraPaletteColors ?? []);
    setMatchingEnabled(settings?.matchingEnabled ?? true);
    setMatchingTopN(settings?.matchingTopN ?? 5);
    setCvCheckerEnabled(settings?.cvCheckerEnabled ?? true);
    setCvCheckerMaxMb(settings?.cvCheckerMaxMb ?? 5);
    setExtraSkillTerms(settings?.extraSkillTerms ?? []);
    setDirty(false);
  }, [settings]);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const toggleFont = (fontId: CvFontFamilyId) => {
    if (fontId === 'template-default') return; // Default cannot be disabled
    const isCurrentlyDisabled = disabledFontIds.includes(fontId);
    if (!isCurrentlyDisabled) {
      // Ensure at least one selectable font stays enabled
      const selectableCount = CV_FONT_OPTIONS.filter((f) => f.id !== 'template-default').length;
      if (disabledFontIds.length + 1 >= selectableCount) {
        onToast('error', 'At least one font family must stay enabled.');
        return;
      }
      setDisabledFontIds([...disabledFontIds, fontId]);
    } else {
      setDisabledFontIds(disabledFontIds.filter((id) => id !== fontId));
    }
    setDirty(true);
  };

  const handleAddColor = () => {
    const norm = normalizeHex(newColorHex);
    if (!norm) {
      setColorError('Enter a valid #RRGGBB hex colour.');
      return;
    }
    if (extraPaletteColors.length >= 8) {
      setColorError('Maximum 8 extra palette colours allowed.');
      return;
    }
    if (extraPaletteColors.some((c) => c.toUpperCase() === norm.toUpperCase())) {
      setColorError('This colour is already in the extra palette.');
      return;
    }
    setColorError('');
    setExtraPaletteColors([...extraPaletteColors, norm]);
    setDirty(true);
  };

  const handleAddSkillTerm = () => {
    const term = newTerm.trim().slice(0, 60);
    if (!term) return;
    if (extraSkillTerms.length >= 300) {
      onToast('error', 'Maximum 300 extra skill terms reached.');
      return;
    }
    const aliases = newAliases
      .split(',')
      .map((a) => a.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 12);
    setExtraSkillTerms([...extraSkillTerms, { term, aliases }]);
    setNewTerm('');
    setNewAliases('');
    setDirty(true);
  };

  const handleBulkImport = () => {
    const lines = bulkInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const existingSet = new Set(extraSkillTerms.map((t) => t.term.toLowerCase()));
    const added: CvExtraSkillTerm[] = [];

    for (const line of lines) {
      if (extraSkillTerms.length + added.length >= 300) break;
      const [rawTerm, rawAliasPart] = line.split(':');
      const term = (rawTerm || '').trim().slice(0, 60);
      if (!term || existingSet.has(term.toLowerCase())) continue;
      existingSet.add(term.toLowerCase());
      const aliases = (rawAliasPart || '')
        .split(',')
        .map((a) => a.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 12);
      added.push({ term, aliases });
    }

    if (added.length > 0) {
      setExtraSkillTerms([...extraSkillTerms, ...added]);
      setBulkInput('');
      setShowBulkImport(false);
      setDirty(true);
      onToast('success', `Imported ${added.length} skill terms. Click Save to publish.`);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await saveCvSettingsAdmin(
        {
          ...(settings || {}),
          disabledFontIds,
          extraPaletteColors,
          matchingEnabled,
          matchingTopN: Math.min(10, Math.max(3, Math.round(matchingTopN))),
          cvCheckerEnabled,
          cvCheckerMaxMb: Math.min(10, Math.max(1, Math.round(cvCheckerMaxMb))),
          extraSkillTerms,
        },
        user.uid
      );
      onSavedSettings(updated);
      setDirty(false);
      onToast('success', 'Saved fonts, colours, and matching settings.');
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Fonts Enable / Disable */}
      <section className="bg-white rounded-2xl border border-primary-line p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-heading text-base font-bold text-[#1E4E8C]">Available Fonts</h3>
          <p className="text-xs text-[#5B6B7E]">
            Toggle which fonts appear in the editor font picker. Template Default cannot be
            disabled, and at least one font must stay enabled.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {CV_FONT_OPTIONS.map((font) => {
            const isDefault = font.id === 'template-default';
            const enabled = isDefault || !disabledFontIds.includes(font.id);
            return (
              <label
                key={font.id}
                className={`flex items-center justify-between gap-3 min-h-[44px] px-3.5 py-2.5 rounded-xl border ${
                  enabled
                    ? 'border-primary-line bg-primary-soft'
                    : 'border-slate-200 bg-slate-50 opacity-70'
                } ${isDefault ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1F2A37] truncate">{font.label}</p>
                  <p className="text-[11px] text-[#5B6B7E] truncate">{font.bestForEn}</p>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={isDefault}
                  onChange={() => toggleFont(font.id)}
                  className="w-4 h-4 rounded border-primary-line text-[#1E4E8C] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* 2. Extra Palette Colours */}
      <section className="bg-white rounded-2xl border border-primary-line p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-heading text-base font-bold text-[#1E4E8C]">
            Extra Palette Colours (up to 8)
          </h3>
          <p className="text-xs text-[#5B6B7E]">
            Added alongside the built-in 16 swatches in the Resume Editor colour picker.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            value={normalizeHex(newColorHex) || '#0E7490'}
            onChange={(e) => setNewColorHex(e.target.value.toUpperCase())}
            className="w-11 h-11 rounded-lg border border-primary-line p-0.5 bg-white cursor-pointer"
            aria-label="Pick extra palette colour"
          />
          <input
            type="text"
            value={newColorHex}
            onChange={(e) => setNewColorHex(e.target.value)}
            placeholder="#0E7490"
            className="min-h-[44px] w-32 px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
          />
          <button
            type="button"
            disabled={extraPaletteColors.length >= 8}
            onClick={handleAddColor}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add colour</span>
          </button>
        </div>
        {colorError && <p className="text-xs text-rose-600">{colorError}</p>}

        {extraPaletteColors.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {extraPaletteColors.map((hex) => (
              <span
                key={hex}
                className="inline-flex items-center gap-2 pl-2 pr-1 py-1 rounded-xl border border-primary-line bg-primary-soft text-xs font-mono text-[#1F2A37]"
              >
                <span
                  className="w-5 h-5 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
                <span>{hex}</span>
                <button
                  type="button"
                  onClick={() => {
                    setExtraPaletteColors(extraPaletteColors.filter((c) => c !== hex));
                    setDirty(true);
                  }}
                  aria-label={`Remove ${hex}`}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* 3. Matching & Job-Page CV Checker Settings */}
      <section className="bg-white rounded-2xl border border-primary-line p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="font-heading text-base font-bold text-[#1E4E8C]">
            Keyword Matching &amp; Job-Page CV Checker
          </h3>
          <p className="text-xs text-[#5B6B7E]">
            Control browser-side keyword matching in the Resume Editor and the CV checker card on
            job detail pages.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#1F2A37]">
                  Enable &ldquo;Jobs that match your resume&rdquo; panel
                </p>
                <p className="text-[11px] text-[#5B6B7E]">
                  Shown in the Resume Editor and after PDF/DOCX download.
                </p>
              </div>
              <input
                type="checkbox"
                checked={matchingEnabled}
                onChange={(e) => {
                  setMatchingEnabled(e.target.checked);
                  setDirty(true);
                }}
                className="w-4 h-4 rounded text-[#1E4E8C]"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#1F2A37]">
                Top matching jobs shown (3–10)
              </label>
              <input
                type="number"
                min={3}
                max={10}
                value={matchingTopN}
                onChange={(e) => {
                  setMatchingTopN(Number(e.target.value) || 5);
                  setDirty(true);
                }}
                className="w-20 min-h-[44px] px-3 py-1.5 rounded-xl border border-primary-line bg-white text-sm text-center"
              />
            </div>
          </div>

          <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 min-h-[44px] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#1F2A37]">
                  Enable &ldquo;Check your CV for this job&rdquo; card
                </p>
                <p className="text-[11px] text-[#5B6B7E]">
                  Shown on open job detail pages (hidden for expired jobs).
                </p>
              </div>
              <input
                type="checkbox"
                checked={cvCheckerEnabled}
                onChange={(e) => {
                  setCvCheckerEnabled(e.target.checked);
                  setDirty(true);
                }}
                className="w-4 h-4 rounded text-[#1E4E8C]"
              />
            </label>
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-semibold text-[#1F2A37]">
                Max CV upload size in MB (1–10)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={cvCheckerMaxMb}
                onChange={(e) => {
                  setCvCheckerMaxMb(Number(e.target.value) || 5);
                  setDirty(true);
                }}
                className="w-20 min-h-[44px] px-3 py-1.5 rounded-xl border border-primary-line bg-white text-sm text-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Extra Skill Dictionary Terms */}
      <section className="bg-white rounded-2xl border border-primary-line p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-base font-bold text-[#1E4E8C]">
              Extra Skill Terms ({extraSkillTerms.length} / 300)
            </h3>
            <p className="text-xs text-[#5B6B7E]">
              Extend the built-in Nepal skill dictionary with custom terms and comma-separated
              aliases.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowBulkImport((prev) => !prev)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line bg-primary-soft hover:bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{showBulkImport ? 'Close bulk import' : 'Bulk import list'}</span>
          </button>
        </div>

        {showBulkImport && (
          <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5">
            <label className="block text-xs font-semibold text-[#1F2A37]">
              Paste one entry per line in format: <code>term: alias1, alias2</code>
            </label>
            <textarea
              rows={4}
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
              placeholder={'KoboToolbox: kobo, kobo collect\nMeroShare: meroshare, cdsc'}
              className="w-full px-3 py-2 rounded-xl border border-primary-line bg-white text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleBulkImport}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] text-white text-xs font-semibold cursor-pointer"
            >
              <span>Import terms</span>
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            maxLength={60}
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            placeholder="Skill term (e.g. KoboToolbox)"
            className="sm:col-span-4 min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs"
          />
          <input
            type="text"
            value={newAliases}
            onChange={(e) => setNewAliases(e.target.value)}
            placeholder="Aliases, comma separated (e.g. kobo, kobo collect)"
            className="sm:col-span-6 min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs"
          />
          <button
            type="button"
            onClick={handleAddSkillTerm}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>

        {extraSkillTerms.length > 0 && (
          <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
            {extraSkillTerms.map((entry, idx) => (
              <div
                key={`${entry.term}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#EEF4FB] bg-primary-soft"
              >
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                  <input
                    type="text"
                    value={entry.term}
                    onChange={(e) => {
                      const next = [...extraSkillTerms];
                      next[idx] = { ...entry, term: e.target.value };
                      setExtraSkillTerms(next);
                      setDirty(true);
                    }}
                    className="min-h-[36px] w-40 px-2.5 py-1 rounded-lg border border-primary-line bg-white text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={entry.aliases.join(', ')}
                    onChange={(e) => {
                      const next = [...extraSkillTerms];
                      next[idx] = {
                        ...entry,
                        aliases: e.target.value
                          .split(',')
                          .map((a) => a.trim())
                          .filter(Boolean),
                      };
                      setExtraSkillTerms(next);
                      setDirty(true);
                    }}
                    placeholder="Aliases..."
                    className="min-h-[36px] flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-primary-line bg-white text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExtraSkillTerms(extraSkillTerms.filter((_, i) => i !== idx));
                    setDirty(true);
                  }}
                  aria-label={`Remove ${entry.term}`}
                  className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save settings'}</span>
        </button>
        {dirty && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}
      </div>
    </div>
  );
}
