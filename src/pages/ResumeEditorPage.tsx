import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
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
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CvDocumentData,
  CvFontFamilyId,
  CvLineSpacing,
  CvTemplateId,
} from '../types/cv';
import { CV_COLOR_PALETTE_16, normalizeHex } from '../lib/cvColor';
import {
  getCvTemplateDef,
  isKnownCvTemplateId,
  resolveCvAccentHex,
} from '../lib/cvTemplates';
import {
  resolveTemplateDisplayText,
  useEffectiveCvTemplates,
} from '../lib/cvTemplateStore';
import {
  CV_FONT_OPTIONS,
  CV_FONT_SIZE_MAX,
  CV_FONT_SIZE_MIN,
  CV_FONT_SIZE_QUICK_CHIPS,
  CV_FONT_SIZE_STEP,
  clampCvFontSizePt,
  ensureCvFontLoaded,
  getCvFontOption,
  loadAllPickerPreviewFonts,
  resolveCvFontFamilyId,
  resolveCvFontSizePt,
} from '../lib/cvFonts';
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
import { useCookieConsent } from '../lib/consent';
import type { Job } from '../types/portal';
import {
  extractCvSignals,
  extractJobSignals,
  matchJobsForCv,
  scoreMatch,
  setExtraSkillTerms,
  type RankedJobMatch,
} from '../lib/jobMatch';
import { CvFormEditor } from '../components/cv/CvFormEditor';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import {
  CvAllMatchingJobsModal,
  CvMatchingJobsCard,
  CvPostDownloadMatchModal,
} from '../components/cv/CvMatchingJobsPanel';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { AdSlot } from '../components/AdSlot';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';
import { CV_STORAGE_KEY, hydrateSavedCv } from './ResumePrintPage';

const ZOOM_SESSION_KEY = 'jobsghar_cv_zoom_v1';
type MobileDesignSheet = 'template' | 'color' | 'text' | 'photo' | null;

function parseEditorQuery(search: string): {
  template?: CvTemplateId;
  rawTemplate?: string;
  photo?: boolean;
  sample?: string;
  color?: string;
  job?: string;
} {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const rawTpl = params.get('template')?.trim() || undefined;
  const rawPhoto = params.get('photo');
  const rawSample = params.get('sample');
  const rawColor = params.get('color');
  const rawJob = params.get('job');
  return {
    template: isKnownCvTemplateId(rawTpl) ? rawTpl : undefined,
    rawTemplate: rawTpl,
    photo: rawPhoto === '1' ? true : rawPhoto === '0' ? false : undefined,
    sample: rawSample ? rawSample.trim() : undefined,
    color: normalizeHex(rawColor) ?? undefined,
    job: rawJob ? rawJob.trim() : undefined,
  };
}

