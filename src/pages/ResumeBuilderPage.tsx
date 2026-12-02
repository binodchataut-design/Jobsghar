import { useState, useEffect } from 'react';
import {
  Download,
  FileText,
  Copy,
  Check,
  Lock,
  Trash2,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Edit3,
  Eye,
} from 'lucide-react';
import type { CvAccentId, CvDocumentData, CvFontSize, CvTemplateId } from '../types/cv';
import { CV_ACCENT_OPTIONS } from '../types/cv';
import {
  CV_FAQS,
  CV_WRITING_TIPS,
  createEmptyCvData,
  createSampleCvData,
} from '../lib/cvGuide';
import { Link } from '../lib/router';
import { CvFormEditor } from '../components/cv/CvFormEditor';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';

const STORAGE_KEY = 'jobsghar_cv_builder_v1';

const TEMPLATE_OPTIONS: { id: CvTemplateId; label: string; desc: string }[] = [
  { id: 'classic', label: 'Classic', desc: 'Black & white single column' },
  { id: 'modern-blue', label: 'Modern Blue', desc: 'Mild blue sidebar layout' },
  { id: 'compact', label: 'Compact', desc: 'Dense one-page layout' },
];

function hydrateSavedCv(raw: string): CvDocumentData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CvDocumentData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createEmptyCvData();
    return {
      ...base,
      ...parsed,
      personal: {
        ...base.personal,
        ...(parsed.personal || {}),
      },
      experiences: Array.isArray(parsed.experiences) ? parsed.experiences : base.experiences,
      education: Array.isArray(parsed.education) ? parsed.education : base.education,
      skills: Array.isArray(parsed.skills) ? parsed.skills : base.skills,
      languages: Array.isArray(parsed.languages) ? parsed.languages : base.languages,
      trainings: Array.isArray(parsed.trainings) ? parsed.trainings : base.trainings,
      projects: Array.isArray(parsed.projects) ? parsed.projects : base.projects,
      volunteering: Array.isArray(parsed.volunteering) ? parsed.volunteering : base.volunteering,
      references: Array.isArray(parsed.references) ? parsed.references : base.references,
    };
  } catch {
    return null;
  }
}

export function ResumeBuilderPage() {
  const [cv, setCv] = useState<CvDocumentData>(() => createEmptyCvData());
  const [hydrated, setHydrated] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [copiedText, setCopiedText] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  // Load saved browser CV draft after mount to preserve clean SSR hydration
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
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
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cv));
    } catch {
      // Ignore storage quota errors (for example, very large photo)
    }
  }, [cv, hydrated]);

  const notify = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(''), 2500);
  };

  const handleDownloadPdf = async () => {
    const { printCvDocument } = await import('../lib/cvPrint');
    printCvDocument(cv.personal.fullName);
  };

  const handleDownloadTxt = async () => {
    const { downloadCvTextFile } = await import('../lib/cvPrint');
    downloadCvTextFile(cv);
    notify('Downloaded plain-text CV (.txt).');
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
    setCv(createSampleCvData());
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
        window.localStorage.removeItem(STORAGE_KEY);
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
        <div className="pt-4 border-t border-[#DCE8F6] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1E4E8C] text-white shadow-xs'
                      : 'bg-white border border-[#DCE8F6] text-[#1F2A37] hover:border-[#4A90D9]'
                  }`}
                >
                  {tpl.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {/* 5 Blues/Neutrals Accent Picker */}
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
                        selected ? 'ring-2 ring-offset-2 ring-[#4A90D9] scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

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
          <p role="status" className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2">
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
        </div>

        {/* Sticky A4 Preview Column (always printed in @media print) */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 space-y-4 print:static print:w-full print:m-0 ${
            mobileTab === 'preview' ? 'block' : 'hidden lg:block print:block'
          }`}
        >
          {/* Download & Export Controls */}
          <div className="bg-white rounded-2xl border border-[#DCE8F6] shadow-[0_4px_16px_rgba(30,78,140,0.05)] p-4 space-y-2.5 print:hidden">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download as text (.txt)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#1F2A37] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                {copiedText ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedText ? 'Copied CV text' : 'Copy CV text'}</span>
              </button>
            </div>

            <p className="text-xs text-[#6B7A8C] leading-relaxed">
              Tip: In the print popup, set Destination to <strong>Save as PDF</strong> and uncheck{' '}
              <strong>Headers and footers</strong> under More settings for a clean ATS-friendly PDF.
            </p>
          </div>

          {/* Live A4 Sheet */}
          <CvPreviewSheet cv={cv} />

          {/* Browse Jobs Button at the end of the CV preview area */}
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
        </div>
      </div>

      {/* Mobile Floating Download PDF Button (compact, < 15% mobile viewport sticky total) */}
      <button
        type="button"
        onClick={handleDownloadPdf}
        className="lg:hidden print:hidden fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold shadow-lg cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Download PDF</span>
      </button>

      {/* Helper Content for Search: How to write a CV in Nepal & FAQs */}
      <section className="pt-6 border-t border-[#E2ECF7] space-y-10 print:hidden">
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
        message="This removes your saved CV details, work history, and photo from this browser. This cannot be undone."
        confirmLabel="Yes, clear all data"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={handleConfirmClearAll}
      />
    </div>
  );
}
