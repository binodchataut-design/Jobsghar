import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Download,
  FileText,
  Printer,
  Copy,
  Check,
  Lock,
  Trash2,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Edit3,
  Eye,
  Loader2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import type { CvAccentId, CvDocumentData, CvFontSize, CvTemplateId } from '../types/cv';
import { CV_ACCENT_OPTIONS } from '../types/cv';
import {
  createEmptyCvData,
  createSampleCvData,
  getCvFaqs,
  getCvWritingTips,
  getGovernmentJobTips,
} from '../lib/cvGuide';
import { Link } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { RESUME_BUILDER_INTRO } from '../lib/landingData';
import { buildSamplePreviewCv, isCvEditorEmpty } from '../lib/cvSamples';
import { CvFormEditor } from '../components/cv/CvFormEditor';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { CvFullPreviewModal } from '../components/cv/CvFullPreviewModal';
import {
  CvTemplateGallery,
  type CvGalleryPreviewPayload,
  type CvGallerySelection,
} from '../components/cv/CvTemplateGallery';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { AdSlot } from '../components/AdSlot';
import { trackResumeDownload } from '../lib/analytics';
import { CV_STORAGE_KEY, hydrateSavedCv } from './ResumePrintPage';
import { PageHeader } from '../components/PageHeader';
import { LazyIllustration } from '../components/LazyIllustration';
import { RevealGridItem, RevealSection } from '../components/MotionPrimitives';

