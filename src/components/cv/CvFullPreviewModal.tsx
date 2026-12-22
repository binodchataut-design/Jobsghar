import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import type { CvDocumentData, CvTemplateId } from '../../types/cv';
import {
  A4_HEIGHT_PX,
  A4_MARGIN_PX,
  A4_WIDTH_PX,
  EXPORT_RENDER_WIDTH_PX,
  computePageSlices,
  runCvQualityChecks,
  type CvCheckWarning,
} from '../../lib/cvPagination';
import {
  resolveTemplateDisplayText,
  useEffectiveCvTemplates,
} from '../../lib/cvTemplateStore';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../../lib/i18n';
import { ICON_TONE_META } from '../../lib/iconTones';
import { IconPod } from '../ui/icon-pod';
import { CvPreviewSheet } from './CvPreviewSheet';

interface CvFullPreviewModalProps {
  open: boolean;
  cv: CvDocumentData;
  onClose: () => void;
  onChangeTemplate?: (template: CvTemplateId) => void;
  onDownloadPdf?: () => Promise<void>;
  onDownloadDocx?: () => Promise<void>;
  onPrintSavePdf?: () => void;
  onPrintDirect?: () => void;
  onPrintViaIframe?: () => void;
  pdfBusy?: boolean;
  pdfProgress?: string;
  docxBusy?: boolean;
  exportError?: string;
  popupBlocked?: boolean;
  onPersistSnapshot?: () => void;
  readOnlySample?: boolean;
  sampleHeaderTitle?: string;
  onUseSampleTemplate?: () => void;
  useTemplateLabel?: string;
}

