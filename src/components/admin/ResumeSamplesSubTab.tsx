import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { RotateCcw, Save } from 'lucide-react';
import type { CvDocumentData } from '../../types/cv';
import { A4_WIDTH_PX } from '../../lib/cvPagination';
import {
  CV_SECTORS,
  CV_SECTOR_SAMPLES,
  buildSamplePreviewCv,
  type CvSectorId,
} from '../../lib/cvSamples';
import {
  deleteCvSampleAdmin,
  formatAdminCvWriteError,
  saveCvSampleAdmin,
  type CvSampleOverrideDoc,
} from '../../lib/cvTemplateStore';
import { SITE_COPY } from '../../lib/i18n';
import { CvFormEditor } from '../cv/CvFormEditor';
import { CvPreviewSheet } from '../cv/CvPreviewSheet';
import { ConfirmDialog } from './ConfirmDialog';

function buildInitialSampleCv(
  sectorId: CvSectorId,
  lang: 'en' | 'ne',
  overrides: Record<string, CvSampleOverrideDoc>
): CvDocumentData {
  const sectorSample =
    CV_SECTOR_SAMPLES.find((s) => s.sector === sectorId) || CV_SECTOR_SAMPLES[0];
  const base = buildSamplePreviewCv(
    sectorSample,
    lang,
    sectorSample.recommendedTemplate,
    true,
    false
  );
  const override = overrides[`${sectorId}_${lang}`];
  if (!override) return { ...base, personal: { ...base.personal, photoDataUrl: '' } };
  return {
    ...base,
    ...override.sample,
    personal: {
      ...base.personal,
      ...(override.sample.personal || {}),
      photoDataUrl: '',
    },
  };
}

export function ResumeSamplesSubTab({
  user,
  samples,
  onReload,
  onToast,
  onDirtyChange,
}: {
  user: User;
  samples: Record<string, CvSampleOverrideDoc>;
  onReload: () => Promise<void>;
  onToast: (type: 'success' | 'error', msg: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [sectorId, setSectorId] = useState<CvSectorId>('it');
  const [sampleLang, setSampleLang] = useState<'en' | 'ne'>('en');
  const [cv, setCv] = useState<CvDocumentData>(() =>
    buildInitialSampleCv('it', 'en', samples)
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const sampleKey = `${sectorId}_${sampleLang}`;
  const hasOverride = Boolean(samples[sampleKey]);

  useEffect(() => {
    setCv(buildInitialSampleCv(sectorId, sampleLang, samples));
    setDirty(false);
  }, [sectorId, sampleLang, samples]);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  const payloadBytes = useMemo(() => {
    const clean = { ...cv, personal: { ...cv.personal, photoDataUrl: '' } };
    return new TextEncoder().encode(JSON.stringify(clean)).length;
  }, [cv]);

  const overLimit = payloadBytes > 20480;

  const handleCvChange: React.Dispatch<React.SetStateAction<CvDocumentData>> = (updater) => {
    setCv((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return { ...next, personal: { ...next.personal, photoDataUrl: '' } };
    });
    setDirty(true);
  };

  const handleSave = async () => {
    if (overLimit) {
      onToast('error', 'Sample data exceeds the 20 KB Firestore limit.');
      return;
    }
    setSaving(true);
    try {
      await saveCvSampleAdmin(sectorId, sampleLang, cv, user.uid);
      await onReload();
      setDirty(false);
      onToast('success', `Saved ${sectorId} (${sampleLang.toUpperCase()}) sample CV.`);
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    try {
      await deleteCvSampleAdmin(sectorId, sampleLang);
      await onReload();
      setDirty(false);
      setResetConfirmOpen(false);
      onToast('success', `Reset ${sectorId} (${sampleLang.toUpperCase()}) to built-in sample.`);
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Selector & Save Bar */}
      <div className="bg-surface rounded-2xl border border-primary-line p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#5B6B7E] mb-1">Sector</label>
            <select
              value={sectorId}
              onChange={(e) => setSectorId(e.target.value as CvSectorId)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm bg-surface"
            >
              {CV_SECTORS.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {SITE_COPY.en.resumeBuilder.gallery.sectors[sec.id]}
                  {samples[`${sec.id}_${sampleLang}`] ? ' (Custom)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-[11px] font-semibold text-[#5B6B7E] mb-1">Language</span>
            <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F7FD] border border-primary-line">
              {(['en', 'ne'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setSampleLang(l)}
                  className={`min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    sampleLang === l ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C]'
                  }`}
                >
                  {l === 'en' ? 'English' : 'नेपाली'}
                </button>
              ))}
            </div>
          </div>

          <div className="self-end pb-2">
            <span
              className={`text-xs font-semibold tabular-nums ${
                overLimit ? 'text-rose-600' : 'text-[#5B6B7E]'
              }`}
            >
              {(payloadBytes / 1024).toFixed(1)} KB / 20 KB
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasOverride && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to built-in sample</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || overLimit}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save sample'}</span>
          </button>
        </div>
      </div>

      {/* Real CvFormEditor + Live CvPreviewSheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-6">
          <CvFormEditor cv={cv} onChange={handleCvChange} hydrated disablePhotoUpload />
        </div>
        <div className="xl:col-span-6 bg-[#EAF3FC] rounded-2xl border border-primary-line p-4 space-y-2.5 xl:sticky xl:top-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-[#1E4E8C]">
              Live Sample Preview ({sectorId} · {sampleLang.toUpperCase()})
            </span>
            {dirty && <span className="text-xs font-semibold text-amber-700">Unsaved edits</span>}
          </div>
          <div className="bg-surface rounded-xl border border-[#D4E6FA] overflow-hidden shadow-sm mx-auto max-w-[440px]">
            <div
              className="relative w-full overflow-hidden"
              style={{ aspectRatio: '794 / 1123' }}
            >
              <div
                style={{
                  width: A4_WIDTH_PX,
                  transform: 'scale(0.54)',
                  transformOrigin: 'top left',
                  pointerEvents: 'none',
                }}
              >
                <CvPreviewSheet cv={cv} decorativePreview />
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset to built-in sample?"
        message={`Delete the custom Firestore sample for ${sectorId} (${sampleLang.toUpperCase()}) and restore the built-in sample?`}
        confirmLabel="Reset sample"
        cancelLabel="Cancel"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => void handleConfirmReset()}
      />
    </div>
  );
}
