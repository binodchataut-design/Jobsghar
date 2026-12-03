import { useState, useEffect } from 'react';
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
  CV_FAQS,
  CV_WRITING_TIPS,
  GOVERNMENT_JOB_TIPS,
  createEmptyCvData,
  createSampleCvData,
} from '../lib/cvGuide';
import { Link } from '../lib/router';
import { CvFormEditor } from '../components/cv/CvFormEditor';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { CvFullPreviewModal } from '../components/cv/CvFullPreviewModal';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { AdSlot } from '../components/AdSlot';
import { trackResumeDownload } from '../lib/analytics';
import { CV_STORAGE_KEY, hydrateSavedCv } from './ResumePrintPage';

const TEMPLATE_OPTIONS: {
  id: CvTemplateId;
  label: string;
  desc: string;
  badge?: string;
}[] = [
  { id: 'classic', label: 'Classic', desc: 'Black & white single column' },
  { id: 'modern-blue', label: 'Modern Blue', desc: 'Mild blue sidebar layout' },
  { id: 'compact', label: 'Compact', desc: 'Dense one-page layout' },
  {
    id: 'loksewa',
    label: 'Nepal Government (Loksewa style)',
    desc: 'Formal bilingual B&W government CV',
    badge: 'Government jobs',
  },
];

