import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { Job } from '../../types/portal';
import type { CvDocumentData } from '../../types/cv';
import {
  buildCvImprovementReport,
  extractCvSignals,
  extractJobSignals,
  scoreMatch,
  setExtraSkillTerms,
  type CvImprovementReport,
  type MatchBand,
  type MatchResult,
} from '../../lib/jobMatch';
import { fetchCvSettings, type CvSettingsDoc } from '../../lib/cvTemplateStore';
import type { CvFileReadErrorCode } from '../../lib/cvFileReader';
import { Link } from '../../lib/router';
import { SITE_COPY, formatStatNumber, useSiteLanguage } from '../../lib/i18n';

const CV_BUILDER_STORAGE_KEY = 'jobsghar_cv_builder_v1';

interface CheckState {
  match: MatchResult;
  report: CvImprovementReport;
}

function getBandColors(band: MatchBand): {
  badge: string;
  bar: string;
} {
  if (band === 'strong') {
    return {
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      bar: 'bg-emerald-600',
    };
  }
  if (band === 'good') {
    return {
      badge: 'bg-[#EAF3FC] text-[#1E4E8C] border-[#C5DDF7]',
      bar: 'bg-[#2F73BF]',
    };
  }
  if (band === 'partial') {
    return {
      badge: 'bg-amber-50 text-amber-900 border-amber-200',
      bar: 'bg-[#F5A623]',
    };
  }
  return {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    bar: 'bg-rose-500',
  };
}

function hasNonEmptySavedDraft(raw: string): CvDocumentData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CvDocumentData> | null;
    if (!parsed || typeof parsed !== 'object') return null;
    const hasName = Boolean(parsed.personal?.fullName?.trim());
    const hasHeadline = Boolean(parsed.personal?.headline?.trim());
    const hasSummary = Boolean(parsed.summary?.trim());
    const hasSkills =
      Array.isArray(parsed.skills) && parsed.skills.some((s) => typeof s === 'string' && s.trim());
    const hasExp =
      Array.isArray(parsed.experiences) &&
      parsed.experiences.some(
        (e) =>
          Boolean(e?.jobTitle?.trim()) ||
          Boolean(e?.organization?.trim()) ||
          Boolean(e?.description?.trim())
      );
    if (!hasName && !hasHeadline && !hasSummary && !hasSkills && !hasExp) return null;
    return parsed as CvDocumentData;
  } catch {
    return null;
  }
}

