import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  FileUp,
  Image as ImageIcon,
  ImageOff,
  LayoutTemplate,
  Loader2,
  Lock,
  Maximize2,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CvDocumentData,
  CvFontSize,
  CvLineSpacing,
  CvTemplateId,
} from '../types/cv';
import { CV_COLOR_PALETTE_16, normalizeHex } from '../lib/cvColor';
import {
  CV_TEMPLATES,
  getCvTemplateDef,
  isKnownCvTemplateId,
  resolveCvAccentHex,
} from '../lib/cvTemplates';
import { createEmptyCvData, createSampleCvData } from '../lib/cvGuide';
import { CV_SECTOR_SAMPLES, buildSamplePreviewCv, isCvEditorEmpty } from '../lib/cvSamples';
import {
  A4_HEIGHT_PX,
  A4_MARGIN_PX,
  A4_WIDTH_PX,
  EXPORT_RENDER_WIDTH_PX,
  computePageSlices,
} from '../lib/cvPagination';
import { Link } from '../lib/router';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../lib/i18n';
import { trackResumeDownload } from '../lib/analytics';
import { CvFormEditor } from '../components/cv/CvFormEditor';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { AdSlot } from '../components/AdSlot';
import { CV_STORAGE_KEY, hydrateSavedCv } from './ResumePrintPage';

function parseEditorQuery(search: string): {
  template?: CvTemplateId;
  photo?: boolean;
  sample?: string;
  color?: string;
} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawTpl = params.get('template');
  const rawPhoto = params.get('photo');
  const rawSample = params.get('sample');
  const rawColor = params.get('color');
  return {
    template: isKnownCvTemplateId(rawTpl) ? rawTpl : undefined,
    photo: rawPhoto === '1' ? true : rawPhoto === '0' ? false : undefined,
    sample: rawSample ? rawSample.trim() : undefined,
    color: normalizeHex(rawColor) ?? undefined,
  };
}

