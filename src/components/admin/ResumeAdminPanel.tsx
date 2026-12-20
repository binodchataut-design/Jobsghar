import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LayoutTemplate,
  Palette,
  RefreshCw,
  Type,
} from 'lucide-react';
import {
  clearCvTemplateStoreCache,
  fetchAllCvTemplatesAdmin,
  fetchCvSamples,
  fetchCvSettings,
  formatAdminCvWriteError,
  type CvSampleOverrideDoc,
  type CvSettingsDoc,
  type CvTemplateFirestoreDoc,
} from '../../lib/cvTemplateStore';
import { ConfirmDialog } from './ConfirmDialog';
import { ResumeGalleryTextSubTab } from './ResumeGalleryTextSubTab';
import { ResumeSamplesSubTab } from './ResumeSamplesSubTab';
import { ResumeSettingsSubTab } from './ResumeSettingsSubTab';
import { ResumeTemplatesSubTab } from './ResumeTemplatesSubTab';

export type ResumeAdminSubTab = 'templates' | 'gallery-text' | 'samples' | 'settings';

export function ResumeAdminPanel({
  user,
  onDataChanged,
}: {
  user: User;
  onDataChanged: () => void;
}) {
  const [subTab, setSubTab] = useState<ResumeAdminSubTab>('templates');
  const [pendingSubTab, setPendingSubTab] = useState<ResumeAdminSubTab | null>(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);

  const [overrides, setOverrides] = useState<CvTemplateFirestoreDoc[]>([]);
  const [settings, setSettings] = useState<CvSettingsDoc | null>(null);
  const [samples, setSamples] = useState<Record<string, CvSampleOverrideDoc>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', msg: string) => {
    setToast({ type, msg });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      clearCvTemplateStoreCache();
      const [ov, cfg, smp] = await Promise.all([
        fetchAllCvTemplatesAdmin(),
        fetchCvSettings({ forceRefresh: true }),
        fetchCvSamples({ forceRefresh: true }),
      ]);
      setOverrides(ov);
      setSettings(cfg);
      setSamples(smp);
    } catch (err) {
      showToast('error', formatAdminCvWriteError(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Warn before closing tab if there are unsaved changes
  useEffect(() => {
    if (!hasUnsaved || typeof window === 'undefined') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsaved]);

  const requestSwitchSubTab = (next: ResumeAdminSubTab) => {
    if (next === subTab) return;
    if (hasUnsaved) {
      setPendingSubTab(next);
      return;
    }
    setSubTab(next);
  };

  const handleReload = useCallback(async () => {
    await loadAll();
    onDataChanged();
  }, [loadAll, onDataChanged]);

  return (
    <div className="space-y-5">
      {/* Sub-tab bar + Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Resume admin sections"
          className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F2F7FD] border border-primary-line overflow-x-auto"
        >
          {(
            [
              { id: 'templates', label: 'Templates', icon: LayoutTemplate },
              { id: 'gallery-text', label: 'Gallery text', icon: Type },
              { id: 'samples', label: 'Samples', icon: FileText },
              { id: 'settings', label: 'Fonts & colours & matching', icon: Palette },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              onClick={() => requestSwitchSubTab(id)}
              className={`inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                subTab === id
                  ? 'bg-[#1E4E8C] text-white shadow-xs'
                  : 'text-[#1E4E8C] hover:bg-white/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadAll()}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint border border-[#D4E6FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Loading...' : 'Reload CV data'}</span>
        </button>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
            )}
            <span>{toast.msg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-tab content */}
      {subTab === 'templates' && (
        <ResumeTemplatesSubTab
          user={user}
          overrides={overrides}
          onReload={handleReload}
          onToast={showToast}
          onDirtyChange={setHasUnsaved}
        />
      )}

      {subTab === 'gallery-text' && (
        <ResumeGalleryTextSubTab
          user={user}
          settings={settings}
          onSavedSettings={(updated) => {
            setSettings(updated);
            onDataChanged();
          }}
          onToast={showToast}
          onDirtyChange={setHasUnsaved}
        />
      )}

      {subTab === 'samples' && (
        <ResumeSamplesSubTab
          user={user}
          samples={samples}
          onReload={handleReload}
          onToast={showToast}
          onDirtyChange={setHasUnsaved}
        />
      )}

      {subTab === 'settings' && (
        <ResumeSettingsSubTab
          user={user}
          settings={settings}
          onSavedSettings={(updated) => {
            setSettings(updated);
            onDataChanged();
          }}
          onToast={showToast}
          onDirtyChange={setHasUnsaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingSubTab)}
        title="Discard unsaved changes?"
        message="You have unsaved edits in this section. Switching tabs will discard them."
        confirmLabel="Discard and switch"
        cancelLabel="Stay here"
        onCancel={() => setPendingSubTab(null)}
        onConfirm={() => {
          if (pendingSubTab) {
            setHasUnsaved(false);
            setSubTab(pendingSubTab);
            setPendingSubTab(null);
          }
        }}
      />
    </div>
  );
}
