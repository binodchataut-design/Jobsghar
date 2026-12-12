import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileSearch,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { Job } from '../../types/portal';
import type { CvDocumentData } from '../../types/cv';
import {
  buildCvImprovementReport,
  extractCvSignals,
  extractJobSignals,
  matchJobsForCv,
  scoreMatch,
  setExtraSkillTerms,
  type CvImprovementReport,
  type CvSignals,
  type JobSignals,
  type MatchBand,
  type MatchResult,
  type RankedJobMatch,
} from '../../lib/jobMatch';
import { cvDocumentToPlainText, evaluateCvHealth, type CvHealthResult } from '../../lib/cvHealth';
import { fetchCvSettings, type CvSettingsDoc } from '../../lib/cvTemplateStore';
import type { CvFileReadErrorCode } from '../../lib/cvFileReader';
import { Link } from '../../lib/router';
import { SITE_COPY, formatStatNumber, translateLocation, useSiteLanguage } from '../../lib/i18n';

export const CV_BUILDER_STORAGE_KEY = 'jobsghar_cv_builder_v1';

export interface CvMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  job?: Job;
  jobs?: Job[];
  todayAd?: string;
}

interface EvaluationSession {
  cvSignals: CvSignals;
  health: CvHealthResult;
  singleMatch: {
    job: Job;
    jobSignals: JobSignals;
    match: MatchResult;
    report: CvImprovementReport;
  } | null;
  topMatches: Array<{
    ranked: RankedJobMatch;
    jobSignals: JobSignals;
    report: CvImprovementReport;
  }>;
}

function getTodayIsoAd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function readBuilderDraftFromStorage(): CvDocumentData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CV_BUILDER_STORAGE_KEY);
    if (!raw) return null;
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