function TemplateMiniThumb({ template }: { template: CvTemplateId }) {
  const def = getCvTemplateDef(template);
  const accent = def.defaultAccent;
  if (def.layout === 'sidebar-left' || def.layout === 'sidebar-right') {
    const isRight = def.layout === 'sidebar-right';
    return (
      <div
        className={`w-full aspect-[3/4] rounded-md border border-[#D3E4F6] bg-white overflow-hidden flex ${
          isRight ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        <div className="w-[34%] h-full p-1 space-y-1" style={{ backgroundColor: accent }}>
          <div className="w-2.5 h-2.5 rounded-full bg-white/80 mx-auto" />
          <div className="h-1 w-full rounded bg-white/60" />
          <div className="h-1 w-4/5 rounded bg-white/40" />
        </div>
        <div className="flex-1 p-1.5 space-y-1">
          <div className="h-1.5 w-8 rounded" style={{ backgroundColor: accent }} />
          <div className="h-1 w-full rounded bg-[#E2ECF7]" />
          <div className="h-1 w-4/5 rounded bg-[#E2ECF7]" />
          <div className="h-1 w-full rounded bg-[#E2ECF7]" />
        </div>
      </div>
    );
  }
  if (def.layout === 'header-band') {
    return (
      <div className="w-full aspect-[3/4] rounded-md border border-[#D3E4F6] bg-white overflow-hidden flex flex-col">
        <div
          className={`h-4 flex items-center px-1.5 gap-1 ${
            def.style.headerStyle === 'rounded' ? 'rounded-b-lg' : ''
          }`}
          style={{ backgroundColor: accent }}
        >
          <span className="h-1.5 w-8 rounded bg-white/90" />
        </div>
        <div className="p-1.5 space-y-1 flex-1">
          <div className="h-1 w-10 rounded bg-[#CBD5E1]" />
          <div className="h-1 w-full rounded bg-[#E2ECF7]" />
          <div className="h-1 w-4/5 rounded bg-[#E2ECF7]" />
        </div>
      </div>
    );
  }
  if (def.layout === 'gov-table') {
    return (
      <div className="w-full aspect-[3/4] rounded-md border border-[#D3E4F6] bg-white overflow-hidden p-1.5 flex flex-col gap-1">
        <div className="h-2 w-10 mx-auto rounded bg-[#1F2A37]" />
        <div className="border border-[#CBD5E1] rounded-xs p-1 space-y-1 flex-1">
          <div className="h-1 w-full bg-[#CBD5E1]" />
          <div className="h-1 w-full bg-[#E2ECF7]" />
          <div className="h-1 w-3/4 bg-[#E2ECF7]" />
        </div>
      </div>
    );
  }
  return (
    <div className="w-full aspect-[3/4] rounded-md border border-[#D3E4F6] bg-white overflow-hidden p-1.5 flex flex-col gap-1">
      <div className="h-2 w-10 rounded" style={{ backgroundColor: accent }} />
      <div className="h-px w-full bg-[#D3E4F6]" />
      <div className="h-1 w-full rounded bg-[#E2ECF7]" />
      <div className="h-1 w-5/6 rounded bg-[#E2ECF7]" />
      <div className="h-1 w-8 rounded bg-[#CBD5E1] mt-1" />
      <div className="h-1 w-full rounded bg-[#E2ECF7]" />
    </div>
  );
}

export function ResumeEditorPage() {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder;
  const ed = copy.workspace;
  const common = SITE_COPY[lang].common;

  const [cv, setCv] = useState<CvDocumentData>(() => createEmptyCvData());
  const [hydrated, setHydrated] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [copiedText, setCopiedText] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [savedLabel, setSavedLabel] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [docxBusy, setDocxBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  const [popupBlocked, setPopupBlocked] = useState(false);

  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [templatePopoverOpen, setTemplatePopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState('#1E4E8C');
  const [hexInvalid, setHexInvalid] = useState(false);

  const [slices, setSlices] = useState<Array<[number, number]>>([[0, 900]]);
  const [fitMode, setFitMode] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);
  const [fitScale, setFitScale] = useState(0.65);

  const measureHostRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLDivElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const templatePopoverRef = useRef<HTMLDivElement | null>(null);
  const colorPopoverRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lastSavedJsonRef = useRef<string>('');

  const templateOptions: {
    id: CvTemplateId;
    label: string;
    desc: string;
    badge?: string;
  }[] = useMemo(
    () =>
      CV_TEMPLATES.map((t) => {
        if (t.id === 'loksewa') {
          return {
            id: t.id,
            label: copy.templates.loksewa.shortLabel,
            desc: copy.templates.loksewa.desc,
            badge: copy.templates.loksewa.badge,
          };
        }
        return {
          id: t.id,
          label: copy.templates[t.id].label,
          desc: copy.templates[t.id].desc,
        };
      }),
    [copy]
  );

  // Hydrate saved draft + query parameters on mount (SSR-safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const query = parseEditorQuery(window.location.search);
    let saved: CvDocumentData | null = null;
    try {
      const raw = window.localStorage.getItem(CV_STORAGE_KEY);
      if (raw) saved = hydrateSavedCv(raw);
    } catch {
      // Ignore storage access errors
    }

    const hasNonEmptySaved = Boolean(saved && !isCvEditorEmpty(saved));
    let initialCv: CvDocumentData;

    if (hasNonEmptySaved && saved) {
      initialCv = {
        ...saved,
        template: query.template ?? saved.template,
        accentHex: query.color ?? saved.accentHex,
        personal: {
          ...saved.personal,
          showPhoto: query.photo !== undefined ? query.photo : saved.personal.showPhoto,
        },
      };
    } else if (query.sample) {
      const matchedSample = CV_SECTOR_SAMPLES.find((s) => s.id === query.sample);
      if (matchedSample) {
        const targetTpl = query.template ?? matchedSample.recommendedTemplate;
        const targetPhoto = query.photo ?? (targetTpl === 'modern-photo');
        const built = buildSamplePreviewCv(matchedSample, lang, targetTpl, targetPhoto, true);
        initialCv = {
          ...built,
          accentHex: query.color ?? built.accentHex,
          lineSpacing: saved?.lineSpacing || 'normal',
          title: saved?.title || '',
        };
      } else {
        const base = saved || createEmptyCvData();
        initialCv = {
          ...base,
          template: query.template ?? base.template,
          accentHex: query.color ?? base.accentHex,
          personal: {
            ...base.personal,
            showPhoto: query.photo !== undefined ? query.photo : base.personal.showPhoto,
          },
        };
      }
    } else {
      const base = saved || createEmptyCvData();
      initialCv = {
        ...base,
        template: query.template ?? base.template,
        accentHex: query.color ?? base.accentHex,
        personal: {
          ...base.personal,
          showPhoto: query.photo !== undefined ? query.photo : base.personal.showPhoto,
        },
      };
    }

    const serialized = JSON.stringify(initialCv);
    lastSavedJsonRef.current = serialized;
    try {
      if (hasNonEmptySaved || query.sample || query.color) {
        window.localStorage.setItem(CV_STORAGE_KEY, serialized);
        setSavedLabel(true);
      }
    } catch {
      // Ignore storage quota errors
    }

    setCv(initialCv);
    setHexDraft(resolveCvAccentHex(initialCv));
    setHasUnsavedChanges(false);
    setHydrated(true);
  }, []); // Run once on mount; language toggles keep current draft

  // Sync hex input when template or accent changes
  const activeAccentHex = resolveCvAccentHex(cv);
  useEffect(() => {
    setHexDraft(activeAccentHex);
    setHexInvalid(false);
  }, [activeAccentHex]);

  // Debounced auto-save draft locally in the browser
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const serialized = JSON.stringify(cv);
    if (serialized === lastSavedJsonRef.current) return;

    setHasUnsavedChanges(true);
    setSavedLabel(false);

    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(CV_STORAGE_KEY, serialized);
        lastSavedJsonRef.current = serialized;
        setHasUnsavedChanges(false);
        setSavedLabel(true);
      } catch {
        // Ignore quota errors
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [cv, hydrated]);

  // Warn before leaving only when there are unsaved changes pending debounce
  useEffect(() => {
    if (typeof window === 'undefined' || !hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(target)) {
        setDownloadMenuOpen(false);
      }
      if (templatePopoverRef.current && !templatePopoverRef.current.contains(target)) {
        setTemplatePopoverOpen(false);
      }
      if (colorPopoverRef.current && !colorPopoverRef.current.contains(target)) {
        setColorPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDownloadMenuOpen(false);
        setTemplatePopoverOpen(false);
        setColorPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Measure A4 page slices for stacked multi-page preview
  const measureSlices = useCallback(() => {
    const host = measureHostRef.current;
    if (!host) return;
    setSlices(computePageSlices(host));
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(measureSlices);
    const timer = window.setTimeout(measureSlices, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [cv, lang, mobileTab, measureSlices]);

  // Auto-scale A4 preview canvas to fit container width
  useEffect(() => {
    const el = previewCanvasRef.current;
    if (!el || typeof window === 'undefined') return;
    const updateFit = () => {
      const available = el.clientWidth - 24;
      if (available > 0) {
        setFitScale(Math.min(1, available / A4_WIDTH_PX));
      }
    };
    updateFit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobileTab]);

  const notify = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(''), 3000);
  };

  const persistSnapshotNow = () => {
    if (typeof window === 'undefined') return;
    try {
      const serialized = JSON.stringify(cv);
      window.localStorage.setItem(CV_STORAGE_KEY, serialized);
      lastSavedJsonRef.current = serialized;
      setHasUnsavedChanges(false);
      setSavedLabel(true);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setDownloadMenuOpen(false);
    setExportError('');
    setPopupBlocked(false);
    setPdfBusy(true);
    setPdfProgress(copy.generatingPdf);
    try {
      const { downloadCvPdf } = await import('../lib/cvExportPdf');
      await downloadCvPdf(cv, (stage) => setPdfProgress(stage));
      trackResumeDownload({ format: 'pdf', template: cv.template });
      notify(copy.statusPdfDownloaded);
    } catch (err) {
      setExportError(
        err instanceof Error ? `${copy.pdfErrorFallback} (${err.message})` : copy.pdfErrorFallback
      );
    } finally {
      setPdfBusy(false);
      setPdfProgress('');
    }
  };

  const handleDownloadDocx = async () => {
    if (docxBusy) return;
    setDownloadMenuOpen(false);
    setExportError('');
    setPopupBlocked(false);
    setDocxBusy(true);
    try {
      const { downloadCvDocx } = await import('../lib/cvExportDocx');
      await downloadCvDocx(cv);
      trackResumeDownload({ format: 'docx', template: cv.template });
      notify(copy.statusDocxDownloaded);
    } catch (err) {
      setExportError(
        err instanceof Error ? `${copy.docxErrorFallback} (${err.message})` : copy.docxErrorFallback
      );
    } finally {
      setDocxBusy(false);
    }
  };

  const handlePrintSavePdf = async () => {
    setDownloadMenuOpen(false);
    setExportError('');
    setPopupBlocked(false);
    persistSnapshotNow();
    const { openDedicatedPrintTab } = await import('../lib/cvPrint');
    const res = openDedicatedPrintTab();
    if (!res.opened) {
      setPopupBlocked(true);
    } else {
      trackResumeDownload({ format: 'print', template: cv.template });
    }
  };

  const handlePrintDirectIframe = async () => {
    setDownloadMenuOpen(false);
    setExportError('');
    persistSnapshotNow();
    try {
      const { printViaHiddenIframe } = await import('../lib/cvPrint');
      await printViaHiddenIframe();
      trackResumeDownload({ format: 'print', template: cv.template });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : copy.printErrorFallback);
    }
  };

  const handlePrintCv = async () => {
    setDownloadMenuOpen(false);
    setExportError('');
    setPopupBlocked(false);
    persistSnapshotNow();
    const isInsideIframe = typeof window !== 'undefined' && window.self !== window.top;
    if (isInsideIframe) {
      const { openDedicatedPrintTab } = await import('../lib/cvPrint');
      const res = openDedicatedPrintTab();
      if (!res.opened) setPopupBlocked(true);
      else trackResumeDownload({ format: 'print', template: cv.template });
      return;
    }
    await handlePrintDirectIframe();
  };

  const handleCopyText = async () => {
    setDownloadMenuOpen(false);
    try {
      const { copyCvPlainText } = await import('../lib/cvPrint');
      const ok = await copyCvPlainText(cv);
      if (ok) {
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2200);
      }
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleExportDraftJson = () => {
    setDownloadMenuOpen(false);
    if (typeof window === 'undefined') return;
    const blob = new Blob([JSON.stringify(cv, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (cv.title || cv.personal.fullName || 'jobsghar-cv')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    a.href = url;
    a.download = `${safeTitle || 'jobsghar-cv'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(ed.statusDraftExported);
  };

  const handleImportDraftJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const loaded = hydrateSavedCv(raw);
      if (!loaded) {
        setExportError(ed.importError);
        return;
      }
      setExportError('');
      setCv(loaded);
      notify(ed.statusDraftImported);
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setCv((prev) => ({
      ...createSampleCvData(),
      template: prev.template,
      accentColor: prev.accentColor,
      fontSize: prev.fontSize,
      lineSpacing: prev.lineSpacing || 'normal',
      title: prev.title,
    }));
    notify(copy.statusSampleLoaded);
  };

  const handleStartFresh = () => {
    setCv((prev) => ({
      ...createEmptyCvData(),
      template: prev.template,
      accentColor: prev.accentColor,
      fontSize: prev.fontSize,
      lineSpacing: prev.lineSpacing || 'normal',
    }));
    notify(copy.statusFreshStarted);
  };

  const handleConfirmClearAll = () => {
    setCv(createEmptyCvData());
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CV_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    setClearConfirmOpen(false);
    notify(copy.statusClearedAll);
  };

  const activeScale = fitMode ? fitScale : zoomPct / 100;
  const activeDisplayPct = Math.round(activeScale * 100);
  const currentTplMeta =
    templateOptions.find((t) => t.id === cv.template) || templateOptions[0];
  const lineSpacing: CvLineSpacing = cv.lineSpacing || 'normal';

  return (
    <div className="bg-[#F8FBFF] min-h-screen print:bg-white print:min-h-0">
      {/* Slim Editor Top Bar */}
      <div className="bg-white border-b border-[#E2ECF7] sticky top-16 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back to Templates + Privacy Badge */}
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/resume-builder"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#1E4E8C] hover:bg-[#EAF3FC] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{ed.allTemplates}</span>
            </Link>

            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-[#5B6B7E] bg-[#F8FBFF] border border-[#E2ECF7] rounded-lg px-2.5 py-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{copy.privacyBadge}</span>
            </span>
          </div>

          {/* Centre: Editable Resume Title */}
          <div className="flex-1 min-w-[160px] max-w-xs mx-auto">
            <input
              type="text"
              value={cv.title ?? ''}
              onChange={(e) => setCv((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={ed.defaultResumeTitle}
              aria-label={ed.resumeTitleAria}
              maxLength={80}
              className="w-full min-h-[44px] px-3 py-1.5 rounded-xl border border-transparent hover:border-[#D3E4F6] focus:border-[#2F73BF] focus:bg-white bg-[#F8FBFF] text-center font-heading text-sm font-semibold text-[#1F2A37] focus:outline-none transition-colors"
            />
          </div>

          {/* Right: Saved Status + Download Split Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            {(hasUnsavedChanges || savedLabel) && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[#5B6B7E]">
                {hasUnsavedChanges ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F73BF]" aria-hidden="true" />
                    <span>{ed.savingNow}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>{ed.savedJustNow}</span>
                  </>
                )}
              </span>
            )}

            <div className="relative flex items-center" ref={downloadMenuRef}>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-l-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] disabled:opacity-75 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                {pdfBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{pdfBusy ? pdfProgress || copy.generatingPdf : ed.downloadMenuBtn}</span>
              </button>
              <button
                type="button"
                aria-label={copy.exportHint}
                aria-expanded={downloadMenuOpen}
                onClick={() => setDownloadMenuOpen((v) => !v)}
                className="inline-flex items-center justify-center min-h-[44px] px-2.5 py-2 rounded-r-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white border-l border-white/20 cursor-pointer transition-colors"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white border border-[#DCE8F6] shadow-[0_12px_32px_rgba(30,78,140,0.16)] p-2 z-50 space-y-1">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={pdfBusy}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#2F73BF]" />
                    <span>{copy.downloadPdf}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadDocx}
                    disabled={docxBusy}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#2F73BF] shrink-0" />
                    <span className="min-w-0">
                      <span className="block">{docxBusy ? copy.creatingWord : copy.downloadDocx}</span>
                      {getCvTemplateDef(cv.template).docxMode === 'simplified' && (
                        <span className="block text-[11px] font-normal text-[#5B6B7E]">
                          {copy.docxSimplifiedNote}
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintSavePdf}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[#2F73BF]" />
                    <span>{copy.printSavePdfSharpest}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintCv}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[#5B6B7E]" />
                    <span>{copy.printCv}</span>
                  </button>
                  <div className="border-t border-[#EEF4FB] my-1" />
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    {copiedText ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#5B6B7E]" />
                    )}
                    <span>{copiedText ? copy.copiedText : copy.copyCvText}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportDraftJson}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-[#5B6B7E]" />
                    <span>{ed.exportDraftBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      importInputRef.current?.click();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] cursor-pointer"
                  >
                    <FileUp className="w-4 h-4 text-[#5B6B7E]" />
                    <span>{ed.importDraftBtn}</span>
                  </button>
                </div>
              )}
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportDraftJson}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Mobile / Tablet Segmented Switch */}
        <div className="lg:hidden border-t border-[#EEF4FB] bg-[#F8FBFF] px-4 py-2">
          <div
            role="tablist"
            aria-label={copy.viewSwitchAria}
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white border border-[#DCE8F6]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'edit'}
              onClick={() => setMobileTab('edit')}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
                mobileTab === 'edit' ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C]'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>{copy.tabEdit}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'preview'}
              onClick={() => setMobileTab('preview')}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
                mobileTab === 'preview' ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C]'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>{copy.tabPreview}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4 print:max-w-none print:p-0 print:m-0">
        {/* Status / Export Feedback */}
        {statusNote && (
          <p
            role="status"
            className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 print:hidden"
          >
            {statusNote}
          </p>
        )}
        {exportError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2 print:hidden"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{exportError}</span>
          </div>
        )}
        {popupBlocked && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-2 print:hidden">
            <p className="font-semibold">{copy.popupBlockedTitle}</p>
            <p>{copy.popupBlockedBody}</p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <a
                href="/resume-builder/print?autoprint=1"
                target="_blank"
                rel="noopener noreferrer"
                onClick={persistSnapshotNow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E4E8C] text-white font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{copy.openPrintViewNewTab}</span>
              </a>
              <button
                type="button"
                onClick={handlePrintDirectIframe}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{copy.printInThisTab}</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:block">
          {/* LEFT: Form Column (~45%) */}
          <div
            className={`lg:col-span-5 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto lg:pr-1 space-y-4 print:hidden ${
              mobileTab === 'edit' ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Draft Utility Row */}
            <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border border-[#E2ECF7] p-3">
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.loadSampleBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleStartFresh}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.startFreshBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setClearConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-semibold cursor-pointer transition-colors ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.clearAllBtn}</span>
              </button>
            </div>

            <CvFormEditor cv={cv} onChange={setCv} hydrated={hydrated} />
            <AdSlot placement="resume_sidebar" className="hidden lg:block mt-4" />
          </div>

          {/* RIGHT: Sticky Design Toolbar + Scaled A4 Preview (~55%) */}
          <div
            className={`lg:col-span-7 lg:sticky lg:top-36 space-y-3 print:static print:w-full print:m-0 ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:block print:block'
            }`}
          >
            {/* Design Toolbar */}
            <div className="bg-white rounded-2xl border border-[#DCE8F6] p-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Template Picker Popover */}
                <div className="relative" ref={templatePopoverRef}>
                  <button
                    type="button"
                    onClick={() => setTemplatePopoverOpen((v) => !v)}
                    aria-expanded={templatePopoverOpen}
                    className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#EAF3FC] border border-[#D3E4F6] hover:border-[#2F73BF] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <LayoutTemplate className="w-4 h-4 text-[#2F73BF]" aria-hidden="true" />
                    <span>
                      {ed.designTemplateBtn}: {currentTplMeta.label}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {templatePopoverOpen && (
                    <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 max-h-[70vh] overflow-y-auto rounded-2xl bg-white border border-[#DCE8F6] shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3 z-50">
                      <div className="grid grid-cols-3 gap-2">
                        {templateOptions.map((tpl) => {
                          const active = cv.template === tpl.id;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => {
                                setCv((prev) => ({ ...prev, template: tpl.id }));
                                setTemplatePopoverOpen(false);
                              }}
                              className={`p-1.5 rounded-xl border text-left cursor-pointer transition-all ${
                                active
                                  ? 'border-[#2F73BF] bg-[#EAF3FC] ring-2 ring-[#2F73BF]/50'
                                  : 'border-[#E2ECF7] hover:border-[#4A90D9] bg-white'
                              }`}
                            >
                              <TemplateMiniThumb template={tpl.id} />
                              <p className="mt-1.5 text-[11px] font-semibold text-[#1F2A37] truncate">
                                {tpl.label}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Full Colour Popover (hidden when template supportsColor is false, e.g. Loksewa) */}
                {getCvTemplateDef(cv.template).supportsColor && (
                  <div className="relative" ref={colorPopoverRef}>
                    <button
                      type="button"
                      onClick={() => setColorPopoverOpen((v) => !v)}
                      aria-expanded={colorPopoverOpen}
                      aria-label={copy.accentAria}
                      className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#2F73BF] text-xs font-semibold text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-colors"
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: activeAccentHex }}
                        aria-hidden="true"
                      />
                      <span>{ed.colorBtn}</span>
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    {colorPopoverOpen && (
                      <div className="absolute left-0 top-full mt-2 w-72 rounded-2xl bg-white border border-[#DCE8F6] shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3.5 z-50 space-y-3.5">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E] mb-2">
                            {ed.colorPaletteLabel}
                          </p>
                          <div
                            className="grid grid-cols-8 gap-1"
                            role="radiogroup"
                            aria-label={copy.accentAria}
                          >
                            {CV_COLOR_PALETTE_16.map((opt) => {
                              const selected =
                                activeAccentHex.toUpperCase() === opt.hex.toUpperCase();
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  aria-label={opt.label}
                                  title={opt.label}
                                  onClick={() => {
                                    setCv((prev) => ({ ...prev, accentHex: opt.hex }));
                                  }}
                                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer"
                                >
                                  <span
                                    className={`w-6 h-6 rounded-full border border-black/10 transition-transform ${
                                      selected
                                        ? 'ring-2 ring-offset-2 ring-[#2F73BF] scale-110'
                                        : 'hover:scale-105'
                                    }`}
                                    style={{ backgroundColor: opt.hex }}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[#EEF4FB] space-y-2">
                          <label
                            htmlFor="cv-custom-color-picker"
                            className="block text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E]"
                          >
                            {ed.customColorLabel}
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              id="cv-custom-color-picker"
                              type="color"
                              value={activeAccentHex}
                              aria-label={ed.customColorLabel}
                              onChange={(e) => {
                                const next = normalizeHex(e.target.value);
                                if (next) {
                                  setCv((prev) => ({ ...prev, accentHex: next }));
                                }
                              }}
                              className="w-11 h-11 p-1 rounded-xl border border-[#DCE8F6] bg-white cursor-pointer shrink-0"
                            />
                            <input
                              type="text"
                              value={hexDraft}
                              aria-label={ed.hexInputLabel}
                              placeholder="#2F73BF"
                              maxLength={7}
                              onChange={(e) => {
                                const raw = e.target.value;
                                setHexDraft(raw);
                                const valid = normalizeHex(raw);
                                if (valid) {
                                  setHexInvalid(false);
                                  setCv((prev) => ({ ...prev, accentHex: valid }));
                                } else {
                                  setHexInvalid(true);
                                }
                              }}
                              className={`flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-xs font-mono uppercase focus:outline-none ${
                                hexInvalid
                                  ? 'border-rose-400 bg-rose-50 text-rose-900'
                                  : 'border-[#DCE8F6] bg-[#F8FBFF] text-[#1F2A37] focus:border-[#2F73BF] focus:bg-white'
                              }`}
                            />
                          </div>
                          {hexInvalid && (
                            <p className="text-[11px] text-rose-700">{ed.hexInvalidHint}</p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-[#EEF4FB]">
                          <button
                            type="button"
                            onClick={() => {
                              setCv((prev) => ({
                                ...prev,
                                accentHex: undefined,
                                accentColor: 'deep-blue',
                              }));
                              setColorPopoverOpen(false);
                            }}
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F8FBFF] hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-colors"
                          >
                            {ed.resetColorBtn}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Font Size */}
                <div className="inline-flex p-0.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6]">
                  {(['small', 'normal'] as CvFontSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setCv((prev) => ({ ...prev, fontSize: size }))}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors ${
                        cv.fontSize === size
                          ? 'bg-white text-[#1E4E8C] shadow-xs'
                          : 'text-[#5B6B7E] hover:text-[#1F2A37]'
                      }`}
                    >
                      {size === 'small' ? copy.fontSmall : copy.fontNormal}
                    </button>
                  ))}
                </div>

                {/* Line Spacing */}
                <div className="inline-flex p-0.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6]">
                  {(['compact', 'normal', 'relaxed'] as CvLineSpacing[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setCv((prev) => ({ ...prev, lineSpacing: sp }))}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors ${
                        lineSpacing === sp
                          ? 'bg-white text-[#1E4E8C] shadow-xs'
                          : 'text-[#5B6B7E] hover:text-[#1F2A37]'
                      }`}
                    >
                      {sp === 'compact'
                        ? ed.spacingCompact
                        : sp === 'relaxed'
                          ? ed.spacingRelaxed
                          : ed.spacingNormal}
                    </button>
                  ))}
                </div>

                {/* Photo Toggle */}
                <button
                  type="button"
                  onClick={() =>
                    setCv((prev) => ({
                      ...prev,
                      personal: { ...prev.personal, showPhoto: !prev.personal.showPhoto },
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors ${
                    cv.personal.showPhoto
                      ? 'bg-[#EAF3FC] border-[#2F73BF]/40 text-[#1E4E8C]'
                      : 'bg-white border-[#DCE8F6] text-[#5B6B7E]'
                  }`}
                >
                  {cv.personal.showPhoto ? (
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ImageOff className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{cv.personal.showPhoto ? ed.photoShow : ed.photoHide}</span>
                </button>
              </div>
            </div>

            {/* Soft #EAF3FC Preview Canvas with Zoom & Stacked A4 Pages */}
            <div
              ref={previewCanvasRef}
              className="rounded-2xl border border-[#D3E4F6] bg-[#EAF3FC] p-3 sm:p-5 space-y-4 print:border-0 print:bg-white print:p-0"
            >
              {/* Zoom Bar */}
              <div className="flex items-center justify-between gap-2 print:hidden">
                <span className="text-xs font-semibold text-[#1E4E8C] tabular-nums">
                  {ed.pageOfTotal(
                    formatStatNumber(1, lang),
                    formatStatNumber(slices.length, lang)
                  )}
                </span>

                <div className="inline-flex items-center gap-1 bg-white/90 border border-[#D3E4F6] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode(false);
                      setZoomPct((z) => Math.max(45, z - 10));
                    }}
                    aria-label={ed.zoomOutAria}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#EAF3FC] text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="px-2 text-xs font-semibold text-[#1F2A37] tabular-nums min-w-[44px] text-center">
                    {activeDisplayPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode(false);
                      setZoomPct((z) => Math.min(130, z + 10));
                    }}
                    aria-label={ed.zoomInAria}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#EAF3FC] text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitMode(true)}
                    className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1 rounded-lg text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer ${
                      fitMode ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C] hover:bg-[#EAF3FC]'
                    }`}
                  >
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ed.zoomFit}</span>
                  </button>
                </div>
              </div>

              {/* Stacked A4 Pages */}
              <div className="overflow-x-auto lg:max-h-[calc(100vh-280px)] lg:overflow-y-auto print:overflow-visible">
                <div
                  key={cv.template}
                  className="cv-preview-fade flex flex-col items-center gap-5 pb-2 print:hidden"
                >
                  {slices.map(([sliceStart, sliceEnd], pageIdx) => {
                    const sliceHeight = Math.max(40, sliceEnd - sliceStart);
                    const scaledW = Math.round(A4_WIDTH_PX * activeScale);
                    const scaledH = Math.round(A4_HEIGHT_PX * activeScale);
                    return (
                      <div key={pageIdx} className="space-y-1.5 flex flex-col items-center">
                        <div
                          className="relative bg-white rounded-xl shadow-[0_12px_32px_rgba(30,78,140,0.14)] overflow-hidden"
                          style={{ width: scaledW, height: scaledH }}
                        >
                          <div
                            style={{
                              width: A4_WIDTH_PX,
                              height: A4_HEIGHT_PX,
                              transform: `scale(${activeScale})`,
                              transformOrigin: 'top left',
                              padding: `${A4_MARGIN_PX}px`,
                              boxSizing: 'border-box',
                              backgroundColor: '#FFFFFF',
                            }}
                          >
                            <div
                              style={{
                                width: EXPORT_RENDER_WIDTH_PX,
                                height: sliceHeight,
                                overflow: 'hidden',
                                position: 'relative',
                              }}
                            >
                              <div
                                style={{
                                  width: EXPORT_RENDER_WIDTH_PX,
                                  transform: `translateY(-${sliceStart}px)`,
                                }}
                              >
                                <CvPreviewSheet cv={cv} />
                              </div>
                            </div>
                          </div>
                        </div>
                        {slices.length > 1 && (
                          <span className="text-[11px] font-medium text-[#5B6B7E] tabular-nums">
                            {ed.pageOfTotal(
                              formatStatNumber(pageIdx + 1, lang),
                              formatStatNumber(slices.length, lang)
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Print-only full unclipped sheet */}
                <div className="hidden print:block">
                  <CvPreviewSheet cv={cv} />
                </div>
              </div>
            </div>

            <AdSlot placement="resume_ready" className="print:hidden" />
          </div>
        </div>
      </div>

      {/* Offscreen Measurement Host for A4 Page Slicing */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: 0,
          width: EXPORT_RENDER_WIDTH_PX,
          pointerEvents: 'none',
          opacity: 0,
        }}
      >
        <div ref={measureHostRef} style={{ width: EXPORT_RENDER_WIDTH_PX }}>
          <CvPreviewSheet cv={cv} />
        </div>
      </div>

      <ConfirmDialog
        open={clearConfirmOpen}
        title={copy.clearConfirmTitle}
        message={copy.clearConfirmMessage}
        confirmLabel={copy.clearConfirmBtn}
        cancelLabel={common.cancel}
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
      />
    </div>
  );
}