function TemplateMiniThumb({ template }: { template: CvTemplateId }) {
  const def = getCvTemplateDef(template);
  const accent = def.defaultAccent;
  if (def.layout === 'sidebar-left' || def.layout === 'sidebar-right') {
    const isRight = def.layout === 'sidebar-right';
    return (
      <div
        className={`w-full aspect-[3/4] rounded-md border border-primary-line bg-surface overflow-hidden flex ${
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
      <div className="w-full aspect-[3/4] rounded-md border border-primary-line bg-surface overflow-hidden flex flex-col">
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
      <div className="w-full aspect-[3/4] rounded-md border border-primary-line bg-surface overflow-hidden p-1.5 flex flex-col gap-1">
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
    <div className="w-full aspect-[3/4] rounded-md border border-primary-line bg-surface overflow-hidden p-1.5 flex flex-col gap-1">
      <div className="h-2 w-10 rounded" style={{ backgroundColor: accent }} />
      <div className="h-px w-full bg-primary-soft" />
      <div className="h-1 w-full rounded bg-[#E2ECF7]" />
      <div className="h-1 w-5/6 rounded bg-[#E2ECF7]" />
      <div className="h-1 w-8 rounded bg-[#CBD5E1] mt-1" />
      <div className="h-1 w-full rounded bg-[#E2ECF7]" />
    </div>
  );
}

export function ResumeEditorPage({
  jobs = [],
  todayAd = '',
}: {
  jobs?: Job[];
  todayAd?: string;
} = {}) {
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

  const [matchedJobs, setMatchedJobs] = useState<RankedJobMatch[]>([]);
  const [isMatchReady, setIsMatchReady] = useState(false);
  const [allMatchesModalOpen, setAllMatchesModalOpen] = useState(false);
  const [postDownloadModalOpen, setPostDownloadModalOpen] = useState(false);
  const [targetJobSlug, setTargetJobSlug] = useState<string | null>(null);
  const [targetJobDismissed, setTargetJobDismissed] = useState(false);
  const [copiedTargetKeywords, setCopiedTargetKeywords] = useState(false);
  const downloadSeqRef = useRef(0);
  const lastShownDownloadSeqRef = useRef(0);

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [docxBusy, setDocxBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  const [popupBlocked, setPopupBlocked] = useState(false);

  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [templatePopoverOpen, setTemplatePopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [fontPopoverOpen, setFontPopoverOpen] = useState(false);
  const [sizePopoverOpen, setSizePopoverOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState('#1E4E8C');
  const [hexInvalid, setHexInvalid] = useState(false);

  const { consent, hydrated: consentHydrated } = useCookieConsent();
  const isCookieBannerVisible = consentHydrated && consent === 'unset';

  const [slices, setSlices] = useState<Array<[number, number]>>([[0, 900]]);
  const [fitMode, setFitMode] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);
  const [zoomLoaded, setZoomLoaded] = useState(false);
  const [fitScale, setFitScale] = useState(0.65);
  const [sheetFitScale, setSheetFitScale] = useState(0.46);
  const [currentPage, setCurrentPage] = useState(1);
  const [sheetCurrentPage, setSheetCurrentPage] = useState(1);
  const [fontSizePageHint, setFontSizePageHint] = useState(false);

  const [previewSheetOpen, setPreviewSheetOpen] = useState(false);
  const [activeBottomSheet, setActiveBottomSheet] = useState<MobileDesignSheet>(null);
  const [sheetDownloadMenuOpen, setSheetDownloadMenuOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const measureHostRef = useRef<HTMLDivElement | null>(null);
  const previewCanvasRef = useRef<HTMLDivElement | null>(null);
  const sheetCanvasRef = useRef<HTMLDivElement | null>(null);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const sheetDownloadMenuRef = useRef<HTMLDivElement | null>(null);
  const templatePopoverRef = useRef<HTMLDivElement | null>(null);
  const colorPopoverRef = useRef<HTMLDivElement | null>(null);
  const fontPopoverRef = useRef<HTMLDivElement | null>(null);
  const sizePopoverRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lastSavedJsonRef = useRef<string>('');
  const savedScrollYRef = useRef<number>(0);
  const savedFocusElRef = useRef<HTMLElement | null>(null);
  const fontSizeBaselinePagesRef = useRef<number | null>(null);

  const rawQueryTemplateRef = useRef<string | undefined>(undefined);
  const rawSavedTemplateRef = useRef<string | undefined>(undefined);
  const reconciledTemplatesRef = useRef(false);

  const {
    templates: effectiveTemplates,
    settings: cvSettings,
    loading: templatesLoading,
  } = useEffectiveCvTemplates();

  const matchingEnabled = cvSettings?.matchingEnabled ?? true;
  const matchingTopN = cvSettings?.matchingTopN ?? 5;

  useEffect(() => {
    setExtraSkillTerms(cvSettings?.extraSkillTerms ?? []);
  }, [cvSettings?.extraSkillTerms]);

  const availableFontOptions = useMemo(() => {
    const disabled = new Set(cvSettings?.disabledFontIds ?? []);
    return CV_FONT_OPTIONS.filter(
      (opt) => opt.id === 'template-default' || !disabled.has(opt.id)
    );
  }, [cvSettings]);

  const colorPaletteOptions = useMemo(() => {
    const extras = (cvSettings?.extraPaletteColors ?? [])
      .map((hex) => normalizeHex(hex))
      .filter((hex): hex is string => Boolean(hex))
      .filter(
        (hex) => !CV_COLOR_PALETTE_16.some((p) => p.hex.toUpperCase() === hex.toUpperCase())
      )
      .map((hex, i) => ({
        id: `custom-${i + 1}`,
        label: hex,
        hex,
      }));
    return [...CV_COLOR_PALETTE_16, ...extras];
  }, [cvSettings]);

  const templateOptions: {
    id: CvTemplateId;
    label: string;
    desc: string;
    badge?: string;
  }[] = useMemo(
    () =>
      effectiveTemplates.map((t) => {
        const display = resolveTemplateDisplayText(t, lang, copy.templates);
        return {
          id: t.id,
          label: display.label,
          desc: display.desc,
          badge: display.badge,
        };
      }),
    [effectiveTemplates, lang, copy]
  );

  // Hydrate saved draft + query parameters on mount (SSR-safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const query = parseEditorQuery(window.location.search);
    rawQueryTemplateRef.current = query.rawTemplate;
    if (query.job) {
      setTargetJobSlug(query.job);
      setTargetJobDismissed(false);
    }
    let saved: CvDocumentData | null = null;
    try {
      const raw = window.localStorage.getItem(CV_STORAGE_KEY);
      if (raw) {
        try {
          const parsedRaw = JSON.parse(raw) as { template?: unknown } | null;
          if (parsedRaw && typeof parsedRaw.template === 'string') {
            rawSavedTemplateRef.current = parsedRaw.template;
          }
        } catch {
          // Ignore malformed JSON here; hydrateSavedCv handles it below
        }
        saved = hydrateSavedCv(raw);
      }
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

  // Reconcile custom or disabled template IDs once Firestore overrides finish loading
  useEffect(() => {
    if (!hydrated || templatesLoading) return;
    const validIds = new Set(effectiveTemplates.map((t) => t.id));
    setCv((prev) => {
      if (!reconciledTemplatesRef.current) {
        reconciledTemplatesRef.current = true;
        const reqQuery = rawQueryTemplateRef.current;
        if (reqQuery) {
          const resolved = validIds.has(reqQuery) ? reqQuery : 'classic';
          if (prev.template !== resolved) {
            return { ...prev, template: resolved };
          }
        }
        const reqSaved = rawSavedTemplateRef.current;
        if (!reqQuery && reqSaved && validIds.has(reqSaved) && prev.template !== reqSaved) {
          return { ...prev, template: reqSaved };
        }
      }
      if (!validIds.has(prev.template)) {
        return { ...prev, template: 'classic' };
      }
      return prev;
    });
  }, [hydrated, templatesLoading, effectiveTemplates]);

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

  // Restore zoom preference for this session (SSR-safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(ZOOM_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { fitMode?: unknown; zoomPct?: unknown };
        if (typeof parsed.fitMode === 'boolean') setFitMode(parsed.fitMode);
        if (typeof parsed.zoomPct === 'number' && parsed.zoomPct >= 45 && parsed.zoomPct <= 150) {
          setZoomPct(parsed.zoomPct);
        }
      }
    } catch {
      // Ignore sessionStorage errors
    }
    setZoomLoaded(true);
  }, []);

  useEffect(() => {
    if (!zoomLoaded || typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(ZOOM_SESSION_KEY, JSON.stringify({ fitMode, zoomPct }));
    } catch {
      // Ignore sessionStorage errors
    }
  }, [fitMode, zoomPct, zoomLoaded]);

  // Detect virtual keyboard on mobile so the floating Preview button stays out of the way
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const onResize = () => {
      const diff = window.innerHeight - vv.height;
      setKeyboardOpen(diff > 140);
    };
    onResize();
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  // Track the last focused form field so closing the preview sheet restores exact focus
  useEffect(() => {
    if (typeof document === 'undefined' || previewSheetOpen) return;
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        savedFocusElRef.current = target;
      }
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [previewSheetOpen]);

  const openPreviewSheet = useCallback(() => {
    if (typeof window !== 'undefined') {
      savedScrollYRef.current = window.scrollY;
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement
      ) {
        savedFocusElRef.current = active;
      }
    }
    setSheetCurrentPage(1);
    setPreviewSheetOpen(true);
  }, []);

  const closePreviewSheet = useCallback(() => {
    setActiveBottomSheet(null);
    setSheetDownloadMenuOpen(false);
    setPreviewSheetOpen(false);
    if (typeof window !== 'undefined') {
      const targetY = savedScrollYRef.current;
      const targetEl = savedFocusElRef.current;
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: 'auto' });
        window.requestAnimationFrame(() => {
          if (targetEl && document.contains(targetEl)) {
            try {
              targetEl.focus({ preventScroll: true });
            } catch {
              targetEl.focus();
            }
          }
        });
      });
    }
  }, []);

  // Lock background scroll while full-screen preview or bottom design sheet is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!previewSheetOpen && !activeBottomSheet) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [previewSheetOpen, activeBottomSheet]);

  // Close popovers and sheets on outside click / Escape
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(target)) {
        setDownloadMenuOpen(false);
      }
      if (sheetDownloadMenuRef.current && !sheetDownloadMenuRef.current.contains(target)) {
        setSheetDownloadMenuOpen(false);
      }
      if (templatePopoverRef.current && !templatePopoverRef.current.contains(target)) {
        setTemplatePopoverOpen(false);
      }
      if (colorPopoverRef.current && !colorPopoverRef.current.contains(target)) {
        setColorPopoverOpen(false);
      }
      if (fontPopoverRef.current && !fontPopoverRef.current.contains(target)) {
        setFontPopoverOpen(false);
      }
      if (sizePopoverRef.current && !sizePopoverRef.current.contains(target)) {
        setSizePopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeBottomSheet) {
          setActiveBottomSheet(null);
        } else if (sheetDownloadMenuOpen) {
          setSheetDownloadMenuOpen(false);
        } else if (previewSheetOpen) {
          closePreviewSheet();
        }
        setDownloadMenuOpen(false);
        setTemplatePopoverOpen(false);
        setColorPopoverOpen(false);
        setFontPopoverOpen(false);
        setSizePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeBottomSheet, sheetDownloadMenuOpen, previewSheetOpen, closePreviewSheet]);

  // Measure A4 page slices for stacked multi-page preview
  const measureSlices = useCallback(() => {
    const host = measureHostRef.current;
    if (!host) return;
    const nextSlices = computePageSlices(host);
    setSlices(nextSlices);
    setCurrentPage((p) => Math.min(p, nextSlices.length));
    setSheetCurrentPage((p) => Math.min(p, nextSlices.length));
    if (fontSizeBaselinePagesRef.current !== null) {
      setFontSizePageHint(nextSlices.length > fontSizeBaselinePagesRef.current);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raf = window.requestAnimationFrame(measureSlices);
    const timer = window.setTimeout(measureSlices, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [cv, lang, mobileTab, previewSheetOpen, measureSlices]);

  // Lazy-load self-hosted resume base fonts + chosen CV web font (never all fonts on initial load)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fam = resolveCvFontFamilyId(cv);
    let cancelled = false;
    ensureCvFontLoaded(fam).then(() => {
      if (!cancelled) {
        window.requestAnimationFrame(measureSlices);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cv.fontFamily, measureSlices]);

  // Load picker preview fonts ONLY when the font picker popover or mobile Text sheet opens
  useEffect(() => {
    if (fontPopoverOpen || activeBottomSheet === 'text') {
      loadAllPickerPreviewFonts();
    }
  }, [fontPopoverOpen, activeBottomSheet]);

  // Re-measure once web fonts finish loading so Devanagari / Poppins metrics are accurate
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) {
        window.requestAnimationFrame(measureSlices);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [measureSlices]);

  // Auto-scale A4 preview canvas to fit container width (8px margin on phones/tablets, 12px on desktop)
  useEffect(() => {
    const el = previewCanvasRef.current;
    if (!el || typeof window === 'undefined') return;
    const updateFit = () => {
      const marginTotal = window.innerWidth < 1024 ? 16 : 24;
      const available = el.clientWidth - marginTotal;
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

  // Auto-scale A4 preview inside the full-screen mobile preview sheet (8px margin each side)
  useEffect(() => {
    if (!previewSheetOpen || typeof window === 'undefined') return;
    const el = sheetCanvasRef.current;
    if (!el) return;
    const updateFit = () => {
      const available = el.clientWidth - 16;
      if (available > 0) {
        setSheetFitScale(Math.min(1, available / A4_WIDTH_PX));
      }
    };
    updateFit();
    const raf = window.requestAnimationFrame(updateFit);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(raf);
    }
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [previewSheetOpen]);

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

  // Compute matching jobs in-browser off the main thread (400ms debounced, zero network calls)
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    let idleId: number | null = null;
    let fallbackTimer: number | null = null;

    const debounceTimer = window.setTimeout(() => {
      const run = () => {
        const signals = extractCvSignals(cv);
        setIsMatchReady(signals.isReadyForMatch);
        if (!signals.isReadyForMatch || jobs.length === 0) {
          setMatchedJobs([]);
          return;
        }
        const refDate = todayAd || new Date().toISOString().slice(0, 10);
        const allRanked = matchJobsForCv(signals, jobs, refDate);
        setMatchedJobs(allRanked.filter((item) => item.match.band !== 'low'));
      };

      const winWithIdle = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof winWithIdle.requestIdleCallback === 'function') {
        idleId = winWithIdle.requestIdleCallback(run, { timeout: 600 });
      } else {
        fallbackTimer = window.setTimeout(run, 0);
      }
    }, 400);

    return () => {
      window.clearTimeout(debounceTimer);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      const winWithIdle = window as Window & {
        cancelIdleCallback?: (id: number) => void;
      };
      if (idleId !== null && typeof winWithIdle.cancelIdleCallback === 'function') {
        winWithIdle.cancelIdleCallback(idleId);
      }
    };
  }, [cv, jobs, todayAd, hydrated]);

  const triggerPostDownloadMatches = () => {
    downloadSeqRef.current += 1;
    const seq = downloadSeqRef.current;
    if (lastShownDownloadSeqRef.current === seq) return;
    lastShownDownloadSeqRef.current = seq;
    // Compute immediately if not yet debounced so post-download sheet is always fresh
    const signals = extractCvSignals(cv);
    if (signals.isReadyForMatch && jobs.length > 0) {
      const refDate = todayAd || new Date().toISOString().slice(0, 10);
      const allRanked = matchJobsForCv(signals, jobs, refDate);
      setMatchedJobs(allRanked.filter((item) => item.match.band !== 'low'));
      setIsMatchReady(true);
    }
    setPostDownloadModalOpen(true);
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
      triggerPostDownloadMatches();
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
      triggerPostDownloadMatches();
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
      triggerPostDownloadMatches();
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
      triggerPostDownloadMatches();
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
      else {
        trackResumeDownload({ format: 'print', template: cv.template });
        triggerPostDownloadMatches();
      }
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
      fontSizePt: prev.fontSizePt,
      fontFamily: prev.fontFamily,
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
      fontSizePt: prev.fontSizePt,
      fontFamily: prev.fontFamily,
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
  const sheetActiveScale = fitMode ? sheetFitScale : zoomPct / 100;
  const activeDisplayPct = Math.round(activeScale * 100);
  const currentTplMeta =
    templateOptions.find((t) => t.id === cv.template) || templateOptions[0];
  const currentTplDef = getCvTemplateDef(cv.template);
  const lineSpacing: CvLineSpacing = cv.lineSpacing || 'normal';
  const activeFontSizePt = resolveCvFontSizePt(cv);
  const activeFontFamilyId = resolveCvFontFamilyId(cv);
  const activeFontOption = getCvFontOption(activeFontFamilyId);

  const handleSetFontSizePt = (nextRaw: number) => {
    const clamped = clampCvFontSizePt(nextRaw);
    if (clamped === undefined) return;
    if (fontSizeBaselinePagesRef.current === null) {
      fontSizeBaselinePagesRef.current = slices.length;
    }
    setCv((prev) => ({
      ...prev,
      fontSizePt: clamped,
      fontSize: clamped <= 10 ? 'small' : 'normal',
    }));
  };

  const handleSelectFontFamily = (nextFamily: CvFontFamilyId) => {
    setCv((prev) => ({
      ...prev,
      fontFamily: nextFamily,
    }));
    setFontPopoverOpen(false);
  };

  const renderFontSizeControls = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-xl border border-primary-line bg-primary-soft p-0.5">
          <button
            type="button"
            onClick={() => handleSetFontSizePt(activeFontSizePt - CV_FONT_SIZE_STEP)}
            disabled={activeFontSizePt <= CV_FONT_SIZE_MIN}
            aria-label={ed.decreaseFontSizeAria}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#1E4E8C] hover:bg-surface disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="min-w-[60px] text-center text-xs font-bold text-ink tabular-nums">
            {activeFontSizePt} {ed.fontSizeUnitPt}
          </span>
          <button
            type="button"
            onClick={() => handleSetFontSizePt(activeFontSizePt + CV_FONT_SIZE_STEP)}
            disabled={activeFontSizePt >= CV_FONT_SIZE_MAX}
            aria-label={ed.increaseFontSizeAria}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#1E4E8C] hover:bg-surface disabled:opacity-40 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="inline-flex items-center gap-1">
          {CV_FONT_SIZE_QUICK_CHIPS.map((chipPt) => {
            const active = Math.abs(activeFontSizePt - chipPt) < 0.01;
            return (
              <button
                key={chipPt}
                type="button"
                onClick={() => handleSetFontSizePt(chipPt)}
                className={`min-h-[44px] min-w-[40px] px-2 rounded-xl border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C]'
                    : 'bg-surface border-primary-line text-[#5B6B7E] hover:border-[#4A90D9]'
                }`}
              >
                {chipPt}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="text-[11px] font-semibold text-[#5B6B7E] tabular-nums">
          {CV_FONT_SIZE_MIN}
        </span>
        <input
          type="range"
          min={CV_FONT_SIZE_MIN}
          max={CV_FONT_SIZE_MAX}
          step={CV_FONT_SIZE_STEP}
          value={activeFontSizePt}
          aria-label={ed.fontSizeSliderAria}
          onChange={(e) => handleSetFontSizePt(parseFloat(e.target.value))}
          className="flex-1 accent-[#2F73BF] h-2 cursor-pointer"
        />
        <span className="text-[11px] font-semibold text-[#5B6B7E] tabular-nums">
          {CV_FONT_SIZE_MAX}
        </span>
      </div>

      {fontSizePageHint && (
        <p className="text-[11px] text-[var(--tone-amber-fg)] bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/25 rounded-xl px-2.5 py-1.5 leading-[1.45]">
          {ed.largerTextPageHint}
        </p>
      )}
    </div>
  );

  const renderFontFamilyList = (onPicked?: () => void) => (
    <div
      role="radiogroup"
      aria-label={ed.fontPickerAria}
      className="space-y-1.5"
    >
      {availableFontOptions.map((opt) => {
        const selected = activeFontFamilyId === opt.id;
        const displayLabel =
          opt.id === 'template-default' ? ed.fontDefaultLabel : opt.label;
        const bestFor = lang === 'ne' ? opt.bestForNe : opt.bestForEn;
        const sampleText = lang === 'ne' ? opt.sampleNe : opt.sampleEn;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => {
              handleSelectFontFamily(opt.id);
              onPicked?.();
            }}
            className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] ${
              selected
                ? 'border-[#2F73BF] bg-[#EAF3FC] ring-2 ring-[#2F73BF]/40'
                : 'border-primary-line bg-surface hover:border-[#4A90D9]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-sm font-semibold text-ink"
                style={{ fontFamily: opt.cssHeadingStack }}
              >
                {displayLabel}
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F1F6FC] text-[#1E4E8C] shrink-0">
                {bestFor}
              </span>
            </div>
            <p
              className="mt-0.5 text-xs text-[#5B6B7E] truncate"
              style={{ fontFamily: opt.cssBodyStack }}
            >
              {sampleText}
            </p>
          </button>
        );
      })}
    </div>
  );

  const handlePreviewScroll = (
    e: React.UIEvent<HTMLDivElement>,
    scale: number,
    setPageFn: React.Dispatch<React.SetStateAction<number>>
  ) => {
    if (slices.length <= 1) return;
    const container = e.currentTarget;
    const pageUnit = Math.round(A4_HEIGHT_PX * scale) + 20;
    if (pageUnit <= 0) return;
    const idx = Math.floor((container.scrollTop + pageUnit * 0.4) / pageUnit) + 1;
    setPageFn(Math.max(1, Math.min(slices.length, idx)));
  };

  const renderDownloadMenuItems = (closeMenu: () => void) => (
    <>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          handleDownloadPdf();
        }}
        disabled={pdfBusy}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <Download className="w-4 h-4 text-[#2F73BF]" />
        <span>{copy.downloadPdf}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          handleDownloadDocx();
        }}
        disabled={docxBusy}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <FileText className="w-4 h-4 text-[#2F73BF] shrink-0" />
        <span className="min-w-0">
          <span className="block">{docxBusy ? copy.creatingWord : copy.downloadDocx}</span>
          {currentTplDef.docxMode === 'simplified' && (
            <span className="block text-[11px] font-normal text-[#5B6B7E]">
              {copy.docxSimplifiedNote}
            </span>
          )}
          <span className="block text-[11px] font-normal text-[#5B6B7E] leading-[1.4]">
            {ed.docxFontNote}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          handlePrintSavePdf();
        }}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <Printer className="w-4 h-4 text-[#2F73BF]" />
        <span>{copy.printSavePdfSharpest}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          handlePrintCv();
        }}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <Printer className="w-4 h-4 text-[#5B6B7E]" />
        <span>{copy.printCv}</span>
      </button>
      <div className="border-t border-[#EEF4FB] my-1" />
      <button
        type="button"
        onClick={() => {
          closeMenu();
          handleCopyText();
        }}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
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
        onClick={() => {
          closeMenu();
          handleExportDraftJson();
        }}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <FileDown className="w-4 h-4 text-[#5B6B7E]" />
        <span>{ed.exportDraftBtn}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenu();
          importInputRef.current?.click();
        }}
        className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-ink hover:bg-[#EAF3FC] cursor-pointer"
      >
        <FileUp className="w-4 h-4 text-[#5B6B7E]" />
        <span>{ed.importDraftBtn}</span>
      </button>
    </>
  );

  const renderCompactDesignBar = () => (
    <div className="flex items-center gap-1 bg-surface rounded-xl border border-primary-line p-1 print:hidden">
      <button
        type="button"
        onClick={() => setActiveBottomSheet('template')}
        className="flex-auto inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg bg-[#EAF3FC] text-[#1E4E8C] text-[11px] sm:text-xs font-semibold cursor-pointer active:scale-[0.98] transition-colors whitespace-nowrap"
      >
        <LayoutTemplate className="w-3.5 h-3.5 shrink-0 text-[#2F73BF]" aria-hidden="true" />
        <span>{ed.designTemplateBtn}</span>
      </button>
      <button
        type="button"
        onClick={() => setActiveBottomSheet('color')}
        disabled={!currentTplDef.supportsColor}
        aria-disabled={!currentTplDef.supportsColor}
        className={`flex-auto inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
          currentTplDef.supportsColor
            ? 'bg-surface hover:bg-[#EAF3FC] text-[#1E4E8C] cursor-pointer active:scale-[0.98]'
            : 'bg-primary-soft text-[#5B6B7E]/60 cursor-not-allowed'
        }`}
      >
        <span
          className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
          style={{
            backgroundColor: currentTplDef.supportsColor ? activeAccentHex : '#1F2A37',
          }}
          aria-hidden="true"
        />
        <span>{ed.colorBtn}</span>
      </button>
      <button
        type="button"
        onClick={() => setActiveBottomSheet('text')}
        className="flex-auto inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg bg-surface hover:bg-[#EAF3FC] text-[#1E4E8C] text-[11px] sm:text-xs font-semibold cursor-pointer active:scale-[0.98] transition-colors whitespace-nowrap"
      >
        <Type className="w-3.5 h-3.5 shrink-0 text-[#2F73BF]" aria-hidden="true" />
        <span>{ed.textBtn}</span>
      </button>
      <button
        type="button"
        onClick={() => setActiveBottomSheet('photo')}
        className={`flex-auto inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer active:scale-[0.98] transition-colors whitespace-nowrap ${
          cv.personal.showPhoto
            ? 'bg-[#EAF3FC] text-[#1E4E8C]'
            : 'bg-surface hover:bg-[#EAF3FC] text-[#5B6B7E]'
        }`}
      >
        {cv.personal.showPhoto ? (
          <ImageIcon className="w-3.5 h-3.5 shrink-0 text-[#2F73BF]" aria-hidden="true" />
        ) : (
          <ImageOff className="w-3.5 h-3.5 shrink-0 text-[#5B6B7E]" aria-hidden="true" />
        )}
        <span>{ed.photoBtn}</span>
      </button>
    </div>
  );

  const renderCompactZoomBar = (pageNum: number) => (
    <div className="flex items-center justify-between gap-2 px-1 print:hidden">
      <span className="text-xs font-semibold text-[#1E4E8C] tabular-nums whitespace-nowrap">
        {ed.pageOfTotal(
          formatStatNumber(pageNum, lang),
          formatStatNumber(slices.length, lang)
        )}
      </span>

      <div className="inline-flex items-center gap-0.5 bg-white/95 border border-primary-line rounded-xl p-0.5">
        <button
          type="button"
          onClick={() => setFitMode(true)}
          className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
            fitMode ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C] hover:bg-[#EAF3FC]'
          }`}
        >
          {ed.zoomFit}
        </button>
        <button
          type="button"
          onClick={() => {
            setFitMode(false);
            setZoomPct(100);
          }}
          className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
            !fitMode && zoomPct === 100
              ? 'bg-[#1E4E8C] text-white'
              : 'text-[#1E4E8C] hover:bg-[#EAF3FC]'
          }`}
        >
          {ed.zoom100}
        </button>
        <button
          type="button"
          onClick={() => {
            setFitMode(false);
            setZoomPct(150);
          }}
          className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
            !fitMode && zoomPct === 150
              ? 'bg-[#1E4E8C] text-white'
              : 'text-[#1E4E8C] hover:bg-[#EAF3FC]'
          }`}
        >
          {ed.zoom150}
        </button>
      </div>
    </div>
  );

  const renderStackedA4Pages = (scale: number) => {
    const isNative100 = Math.abs(scale - 1) < 0.001;
    return (
      <div
        key={cv.template}
        className="cv-preview-fade flex flex-col items-center gap-4 pb-3 print:hidden"
      >
        {slices.map(([sliceStart, sliceEnd], pageIdx) => {
          const sliceHeight = Math.max(40, sliceEnd - sliceStart);
          const scaledW = Math.round(A4_WIDTH_PX * scale);
          const scaledH = Math.round(A4_HEIGHT_PX * scale);
          return (
            <div key={pageIdx} className="space-y-1.5 flex flex-col items-center">
              <div
                className="relative bg-surface rounded-xl shadow-[0_10px_28px_rgba(30,78,140,0.14)] overflow-hidden"
                style={{ width: scaledW, height: scaledH }}
              >
                <div
                  style={{
                    width: A4_WIDTH_PX,
                    height: A4_HEIGHT_PX,
                    transform: isNative100 ? 'none' : `scale(${scale})`,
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
                      <CvPreviewSheet cv={cv} forExport />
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
    );
  };

  return (
    <div className="relative overflow-x-clip bg-primary-soft min-h-screen print:bg-surface print:min-h-0">
      {/* Slim Editor Top Bar */}
      <div className="bg-surface border-b border-primary-line sticky top-16 z-30 print:hidden">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 min-h-[56px] lg:min-h-[60px] py-1.5 lg:py-2 flex flex-nowrap lg:flex-wrap items-center justify-between gap-2 lg:gap-3">
          {/* Left: Back to Templates + Privacy Badge */}
          <div className="flex items-center gap-2 lg:gap-3 shrink-0 min-w-0">
            <Link
              to="/resume-builder"
              aria-label={ed.allTemplates}
              className="inline-flex items-center justify-center sm:justify-start gap-1.5 min-w-[44px] min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#1E4E8C] hover:bg-[#EAF3FC] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">{ed.allTemplates}</span>
            </Link>

            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-[#5B6B7E] bg-primary-soft border border-primary-line rounded-lg px-2.5 py-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
              <span>{copy.privacyBadge}</span>
            </span>
          </div>

          {/* Centre: Editable Resume Title */}
          <div className="flex-1 min-w-0 lg:min-w-[160px] max-w-xs mx-auto">
            <input
              type="text"
              value={cv.title ?? ''}
              onChange={(e) => setCv((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={ed.defaultResumeTitle}
              aria-label={ed.resumeTitleAria}
              maxLength={80}
              className="w-full min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-transparent hover:border-primary-line focus:border-[#2F73BF] focus:bg-surface bg-primary-soft text-center font-heading text-xs sm:text-sm font-semibold text-ink focus:outline-none transition-colors truncate"
            />
          </div>

          {/* Right: Saved Status + Download Split Menu */}
          <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
            {(hasUnsavedChanges || savedLabel) && (
              <span className="hidden lg:inline-flex items-center gap-1 text-xs text-[#5B6B7E]">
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
                className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-4 py-2 rounded-l-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] disabled:opacity-75 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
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
                className="inline-flex items-center justify-center min-h-[44px] px-2 sm:px-2.5 py-2 rounded-r-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white border-l border-white/20 cursor-pointer transition-colors"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-surface border border-primary-line shadow-[0_12px_32px_rgba(30,78,140,0.16)] p-2 z-50 space-y-1">
                  {renderDownloadMenuItems(() => setDownloadMenuOpen(false))}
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

        {/* Mobile Segmented Switch (< 768px only; tablets 768px+ show side-by-side) */}
        <div className="md:hidden border-t border-[#EEF4FB] bg-primary-soft px-3 py-1.5">
          <div
            role="tablist"
            aria-label={copy.viewSwitchAria}
            className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-surface border border-primary-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileTab === 'edit'}
              onClick={() => setMobileTab('edit')}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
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
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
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
      <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 py-2.5 md:py-5 lg:py-6 space-y-3 lg:space-y-4 print:max-w-none print:p-0 print:m-0">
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
            className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2 print:hidden"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{exportError}</span>
          </div>
        )}
        {popupBlocked && (
          <div className="rounded-xl bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/25 p-3 text-xs text-[var(--tone-amber-fg)] space-y-2 print:hidden">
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
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.openPrintViewNewTab}</span>
              </a>
              <button
                type="button"
                onClick={handlePrintDirectIframe}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-[var(--tone-amber-fg)]/35 text-[var(--tone-amber-fg)] font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.printInThisTab}</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,45%)_minmax(0,55%)] lg:grid-cols-12 gap-4 lg:gap-6 items-start print:block">
          {/* LEFT: Form Column (~45%) */}
          <div
            className={`lg:col-span-5 md:max-h-[calc(100vh-140px)] md:overflow-y-auto md:pr-1 space-y-4 pb-20 md:pb-0 print:hidden ${
              mobileTab === 'edit' ? 'block' : 'hidden md:block'
            }`}
          >
            {/* Dismissible Target Job Keywords Card (?job=<slug>) */}
            {(() => {
              if (!targetJobSlug || targetJobDismissed) return null;
              const targetJob = jobs.find((j) => j.slug === targetJobSlug);
              if (!targetJob) return null;
              const missing = scoreMatch(
                extractCvSignals(cv),
                extractJobSignals(targetJob)
              ).missing;
              const existingSkillsLower = new Set(
                cv.skills.map((s) => s.trim().toLowerCase()).filter(Boolean)
              );

              const handleInsertSkill = (kw: string) => {
                if (existingSkillsLower.has(kw.toLowerCase())) return;
                setCv((prev) => ({
                  ...prev,
                  skills: [...prev.skills.filter((s) => s.trim().length > 0), kw],
                }));
              };

              const handleCopyMissing = async () => {
                if (missing.length === 0 || typeof navigator === 'undefined' || !navigator.clipboard) {
                  return;
                }
                try {
                  await navigator.clipboard.writeText(missing.join(', '));
                  setCopiedTargetKeywords(true);
                  window.setTimeout(() => setCopiedTargetKeywords(false), 2000);
                } catch {
                  // Ignore clipboard errors
                }
              };

              return (
                <section
                  aria-label={copy.jobMatch.targetJobTitle}
                  className="bg-[#EAF3FC] rounded-2xl border border-[#C5DDF7] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <IconPod
                        size="sm"
                        look="soft"
                        tone={ICON_TONE_META.jobs.tone}
                        icon={Briefcase}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="font-heading text-xs sm:text-sm font-bold text-[#1E4E8C] leading-[1.4]">
                          {copy.jobMatch.targetJobTitle}
                        </h2>
                        <p className="mt-0.5 text-[11px] text-[#5B6B7E] leading-[1.45]">
                          {copy.jobMatch.targetJobSubtitle(targetJob.title, targetJob.company)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTargetJobDismissed(true)}
                      aria-label={copy.jobMatch.targetJobDismissAria}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mt-1.5 -mr-1.5 rounded-xl text-[#5B6B7E] hover:bg-surface hover:text-[#1E4E8C] cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {missing.length === 0 ? (
                    <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 leading-[1.45]">
                      {copy.jobMatch.targetJobAllMatched}
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {missing.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => handleInsertSkill(kw)}
                            className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-[#C5DDF7] hover:border-[#2F73BF] hover:bg-primary-soft text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
                            <span>{kw}</span>
                          </button>
                        ))}
                      </div>
                      <div className="pt-0.5 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={handleCopyMissing}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-primary-line hover:border-[#2F73BF] text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
                        >
                          {copiedTargetKeywords ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#5B6B7E]" aria-hidden="true" />
                          )}
                          <span>
                            {copiedTargetKeywords
                              ? copy.jobMatch.targetJobCopied
                              : copy.jobMatch.targetJobCopyBtn}
                          </span>
                        </button>
                      </div>
                    </>
                  )}
                </section>
              );
            })()}

            {/* Draft Utility Row */}
            <div className="flex flex-wrap items-center gap-2 bg-surface rounded-2xl border border-primary-line p-3">
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.loadSampleBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleStartFresh}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-surface border border-primary-line hover:border-[#4A90D9] text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copy.startFreshBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setClearConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-colors ml-auto"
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
            className={`lg:col-span-7 md:sticky md:top-32 lg:top-36 space-y-2 lg:space-y-3 print:static print:w-full print:m-0 ${
              mobileTab === 'preview' ? 'block' : 'hidden md:block print:block'
            }`}
          >
            {/* Compact 1-row Design Controls (Phones & Tablets < 1024px) */}
            <div className="lg:hidden">{renderCompactDesignBar()}</div>

            {/* Full Desktop Design Toolbar (1024px+ unchanged) */}
            <div className="hidden lg:flex bg-surface rounded-2xl border border-primary-line p-3 flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Template Picker Popover */}
                <div className="relative" ref={templatePopoverRef}>
                  <button
                    type="button"
                    onClick={() => setTemplatePopoverOpen((v) => !v)}
                    aria-expanded={templatePopoverOpen}
                    className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#EAF3FC] border border-primary-line hover:border-[#2F73BF] text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                  >
                    <LayoutTemplate className="w-4 h-4 text-[#2F73BF]" aria-hidden="true" />
                    <span>
                      {ed.designTemplateBtn}: {currentTplMeta.label}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {templatePopoverOpen && (
                    <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 max-h-[70vh] overflow-y-auto rounded-2xl bg-surface border border-primary-line shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3 z-50">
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
                                  : 'border-primary-line hover:border-[#4A90D9] bg-surface'
                              }`}
                            >
                              <TemplateMiniThumb template={tpl.id} />
                              <p className="mt-1.5 text-[11px] font-semibold text-ink truncate">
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
                      className="inline-flex items-center gap-2 min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-primary-line hover:border-[#2F73BF] text-xs font-semibold text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-colors"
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
                      <div className="absolute left-0 top-full mt-2 w-72 rounded-2xl bg-surface border border-primary-line shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3.5 z-50 space-y-3.5">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E] mb-2">
                            {ed.colorPaletteLabel}
                          </p>
                          <div
                            className="grid grid-cols-8 gap-1"
                            role="radiogroup"
                            aria-label={copy.accentAria}
                          >
                            {colorPaletteOptions.map((opt) => {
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
                              className="w-11 h-11 p-1 rounded-xl border border-primary-line bg-surface cursor-pointer shrink-0"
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
                                  ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/60 text-rose-900'
                                  : 'border-primary-line bg-primary-soft text-ink focus:border-[#2F73BF] focus:bg-surface'
                              }`}
                            />
                          </div>
                          {hexInvalid && (
                            <p className="text-[11px] text-rose-700 dark:text-rose-300">{ed.hexInvalidHint}</p>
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
                            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-primary-soft hover:bg-[#EAF3FC] border border-primary-line text-xs font-semibold text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-colors"
                          >
                            {ed.resetColorBtn}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {/* Font Family Picker Popover */}
                <div className="relative" ref={fontPopoverRef}>
                  <button
                    type="button"
                    onClick={() => setFontPopoverOpen((v) => !v)}
                    aria-expanded={fontPopoverOpen}
                    aria-label={ed.fontPickerAria}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-surface border border-primary-line hover:border-[#2F73BF] text-xs font-semibold text-[#1E4E8C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-colors"
                  >
                    <Type className="w-3.5 h-3.5 text-[#2F73BF] shrink-0" aria-hidden="true" />
                    <span className="max-w-[110px] truncate">
                      {activeFontFamilyId === 'template-default'
                        ? ed.fontFamilyBtn
                        : activeFontOption.label}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>

                  {fontPopoverOpen && (
                    <div className="absolute left-0 top-full mt-2 w-80 max-h-[68vh] overflow-y-auto rounded-2xl bg-surface border border-primary-line shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3 z-50 space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E]">
                        {ed.fontFamilyLabel}
                      </p>
                      {renderFontFamilyList()}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Font Size Stepper + Slider/Chips Popover */}
                <div className="relative" ref={sizePopoverRef}>
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-primary-soft border border-primary-line">
                    <button
                      type="button"
                      onClick={() => handleSetFontSizePt(activeFontSizePt - CV_FONT_SIZE_STEP)}
                      disabled={activeFontSizePt <= CV_FONT_SIZE_MIN}
                      aria-label={ed.decreaseFontSizeAria}
                      className="min-w-[36px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#1E4E8C] hover:bg-surface disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSizePopoverOpen((v) => !v)}
                      aria-expanded={sizePopoverOpen}
                      aria-label={ed.fontSizeLabel}
                      className="min-h-[44px] px-2 rounded-lg text-xs font-semibold text-ink hover:bg-surface tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                    >
                      {activeFontSizePt} {ed.fontSizeUnitPt}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetFontSizePt(activeFontSizePt + CV_FONT_SIZE_STEP)}
                      disabled={activeFontSizePt >= CV_FONT_SIZE_MAX}
                      aria-label={ed.increaseFontSizeAria}
                      className="min-w-[36px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#1E4E8C] hover:bg-surface disabled:opacity-40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {sizePopoverOpen && (
                    <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-surface border border-primary-line shadow-[0_14px_36px_rgba(30,78,140,0.18)] p-3.5 z-50 space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E]">
                        {ed.fontSizeLabel}
                      </p>
                      {renderFontSizeControls()}
                    </div>
                  )}
                </div>

                {/* Line Spacing */}
                <div className="inline-flex p-0.5 rounded-xl bg-primary-soft border border-primary-line">
                  {(['compact', 'normal', 'relaxed'] as CvLineSpacing[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setCv((prev) => ({ ...prev, lineSpacing: sp }))}
                      className={`min-h-[44px] px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors ${
                        lineSpacing === sp
                          ? 'bg-surface text-[#1E4E8C] shadow-xs'
                          : 'text-[#5B6B7E] hover:text-ink'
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
                      : 'bg-surface border-primary-line text-[#5B6B7E]'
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
              className="rounded-2xl border border-primary-line bg-[#EAF3FC] p-2 lg:p-5 space-y-2 lg:space-y-4 print:border-0 print:bg-surface print:p-0"
            >
              {/* Compact Zoom & Page Bar (Phones & Tablets < 1024px) */}
              <div className="lg:hidden">{renderCompactZoomBar(currentPage)}</div>

              {/* Desktop Zoom Bar (1024px+ unchanged) */}
              <div className="hidden lg:flex items-center justify-between gap-2 print:hidden">
                <span className="text-xs font-semibold text-[#1E4E8C] tabular-nums">
                  {ed.pageOfTotal(
                    formatStatNumber(currentPage, lang),
                    formatStatNumber(slices.length, lang)
                  )}
                </span>

                <div className="inline-flex items-center gap-1 bg-white/90 border border-primary-line rounded-xl p-1">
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
                  <span className="px-2 text-xs font-semibold text-ink tabular-nums min-w-[44px] text-center">
                    {activeDisplayPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFitMode(false);
                      setZoomPct((z) => Math.min(150, z + 10));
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
              <div
                onScroll={(e) => handlePreviewScroll(e, activeScale, setCurrentPage)}
                style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
                className="overflow-x-auto md:max-h-[calc(100vh-250px)] lg:max-h-[calc(100vh-280px)] md:overflow-y-auto print:overflow-visible"
              >
                {renderStackedA4Pages(activeScale)}

                {/* Print-only full unclipped sheet */}
                <div className="hidden print:block">
                  <CvPreviewSheet cv={cv} forExport />
                </div>
              </div>
            </div>

            {matchingEnabled && (
              <CvMatchingJobsCard
                matches={matchedJobs}
                isReady={isMatchReady}
                topN={matchingTopN}
                onOpenAll={() => setAllMatchesModalOpen(true)}
              />
            )}

            <AdSlot placement="resume_ready" className="print:hidden" />
          </div>
        </div>
      </div>

      {/* Floating Preview Button on Phones (< 768px) while on Edit Tab */}
      {mobileTab === 'edit' && !previewSheetOpen && !keyboardOpen && (
        <button
          type="button"
          onClick={openPreviewSheet}
          style={{
            bottom: isCookieBannerVisible
              ? 'calc(7.5rem + env(safe-area-inset-bottom, 0px))'
              : 'calc(1rem + env(safe-area-inset-bottom, 0px))',
          }}
          className="md:hidden fixed right-4 z-40 inline-flex items-center gap-2 h-12 min-h-[48px] px-4 rounded-full bg-[#1E4E8C] hover:bg-[#2F73BF] active:scale-[0.97] text-white text-sm font-semibold shadow-[0_10px_24px_rgba(30,78,140,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#2F73BF] cursor-pointer transition-all print:hidden"
        >
          <Eye className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{ed.floatingPreviewBtn}</span>
        </button>
      )}

      {/* Full-Screen Live Preview Sheet (Phones < 768px) */}
      {previewSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={cv.title?.trim() || ed.livePreviewTitle}
          className="fixed inset-0 z-[60] flex flex-col bg-[#EAF3FC] cv-sheet-slide-up print:hidden"
        >
          {/* Sheet Header */}
          <div className="shrink-0 bg-surface border-b border-primary-line px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={closePreviewSheet}
              className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              {ed.doneBtn}
            </button>

            <h2 className="flex-1 min-w-0 text-center font-heading text-sm font-semibold text-ink truncate">
              {cv.title?.trim() || ed.livePreviewTitle}
            </h2>

            <div className="relative flex items-center shrink-0" ref={sheetDownloadMenuRef}>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-l-xl bg-[#2F73BF] hover:bg-[#1E4E8C] disabled:opacity-75 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {pdfBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{ed.downloadMenuBtn}</span>
              </button>
              <button
                type="button"
                aria-label={copy.exportHint}
                aria-expanded={sheetDownloadMenuOpen}
                onClick={() => setSheetDownloadMenuOpen((v) => !v)}
                className="inline-flex items-center justify-center min-h-[44px] px-2 py-2 rounded-r-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white border-l border-white/20 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>

              {sheetDownloadMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-surface border border-primary-line shadow-[0_12px_32px_rgba(30,78,140,0.18)] p-2 z-50 space-y-1">
                  {renderDownloadMenuItems(() => setSheetDownloadMenuOpen(false))}
                </div>
              )}
            </div>
          </div>

          {/* Compact 1-row Design Bar + Slim Zoom/Page Bar */}
          <div className="shrink-0 px-2 pt-2 pb-1 space-y-1.5 bg-[#EAF3FC]">
            {renderCompactDesignBar()}
            {renderCompactZoomBar(sheetCurrentPage)}
          </div>

          {/* Live Scrollable A4 Preview Canvas (full width minus 8px margin) */}
          <div
            ref={sheetCanvasRef}
            onScroll={(e) => handlePreviewScroll(e, sheetActiveScale, setSheetCurrentPage)}
            style={{
              touchAction: 'pan-x pan-y pinch-zoom',
              paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
            }}
            className="flex-1 min-h-0 overflow-auto p-2 space-y-3"
          >
            {renderStackedA4Pages(sheetActiveScale)}

            {/* Matching jobs entry inside phone Preview sheet */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setAllMatchesModalOpen(true)}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-surface border border-primary-line hover:border-[#2F73BF] flex items-center justify-between gap-2 text-left shadow-xs cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1E4E8C]">
                  <Briefcase className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
                  <span>
                    {copy.jobMatch.phoneMatchBtn(formatStatNumber(matchedJobs.length, lang))}
                  </span>
                </span>
                <ChevronDown className="w-4 h-4 -rotate-90 text-[#1E4E8C] shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Bottom Sheets for Design Controls (Template, Colour, Text, Photo) */}
      {activeBottomSheet && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0F172A]/45 print:hidden"
          onClick={() => setActiveBottomSheet(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              activeBottomSheet === 'template'
                ? ed.designTemplateBtn
                : activeBottomSheet === 'color'
                  ? ed.colorBtn
                  : activeBottomSheet === 'text'
                    ? ed.textBtn
                    : ed.photoSheetTitle
            }
            onClick={(e) => e.stopPropagation()}
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-t-3xl bg-surface shadow-[0_-12px_36px_rgba(15,23,42,0.22)] cv-sheet-slide-up overflow-hidden"
          >
            {/* Drag Handle */}
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1.5 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
            </div>

            {/* Bottom Sheet Header */}
            <div className="px-4 pb-3 border-b border-[#EEF4FB] flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-heading text-sm font-bold text-ink">
                {activeBottomSheet === 'template'
                  ? ed.designTemplateBtn
                  : activeBottomSheet === 'color'
                    ? ed.colorBtn
                    : activeBottomSheet === 'text'
                      ? ed.textBtn
                      : ed.photoSheetTitle}
              </h3>
              <button
                type="button"
                onClick={() => setActiveBottomSheet(null)}
                aria-label={ed.doneBtn}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl text-[#5B6B7E] hover:bg-[#EAF3FC] hover:text-[#1E4E8C] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Bottom Sheet Body */}
            <div className="p-4 overflow-y-auto space-y-4">
              {activeBottomSheet === 'template' && (
                <div className="grid grid-cols-3 gap-2.5">
                  {templateOptions.map((tpl) => {
                    const active = cv.template === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setCv((prev) => ({ ...prev, template: tpl.id }));
                          setActiveBottomSheet(null);
                        }}
                        className={`p-2 rounded-xl border text-left cursor-pointer transition-all min-h-[44px] ${
                          active
                            ? 'border-[#2F73BF] bg-[#EAF3FC] ring-2 ring-[#2F73BF]/50'
                            : 'border-primary-line hover:border-[#4A90D9] bg-surface'
                        }`}
                      >
                        <TemplateMiniThumb template={tpl.id} />
                        <p className="mt-1.5 text-[11px] font-semibold text-ink truncate">
                          {tpl.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeBottomSheet === 'color' && (
                currentTplDef.supportsColor ? (
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide text-[#5B6B7E] mb-2">
                        {ed.colorPaletteLabel}
                      </p>
                      <div
                        className="grid grid-cols-8 gap-1.5"
                        role="radiogroup"
                        aria-label={copy.accentAria}
                      >
                        {colorPaletteOptions.map((opt) => {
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
                              className="min-h-[44px] inline-flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] cursor-pointer"
                            >
                              <span
                                className={`w-7 h-7 rounded-full border border-black/10 transition-transform ${
                                  selected
                                    ? 'ring-2 ring-offset-2 ring-[#2F73BF] scale-110'
                                    : ''
                                }`}
                                style={{ backgroundColor: opt.hex }}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EEF4FB] space-y-2">
                      <label
                        htmlFor="cv-sheet-custom-color-picker"
                        className="block text-xs font-bold uppercase tracking-wide text-[#5B6B7E]"
                      >
                        {ed.customColorLabel}
                      </label>
                      <div className="flex items-center gap-2.5">
                        <input
                          id="cv-sheet-custom-color-picker"
                          type="color"
                          value={activeAccentHex}
                          aria-label={ed.customColorLabel}
                          onChange={(e) => {
                            const next = normalizeHex(e.target.value);
                            if (next) {
                              setCv((prev) => ({ ...prev, accentHex: next }));
                            }
                          }}
                          className="w-12 h-12 p-1 rounded-xl border border-primary-line bg-surface cursor-pointer shrink-0"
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
                          className={`flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border text-sm font-mono uppercase focus:outline-none ${
                            hexInvalid
                              ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/60 text-rose-900'
                              : 'border-primary-line bg-primary-soft text-ink focus:border-[#2F73BF] focus:bg-surface'
                          }`}
                        />
                      </div>
                      {hexInvalid && (
                        <p className="text-xs text-rose-700 dark:text-rose-300">{ed.hexInvalidHint}</p>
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
                          setActiveBottomSheet(null);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-primary-soft hover:bg-[#EAF3FC] border border-primary-line text-xs font-semibold text-[#1E4E8C] cursor-pointer transition-colors"
                      >
                        {ed.resetColorBtn}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[#5B6B7E] py-2">{ed.colorUnavailableNote}</p>
                )
              )}

              {activeBottomSheet === 'text' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#5B6B7E]">
                      {ed.fontSizeLabel}
                    </p>
                    {renderFontSizeControls()}
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#EEF4FB]">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#5B6B7E]">
                      {ed.lineSpacingSheetLabel}
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(['compact', 'normal', 'relaxed'] as CvLineSpacing[]).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setCv((prev) => ({ ...prev, lineSpacing: sp }))}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                            lineSpacing === sp
                              ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C]'
                              : 'bg-surface border-primary-line text-[#5B6B7E]'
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
                  </div>

                  <div className="space-y-2 pt-3 border-t border-[#EEF4FB]">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#5B6B7E]">
                      {ed.fontFamilyLabel}
                    </p>
                    {renderFontFamilyList()}
                  </div>
                </div>
              )}

              {activeBottomSheet === 'photo' && (
                <div className="space-y-3">
                  <p className="text-xs text-[#5B6B7E]">{ed.photoSheetToggleDesc}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setCv((prev) => ({
                        ...prev,
                        personal: { ...prev.personal, showPhoto: !prev.personal.showPhoto },
                      }))
                    }
                    className={`w-full flex items-center justify-between min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                      cv.personal.showPhoto
                        ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C]'
                        : 'bg-surface border-primary-line text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {cv.personal.showPhoto ? (
                        <ImageIcon className="w-4 h-4 text-[#2F73BF]" aria-hidden="true" />
                      ) : (
                        <ImageOff className="w-4 h-4 text-[#5B6B7E]" aria-hidden="true" />
                      )}
                      <span>{cv.personal.showPhoto ? ed.photoShow : ed.photoHide}</span>
                    </span>
                    <span
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                        cv.personal.showPhoto ? 'bg-[#2F73BF] justify-end' : 'bg-[#CBD5E1] justify-start'
                      }`}
                      aria-hidden="true"
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Offscreen Measurement Host for A4 Page Slicing (never display:none) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-99999px',
          top: 0,
          width: EXPORT_RENDER_WIDTH_PX,
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <div ref={measureHostRef} style={{ width: EXPORT_RENDER_WIDTH_PX }}>
          <CvPreviewSheet cv={cv} forExport />
        </div>
      </div>

      {matchingEnabled && (
        <>
          <CvAllMatchingJobsModal
            open={allMatchesModalOpen}
            matches={matchedJobs}
            isReady={isMatchReady}
            onClose={() => setAllMatchesModalOpen(false)}
          />

          <CvPostDownloadMatchModal
            open={postDownloadModalOpen}
            matches={matchedJobs}
            topN={matchingTopN}
            onClose={() => setPostDownloadModalOpen(false)}
            onSeeAll={() => setAllMatchesModalOpen(true)}
          />
        </>
      )}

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