export function JobCvCheckerCard({
  job,
  defaultCollapsed = false,
  className = '',
}: {
  job: Job;
  defaultCollapsed?: boolean;
  className?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;
  const textareaId = useId();
  const fileInputId = useId();

  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [cvSettings, setCvSettings] = useState<CvSettingsDoc | null>(null);

  const [pastedText, setPastedText] = useState('');
  const [readingFile, setReadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<CheckState | null>(null);
  const [barWidth, setBarWidth] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Client-only hydration: check whether a builder draft exists & load admin CV settings; clear memory on unmount
  useEffect(() => {
    setMounted(true);
    let active = true;
    try {
      const raw = window.localStorage.getItem(CV_BUILDER_STORAGE_KEY);
      if (raw && hasNonEmptySavedDraft(raw)) {
        setHasSavedDraft(true);
      }
    } catch {
      // Ignore storage errors
    }

    fetchCvSettings()
      .then((cfg) => {
        if (!active) return;
        setCvSettings(cfg);
        if (cfg?.extraSkillTerms) {
          setExtraSkillTerms(cfg.extraSkillTerms);
        }
      })
      .catch(() => {
        // Silent fallback to defaults
      });

    return () => {
      active = false;
      setPastedText('');
      setResult(null);
      setErrorMsg('');
    };
  }, []);

  // Reset in-memory result if user navigates to another job
  useEffect(() => {
    setResult(null);
    setErrorMsg('');
    setPastedText('');
    setBarWidth(0);
  }, [job.id]);

  // Animate progress bar once when result arrives
  useEffect(() => {
    if (!result) {
      setBarWidth(0);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setBarWidth(Math.max(4, result.match.score));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [result]);

  if (cvSettings?.cvCheckerEnabled === false) {
    return null;
  }

  const maxUploadMb = cvSettings?.cvCheckerMaxMb ?? 5;

  const mapReadError = (code: CvFileReadErrorCode): string => {
    switch (code) {
      case 'too-large':
        return copy.errTooLarge;
      case 'unsupported-type':
        return copy.errUnsupported;
      case 'empty-file':
        return copy.errEmptyFile;
      case 'password-pdf':
        return copy.errPasswordPdf;
      case 'scanned-pdf':
        return copy.errScannedPdf;
      default:
        return copy.errUnreadable;
    }
  };

  const evaluateSource = (source: CvDocumentData | string) => {
    const jobSignals = extractJobSignals(job);
    const cvSignals = extractCvSignals(source);
    const match = scoreMatch(cvSignals, jobSignals);
    const report = buildCvImprovementReport(cvSignals, jobSignals, match, job.title, lang);
    setErrorMsg('');
    setResult({ match, report });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setReadingFile(true);
    try {
      // Dynamic import keeps pdfjs-dist and mammoth out of the JobDetailPage bundle
      const { extractTextFromCvFile } = await import('../../lib/cvFileReader');
      const res = await extractTextFromCvFile(file, maxUploadMb * 1024 * 1024);
      if (!res.ok) {
        setErrorMsg(mapReadError(res.code));
        return;
      }
      evaluateSource(res.text);
    } catch {
      setErrorMsg(copy.errUnreadable);
    } finally {
      setReadingFile(false);
    }
  };

  const handleCheckPasted = () => {
    if (!pastedText.trim()) {
      setErrorMsg(copy.errPasteEmpty);
      return;
    }
    evaluateSource(pastedText);
  };

  const handleUseBuilderDraft = () => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(CV_BUILDER_STORAGE_KEY);
      const draft = raw ? hasNonEmptySavedDraft(raw) : null;
      if (!draft) {
        setHasSavedDraft(false);
        return;
      }
      evaluateSource(draft);
    } catch {
      setErrorMsg(copy.errUnreadable);
    }
  };

  const handleClear = () => {
    setPastedText('');
    setResult(null);
    setErrorMsg('');
    setBarWidth(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Static SSR shell (title + description only, zero window/File access)
  if (!mounted) {
    return (
      <section
        aria-label={copy.checkerTitle}
        className={`bg-white rounded-2xl border border-[#DCE8F6] p-5 sm:p-6 space-y-2 ${className}`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0">
            <FileSearch className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 className="font-heading text-base font-bold text-[#1F2A37] leading-[1.4]">
            {copy.checkerTitle}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[#5B6B7E] leading-[1.5]">{copy.checkerDesc}</p>
      </section>
    );
  }

  const bandColors = result ? getBandColors(result.match.band) : null;
  const pctStr = result ? formatStatNumber(result.match.score, lang) : '0';
  const bandTitle = result
    ? result.match.band === 'strong'
      ? copy.bandStrongPct(pctStr)
      : result.match.band === 'good'
        ? copy.bandGoodPct(pctStr)
        : result.match.band === 'partial'
          ? copy.bandPartialPct(pctStr)
          : copy.bandLowPct(pctStr)
    : '';

  const groupedSections = result
    ? [
        { key: 'skills', label: copy.groupSkills, data: result.report.skills },
        { key: 'experience', label: copy.groupExperience, data: result.report.experience },
        { key: 'education', label: copy.groupEducation, data: result.report.education },
        { key: 'languages', label: copy.groupLanguages, data: result.report.languages },
        { key: 'location', label: copy.groupLocation, data: result.report.location },
      ].filter((g) => g.data.found.length > 0 || g.data.missing.length > 0)
    : [];

  return (
    <section
      aria-label={copy.checkerTitle}
      className={`bg-white rounded-2xl border border-[#DCE8F6] overflow-hidden ${className}`}
    >
      {/* Header (collapsible toggle on phones, static header on desktop) */}
      {defaultCollapsed ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="w-full min-h-[56px] px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FBFF] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F73BF] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0">
              <FileSearch className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-heading text-base font-bold text-[#1F2A37] leading-[1.4]">
                {copy.checkerTitle}
              </h2>
              {!expanded && (
                <p className="text-xs text-[#5B6B7E] leading-[1.45] line-clamp-1">
                  {copy.checkerDesc}
                </p>
              )}
            </div>
          </div>
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#1E4E8C] shrink-0">
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>
      ) : (
        <div className="px-5 pt-5 pb-3 space-y-1.5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0">
              <FileSearch className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="font-heading text-base font-bold text-[#1F2A37] leading-[1.4]">
              {copy.checkerTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#5B6B7E] leading-[1.5]">{copy.checkerDesc}</p>
        </div>
      )}

      {expanded && (
        <div
          className={`px-5 pb-5 space-y-4 ${
            defaultCollapsed ? 'pt-1 border-t border-[#EEF4FB]' : ''
          }`}
        >
          {defaultCollapsed && (
            <p className="text-xs sm:text-sm text-[#5B6B7E] leading-[1.5] pt-2">
              {copy.checkerDesc}
            </p>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 flex items-start gap-2 leading-[1.5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* INPUT VIEW */}
          {!result && (
            <div className="space-y-3.5">
              {/* (a) Upload CV */}
              <div>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={readingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#C5DDF7] text-[#1E4E8C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                >
                  {readingFile ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>{copy.readingFile}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{copy.uploadCvBtn}</span>
                    </>
                  )}
                </button>
                <p className="mt-1 text-[11px] text-[#5B6B7E] text-center leading-[1.4]">
                  {copy.uploadCvHint}
                </p>
              </div>

              {/* (c) Use my resume from the builder (only if saved draft exists) */}
              {hasSavedDraft && (
                <button
                  type="button"
                  onClick={handleUseBuilderDraft}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#DCE8F6] hover:border-[#2F73BF] text-[#1E4E8C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
                  <span>{copy.useBuilderDraftBtn}</span>
                </button>
              )}

              {/* (b) Paste CV text */}
              <div className="space-y-2 pt-1 border-t border-[#EEF4FB]">
                <label
                  htmlFor={textareaId}
                  className="block text-xs font-semibold text-[#1F2A37] leading-[1.4]"
                >
                  {copy.pasteCvLabel}
                </label>
                <textarea
                  id={textareaId}
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={copy.pasteCvPlaceholder}
                  className="w-full rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] focus:bg-white focus:border-[#2F73BF] focus:outline-none p-3 text-xs sm:text-sm text-[#1F2A37] leading-[1.5] resize-y"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCheckPasted}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-all"
                  >
                    {copy.checkBtn}
                  </button>
                  {pastedText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] hover:bg-[#F8FBFF] text-[#5B6B7E] text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] transition-colors"
                    >
                      {copy.clearBtn}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* RESULT PANEL */}
          {result && bandColors && (
            <div aria-live="polite" className="space-y-4">
              {/* Score Header + Progress Bar */}
              <div className="rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-bold leading-[1.4] tabular-nums ${bandColors.badge}`}
                  >
                    {bandTitle}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={result.match.score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={bandTitle}
                  className="w-full h-2.5 rounded-full bg-[#DCEBFA] overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${bandColors.bar}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <p className="text-[11px] text-[#5B6B7E] leading-[1.45]">
                  {copy.notHiringPrediction}
                </p>
              </div>

              {/* Limited job detail warning */}
              {result.match.limited && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2 leading-[1.5]">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <span>{copy.limitedJobRoughNote}</span>
                </div>
              )}

              {/* Grouped Found & Missing Chips */}
              {groupedSections.length > 0 && (
                <div className="space-y-3">
                  {groupedSections.map((group) => (
                    <div key={group.key} className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#5B6B7E] leading-[1.4]">
                        {group.label}
                      </p>

                      {group.data.found.length > 0 && (
                        <div className="space-y-1">
                          <span className="sr-only">{copy.foundHeading}</span>
                          <div className="flex flex-wrap gap-1.5">
                            {group.data.found.map((item) => (
                              <span
                                key={`f-${item}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-medium leading-[1.4]"
                              >
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{item}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {group.data.missing.length > 0 && (
                        <div className="space-y-1">
                          <span className="sr-only">{copy.missingHeading}</span>
                          <div className="flex flex-wrap gap-1.5">
                            {group.data.missing.map((item) => (
                              <span
                                key={`m-${item}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-medium leading-[1.4]"
                              >
                                <AlertTriangle
                                  className="w-3.5 h-3.5 text-amber-600 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{item}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* What to Improve */}
              <div className="rounded-xl border border-[#E2ECF7] bg-white p-3.5 space-y-2">
                <h3 className="font-heading text-xs font-bold text-[#1E4E8C] flex items-center gap-1.5 leading-[1.4]">
                  <Sparkles className="w-3.5 h-3.5 text-[#F5A623] shrink-0" aria-hidden="true" />
                  <span>{copy.improveHeading}</span>
                </h3>
                <ul className="space-y-1.5 list-disc pl-4 text-xs text-[#1F2A37] leading-[1.5]">
                  {result.report.suggestions.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
                <p className="text-[11px] font-semibold text-[#5B6B7E] pt-1 leading-[1.45]">
                  {copy.onlyAddTrueNote}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2">
                <Link
                  to={`/resume-builder/editor?job=${encodeURIComponent(job.slug)}`}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                >
                  <span>{copy.improveInBuilderBtn}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={handleClear}
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#DCE8F6] hover:bg-[#EAF3FC] text-[#1E4E8C] text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.checkAnotherBtn}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