export function ResumeBuilderPage() {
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
    setPdfProgress('Generating PDF...');
    try {
      const { downloadCvPdf } = await import('../lib/cvExportPdf');
      await downloadCvPdf(cv, (stage) => setPdfProgress(stage));
      trackResumeDownload({ format: 'pdf', template: cv.template });
      notify('Downloaded A4 PDF.');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Could not create PDF file (${err.message}). Please use "Print / Save as PDF (sharpest)" instead for crisp, selectable text.`
          : 'Could not create PDF file in this browser. Please use "Print / Save as PDF (sharpest)" instead.'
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
      notify('Downloaded editable Word (.docx) CV.');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Could not create Word (.docx): ${err.message}`
          : 'Could not create Word (.docx) file.'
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
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not open print dialog here. Open the print page in a new tab instead.'
      );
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
    notify('Loaded sample Nepal CV. Edit any field or switch templates.');
  };

  const handleStartFresh = () => {
    setCv((prev) => ({
      ...createEmptyCvData(),
      template: prev.template,
      accentColor: prev.accentColor,
      fontSize: prev.fontSize,
    }));
    notify('Started a fresh blank CV.');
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
    notify('Cleared all saved CV data from this device.');
  };

  const setTemplate = (template: CvTemplateId) => setCv((prev) => ({ ...prev, template }));
  const setAccent = (accentColor: CvAccentId) => setCv((prev) => ({ ...prev, accentColor }));
  const setFontSize = (fontSize: CvFontSize) => setCv((prev) => ({ ...prev, fontSize }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12 print:max-w-none print:p-0 print:m-0 print:space-y-0">
      {/* Header & Top Action Bar */}
      <section className="bg-gradient-to-br from-[#EAF3FC] via-white to-[#F4F9FE] rounded-3xl border border-[#DCE8F6] p-5 sm:p-8 space-y-5 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-heading text-2xl sm:text-4xl font-bold text-[#1E4E8C] leading-tight text-balance">
              Free Resume &amp; CV Builder for Nepal
            </h1>
            <p className="font-nepali text-sm sm:text-base text-[#4A90D9] font-medium">
              नेपाली तथा अंग्रेजी दुवैमा निःशुल्क र ATS-अनुकूल सीभी बनाउनुहोस्
            </p>
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1F2A37] bg-white border border-[#D4E6FA] rounded-xl px-3.5 py-2">
              <Lock className="w-4 h-4 text-[#4A90D9] shrink-0" />
              <span>Your CV data never leaves your device.</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setFullPreviewOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>Preview CV</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Load sample CV</span>
            </button>
            <button
              type="button"
              onClick={handleStartFresh}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[#1E4E8C] text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Start fresh</span>
            </button>
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear all data</span>
            </button>
          </div>
        </div>

        {/* Template, Accent Color & Font Size Controls */}
        <div className="pt-4 border-t border-[#DCE8F6] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Template Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#6B7A8C] mr-1">Template:</span>
            {TEMPLATE_OPTIONS.map((tpl) => {
              const active = cv.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplate(tpl.id)}
                  title={tpl.desc}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1E4E8C] text-white shadow-xs'
                      : 'bg-white border border-[#DCE8F6] text-[#1F2A37] hover:border-[#4A90D9]'
                  }`}
                >
                  <span>{tpl.label}</span>
                  {tpl.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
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
              <span className="text-xs font-medium text-[#6B7A8C]">
                Formal black &amp; white A4 layout
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#6B7A8C]">Color:</span>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="CV accent color">
                  {CV_ACCENT_OPTIONS.map((opt) => {
                    const selected = cv.accentColor === opt.id;
                    const swatchBg =
                      opt.id === 'deep-blue'
                        ? 'bg-[#1E4E8C]'
                        : opt.id === 'mild-blue'
                          ? 'bg-[#4A90D9]'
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
              <span className="text-xs font-semibold text-[#6B7A8C]">Font size:</span>
              <div className="inline-flex p-1 rounded-xl bg-white border border-[#DCE8F6]">
                {(['small', 'normal'] as CvFontSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setFontSize(size)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      cv.fontSize === size
                        ? 'bg-[#EAF3FC] text-[#1E4E8C]'
                        : 'text-[#6B7A8C] hover:text-[#1F2A37]'
                    }`}
                  >
                    {size}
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
      </section>

      {/* Mobile Edit / Preview Tabs */}
      <div
        role="tablist"
        aria-label="CV Builder view switch"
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
          <span>Edit</span>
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
          <span>Preview</span>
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save as PDF (sharpest)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] disabled:opacity-75 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {pdfBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{pdfBusy ? pdfProgress || 'Generating PDF...' : 'Download PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadDocx}
                disabled={docxBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] disabled:opacity-75 text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {docxBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>{docxBusy ? 'Creating Word...' : 'Download Word (.docx)'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintCv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print CV</span>
              </button>

              <button
                type="button"
                onClick={() => setFullPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#F2F7FD] border border-[#CFE0F5] hover:border-[#4A90D9] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview CV</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2A37] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {copiedText ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedText ? 'Copied text' : 'Copy CV text'}</span>
              </button>
            </div>

            <p className="text-xs text-[#6B7A8C] leading-relaxed">
              Use Print / Save as PDF (sharpest) for selectable text, Download PDF to save a file directly, Download Word (.docx) to edit, or Print CV for paper copies.
            </p>

            {popupBlocked && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 space-y-2">
                <p className="font-semibold">
                  Your browser blocked the print tab pop-up.
                </p>
                <p>
                  Allow pop-ups for this site in your browser address bar icon and try again, or
                  open the print view directly:
                </p>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <a
                    href="/resume-builder/print?autoprint=1"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={persistSnapshotNow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E4E8C] text-white font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open print view in new tab</span>
                  </a>
                  <button
                    type="button"
                    onClick={handlePrintDirectIframe}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print in this tab</span>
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
              <p className="text-sm font-semibold text-[#1E4E8C]">Ready to apply with your CV?</p>
              <p className="text-xs text-[#6B7A8C]">
                Explore verified openings across Kathmandu, Pokhara, and all 77 districts.
              </p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Browse jobs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <AdSlot placement="resume_ready" className="mt-4" />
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
          <span>Preview CV</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={pdfBusy}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] disabled:opacity-75 text-white text-xs font-semibold shadow-lg cursor-pointer"
        >
          {pdfBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          <span>{pdfBusy ? 'Creating PDF...' : 'Download PDF'}</span>
        </button>
      </div>

      {/* Helper Guides & FAQs */}
      <section className="pt-6 border-t border-[#E2ECF7] space-y-12 print:hidden">
        {/* General CV Tips */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C]">
              How to write a CV in Nepal
            </h2>
            <p className="text-sm sm:text-base text-[#6B7A8C] max-w-2xl">
              Practical formatting advice tailored for banks, IT companies, INGOs, hospitality, and
              corporate employers across Nepal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {CV_WRITING_TIPS.map((tip) => (
              <article
                key={tip.title}
                className="bg-white rounded-2xl border border-[#E2ECF7] p-5 space-y-2"
              >
                <h3 className="font-heading text-base font-bold text-[#1F2A37]">{tip.title}</h3>
                <p className="text-sm text-[#6B7A8C] leading-relaxed">{tip.body}</p>
              </article>
            ))}
          </div>
        </div>

        {/* Nepal Government Job Prep Guide */}
        <div className="space-y-4 bg-[#F8FBFF] rounded-3xl border border-[#DCE8F6] p-5 sm:p-8">
          <div className="space-y-2 max-w-3xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C]">
              Applying for government jobs in Nepal: what to prepare
            </h2>
            <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed">
              Note: Standard Lok Sewa Aayog (Public Service Commission) competitive exam
              applications are filled in online directly through their official PSC portal. You can
              use the <strong>Nepal Government (Loksewa style)</strong> template above as a complete
              preparation sheet to keep every BS/AD date and table ready, and as an application CV
              for ministries, municipalities, projects, and public offices that accept their own CV
              format.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {GOVERNMENT_JOB_TIPS.map((tip) => (
              <article
                key={tip.title}
                className="bg-white rounded-2xl border border-[#E2ECF7] p-5 space-y-2"
              >
                <h3 className="font-heading text-base font-bold text-[#1E4E8C]">{tip.title}</h3>
                <p className="text-sm text-[#6B7A8C] leading-relaxed">{tip.body}</p>
              </article>
            ))}
          </div>
        </div>

        {/* Frequently Asked Questions */}
        <div className="space-y-4">
          <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C]">
            Frequently Asked Questions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CV_FAQS.map((faq) => (
              <article
                key={faq.question}
                className="bg-[#F8FBFF] rounded-2xl border border-[#DCE8F6] p-5 space-y-2"
              >
                <h3 className="font-heading text-base font-bold text-[#1F2A37]">
                  {faq.question}
                </h3>
                <p className="text-sm text-[#6B7A8C] leading-relaxed">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>

        {/* Helpful Internal Links */}
        <div className="bg-[#EAF3FC] rounded-3xl border border-[#D4E6FA] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-heading text-xl font-bold text-[#1E4E8C]">
              Looking for jobs or procurement notices in Nepal?
            </h2>
            <p className="text-sm text-[#6B7A8C]">
              Browse active openings by district and category, or check latest AD/BS tender notices.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors"
            >
              <span>Browse Jobs</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/tenders"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#DCE8F6] hover:border-[#4A90D9] text-[#1E4E8C] text-sm font-semibold transition-colors"
            >
              <span>View Tenders</span>
            </Link>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear all saved CV data?"
        message="This removes your saved CV details, work history, government form entries, and photo from this browser. This cannot be undone."
        confirmLabel="Yes, clear all data"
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
    </div>
  );
}