export function CvFullPreviewModal({
  open,
  cv,
  onClose,
  onChangeTemplate,
  onDownloadPdf,
  onDownloadDocx,
  onPrintSavePdf,
  onPrintDirect,
  onPrintViaIframe,
  pdfBusy = false,
  pdfProgress = '',
  docxBusy = false,
  exportError = '',
  popupBlocked = false,
  onPersistSnapshot,
  readOnlySample = false,
  sampleHeaderTitle,
  onUseSampleTemplate,
  useTemplateLabel,
}: CvFullPreviewModalProps) {
  const { lang } = useSiteLanguage();
  const rb = SITE_COPY[lang].resumeBuilder;
  const modal = rb.modal;
  const common = SITE_COPY[lang].common;
  const { templates: effectiveTemplates } = useEffectiveCvTemplates();

  const modalTemplates: Array<{ id: CvTemplateId; label: string }> = effectiveTemplates.map((t) => ({
    id: t.id,
    label: resolveTemplateDisplayText(t, lang, rb.templates).label,
  }));

  const measureHostRef = useRef<HTMLDivElement | null>(null);
  const scrollStageRef = useRef<HTMLDivElement | null>(null);

  const [slices, setSlices] = useState<Array<[number, number]>>([[0, 900]]);
  const [checks, setChecks] = useState<CvCheckWarning[]>([]);
  const [showCheckPanel, setShowCheckPanel] = useState(!readOnlySample);
  const [fitMode, setFitMode] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);
  const [fitScale, setFitScale] = useState(1);

  useEffect(() => {
    if (readOnlySample) {
      setShowCheckPanel(false);
    }
  }, [readOnlySample]);

  const recomputeLayoutAndChecks = useCallback(async () => {
    if (!open || !measureHostRef.current) return;
    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font readiness check failure
      }
    }
    await new Promise<void>((res) =>
      requestAnimationFrame(() => requestAnimationFrame(() => res()))
    );
    const hostEl = measureHostRef.current;
    if (!hostEl) return;
    const sheetEl =
      (hostEl.querySelector('.cv-sheet-print') as HTMLElement | null) ||
      (hostEl.firstElementChild as HTMLElement | null) ||
      hostEl;
    const nextSlices = computePageSlices(sheetEl);
    setSlices(nextSlices);
    if (!readOnlySample) {
      const nextChecks = runCvQualityChecks(cv, sheetEl, lang);
      setChecks(nextChecks);
    } else {
      setChecks([]);
    }
  }, [open, cv, lang, readOnlySample]);

  const computeFitScale = useCallback(() => {
    if (!scrollStageRef.current) return;
    const availableW = scrollStageRef.current.clientWidth - 28;
    if (availableW <= 100) return;
    // Allow fitting cleanly down to narrow mobile screens while capping auto-fit at 105%
    const ratio = Math.min(1.05, Math.max(0.36, availableW / A4_WIDTH_PX));
    setFitScale(ratio);
  }, []);

  useEffect(() => {
    if (!open) return;
    recomputeLayoutAndChecks();
  }, [open, cv, recomputeLayoutAndChecks]);

  useEffect(() => {
    if (!open) return;
    computeFitScale();
    const onResize = () => computeFitScale();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, showCheckPanel, computeFitScale]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const activeScale = fitMode ? fitScale : zoomPct / 100;
  const displayPct = Math.round(activeScale * 100);
  const totalPages = slices.length;
  const errorOrWarnCount = checks.filter((c) => c.severity !== 'info').length;
  const headerTitle = readOnlySample ? sampleHeaderTitle || rb.gallery.samplePreviewTitle : modal.title;
  const nepaliClass = lang === 'ne' ? 'font-nepali leading-[1.45] tracking-normal' : '';

  const handleZoomOut = () => {
    setFitMode(false);
    const base = fitMode ? Math.round(fitScale * 100) : zoomPct;
    const stepped = Math.max(50, Math.round((base - 15) / 5) * 5);
    setZoomPct(stepped);
  };

  const handleZoomIn = () => {
    setFitMode(false);
    const base = fitMode ? Math.round(fitScale * 100) : zoomPct;
    const stepped = Math.min(150, Math.max(50, Math.round((base + 15) / 5) * 5));
    setZoomPct(stepped);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={readOnlySample ? headerTitle : modal.dialogAria}
      className="fixed inset-0 z-50 flex flex-col bg-[#E8EEF6] text-[#1F2A37]"
    >
      {/* Top Preview Control Bar */}
      <header className="bg-white border-b border-[#D5E3F4] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Left: Title + Template Switcher (hidden in read-only sample mode) */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className={`font-heading text-sm sm:text-base font-bold text-[#1E4E8C] truncate ${nepaliClass}`}>
              {headerTitle}
            </span>
            {readOnlySample && (
              <span className={`px-2 py-0.5 rounded-full bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold ${nepaliClass}`}>
                {rb.gallery.sampleReadOnlyHint}
              </span>
            )}
            <span className="text-xs font-semibold text-[#5B6B7E] tabular-nums">
              {formatStatNumber(totalPages, lang)}{' '}
              {totalPages === 1 ? modal.pageSingular : modal.pagesPlural}
            </span>
          </div>

          {!readOnlySample && onChangeTemplate && (
            <div
              className="hidden md:inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F7FD] border border-primary-line"
              role="group"
              aria-label={modal.switchTemplateAria}
            >
              {modalTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTemplate(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    cv.template === t.id
                      ? 'bg-[#1E4E8C] text-white'
                      : 'text-[#1E4E8C] hover:bg-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Center: Zoom + Check my CV (Check my CV hidden in read-only sample mode) */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="inline-flex items-center rounded-xl bg-primary-soft border border-primary-line p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label={modal.zoomOutAria}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#EAF3FC] text-[#1E4E8C] cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold text-[#1F2A37] tabular-nums min-w-[44px] text-center">
              {formatStatNumber(displayPct, lang)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label={modal.zoomInAria}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg hover:bg-[#EAF3FC] text-[#1E4E8C] cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFitMode(true)}
              className={`ml-0.5 inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                fitMode
                  ? 'bg-[#1E4E8C] text-white'
                  : 'text-[#1E4E8C] hover:bg-[#EAF3FC]'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{modal.fitToWidth}</span>
              <span className="sm:hidden">{modal.fitShort}</span>
            </button>
          </div>

          {!readOnlySample && (
            <button
              type="button"
              onClick={() => setShowCheckPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
                errorOrWarnCount > 0
                  ? 'bg-[var(--tone-amber-bg)] border-[var(--tone-amber-fg)]/35 text-[var(--tone-amber-fg)] hover:opacity-90'
                  : 'bg-[var(--tone-green-bg)] border-[var(--tone-green-fg)]/30 text-[var(--tone-green-fg)] hover:opacity-90'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{modal.checkMyCv}</span>
              <span className="tabular-nums font-bold">
                ({formatStatNumber(checks.length, lang)})
              </span>
            </button>
          )}
        </div>

        {/* Right: Desktop Exports (or Sample CTA) + Close */}
        <div className="flex items-center gap-2">
          {readOnlySample ? (
            onUseSampleTemplate && (
              <button
                type="button"
                onClick={onUseSampleTemplate}
                className={`hidden sm:inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${nepaliClass}`}
              >
                {useTemplateLabel || rb.gallery.useTemplateBtn}
              </button>
            )
          ) : (
            <div className="hidden lg:flex items-center gap-1.5">
              {onPrintSavePdf && (
                <button
                  type="button"
                  onClick={onPrintSavePdf}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{rb.printSavePdfSharpest}</span>
                </button>
              )}
              {onDownloadPdf && (
                <button
                  type="button"
                  onClick={onDownloadPdf}
                  disabled={pdfBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] disabled:opacity-75 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {pdfBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{pdfBusy ? pdfProgress || 'PDF...' : rb.downloadPdf}</span>
                </button>
              )}
              {onDownloadDocx && (
                <button
                  type="button"
                  onClick={onDownloadDocx}
                  disabled={docxBusy}
                  title={cv.template === 'modern-photo' ? rb.docxSimplifiedNote : undefined}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] disabled:opacity-75 text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {docxBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  <span>{docxBusy ? `${rb.wordMini}...` : rb.wordShort}</span>
                </button>
              )}
              {onPrintDirect && (
                <button
                  type="button"
                  onClick={onPrintDirect}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-primary-line hover:border-[#4A90D9] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{rb.printCv}</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={modal.closeAria}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F2A37] text-xs font-semibold cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{common.close}</span>
          </button>
        </div>
      </header>

      {/* Mobile Template Switcher Row (hidden in read-only sample mode) */}
      {!readOnlySample && onChangeTemplate && (
        <div className="md:hidden bg-white border-b border-primary-line px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {modalTemplates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTemplate(t.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                cv.template === t.id
                  ? 'bg-[#1E4E8C] text-white'
                  : 'bg-[#F2F7FD] text-[#1E4E8C]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Subtle DOCX simplified layout note for modern-photo in export preview */}
      {!readOnlySample && cv.template === 'modern-photo' && (
        <div className="bg-primary-soft border-b border-primary-line px-4 py-1.5 text-center text-xs text-[#5B6B7E] shrink-0">
          {rb.docxSimplifiedNote}
        </div>
      )}

      {/* Notifications inside Modal (popup blocked / export error) */}
      {!readOnlySample && (popupBlocked || exportError) && (
        <div className="bg-white border-b border-primary-line px-4 py-2.5 space-y-2 shrink-0">
          {popupBlocked && (
            <div className="max-w-5xl mx-auto rounded-xl bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/30 px-3.5 py-2.5 text-xs text-[var(--tone-amber-fg)] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{modal.popupBlockedShort}</strong> {modal.popupBlockedHint}
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/resume-builder/print?autoprint=1"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onPersistSnapshot}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E4E8C] text-white font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{rb.openPrintView}</span>
                </a>
                {onPrintViaIframe && (
                  <button
                    type="button"
                    onClick={onPrintViaIframe}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[var(--tone-amber-fg)]/35 text-[var(--tone-amber-fg)] font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{rb.printInThisTab}</span>
                  </button>
                )}
              </div>
            </div>
          )}
          {exportError && (
            <div
              role="alert"
              className="max-w-5xl mx-auto rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-800 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}
        </div>
      )}

      {/* Main Content Body: Scrollable Paginated A4 Stage + Optional Check My CV Drawer */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Check My CV Panel (collapsible, sidebar on desktop / top drawer on mobile) */}
        {!readOnlySample && showCheckPanel && (
          <aside className="lg:w-80 xl:w-96 bg-white border-b lg:border-b-0 lg:border-r border-[#D5E3F4] overflow-y-auto max-h-[34vh] lg:max-h-none p-4 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF4FB]">
              <div className="flex items-center gap-2">
                <IconPod
                  size="sm"
                  look="soft"
                  tone={ICON_TONE_META.cvCheck.tone}
                  icon={ShieldCheck}
                />
                <h2 className="font-heading text-sm font-bold text-[#1E4E8C]">{modal.checkMyCv}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckPanel(false)}
                className="text-xs font-semibold text-[#5B6B7E] hover:text-[#1E4E8C] cursor-pointer"
              >
                {common.hide}
              </button>
            </div>

            {checks.length === 0 ? (
              <div className="rounded-xl bg-[var(--tone-green-bg)] border border-[var(--tone-green-fg)]/25 p-3.5 text-xs text-[var(--tone-green-fg)] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">{modal.allGoodTitle}</p>
                  <p className="opacity-90 leading-relaxed">
                    {modal.allGoodBody(formatStatNumber(totalPages, lang), totalPages !== 1)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-[#5B6B7E]">
                  {modal.reviewItemsHeader(formatStatNumber(checks.length, lang), checks.length !== 1)}
                </p>
                {checks.map((item) => {
                  const boxClass =
                    item.severity === 'error'
                      ? 'bg-[var(--tone-coral-bg)] border-[var(--tone-coral-fg)]/25 text-[var(--tone-coral-fg)]'
                      : item.severity === 'warning'
                        ? 'bg-[var(--tone-amber-bg)] border-[var(--tone-amber-fg)]/25 text-[var(--tone-amber-fg)]'
                        : 'bg-[#F4F9FE] border-primary-line text-[#1F2A37]';
                  const Icon =
                    item.severity === 'error'
                      ? AlertCircle
                      : item.severity === 'warning'
                        ? AlertTriangle
                        : Info;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 text-xs space-y-1 ${boxClass}`}
                    >
                      <div className="flex items-start gap-2 font-semibold">
                        <Icon className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{item.title}</span>
                      </div>
                      <p className="pl-6 leading-relaxed opacity-90">{item.tip}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}

        {/* Paginated A4 Pages Canvas (Pinch-zoomable & scrollable on mobile) */}
        <div
          ref={scrollStageRef}
          style={{ touchAction: 'pan-x pan-y pinch-zoom' }}
          className="flex-1 overflow-auto p-4 sm:p-8 space-y-6 flex flex-col items-center"
        >
          {slices.map(([startPx, endPx], pageIndex) => {
            const sliceHeightPx = Math.max(1, endPx - startPx);
            const scaledW = Math.round(A4_WIDTH_PX * activeScale);
            const scaledH = Math.round(A4_HEIGHT_PX * activeScale);

            return (
              <div key={`${pageIndex}-${startPx}-${endPx}`} className="flex flex-col items-center space-y-2 shrink-0">
                <span className="text-xs font-semibold text-[#4B5563] tabular-nums">
                  {modal.pageOf(
                    formatStatNumber(pageIndex + 1, lang),
                    formatStatNumber(totalPages, lang)
                  )}
                </span>

                {/* Scaled Page Outer Wrapper */}
                <div
                  style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
                  className="relative shrink-0"
                >
                  {/* Real A4 Sheet (794x1123 px) with 12mm (45px) margin & visible page border */}
                  <div
                    style={{
                      width: `${A4_WIDTH_PX}px`,
                      height: `${A4_HEIGHT_PX}px`,
                      padding: `${A4_MARGIN_PX}px`,
                      transform: `scale(${activeScale})`,
                      transformOrigin: 'top left',
                    }}
                    className="bg-white border border-[#B8C7DC] shadow-[0_10px_30px_rgba(30,78,140,0.14)] box-border"
                  >
                    {/* Exact Non-Cutting Printable Window */}
                    <div
                      style={{
                        width: `${EXPORT_RENDER_WIDTH_PX}px`,
                        height: `${sliceHeightPx}px`,
                        overflow: 'hidden',
                        position: 'relative',
                      }}
                    >
                      <div
                        style={{
                          width: `${EXPORT_RENDER_WIDTH_PX}px`,
                          transform: `translateY(-${startPx}px)`,
                        }}
                      >
                        <CvPreviewSheet cv={cv} forExport decorativePreview />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sticky Bottom Bar on Mobile / Tablet */}
      {readOnlySample ? (
        onUseSampleTemplate && (
          <div className="sm:hidden bg-white border-t border-[#D5E3F4] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={onUseSampleTemplate}
              className={`w-full min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold cursor-pointer transition-colors ${nepaliClass}`}
            >
              {useTemplateLabel || rb.gallery.useTemplateBtn}
            </button>
          </div>
        )
      ) : (
        <div className="lg:hidden bg-white border-t border-[#D5E3F4] px-3 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {onPrintSavePdf && (
            <button
              type="button"
              onClick={onPrintSavePdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E4E8C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{rb.savePdfSharpestShort}</span>
            </button>
          )}
          {onDownloadPdf && (
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={pdfBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2F73BF] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {pdfBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span>{pdfBusy ? 'PDF...' : rb.downloadPdf}</span>
            </button>
          )}
          {onDownloadDocx && (
            <button
              type="button"
              onClick={onDownloadDocx}
              disabled={docxBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{docxBusy ? `${rb.wordMini}...` : rb.wordMini}</span>
            </button>
          )}
          {onPrintDirect && (
            <button
              type="button"
              onClick={onPrintDirect}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-primary-line text-[#1E4E8C] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{rb.printShort}</span>
            </button>
          )}
        </div>
      )}

      {/* Offscreen Exact-Width Measurement Container (703px) for Reliable Breakpoints & Checks */}
      <div
        ref={measureHostRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-99999px',
          top: '0',
          width: `${EXPORT_RENDER_WIDTH_PX}px`,
          pointerEvents: 'none',
          visibility: 'hidden',
        }}
      >
        <CvPreviewSheet cv={cv} forExport decorativePreview />
      </div>
    </div>
  );
}