export function ResumeBuilderPage() {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder;
  const common = SITE_COPY[lang].common;

  const [cv, setCv] = useState<CvDocumentData>(() => createEmptyCvData());
  const [hydrated, setHydrated] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [copiedText, setCopiedText] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [docxBusy, setDocxBusy] = useState(false);
  const [exportError, setExportError] = useState('');
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [samplePreview, setSamplePreview] = useState<CvGalleryPreviewPayload | null>(null);
  const editorWorkspaceRef = useRef<HTMLDivElement | null>(null);

  const editorEmpty = useMemo(() => isCvEditorEmpty(cv), [cv]);

  const templateOptions: {
    id: CvTemplateId;
    label: string;
    desc: string;
    badge?: string;
  }[] = [
    { id: 'classic', label: copy.templates.classic.label, desc: copy.templates.classic.desc },
    {
      id: 'modern-blue',
      label: copy.templates['modern-blue'].label,
      desc: copy.templates['modern-blue'].desc,
    },
    {
      id: 'modern-photo',
      label: copy.templates['modern-photo'].label,
      desc: copy.templates['modern-photo'].desc,
    },
    { id: 'compact', label: copy.templates.compact.label, desc: copy.templates.compact.desc },
    {
      id: 'loksewa',
      label: copy.templates.loksewa.label,
      desc: copy.templates.loksewa.desc,
      badge: copy.templates.loksewa.badge,
    },
  ];

  const writingTips = getCvWritingTips(lang);
  const govTips = getGovernmentJobTips(lang);
  const faqs = getCvFaqs(lang);

  // Load saved browser CV draft after mount to preserve clean SSR hydration
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(CV_STORAGE_KEY);
      if (raw) {
        const loaded = hydrateSavedCv(raw);
        if (loaded) setCv(loaded);
      }
    } catch {
      // Ignore restricted storage errors
    }
    setHydrated(true);
  }, []);

  // Auto-save changes locally in the browser
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CV_STORAGE_KEY, JSON.stringify(cv));
    } catch {
      // Ignore storage quota errors
    }
  }, [cv, hydrated]);

  const notify = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(''), 3000);
  };

  const persistSnapshotNow = () => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CV_STORAGE_KEY, JSON.stringify(cv));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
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
    try {
      const { copyCvPlainText } = await import('../lib/cvPrint');
      const ok = await copyCvPlainText(cv);
      if (ok) {
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2200);
      }
    } catch {
      // Ignore clipboard permission denial
    }
  };

  const handleLoadSample = () => {
    setCv((prev) => ({
      ...createSampleCvData(),
      template: prev.template,
      accentColor: prev.accentColor,
      fontSize: prev.fontSize,
    }));
    notify(copy.statusSampleLoaded);
  };

  const handleStartFresh = () => {
    setCv((prev) => ({
      ...createEmptyCvData(),
      template: prev.template,
      accentColor: prev.accentColor,
      fontSize: prev.fontSize,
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

  const setTemplate = (template: CvTemplateId) => setCv((prev) => ({ ...prev, template }));
  const setAccent = (accentColor: CvAccentId) => setCv((prev) => ({ ...prev, accentColor }));
  const setFontSize = (fontSize: CvFontSize) => setCv((prev) => ({ ...prev, fontSize }));

  const scrollToEditor = useCallback(() => {
    if (typeof window === 'undefined' || !editorWorkspaceRef.current) return;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    editorWorkspaceRef.current.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'start',
    });
  }, []);

  const editorEmptyRef = useRef(editorEmpty);
  editorEmptyRef.current = editorEmpty;

  const handleGallerySelect = useCallback(
    ({ template, showPhoto, sample, loadSampleContent }: CvGallerySelection) => {
      const rbCopy = SITE_COPY[lang].resumeBuilder;
      const tplLabel =
        template === 'loksewa' ? rbCopy.templates.loksewa.shortLabel : rbCopy.templates[template].label;

      const willLoadContent = loadSampleContent && editorEmptyRef.current;

      setCv((prev) => {
        if (loadSampleContent && isCvEditorEmpty(prev)) {
          const loaded = buildSamplePreviewCv(sample, lang, template, showPhoto, true);
          return {
            ...loaded,
            accentColor: prev.accentColor,
            fontSize: prev.fontSize,
          };
        }
        return {
          ...prev,
          template,
          personal: {
            ...prev.personal,
            showPhoto,
          },
        };
      });

      setMobileTab('edit');
      const message = willLoadContent
        ? rbCopy.gallery.statusSampleApplied(sample.jobTitle[lang], tplLabel)
        : rbCopy.gallery.statusTemplateApplied(tplLabel);
      setStatusNote(message);
      setTimeout(() => setStatusNote(''), 3200);
      scrollToEditor();
    },
    [lang, scrollToEditor]
  );

  const handlePreviewSample = useCallback((payload: CvGalleryPreviewPayload) => {
    setSamplePreview(payload);
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12 print:max-w-none print:p-0 print:m-0 print:space-y-0">
      {/* Header & Top Action Bar */}
      <PageHeader
        icon={<FileText className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />}
        title={copy.title}
        subtitle={RESUME_BUILDER_INTRO[lang]}
        illustration={<LazyIllustration name="resumeHeader" eager />}
        className="print:hidden"
        actions={
          <>
            <button
              type="button"
              onClick={() => setFullPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
            >
              <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.previewCvBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.loadSampleBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleStartFresh}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] active:scale-[0.98] text-[#1E4E8C] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.startFreshBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 active:scale-[0.98] text-rose-700 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.clearAllBtn}</span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1F2A37] bg-white border border-[#D4E6FA] rounded-xl px-3.5 py-2">
            <Lock className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{copy.privacyBadge}</span>
          </p>

          {/* Template, Accent Color & Font Size Controls */}
          <div className="pt-4 border-t border-[#DCE8F6] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Template Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#5B6B7E] mr-1">{copy.templateLabel}</span>
              {templateOptions.map((tpl) => {
                const active = cv.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplate(tpl.id)}
                    title={tpl.desc}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer active:scale-[0.98] transition-all ${
                      active
                        ? 'bg-[#1E4E8C] text-white shadow-xs'
                        : 'bg-white border border-[#DCE8F6] text-[#1F2A37] hover:border-[#4A90D9]'
                    }`}
                  >
                    <span>{tpl.label}</span>
                    {tpl.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                          active ? 'bg-[#F5A623] text-[#1F2A37]' : 'bg-[#EAF3FC] text-[#1E4E8C]'
                        }`}
                      >
                        {tpl.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-5">
              {cv.template === 'loksewa' ? (
                <span className="text-xs font-medium text-[#5B6B7E]">{copy.formalBwNote}</span>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#5B6B7E]">{copy.colorLabel}</span>
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label={copy.accentAria}>
                    {CV_ACCENT_OPTIONS.map((opt) => {
                      const selected = cv.accentColor === opt.id;
                      const swatchBg =
                        opt.id === 'deep-blue'
                          ? 'bg-[#1E4E8C]'
                          : opt.id === 'mild-blue'
                            ? 'bg-[#2F73BF]'
                            : opt.id === 'steel-blue'
                              ? 'bg-[#2B5B84]'
                              : opt.id === 'slate-gray'
                                ? 'bg-[#334155]'
                                : 'bg-[#1F2A37]';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          aria-label={opt.label}
                          title={opt.label}
                          onClick={() => setAccent(opt.id)}
                          className={`w-7 h-7 rounded-full ${swatchBg} cursor-pointer transition-transform ${
                            selected
                              ? 'ring-2 ring-offset-2 ring-[#4A90D9] scale-110'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Font Size Toggle */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#5B6B7E]">{copy.fontSizeLabel}</span>
                <div className="inline-flex p-1 rounded-xl bg-white border border-[#DCE8F6]">
                  {(['small', 'normal'] as CvFontSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setFontSize(size)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        cv.fontSize === size
                          ? 'bg-[#EAF3FC] text-[#1E4E8C]'
                          : 'text-[#5B6B7E] hover:text-[#1F2A37]'
                      }`}
                    >
                      {size === 'small' ? copy.fontSmall : copy.fontNormal}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {statusNote && (
            <p
              role="status"
              className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2"
            >
              {statusNote}
            </p>
          )}
        </div>
      </PageHeader>

      {/* Visual Resume Template Gallery with Sector Samples */}
      <CvTemplateGallery
        activeTemplate={cv.template}
        lang={lang}
        isEditorEmpty={editorEmpty}
        onSelectTemplate={handleGallerySelect}
        onPreviewSample={handlePreviewSample}
      />

      {/* Editor Anchor + Mobile Edit / Preview Tabs */}
      <div
        id="cv-editor-workspace"
        ref={editorWorkspaceRef}
        className="scroll-mt-20 space-y-6 print:space-y-0"
      >
        <div
          role="tablist"
          aria-label={copy.viewSwitchAria}
          className="lg:hidden grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#F2F7FD] border border-[#E2ECF7] print:hidden"
        >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'edit'}
          onClick={() => setMobileTab('edit')}
          className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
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
          className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
            mobileTab === 'preview' ? 'bg-[#1E4E8C] text-white' : 'text-[#1E4E8C]'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>{copy.tabPreview}</span>
        </button>
      </div>

      {/* Main Split Workspace: Left Form + Right Sticky A4 Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start print:block">
        {/* Form Column */}
        <div
          className={`lg:col-span-6 print:hidden ${
            mobileTab === 'edit' ? 'block' : 'hidden lg:block'
          }`}
        >
          <CvFormEditor cv={cv} onChange={setCv} />
          <AdSlot placement="resume_sidebar" className="hidden lg:block mt-6" />
        </div>

        {/* Sticky A4 Preview Column */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 space-y-4 print:static print:w-full print:m-0 ${
            mobileTab === 'preview' ? 'block' : 'hidden lg:block print:block'
          }`}
        >
          {/* Download & Export Panel */}
          <div className="bg-white rounded-2xl border border-[#DCE8F6] shadow-[0_4px_16px_rgba(30,78,140,0.05)] p-4 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintSavePdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] active:scale-[0.98] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.printSavePdfSharpest}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] disabled:opacity-75 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                {pdfBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{pdfBusy ? pdfProgress || copy.generatingPdf : copy.downloadPdf}</span>
              </button>

              <div className="inline-flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadDocx}
                  disabled={docxBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] active:scale-[0.98] disabled:opacity-75 text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
                >
                  {docxBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{docxBusy ? copy.creatingWord : copy.downloadDocx}</span>
                </button>
                {cv.template === 'modern-photo' && (
                  <span
                    className={`text-xs text-[#5B6B7E] ${
                      lang === 'ne' ? 'font-nepali leading-[1.45]' : ''
                    }`}
                  >
                    {copy.docxSimplifiedNote}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handlePrintCv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.printCv}</span>
              </button>

              <button
                type="button"
                onClick={() => setFullPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2F7FD] border border-[#CFE0F5] hover:border-[#4A90D9] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.previewCvBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] active:scale-[0.98] text-[#1F2A37] text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
              >
                {copiedText ? (
                  <Check className="w-4 h-4 text-emerald-600" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copiedText ? copy.copiedText : copy.copyCvText}</span>
              </button>
            </div>

            <p className="text-xs text-[#5B6B7E] leading-relaxed">{copy.exportHint}</p>

            {popupBlocked && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-2">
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

            {exportError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{exportError}</span>
              </div>
            )}
          </div>

          {/* Live A4 Sheet */}
          <CvPreviewSheet cv={cv} />

          {/* Browse Jobs Button */}
          <div className="bg-[#EAF3FC] rounded-2xl border border-[#D4E6FA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <p className="text-sm font-semibold text-[#1E4E8C]">{copy.readyToApplyTitle}</p>
              <p className="text-xs text-[#5B6B7E]">{copy.readyToApplyBody}</p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{copy.browseJobsBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <AdSlot placement="resume_ready" className="mt-4" />
        </div>
      </div>
      </div>

      {/* Mobile Floating Preview & Download PDF Action Area */}
      <div className="lg:hidden print:hidden fixed bottom-4 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFullPreviewOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#BBD4F0] hover:bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold shadow-lg cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>{copy.previewCvBtn}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={pdfBusy}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] disabled:opacity-75 text-white text-xs font-semibold shadow-lg cursor-pointer"
        >
          {pdfBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          <span>{pdfBusy ? copy.creatingPdf : copy.downloadPdf}</span>
        </button>
      </div>

      {/* Helper Guides & FAQs */}
      <section className="pt-6 border-t border-[#E2ECF7] space-y-12 print:hidden">
        {/* General CV Tips */}
        <div className="space-y-4">
          <RevealSection className="space-y-1.5">
            <h2 className="section-title text-[#1E4E8C]">{copy.guideTipsTitle}</h2>
            <p className="muted-text max-w-2xl">{copy.guideTipsSubtitle}</p>
          </RevealSection>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {writingTips.map((tip, idx) => (
              <RevealGridItem key={tip.title} index={idx} className="h-full">
                <article className="ui-card-interactive p-5 space-y-2 h-full">
                  <h3 className="card-title">{tip.title}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{tip.body}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </div>

        {/* Nepal Government Job Prep Guide */}
        <RevealSection className="space-y-4 bg-[#F8FBFF] rounded-2xl border border-[#DCE8F6] p-5 sm:p-8">
          <div className="space-y-2 max-w-3xl">
            <h2 className="section-title text-[#1E4E8C]">{copy.govPrepTitle}</h2>
            <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed">{copy.govPrepIntro}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {govTips.map((tip, idx) => (
              <RevealGridItem key={tip.title} index={idx} className="h-full">
                <article className="ui-card-interactive p-5 space-y-2 h-full">
                  <h3 className="card-title text-[#1E4E8C]">{tip.title}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{tip.body}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </RevealSection>

        {/* Frequently Asked Questions */}
        <div className="space-y-4">
          <RevealSection>
            <h2 className="section-title text-[#1E4E8C]">{copy.faqTitle}</h2>
          </RevealSection>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((faq, idx) => (
              <RevealGridItem key={faq.question} index={idx} className="h-full">
                <article className="bg-[#F8FBFF] rounded-2xl border border-[#DCE8F6] hover:border-[#2F73BF]/50 p-5 space-y-2 h-full transition-colors">
                  <h3 className="card-title">{faq.question}</h3>
                  <p className="text-sm text-[#5B6B7E] leading-relaxed">{faq.answer}</p>
                </article>
              </RevealGridItem>
            ))}
          </div>
        </div>

        {/* Helpful Internal Links */}
        <RevealSection>
          <div className="bg-[#EAF3FC] rounded-2xl border border-[#D4E6FA] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">{copy.bottomCtaTitle}</h2>
              <p className="text-sm text-[#5B6B7E]">{copy.bottomCtaBody}</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to="/jobs" className="btn-primary">
                <span>{copy.browseJobsCap}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
              <Link to="/tenders" className="btn-secondary bg-white">
                <span>{copy.viewTendersBtn}</span>
              </Link>
            </div>
          </div>
        </RevealSection>
      </section>

      <ConfirmDialog
        open={clearConfirmOpen}
        title={copy.clearConfirmTitle}
        message={copy.clearConfirmMessage}
        confirmLabel={copy.clearConfirmBtn}
        cancelLabel={common.cancel}
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
      />

      <CvFullPreviewModal
        open={fullPreviewOpen}
        cv={cv}
        onClose={() => setFullPreviewOpen(false)}
        onChangeTemplate={setTemplate}
        onDownloadPdf={handleDownloadPdf}
        onDownloadDocx={handleDownloadDocx}
        onPrintSavePdf={handlePrintSavePdf}
        onPrintDirect={handlePrintCv}
        onPrintViaIframe={handlePrintDirectIframe}
        pdfBusy={pdfBusy}
        pdfProgress={pdfProgress}
        docxBusy={docxBusy}
        exportError={exportError}
        popupBlocked={popupBlocked}
        onPersistSnapshot={persistSnapshotNow}
      />

      {samplePreview && (
        <CvFullPreviewModal
          open={Boolean(samplePreview)}
          cv={samplePreview.sampleCv}
          onClose={() => setSamplePreview(null)}
          readOnlySample
          sampleHeaderTitle={samplePreview.title}
          useTemplateLabel={copy.gallery.useTemplateBtn}
          onUseSampleTemplate={() => {
            const current = samplePreview;
            setSamplePreview(null);
            handleGallerySelect({
              template: current.template,
              showPhoto: current.showPhoto,
              sample: current.sample,
              loadSampleContent: current.loadSampleContent,
            });
          }}
        />
      )}
    </div>
  );
}