function getBandVisuals(band: MatchBand): {
  stroke: string;
  bar: string;
  badge: string;
} {
  if (band === 'strong') {
    return {
      stroke: '#16A34A',
      bar: 'bg-[#16A34A]',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (band === 'good') {
    return {
      stroke: '#2F73BF',
      bar: 'bg-[#2F73BF]',
      badge: 'bg-[#EAF3FC] text-[#1E4E8C] border-[#C5DDF7]',
    };
  }
  if (band === 'partial') {
    return {
      stroke: '#D97706',
      bar: 'bg-[#F5A623]',
      badge: 'bg-amber-50 text-amber-900 border-amber-200',
    };
  }
  return {
    stroke: '#DC2626',
    bar: 'bg-rose-600',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
  };
}

function getBreakdownTone(pct: number): {
  bar: string;
  pill: string;
  tier: 'strong' | 'ok' | 'weak';
} {
  if (pct >= 75) {
    return {
      bar: 'bg-[#16A34A]',
      pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      tier: 'strong',
    };
  }
  if (pct >= 45) {
    return {
      bar: 'bg-[#2F73BF]',
      pill: 'bg-[#EAF3FC] text-[#1E4E8C] border-[#C5DDF7]',
      tier: 'ok',
    };
  }
  return {
    bar: 'bg-[#D97706]',
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
    tier: 'weak',
  };
}

function uniqueItems(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function CvMatchModal({
  isOpen,
  onClose,
  job,
  jobs = [],
  todayAd,
}: CvMatchModalProps) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].resumeBuilder.jobMatch;
  const headingId = useId();
  const fileInputId = useId();
  const pasteAreaId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [savedDraft, setSavedDraft] = useState<CvDocumentData | null>(null);
  const [cvSettings, setCvSettings] = useState<CvSettingsDoc | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [readingFile, setReadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [session, setSession] = useState<EvaluationSession | null>(null);
  const [selectedListIdx, setSelectedListIdx] = useState(0);
  const [showAllMatched, setShowAllMatched] = useState(false);
  const [showAllMissing, setShowAllMissing] = useState(false);
  const [barsReady, setBarsReady] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const effectiveTodayAd = todayAd || getTodayIsoAd();
  const maxUploadMb = cvSettings?.cvCheckerMaxMb ?? 5;

  const resetSession = useCallback(() => {
    setSession(null);
    setSelectedListIdx(0);
    setErrorMsg('');
    setPastedText('');
    setShowPasteBox(false);
    setShowAllMatched(false);
    setShowAllMissing(false);
    setBarsReady(false);
    setIsDragging(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleClose = useCallback(() => {
    resetSession();
    onClose();
  }, [onClose, resetSession]);

  // Detect prefers-reduced-motion cleanly on client
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Load draft availability & public cvSettings when dialog opens
  useEffect(() => {
    if (!isOpen) return;
    setSavedDraft(readBuilderDraftFromStorage());
    let active = true;
    fetchCvSettings()
      .then((cfg) => {
        if (!active) return;
        setCvSettings(cfg);
        if (cfg?.extraSkillTerms) {
          setExtraSkillTerms(cfg.extraSkillTerms);
        }
      })
      .catch(() => {
        // Keep defaults silently
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Scroll lock, focus management, Esc close, and focus trap
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, handleClose]);

  // Trigger bar & gauge fill animation (instant when prefers-reduced-motion is set)
  useEffect(() => {
    if (!session) {
      setBarsReady(false);
      return;
    }
    if (prefersReducedMotion) {
      setBarsReady(true);
      return;
    }
    setBarsReady(false);
    const raf = window.requestAnimationFrame(() => {
      setBarsReady(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [session, selectedListIdx, prefersReducedMotion]);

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

  const evaluateSource = useCallback(
    (source: CvDocumentData | string) => {
      const cvSignals = extractCvSignals(source);
      const healthText = typeof source === 'string' ? source : cvDocumentToPlainText(source);
      const health = evaluateCvHealth(healthText, lang);

      if (job) {
        const jobSignals = extractJobSignals(job);
        const match = scoreMatch(cvSignals, jobSignals);
        const report = buildCvImprovementReport(cvSignals, jobSignals, match, job.title, lang);
        setSession({
          cvSignals,
          health,
          singleMatch: { job, jobSignals, match, report },
          topMatches: [],
        });
      } else {
        const ranked = matchJobsForCv(cvSignals, jobs, effectiveTodayAd).slice(0, 5);
        const topMatches = ranked.map((r) => {
          const jobSignals = extractJobSignals(r.job);
          const report = buildCvImprovementReport(
            cvSignals,
            jobSignals,
            r.match,
            r.job.title,
            lang
          );
          return { ranked: r, jobSignals, report };
        });
        setSession({
          cvSignals,
          health,
          singleMatch: null,
          topMatches,
        });
      }

      setSelectedListIdx(0);
      setShowAllMatched(false);
      setShowAllMissing(false);
      setErrorMsg('');
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    },
    [job, jobs, effectiveTodayAd, lang, prefersReducedMotion]
  );

  const processFile = async (file: File) => {
    setErrorMsg('');
    setReadingFile(true);
    try {
      // Dynamically loaded only when user selects/drops a file
      const { extractTextFromCvFile } = await import('../../lib/cvFileReader');
      const res = await extractTextFromCvFile(file, maxUploadMb * 1024 * 1024);
      if (!res.ok) {
        setErrorMsg(mapReadError(res.code));
        if (res.code === 'scanned-pdf') {
          setShowPasteBox(true);
        }
        return;
      }
      evaluateSource(res.text);
    } catch {
      setErrorMsg(copy.errUnreadable);
    } finally {
      setReadingFile(false);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file || readingFile) return;
    await processFile(file);
  };

  const handleUseBuilderDraft = () => {
    const draft = readBuilderDraftFromStorage();
    if (!draft) {
      setSavedDraft(null);
      return;
    }
    evaluateSource(draft);
  };

  const handleCheckPasted = () => {
    if (!pastedText.trim()) {
      setErrorMsg(copy.errPasteEmpty);
      return;
    }
    evaluateSource(pastedText);
  };

  const activeJobContext = useMemo(() => {
    if (!session) return null;
    if (session.singleMatch) {
      return {
        job: session.singleMatch.job,
        jobSignals: session.singleMatch.jobSignals,
        match: session.singleMatch.match,
        report: session.singleMatch.report,
      };
    }
    const chosen = session.topMatches[selectedListIdx] || session.topMatches[0];
    if (!chosen) return null;
    return {
      job: chosen.ranked.job,
      jobSignals: chosen.jobSignals,
      match: chosen.ranked.match,
      report: chosen.report,
    };
  }, [session, selectedListIdx]);

  const chipLists = useMemo(() => {
    if (!activeJobContext) return { matched: [] as string[], missing: [] as string[] };
    const { match, report } = activeJobContext;

    const matched = uniqueItems([
      ...report.skills.found,
      ...report.experience.found,
      ...report.education.found,
      ...report.languages.found,
      ...report.location.found,
      ...match.matched,
    ]);

    const sortedMissingSkills = [...report.missingSkillGains]
      .sort((a, b) => b.estimatedGain - a.estimatedGain)
      .map((item) => item.skill);

    const missing = uniqueItems([
      ...sortedMissingSkills,
      ...report.experience.missing,
      ...report.education.missing,
      ...report.languages.missing,
      ...report.location.missing,
    ]);

    return { matched, missing };
  }, [activeJobContext]);

  const prioritizedActions = useMemo(() => {
    if (!activeJobContext) return [];
    const { report } = activeJobContext;
    const ne = lang === 'ne';

    const items: Array<{ text: string; gainBadge?: string }> = [];
    const positiveGains = [...report.missingSkillGains]
      .filter((g) => g.estimatedGain > 0)
      .sort((a, b) => b.estimatedGain - a.estimatedGain)
      .slice(0, 3);

    for (const gain of positiveGains) {
      items.push({
        text: ne
          ? `तपाईंले ${gain.skill} प्रयोग गर्नुभएको छ भने सीप खण्डमा थप्नुहोस्।`
          : `Add ${gain.skill} to your Skills section if you have used it.`,
        gainBadge: `${gain.estimateLabel}`,
      });
    }

    for (const tip of report.suggestions) {
      if (items.length >= 6) break;
      const alreadyCoversGain = positiveGains.some((g) => tip.includes(g.skill));
      if (!alreadyCoversGain) {
        items.push({ text: tip });
      }
    }

    return items.slice(0, 6);
  }, [activeJobContext, lang]);

  if (!isOpen) return null;

  const bandLabel = (band: MatchBand) =>
    band === 'strong'
      ? copy.popupBandStrongLabel
      : band === 'good'
        ? copy.popupBandGoodLabel
        : band === 'partial'
          ? copy.popupBandPartialLabel
          : copy.popupBandLowLabel;

  const bandVerdict = (band: MatchBand) =>
    band === 'strong'
      ? copy.popupOverallVerdictStrong
      : band === 'good'
        ? copy.popupOverallVerdictGood
        : band === 'partial'
          ? copy.popupOverallVerdictPartial
          : copy.popupOverallVerdictLow;

  const activeMatch = activeJobContext?.match;
  const activeVisuals = activeMatch ? getBandVisuals(activeMatch.band) : null;
  const gaugeRadius = 52;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const displayedScore = activeMatch && barsReady ? activeMatch.score : 0;
  const gaugeOffset = gaugeCircumference * (1 - displayedScore / 100);

  const langReasonText = activeJobContext
    ? activeJobContext.jobSignals.languages.length === 0
      ? copy.popupLangReasonNone
      : activeJobContext.match.breakdown.languages >= 80
        ? copy.popupLangReasonMatched
        : copy.popupLangReasonPartial
    : '';

  const breakdownRows = activeJobContext
    ? [
        {
          id: 'role',
          label: copy.popupDimRole,
          pct: activeJobContext.match.breakdown.role,
          reason: activeJobContext.match.reasons.role,
        },
        {
          id: 'skills',
          label: copy.popupDimSkills,
          pct: activeJobContext.match.breakdown.skills,
          reason: activeJobContext.match.reasons.skills,
        },
        {
          id: 'experience',
          label: copy.popupDimExperience,
          pct: activeJobContext.match.breakdown.experience,
          reason: activeJobContext.match.reasons.experience,
        },
        {
          id: 'education',
          label: copy.popupDimEducation,
          pct: activeJobContext.match.breakdown.education,
          reason: activeJobContext.match.reasons.education,
        },
        {
          id: 'languages',
          label: copy.popupDimLanguages,
          pct: activeJobContext.match.breakdown.languages,
          reason: langReasonText,
        },
        {
          id: 'location',
          label: copy.popupDimLocation,
          pct: activeJobContext.match.breakdown.location,
          reason: activeJobContext.match.reasons.location,
        },
      ]
    : [];

  const matchedLimit = 12;
  const missingLimit = 12;
  const visibleMatched = showAllMatched
    ? chipLists.matched
    : chipLists.matched.slice(0, matchedLimit);
  const visibleMissing = showAllMissing
    ? chipLists.missing
    : chipLists.missing.slice(0, missingLimit);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 backdrop-blur-[2px] sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-4xl bg-white sm:rounded-2xl shadow-2xl border-0 sm:border sm:border-[#DCE8F6] flex flex-col overflow-hidden"
      >
        {/* Modal Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E2ECF7] bg-[#F8FBFF]">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0 mt-0.5">
              <FileSearch className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id={headingId}
                className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] leading-[1.4] break-words"
              >
                {job ? copy.checkerTitle : copy.popupModalTitle}
              </h2>
              <p className="text-xs text-[#5B6B7E] leading-[1.45] truncate">
                {job ? `${job.title} — ${job.company}` : copy.popupListSubtitle}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleClose}
            aria-label={copy.popupModalCloseAria}
            className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-[#5B6B7E] hover:text-[#1F2A37] hover:bg-[#EAF3FC] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4 sm:py-6 space-y-5"
        >
          {/* Privacy Assurance Banner */}
          <div className="rounded-xl bg-[#EAF3FC] border border-[#C5DDF7] px-3.5 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm text-[#1E4E8C] leading-[1.5]">
            <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
            <span className="font-medium">{copy.popupBrowserPrivacy}</span>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5 leading-[1.5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: CHOOSE SOURCE */}
          {!session && (
            <div className="space-y-4">
              <h3 className="font-heading text-sm sm:text-base font-bold text-[#1F2A37] leading-[1.4]">
                {copy.popupStepChoose}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option 1: Drag & Drop / Tap Upload CV */}
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                  className={`rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-3 transition-colors ${
                    isDragging
                      ? 'border-[#2F73BF] bg-[#EAF3FC]'
                      : 'border-[#C5DDF7] bg-[#F8FBFF] hover:border-[#2F73BF]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    id={fileInputId}
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    onChange={handleFileInput}
                    className="hidden"
                  />
                  <span className="w-11 h-11 rounded-xl bg-white border border-[#DCE8F6] text-[#2F73BF] inline-flex items-center justify-center shadow-2xs">
                    {readingFile ? (
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#1F2A37] leading-[1.45]">
                      {readingFile
                        ? copy.readingFile
                        : isDragging
                          ? copy.popupDropActive
                          : copy.popupDropPrompt}
                    </p>
                    <p className="text-xs text-[#5B6B7E] leading-[1.45]">{copy.uploadCvHint}</p>
                  </div>
                  <button
                    type="button"
                    disabled={readingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                  >
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{copy.uploadCvBtn}</span>
                  </button>
                </div>

                {/* Option 2: Use CV from Builder */}
                <div className="rounded-2xl border border-[#DCE8F6] bg-white p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] inline-flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" strokeWidth={1.85} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="font-heading text-sm sm:text-base font-bold text-[#1F2A37] leading-[1.4]">
                        {copy.useBuilderDraftBtn}
                      </p>
                      {savedDraft ? (
                        <p className="text-xs text-[#5B6B7E] leading-[1.5] break-words">
                          {[savedDraft.personal?.fullName, savedDraft.personal?.headline]
                            .filter(Boolean)
                            .join(' · ') || 'jobsghar_cv_builder_v1'}
                        </p>
                      ) : (
                        <p className="text-xs text-[#5B6B7E] leading-[1.5]">
                          {copy.popupNoDraftHint}
                        </p>
                      )}
                    </div>
                  </div>

                  {savedDraft ? (
                    <button
                      type="button"
                      onClick={handleUseBuilderDraft}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#C5DDF7] text-[#1E4E8C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                    >
                      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{copy.useBuilderDraftBtn}</span>
                    </button>
                  ) : (
                    <Link
                      to="/resume-builder"
                      onClick={handleClose}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#DCE8F6] text-[#1E4E8C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                    >
                      <span>{copy.popupCreateBuilderFirst}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>

              {/* Fallback Paste CV Toggle */}
              <div className="pt-1 border-t border-[#EEF4FB]">
                <button
                  type="button"
                  onClick={() => setShowPasteBox((v) => !v)}
                  aria-expanded={showPasteBox}
                  className="min-h-[44px] px-2 text-xs sm:text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] rounded-lg"
                >
                  <span>{copy.popupOrPasteToggle}</span>
                  {showPasteBox ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                {showPasteBox && (
                  <div className="mt-2 space-y-2.5">
                    <label
                      htmlFor={pasteAreaId}
                      className="block text-xs font-semibold text-[#1F2A37] leading-[1.4]"
                    >
                      {copy.pasteCvLabel}
                    </label>
                    <textarea
                      id={pasteAreaId}
                      rows={5}
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder={copy.pasteCvPlaceholder}
                      className="w-full rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] focus:bg-white focus:border-[#2F73BF] focus:outline-none p-3 text-xs sm:text-sm text-[#1F2A37] leading-[1.5] resize-y"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCheckPasted}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                      >
                        {copy.checkBtn}
                      </button>
                      {pastedText.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => setPastedText('')}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE8F6] bg-white hover:bg-[#F8FBFF] text-[#5B6B7E] text-xs font-semibold cursor-pointer transition-colors"
                        >
                          {copy.clearBtn}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: REPORT VIEW */}
          {session && (
            <div aria-live="polite" className="space-y-5">
              {/* Selected Job Context indicator in List Mode */}
              {!job && activeJobContext && (
                <div className="rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm text-[#1F2A37] leading-[1.45] min-w-0">
                    <span className="text-[#5B6B7E]">{copy.popupShowingBreakdownFor}: </span>
                    <span className="font-bold text-[#1E4E8C] break-words">
                      {activeJobContext.job.title}
                    </span>
                    <span className="text-[#5B6B7E]"> · {activeJobContext.job.company}</span>
                  </div>
                  <Link
                    to={`/jobs/${activeJobContext.job.slug}`}
                    onClick={handleClose}
                    className="min-h-[44px] inline-flex items-center gap-1 text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C] whitespace-nowrap shrink-0"
                  >
                    <span>{copy.viewJob}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              {/* a) Big Circular Gauge + Overall Verdict */}
              {activeMatch && activeVisuals && activeJobContext && (
                <section className="rounded-2xl border border-[#DCE8F6] bg-[#F8FBFF] p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                    {/* SVG Circular Gauge */}
                    <div
                      className="relative w-[132px] h-[132px] shrink-0 flex items-center justify-center"
                      role="img"
                      aria-label={`${bandLabel(activeMatch.band)} ${formatStatNumber(activeMatch.score, lang)}%`}
                    >
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
                        <circle
                          cx="64"
                          cy="64"
                          r={gaugeRadius}
                          fill="none"
                          stroke="#DCEBFA"
                          strokeWidth="10"
                        />
                        <circle
                          cx="64"
                          cy="64"
                          r={gaugeRadius}
                          fill="none"
                          stroke={activeVisuals.stroke}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={gaugeCircumference}
                          strokeDashoffset={gaugeOffset}
                          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                        <span className="font-heading text-3xl font-extrabold text-[#1F2A37] tabular-nums leading-none">
                          {formatStatNumber(activeMatch.score, lang)}%
                        </span>
                        <span className="mt-1 text-[11px] font-bold text-[#5B6B7E] leading-tight">
                          {bandLabel(activeMatch.band)}
                        </span>
                      </div>
                    </div>

                    {/* Band & Verdict */}
                    <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold leading-[1.4] tabular-nums ${activeVisuals.badge}`}
                        >
                          {activeMatch.band === 'strong' || activeMatch.band === 'good' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {bandLabel(activeMatch.band)} · {formatStatNumber(activeMatch.score, lang)}%
                          </span>
                        </span>
                        {activeMatch.limited && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{copy.limitedDetailChip}</span>
                          </span>
                        )}
                      </div>

                      <p className="text-sm sm:text-base font-semibold text-[#1F2A37] leading-[1.5]">
                        {bandVerdict(activeMatch.band)}
                      </p>

                      <p className="text-xs text-[#5B6B7E] leading-[1.5]">
                        {copy.notHiringPrediction}
                        {activeMatch.limited ? ` · ${copy.limitedJobRoughNote}` : ''}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* b) Match Breakdown Bars */}
              {breakdownRows.length > 0 && (
                <section className="rounded-2xl border border-[#DCE8F6] bg-white p-4 sm:p-5 space-y-4">
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#1F2A37] leading-[1.4]">
                    {copy.popupBreakdownTitle}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    {breakdownRows.map((row) => {
                      const tone = getBreakdownTone(row.pct);
                      const statusText =
                        tone.tier === 'strong'
                          ? copy.popupStatusStrong
                          : tone.tier === 'ok'
                            ? copy.popupStatusOk
                            : copy.popupStatusWeak;
                      const widthPct = barsReady ? Math.max(row.pct > 0 ? 4 : 0, row.pct) : 0;

                      return (
                        <div key={row.id} className="space-y-1.5 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-semibold text-[#1F2A37] leading-[1.4]">
                              {row.label}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold leading-[1.3] ${tone.pill}`}
                              >
                                {statusText}
                              </span>
                              <span className="text-xs font-bold text-[#1F2A37] tabular-nums w-9 text-right">
                                {formatStatNumber(row.pct, lang)}%
                              </span>
                            </div>
                          </div>
                          <div
                            role="progressbar"
                            aria-valuenow={row.pct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`${row.label} ${row.pct}%`}
                            className="w-full h-2 rounded-full bg-[#EAF3FC] overflow-hidden"
                          >
                            <div
                              className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${tone.bar}`}
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                          <p className="text-xs text-[#5B6B7E] leading-[1.45] break-words">
                            {row.reason}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* c) What Matches & What Is Missing Chips */}
              {activeJobContext && (
                <section className="rounded-2xl border border-[#DCE8F6] bg-white p-4 sm:p-5 space-y-4">
                  {/* Matched Chips */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-sm font-bold text-[#1F2A37] flex items-center gap-1.5 leading-[1.4]">
                        <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                        <span>{copy.popupMatchesHeading}</span>
                      </h3>
                      <span className="text-xs font-semibold text-[#5B6B7E] tabular-nums">
                        {formatStatNumber(chipLists.matched.length, lang)}
                      </span>
                    </div>

                    {visibleMatched.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {visibleMatched.map((item) => (
                          <span
                            key={`matched-${item}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium leading-[1.4]"
                          >
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="break-words">{item}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#5B6B7E] leading-[1.5]">
                        {copy.popupNothingMatchedYet}
                      </p>
                    )}

                    {chipLists.matched.length > matchedLimit && (
                      <button
                        type="button"
                        onClick={() => setShowAllMatched((v) => !v)}
                        className="min-h-[44px] px-2 text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {showAllMatched
                          ? copy.popupShowLess
                          : copy.popupShowMore(
                              formatStatNumber(chipLists.matched.length - matchedLimit, lang)
                            )}
                      </button>
                    )}
                  </div>

                  {/* Missing Chips (Highest impact first) */}
                  <div className="pt-3 border-t border-[#EEF4FB] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-sm font-bold text-[#1F2A37] flex items-center gap-1.5 leading-[1.4]">
                        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                        <span>{copy.popupMissingHeading}</span>
                      </h3>
                      <span className="text-xs font-semibold text-[#5B6B7E] tabular-nums">
                        {formatStatNumber(chipLists.missing.length, lang)}
                      </span>
                    </div>

                    {visibleMissing.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {visibleMissing.map((item) => (
                          <span
                            key={`missing-${item}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-xs font-medium leading-[1.4]"
                          >
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-amber-600 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="break-words">{item}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-800 leading-[1.5]">
                        {copy.popupNothingMissing}
                      </p>
                    )}

                    {chipLists.missing.length > missingLimit && (
                      <button
                        type="button"
                        onClick={() => setShowAllMissing((v) => !v)}
                        className="min-h-[44px] px-2 text-xs font-semibold text-[#2F73BF] hover:text-[#1E4E8C] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {showAllMissing
                          ? copy.popupShowLess
                          : copy.popupShowMore(
                              formatStatNumber(chipLists.missing.length - missingLimit, lang)
                            )}
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* d) How to Improve (3-6 prioritized actions with estimated gains) */}
              {prioritizedActions.length > 0 && (
                <section className="rounded-2xl border border-[#DCE8F6] bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-sm sm:text-base font-bold text-[#1E4E8C] flex items-center gap-2 leading-[1.4]">
                      <Sparkles className="w-4 h-4 text-[#F5A623] shrink-0" aria-hidden="true" />
                      <span>{copy.popupHowToImprove}</span>
                    </h3>
                  </div>

                  <ol className="space-y-2.5">
                    {prioritizedActions.map((action, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-[#1F2A37] leading-[1.5]"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="font-heading font-bold text-[#2F73BF] tabular-nums shrink-0">
                            {formatStatNumber(idx + 1, lang)}.
                          </span>
                          <span className="break-words">{action.text}</span>
                        </div>
                        {action.gainBadge && (
                          <span className="self-start sm:self-auto shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold tabular-nums leading-[1.3]">
                            {action.gainBadge}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>

                  <p className="text-xs font-medium text-[#5B6B7E] leading-[1.45]">
                    {copy.onlyAddTrueNote}
                  </p>
                </section>
              )}

              {/* e) CV Health Card */}
              <section className="rounded-2xl border border-[#DCE8F6] bg-white p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-sm sm:text-base font-bold text-[#1F2A37] leading-[1.4]">
                    {copy.popupHealthTitle}
                  </h3>
                  <div className="flex items-center gap-3 text-xs font-semibold text-[#5B6B7E] tabular-nums">
                    <span>
                      {copy.popupHealthWordsCount(formatStatNumber(session.health.wordCount, lang))}
                    </span>
                    <span className="text-[#1E4E8C] font-bold">
                      {copy.popupHealthScoreLabel(formatStatNumber(session.health.score, lang))}
                    </span>
                  </div>
                </div>

                {/* Health Score Bar */}
                <div
                  role="progressbar"
                  aria-valuenow={session.health.score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={copy.popupHealthScoreLabel(String(session.health.score))}
                  className="w-full h-2.5 rounded-full bg-[#EAF3FC] overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${
                      getBreakdownTone(session.health.score).bar
                    }`}
                    style={{
                      width: `${barsReady ? Math.max(session.health.score > 0 ? 4 : 0, session.health.score) : 0}%`,
                    }}
                  />
                </div>

                {/* Health Checklist */}
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {session.health.checklist.map((item) => {
                    const isPass = item.status === 'pass';
                    return (
                      <li
                        key={item.id}
                        className={`rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-xs leading-[1.45] ${
                          isPass
                            ? 'bg-emerald-50/50 border-emerald-200/80 text-[#1F2A37]'
                            : 'bg-amber-50/60 border-amber-200 text-[#1F2A37]'
                        }`}
                      >
                        {isPass ? (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1F2A37]">{item.label}</p>
                          <p className="text-[#5B6B7E] break-words">{item.detail}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* f) Best Matching Jobs (List Mode Only) */}
              {!job && (
                <section className="rounded-2xl border border-[#DCE8F6] bg-white p-4 sm:p-5 space-y-3">
                  <div>
                    <h3 className="font-heading text-sm sm:text-base font-bold text-[#1F2A37] flex items-center gap-2 leading-[1.4]">
                      <Briefcase className="w-4 h-4 text-[#2F73BF] shrink-0" aria-hidden="true" />
                      <span>{copy.popupBestJobsTitle}</span>
                    </h3>
                    {session.topMatches.length > 0 && (
                      <p className="text-xs text-[#5B6B7E] mt-0.5 leading-[1.45]">
                        {copy.popupBestJobsSubtitle(formatStatNumber(session.topMatches.length, lang))}
                      </p>
                    )}
                  </div>

                  {session.topMatches.length === 0 ? (
                    <div className="rounded-xl bg-[#F8FBFF] border border-[#E2ECF7] p-4 space-y-3 text-xs sm:text-sm text-[#5B6B7E] leading-[1.5]">
                      <p>{copy.popupNoBestJobs}</p>
                      <Link
                        to="/jobs"
                        onClick={handleClose}
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs font-semibold transition-colors"
                      >
                        <span>{copy.browseAllJobs}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {session.topMatches.map((entry, idx) => {
                        const m = entry.ranked;
                        const isSelected = idx === selectedListIdx;
                        const rowVis = getBandVisuals(m.match.band);
                        const rowWidth = barsReady ? Math.max(4, m.match.score) : 0;

                        return (
                          <div
                            key={m.job.id}
                            className={`rounded-xl border p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              isSelected
                                ? 'bg-[#EAF3FC]/70 border-[#2F73BF]'
                                : 'bg-[#F8FBFF] border-[#E2ECF7] hover:border-[#2F73BF]/60'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedListIdx(idx);
                                setShowAllMatched(false);
                                setShowAllMissing(false);
                                scrollBodyRef.current?.scrollTo({
                                  top: 0,
                                  behavior: prefersReducedMotion ? 'auto' : 'smooth',
                                });
                              }}
                              className="flex-1 min-w-0 text-left cursor-pointer space-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF] rounded-lg"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-heading text-sm font-bold text-[#1F2A37] leading-[1.4] break-words">
                                  {m.job.title}
                                </span>
                                <span className="text-xs font-extrabold text-[#1E4E8C] tabular-nums shrink-0">
                                  {formatStatNumber(m.match.score, lang)}%
                                </span>
                              </div>
                              <p className="text-xs text-[#5B6B7E] leading-[1.4] break-words">
                                {m.job.company} · {translateLocation(m.job.location, lang)}
                              </p>
                              <div className="w-full h-1.5 rounded-full bg-[#DCEBFA] overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${rowVis.bar}`}
                                  style={{ width: `${rowWidth}%` }}
                                />
                              </div>
                            </button>

                            <Link
                              to={`/jobs/${m.job.slug}`}
                              onClick={handleClose}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-[#1E4E8C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                            >
                              <span>{copy.viewJob}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* g) Action Buttons */}
              <div className="pt-2 border-t border-[#E2ECF7] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  to="/resume-builder"
                  onClick={handleClose}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                >
                  <span>{copy.improveInBuilderBtn}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={resetSession}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#F8FBFF] border border-[#DCE8F6] text-[#1E4E8C] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{copy.popupTryAnotherBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F8FBFF] hover:bg-[#EAF3FC] border border-[#E2ECF7] text-[#5B6B7E] text-xs sm:text-sm font-semibold inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F73BF]"
                >
                  {copy.closeBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CvMatchModal;
