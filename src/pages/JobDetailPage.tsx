import React, { Suspense, lazy, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Flag,
  ListChecks,
  Loader2,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation, getJobRequirementsText } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { daysBetweenAd, isJobExpired, isJobNew, parseAdDateUtc } from '../lib/bsDate';
import {
  buildTelHref,
  buildViberChatHref,
  buildWhatsAppChatHref,
  sanitizeContactPhone,
} from '../lib/phone';
import {
  compareSkilledFieldJobs,
  doesJobAcceptInterest,
  extractSkilledFieldPlace,
  extractSkilledFieldWorkType,
  hasSkilledFieldWhatsApp,
  isKaamCallEnabled,
  isKaamContactUnavailable,
  isSkilledFieldJob,
  sanitizeKaamPublicText,
} from '../lib/skilledField';
import { resolveKaamDistrict, resolveKaamJobWorkTypeKey } from '../lib/kaamBrowse';
import { getKaamWorkTypeLabel } from '../lib/kaamWorkTypes';
import { recordContactTap } from '../lib/contactTaps';
import { useKaamReveal } from '../hooks/useKaamReveal';
import { useKaamInterest } from '../hooks/useKaamInterest';
import { KaamInterestButton } from '../components/kaam/KaamInterestButton';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  formatStatNumber,
  translateExperienceLevel,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { districtToSlug, jobCategoryToSlug, slugToDistrict } from '../lib/landingData';
import { JobCard } from '../components/JobCard';
import { FormattedText } from '../lib/richText';
import { AdSlot, useAdConfig } from '../components/AdSlot';
import { trackJobApplyClick, trackJobShareClick } from '../lib/analytics';
import { RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';
import {
  JobDetailHeader,
  ViberIcon,
  WhatsAppIcon,
} from '../components/jobDetail/JobDetailHeader';
import { JobSectionTabs, type JobSectionTab } from '../components/jobDetail/JobSectionTabs';
import { JobRequirementsBlock } from '../components/jobDetail/JobRequirementsBlock';
import { JobCvCheckerCard } from '../components/jobDetail/JobCvCheckerCard';
import { AboutCompanyCard } from '../components/jobDetail/AboutCompanyCard';
import { JobStickyBars } from '../components/jobDetail/JobStickyBars';

const ScamReportModal = lazy(() => import('../components/jobDetail/ScamReportModal'));

const SAVED_JOBS_KEY = 'jobsghar_saved_jobs';

function readSavedSlugs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_JOBS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

function writeSavedSlugs(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_JOBS_KEY, JSON.stringify(slugs));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function scrollToElementById(id: string): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const el = document.getElementById(id);
  if (!el) return;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

export function JobDetailPage({
  slug,
  jobs,
  todayAd,
  origin,
}: {
  slug: string;
  jobs: Job[];
  todayAd: string;
  origin: string;
}) {
  const { lang } = useSiteLanguage();
  const { canGoBack } = useRouter();
  const { consent, consentHydrated } = useAdConfig();
  const copy = SITE_COPY[lang].jobDetail;
  const common = SITE_COPY[lang].common;

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);
  const [applyPanelPastTop, setApplyPanelPastTop] = useState(false);
  const [navHeight, setNavHeight] = useState(64);
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeTabId, setActiveTabId] = useState('overview');
  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const [scamModalOpen, setScamModalOpen] = useState(false);

  const applyPanelRef = useRef<HTMLDivElement | null>(null);
  const reportMenuRef = useRef<HTMLDivElement | null>(null);
  const reportMenuId = useId();

  useEffect(() => {
    setSaved(readSavedSlugs().includes(slug));
    setApplyPanelPastTop(false);
    setReportMenuOpen(false);
    setScamModalOpen(false);
  }, [slug]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncMetrics = () => {
      setIsDesktop(window.innerWidth >= 768);
      const navHeader = document.querySelector('header.sticky') as HTMLElement | null;
      if (navHeader && navHeader.offsetHeight > 0) {
        setNavHeight(navHeader.offsetHeight);
      }
      const footerEl = document.getElementById('site-footer');
      setFooterVisible(
        footerEl ? footerEl.getBoundingClientRect().top < window.innerHeight : false
      );
    };
    syncMetrics();
    window.addEventListener('scroll', syncMetrics, { passive: true });
    window.addEventListener('resize', syncMetrics, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncMetrics);
      window.removeEventListener('resize', syncMetrics);
    };
  }, [slug]);

  useEffect(() => {
    if (!reportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (reportMenuRef.current && !reportMenuRef.current.contains(e.target as Node)) {
        setReportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [reportMenuOpen]);

  const job = jobs.find((j) => j.slug === slug);

  useEffect(() => {
    if (!job || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const target = applyPanelRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setApplyPanelPastTop(!entry.isIntersecting && entry.boundingClientRect.top < navHeight + 8);
      },
      {
        threshold: 0,
        rootMargin: `-${navHeight}px 0px 0px 0px`,
      }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [job, navHeight, slug]);

  const isSkilledField = Boolean(job && isSkilledFieldJob(job));
  const publicDescription = useMemo(
    () =>
      job
        ? isSkilledField
          ? sanitizeKaamPublicText(job.description)
          : (job.description || '').trim()
        : '',
    [job, isSkilledField]
  );
  const publicHowToApply = useMemo(
    () =>
      job
        ? isSkilledField
          ? sanitizeKaamPublicText(job.howToApply)
          : (job.howToApply || '').trim()
        : '',
    [job, isSkilledField]
  );
  const hasDescription = Boolean(publicDescription);
  const reqText = job ? getJobRequirementsText(job) : '';
  const hasRequirements = !isSkilledField && Boolean(reqText);
  const safeApplyUrl =
    !isSkilledField && job?.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim())
      ? job.applyUrl.trim()
      : undefined;
  const safeCompanyWebsite =
    !isSkilledField && job?.companyWebsite && /^https:\/\//i.test(job.companyWebsite.trim())
      ? job.companyWebsite.trim()
      : undefined;
  const hasApplyInfo = Boolean(safeApplyUrl || publicHowToApply);

  const openOtherJobs = useMemo(() => {
    if (!job) return [];
    const currentIsField = isSkilledFieldJob(job);
    return jobs
      .filter(
        (j) =>
          j.slug !== job.slug &&
          j.status === 'published' &&
          !isJobExpired(j.deadline, todayAd) &&
          isSkilledFieldJob(j) === currentIsField
      )
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [jobs, job, todayAd]);

  const companyOpenJobsCount = useMemo(() => {
    if (!job) return 0;
    const normalized = job.company.trim().toLowerCase();
    if (!normalized) return 0;
    return openOtherJobs.filter((j) => j.company.trim().toLowerCase() === normalized).length;
  }, [openOtherJobs, job]);

  const hasAboutSection =
    !isSkilledField &&
    Boolean(job?.aboutCompany?.trim() || safeCompanyWebsite || companyOpenJobsCount > 0);

  const sectionTabs: JobSectionTab[] = useMemo(() => {
    const items: JobSectionTab[] = [];
    if (hasDescription) items.push({ id: 'overview', label: copy.tabOverview });
    if (hasRequirements) items.push({ id: 'requirements', label: copy.tabRequirements });
    if (hasAboutSection) items.push({ id: 'about-company', label: copy.tabAboutCompany });
    if (hasApplyInfo) items.push({ id: 'how-to-apply', label: copy.tabHowToApply });
    return items;
  }, [
    hasDescription,
    hasRequirements,
    hasAboutSection,
    hasApplyInfo,
    copy.tabOverview,
    copy.tabRequirements,
    copy.tabAboutCompany,
    copy.tabHowToApply,
  ]);

  const expired = job ? isJobExpired(job.deadline, todayAd) : false;
  const safeContactPhone =
    job && !expired && !isSkilledField ? sanitizeContactPhone(job.contactPhone) : undefined;
  const allowDirectChatApps = Boolean(job && safeContactPhone && hasSkilledFieldWhatsApp(job));
  const kaamCallEnabled = Boolean(job && !expired && isSkilledField && isKaamCallEnabled(job));
  const kaamWaEnabled = Boolean(job && !expired && isSkilledField && hasSkilledFieldWhatsApp(job));
  const kaamContactUnavailable = Boolean(
    job && !expired && isSkilledField && isKaamContactUnavailable(job)
  );
  const {
    revealed: kaamRevealed,
    loadingChannel: kaamLoadingChannel,
    error: kaamRevealError,
    callWindowOpen: kaamCallWindowOpen,
    callHoursSummary: kaamCallHoursSummary,
    closedCallMessage: kaamClosedCallMessage,
    triggerReveal: triggerKaamReveal,
    retryReveal: retryKaamReveal,
  } = useKaamReveal(
    !expired && isSkilledField ? job : null,
    copy.revealContactError,
    lang === 'ne' ? 'ne' : 'en'
  );

  const kaamAcceptInterest = Boolean(
    job &&
      !expired &&
      isSkilledField &&
      job.status === 'published' &&
      doesJobAcceptInterest(job) &&
      job.employerUid
  );
  const kaamInterest = useKaamInterest({
    jobId: job?.id,
    employerUid: job?.employerUid,
    enabled: kaamAcceptInterest,
    lang: lang === 'en' ? 'en' : 'np',
  });

  const showSectionTabs = sectionTabs.length >= 3;
  const hasKaamContactAction = Boolean(isSkilledField && !expired);
  const showStickyApplyBar =
    !expired && (hasApplyInfo || hasKaamContactAction) && applyPanelPastTop;
  const showMobileStickyBar =
    !expired && (isSkilledField ? true : hasApplyInfo && applyPanelPastTop);
  const isDesktopStickyBarActive = isDesktop && showStickyApplyBar;
  const tabsStickyTopPx = navHeight + (isDesktopStickyBarActive ? 56 : 0);
  const sectionScrollMarginTopPx =
    navHeight +
    (isDesktop && !expired && (hasApplyInfo || hasKaamContactAction) ? 56 : 0) +
    (showSectionTabs ? 58 : 0) +
    16;
  const asideStickyTopPx =
    navHeight +
    (isDesktopStickyBarActive ? 56 : 0) +
    (showSectionTabs ? 58 : 0) +
    16;

  useEffect(() => {
    if (sectionTabs.length > 0) {
      setActiveTabId(sectionTabs[0].id);
    }
  }, [slug, sectionTabs]);

  useEffect(() => {
    if (!showSectionTabs || typeof window === 'undefined') return;
    const updateActiveTab = () => {
      let current = sectionTabs[0]?.id || 'overview';
      for (const tab of sectionTabs) {
        const el = document.getElementById(tab.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= sectionScrollMarginTopPx + 32) {
          current = tab.id;
        }
      }
      setActiveTabId(current);
    };
    updateActiveTab();
    window.addEventListener('scroll', updateActiveTab, { passive: true });
    return () => window.removeEventListener('scroll', updateActiveTab);
  }, [showSectionTabs, sectionTabs, sectionScrollMarginTopPx]);

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="ui-card p-10 text-center space-y-4">
          <LazyIllustration name="notFound" eager />
          <h1 className="section-title text-primary-text">{copy.notFoundTitle}</h1>
          <p className="muted-text">{copy.notFoundBody}</p>
          <Link to="/jobs" className="btn-primary">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />{' '}
            {copy.browseAllJobs}
          </Link>
        </div>
      </div>
    );
  }

  const daysLeft = daysBetweenAd(todayAd, job.deadline);
  const fresh = isJobNew(job.publishedAt, job.deadline, todayAd);
  const daysAgo = Math.max(0, daysBetweenAd(job.publishedAt, todayAd));

  const pubDual = formatLocalizedDualDate(job.publishedAt, lang);
  const deadlineDual = formatLocalizedDualDate(job.deadline, lang);

  // Check if updatedAt is strictly after publishedAt
  const rawUpdatedYmd = (job.updatedAt || '').trim().slice(0, 10);
  const hasLaterUpdate =
    Boolean(rawUpdatedYmd) &&
    parseAdDateUtc(rawUpdatedYmd) !== null &&
    daysBetweenAd(job.publishedAt, rawUpdatedYmd) > 0;
  const updatedYmd = hasLaterUpdate ? rawUpdatedYmd : null;
  const updatedDaysAgo = updatedYmd ? Math.max(0, daysBetweenAd(updatedYmd, todayAd)) : 0;
  const updatedAgoLabel = updatedYmd
    ? updatedDaysAgo === 0
      ? copy.updatedToday
      : updatedDaysAgo === 1
        ? copy.updatedOneDayAgo
        : copy.updatedDaysAgo(formatStatNumber(updatedDaysAgo, lang))
    : null;
  const updatedDual = updatedYmd ? formatLocalizedDualDate(updatedYmd, lang) : null;

  const rawLocation = formatJobLocation(job.location);
  const isNationwide = !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
  const translatedDistrict = translateLocation(rawLocation, lang);
  const skilledPlaceLabel = isSkilledField ? extractSkilledFieldPlace(job, lang) : '';
  const fullLocationLabel = isNationwide
    ? common.nationwide
    : skilledPlaceLabel || `${translatedDistrict}, ${common.nepal}`;
  const showOpenUntilFilled = !expired && Boolean(job.deadlineAuto);

  const translatedCategory = isSkilledField
    ? copy.kaamBreadcrumb
    : translateJobCategory(job.category, lang);
  const categoryPath = isSkilledField
    ? '/kaam'
    : `/jobs/category/${jobCategoryToSlug(job.category)}`;
  const districtSlug = !isNationwide ? districtToSlug(rawLocation) : '';
  const districtPath =
    districtSlug && slugToDistrict(districtSlug) ? `/jobs/location/${districtSlug}` : '/jobs';

  const hasExperience = Boolean(job.experienceLevel && job.experienceLevel !== 'Not specified');
  const translatedJobType = translateJobType(job.jobType, lang);
  const translatedExperience = hasExperience
    ? translateExperienceLevel(job.experienceLevel, lang)
    : '';

  const daysLeftChipLabel =
    daysLeft === 0
      ? copy.closingToday
      : daysLeft === 1
        ? copy.oneDayLeft
        : `${formatStatNumber(daysLeft, lang)} ${copy.daysLeftSuffix}`;

  const postedAgoLabel =
    daysAgo === 0
      ? copy.postedToday
      : daysAgo === 1
        ? copy.postedOneDayAgo
        : copy.postedDaysAgo(formatStatNumber(daysAgo, lang));

  const totalSpanDays = Math.max(1, daysBetweenAd(job.publishedAt, job.deadline));
  const barPercent = expired
    ? 100
    : Math.round(Math.min(1, Math.max(0.05, daysLeft / totalSpanDays)) * 100);

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/jobs/${job.slug}`;
  const shareText = isSkilledField
    ? `${job.title} – ${job.company}${job.panVerified ? ` (${copy.panVerifiedBadge})` : ''} (${fullLocationLabel}) · JobsGhar काम`
    : `${job.title} at ${job.company} (${fullLocationLabel}) on JobsGhar`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
  const viberHref = `viber://forward?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const moreCategoryJobs = !expired
    ? (isSkilledField
        ? openOtherJobs.filter((j) => j.category === job.category).sort(compareSkilledFieldJobs)
        : openOtherJobs.filter((j) => j.category === job.category)
      ).slice(0, 3)
    : [];
  const catSlugs = new Set(moreCategoryJobs.map((j) => j.slug));
  const moreDistrictJobs =
    !expired && !isNationwide
      ? openOtherJobs
          .filter(
            (j) =>
              !catSlugs.has(j.slug) &&
              j.location.trim().toLowerCase() === job.location.trim().toLowerCase()
          )
          .slice(0, 3)
      : [];
  const latestOpenJobs =
    !expired && moreCategoryJobs.length === 0 && moreDistrictJobs.length === 0
      ? openOtherJobs.slice(0, 4)
      : [];

  const similarOpenJobs: Job[] = (() => {
    if (!expired || openOtherJobs.length === 0) return [];
    const seen = new Set<string>();
    const picked: Job[] = [];
    for (const pool of [
      openOtherJobs.filter((j) => j.category === job.category),
      isNationwide
        ? []
        : openOtherJobs.filter(
            (j) => j.location.trim().toLowerCase() === job.location.trim().toLowerCase()
          ),
      openOtherJobs,
    ]) {
      for (const candidate of pool) {
        if (picked.length >= 3) break;
        if (!seen.has(candidate.slug)) {
          seen.add(candidate.slug);
          picked.push(candidate);
        }
      }
      if (picked.length >= 3) break;
    }
    return picked;
  })();

  const handleToggleSave = () => {
    const current = readSavedSlugs();
    const exists = current.includes(job.slug);
    const next = exists ? current.filter((s) => s !== job.slug) : [...current, job.slug];
    writeSavedSlugs(next);
    setSaved(!exists);
  };

  const handleCopy = async () => {
    trackJobShareClick({ method: 'copy', itemSlug: job.slug, contentType: 'job' });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  const tryNativeShare = (): boolean => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      trackJobShareClick({ method: 'native', itemSlug: job.slug, contentType: 'job' });
      navigator.share({ title: job.title, text: shareText, url: shareUrl }).catch(() => {
        // User dismissed or share unavailable
      });
      return true;
    }
    return false;
  };

  const handleMobileBarShare = () => {
    if (!tryNativeShare()) {
      void handleCopy();
    }
  };

  const handleBackClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (typeof window !== 'undefined' && window.history.length > 1) {
      let sameOriginReferrer = false;
      if (typeof document !== 'undefined' && document.referrer) {
        try {
          sameOriginReferrer = new URL(document.referrer).origin === window.location.origin;
        } catch {
          sameOriginReferrer = false;
        }
      }
      if (canGoBack || sameOriginReferrer) {
        e.preventDefault();
        window.history.back();
      }
    }
  };

  const isCookieBannerVisible = consentHydrated && consent === 'unset';
  const showMobileBarSpace =
    !expired &&
    !isCookieBannerVisible &&
    (isSkilledField ? Boolean(hasKaamContactAction || hasApplyInfo) : hasApplyInfo);

  return (
    <div
      className={`page-container pt-4 sm:pt-5 ${
        showMobileBarSpace ? 'pb-24 md:pb-10' : 'pb-10'
      }`}
    >
      {/* Kaam Breadcrumb: काम > {काम} > {जिल्ला} + Back link above header */}
      {isSkilledField && (() => {
        const kaamWorkKey = resolveKaamJobWorkTypeKey(job);
        const kaamWorkLabel = getKaamWorkTypeLabel(kaamWorkKey, lang);
        const kaamDist = resolveKaamDistrict(job.location);
        const kaamDistLabel = kaamDist.isOther
          ? SITE_COPY[lang].kaam.browse.otherDistrictName
          : translateLocation(kaamDist.districtName, lang);
        const neCls = lang === 'ne' ? 'leading-[1.45] tracking-normal' : '';
        return (
          <nav
            aria-label={common.breadcrumbAria}
            className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted mb-2"
          >
            <Link to="/kaam" className={`hover:text-primary-text transition-colors font-medium ${neCls}`}>
              {SITE_COPY[lang].nav.kaam}
            </Link>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <Link
              to={`/kaam/${kaamWorkKey}`}
              className={`hover:text-primary-text transition-colors font-medium ${neCls}`}
            >
              {kaamWorkLabel}
            </Link>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <Link
              to={`/kaam/${kaamWorkKey}/${kaamDist.districtSlug}`}
              className={`font-semibold text-primary-text hover:text-primary transition-colors truncate max-w-[240px] ${neCls}`}
            >
              {kaamDistLabel}
            </Link>
          </nav>
        );
      })()}
      <div className={`flex ${expired ? 'mb-3.5' : 'mb-2.5'}`}>
        <Link
          to={
            isSkilledField
              ? `/kaam/${resolveKaamJobWorkTypeKey(job)}/${resolveKaamDistrict(job.location).districtSlug}`
              : '/jobs'
          }
          onClick={handleBackClick}
          className={`group inline-flex items-center gap-1.5 min-h-[44px] -my-3 text-sm font-medium transition-colors rounded-md focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
            isSkilledField
              ? 'text-primary-text hover:text-primary'
              : 'text-primary hover:text-primary-text'
          }`}
        >
          <ArrowLeft
            className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{isSkilledField ? copy.backToKaam : copy.backBtn}</span>
        </Link>
      </div>

      {/* Expired Notice */}
      {expired && (
        <div
          role="alert"
          className={`${
            similarOpenJobs.length > 0 ? 'mb-6' : 'mb-3.5'
          } bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 rounded-2xl p-5 flex items-start gap-3.5 text-rose-900 dark:text-rose-100`}
        >
          <AlertTriangle
            className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-heading text-base font-bold">{copy.expiredTitle}</p>
            <p className="text-sm text-rose-800 dark:text-rose-200">
              {copy.expiredBodyPrefix}
              {deadlineDual.combined}
              {copy.expiredBodySuffix}
            </p>
          </div>
        </div>
      )}

      {/* Prominent Similar Open Jobs right below Expired Notice */}
      {expired && similarOpenJobs.length > 0 && (
        <section className="mb-6 rounded-2xl border border-primary-line bg-primary-soft p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-text">
              {copy.similarOpenJobs}
            </h2>
            <Link
              to={categoryPath}
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-text min-h-[44px]"
            >
              <span className="link-underline">{copy.seeAllCategoryJobs(translatedCategory)}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {similarOpenJobs.map((item) => (
              <JobCard key={item.slug} job={item} todayAd={todayAd} />
            ))}
          </div>
        </section>
      )}

      {/* Major Blocks Container (24px spacing between Header Card, Section Tabs, Grid, Related Jobs) */}
      <div className="space-y-6">
        <JobDetailHeader
          job={job}
          lang={lang}
          categoryPath={categoryPath}
          translatedCategory={translatedCategory}
          translatedJobType={translatedJobType}
          translatedExperience={translatedExperience}
          hasExperience={hasExperience}
          fullLocationLabel={fullLocationLabel}
          fresh={fresh}
          expired={expired}
          showOpenUntilFilled={showOpenUntilFilled}
          daysLeft={daysLeft}
          daysLeftChipLabel={daysLeftChipLabel}
          postedAgoLabel={postedAgoLabel}
          updatedYmd={updatedYmd}
          updatedAgoLabel={updatedAgoLabel}
          pubDual={pubDual}
          updatedDual={updatedDual}
          deadlineDual={deadlineDual}
          barPercent={barPercent}
          safeApplyUrl={safeApplyUrl}
          saved={saved}
          copied={copied}
          whatsappHref={whatsappHref}
          viberHref={viberHref}
          facebookHref={facebookHref}
          applyPanelRef={applyPanelRef}
          onToggleSave={handleToggleSave}
          onCopyLink={() => void handleCopy()}
          onMobileShareClick={tryNativeShare}
          onScrollToApply={() =>
            scrollToElementById(isSkilledField && safeContactPhone ? 'direct-contact' : 'how-to-apply')
          }
        />

        <JobSectionTabs
          tabs={sectionTabs}
          activeId={activeTabId}
          stickyTopPx={tabsStickyTopPx}
          ariaLabel={copy.sectionNavAria}
          onSelect={(id) => {
            setActiveTabId(id);
            scrollToElementById(id);
          }}
        />

        {/* 12-Column Content + Sidebar Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Main Column (max 8 cols) */}
          <div className="lg:col-span-8 space-y-6 min-w-0">
              {/* Overview & Requirements */}
              {!hasDescription && !hasRequirements ? (
                <section className="ui-card p-6 sm:p-8">
                  <p className="muted-text">{copy.detailsNotProvided}</p>
                </section>
              ) : (
                <div className="ui-card p-6 sm:p-8 space-y-8">
                  {hasDescription && (
                    <section
                      id="overview"
                      style={{ scrollMarginTop: `${sectionScrollMarginTopPx}px` }}
                      className="space-y-4"
                    >
                      <h2 className="group flex items-center gap-2.5 font-heading text-xl font-bold text-navy dark:text-[#F1F5FF]">
                        <IconPod size="sm" {...ICON_TONE_META.description} icon={FileText} />
                        <span>{copy.jobDescriptionHeading}</span>
                      </h2>
                      <FormattedText text={publicDescription} variant="article" />
                    </section>
                  )}

                  {hasRequirements && (
                    <section
                      id="requirements"
                      style={{ scrollMarginTop: `${sectionScrollMarginTopPx}px` }}
                      className={`space-y-4 ${
                        hasDescription ? 'pt-6 border-t border-primary-line' : ''
                      }`}
                    >
                      <h2 className="group flex items-center gap-2.5 font-heading text-xl font-bold text-navy dark:text-[#F1F5FF]">
                        <IconPod size="sm" {...ICON_TONE_META.requirements} icon={ListChecks} />
                        <span>{copy.requirementsHeading}</span>
                      </h2>
                      <JobRequirementsBlock
                        requirementsText={job.requirementsText}
                        requirements={job.requirements}
                      />
                    </section>
                  )}
                </div>
              )}

              {/* Phone CV Checker (collapsed after Requirements, hidden for expired & Skilled & Field jobs) */}
              {!expired && !isSkilledField && (
                <JobCvCheckerCard job={job} defaultCollapsed className="lg:hidden" />
              )}

              {/* Ad slot directly after Requirements */}
              {!expired && <AdSlot placement="job_after_desc" />}

              {/* About the Company Card (hidden for Skilled & Field jobs) */}
              {!isSkilledField && (
                <AboutCompanyCard
                  job={job}
                  lang={lang}
                  safeCompanyWebsite={safeCompanyWebsite}
                  companyOpenJobsCount={companyOpenJobsCount}
                  scrollMarginTopPx={sectionScrollMarginTopPx}
                />
              )}

              {/* Direct Contact: Logged Reveal for Kaam (Call / WhatsApp), Legacy Direct Contact for Non-Kaam if present */}
              {!expired && isSkilledField ? (
                <RevealSection>
                  <section
                    id="direct-contact"
                    style={{ scrollMarginTop: `${sectionScrollMarginTopPx}px` }}
                    aria-label={copy.directContactHeading}
                    className="bg-surface rounded-2xl border border-primary-line shadow-[0_4px_16px_rgba(0,1,94,0.06)] p-6 sm:p-8 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-primary-text">
                        <IconPod size="md" {...ICON_TONE_META.call} icon={Phone} />
                        <span>{copy.directContactHeading}</span>
                      </h2>
                    </div>

                    {kaamContactUnavailable ? (
                      <p
                        className={`rounded-xl bg-primary-soft border border-primary-line px-4 py-3 text-sm sm:text-base font-medium text-muted ${
                          lang === 'ne' ? 'leading-[1.6] tracking-normal' : ''
                        }`}
                      >
                        {copy.employerNotTakingCalls}
                      </p>
                    ) : (
                      <>
                        {kaamAcceptInterest && (
                          <div className="pb-1">
                            <KaamInterestButton
                              jobTitle={job.title}
                              interest={kaamInterest}
                              lang={lang === 'en' ? 'en' : 'np'}
                            />
                          </div>
                        )}

                        {!kaamRevealed && (kaamCallEnabled || kaamWaEnabled) && (
                          <p
                            className={`text-xs sm:text-sm text-muted ${
                              lang === 'ne' ? 'leading-[1.5] tracking-normal' : ''
                            }`}
                          >
                            {copy.revealPrivacyHint}
                          </p>
                        )}

                        {(kaamCallEnabled || kaamWaEnabled) && (
                          <div
                            className={`grid grid-cols-1 gap-3 ${
                              kaamCallEnabled && kaamWaEnabled ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
                            }`}
                          >
                            {kaamCallEnabled &&
                              (!kaamCallWindowOpen ? (
                                <button
                                  type="button"
                                  disabled
                                  className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-primary-soft border border-primary-line text-slate-500 dark:text-slate-300 text-sm sm:text-base font-semibold cursor-not-allowed ${
                                    lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''
                                  }`}
                                >
                                  <Phone className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                                  <span>{copy.notTakingCallsNow}</span>
                                </button>
                              ) : kaamRevealed?.telHref ? (
                                <a
                                  href={kaamRevealed.telHref}
                                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] text-white text-base font-semibold tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                                >
                                  <Phone className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                                  <span>{kaamRevealed.phone}</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled={kaamLoadingChannel !== null}
                                  onClick={() => {
                                    trackJobApplyClick({
                                      jobSlug: job.slug,
                                      category: job.category,
                                      location: job.location,
                                      placement: 'main',
                                    });
                                    void triggerKaamReveal('call', true);
                                  }}
                                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] disabled:opacity-70 text-white text-base font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                                >
                                  {kaamLoadingChannel === 'call' ? (
                                    <Loader2 className="w-5 h-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                  ) : (
                                    <Phone className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                                  )}
                                  <span>
                                    {kaamLoadingChannel === 'call'
                                      ? copy.revealingNumber
                                      : copy.callEmployer}
                                  </span>
                                </button>
                              ))}

                            {kaamWaEnabled &&
                              (kaamRevealed?.waHref ? (
                                <a
                                  href={kaamRevealed.waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-base font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                                >
                                  <WhatsAppIcon />
                                  <span>{copy.openWhatsappBtn}</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  disabled={kaamLoadingChannel !== null}
                                  onClick={() => {
                                    trackJobApplyClick({
                                      jobSlug: job.slug,
                                      category: job.category,
                                      location: job.location,
                                      placement: 'main',
                                    });
                                    void triggerKaamReveal('whatsapp', true);
                                  }}
                                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-70 text-white text-base font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                                >
                                  {kaamLoadingChannel === 'whatsapp' ? (
                                    <Loader2 className="w-5 h-5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                                  ) : (
                                    <WhatsAppIcon />
                                  )}
                                  <span>
                                    {kaamLoadingChannel === 'whatsapp'
                                      ? copy.revealingNumber
                                      : copy.whatsappEmployer}
                                  </span>
                                </button>
                              ))}
                          </div>
                        )}

                        {kaamCallEnabled && kaamCallHoursSummary && (
                          <p className={`text-xs text-muted ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
                            {kaamCallHoursSummary}
                          </p>
                        )}

                        {kaamCallEnabled && !kaamCallWindowOpen && kaamClosedCallMessage && (
                          <p className={`text-xs text-[var(--tone-amber-fg)] font-medium ${lang === 'ne' ? 'leading-[1.45] tracking-normal' : ''}`}>
                            {kaamClosedCallMessage}
                          </p>
                        )}

                        {kaamRevealError && (
                          <div
                            role="status"
                            className={`rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-rose-800 dark:text-rose-200 ${
                              lang === 'ne' ? 'leading-[1.5] tracking-normal' : ''
                            }`}
                          >
                            <span>{kaamRevealError}</span>
                            <button
                              type="button"
                              onClick={() => retryKaamReveal()}
                              className="font-semibold underline text-primary-text cursor-pointer min-h-[32px]"
                            >
                              {copy.retryBtn}
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    <p className="pt-2 border-t border-primary-line flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-muted leading-[1.5]">
                      <span>कामदारले कहिल्यै पैसा तिर्नु पर्दैन।</span>
                      <Link
                        to="/safety"
                        className="inline-flex items-center gap-1 font-semibold text-primary-text hover:text-primary underline underline-offset-2 min-h-[44px]"
                      >
                        <Flag size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                        <span>{copy.reportThisJob}</span>
                      </Link>
                    </p>
                  </section>
                </RevealSection>
              ) : (
                (() => {
                  if (!safeContactPhone) return null;
                  const telHref = buildTelHref(safeContactPhone);
                  const waHref = allowDirectChatApps ? buildWhatsAppChatHref(safeContactPhone) : '';
                  const viberChatHref = allowDirectChatApps ? buildViberChatHref(safeContactPhone) : '';
                  const buttonCount = 1 + (waHref ? 1 : 0) + (viberChatHref ? 1 : 0);
                  return (
                    <RevealSection>
                      <section
                        id="direct-contact"
                        style={{ scrollMarginTop: `${sectionScrollMarginTopPx}px` }}
                        aria-label={copy.directContactHeading}
                        className="bg-surface rounded-2xl border border-primary-line shadow-[0_4px_16px_rgba(0,1,94,0.06)] p-6 sm:p-8 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-primary-text">
                            <IconPod size="md" {...ICON_TONE_META.call} icon={Phone} />
                            <span>{copy.directContactHeading}</span>
                          </h2>
                          <a
                            href={telHref}
                            onClick={() => recordContactTap(job, 'call')}
                            className="text-sm sm:text-base font-bold text-primary-text tabular-nums hover:underline"
                          >
                            {safeContactPhone}
                          </a>
                        </div>

                        <div
                          className={`grid grid-cols-1 gap-3 ${
                            buttonCount === 3
                              ? 'sm:grid-cols-3'
                              : buttonCount === 2
                                ? 'sm:grid-cols-2'
                                : 'sm:grid-cols-1'
                          }`}
                        >
                          <a
                            href={telHref}
                            onClick={() => {
                              trackJobApplyClick({
                                jobSlug: job.slug,
                                category: job.category,
                                location: job.location,
                                placement: 'main',
                              });
                              recordContactTap(job, 'call');
                            }}
                            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-primary-dark hover:bg-primary active:scale-[0.98] text-white text-base font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                          >
                            <Phone className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                            <span>{copy.callEmployer}</span>
                          </a>

                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                trackJobApplyClick({
                                  jobSlug: job.slug,
                                  category: job.category,
                                  location: job.location,
                                  placement: 'main',
                                });
                                recordContactTap(job, 'whatsapp');
                              }}
                              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-base font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                            >
                              <WhatsAppIcon />
                              <span>{copy.whatsappEmployer}</span>
                            </a>
                          )}

                          {viberChatHref && (
                            <a
                              href={viberChatHref}
                              onClick={() => {
                                trackJobApplyClick({
                                  jobSlug: job.slug,
                                  category: job.category,
                                  location: job.location,
                                  placement: 'main',
                                });
                                recordContactTap(job, 'viber');
                              }}
                              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-[#7360F2] hover:bg-[#5F4CE0] active:scale-[0.98] text-white text-base font-semibold transition-all focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
                            >
                              <ViberIcon />
                              <span>{copy.viberEmployer}</span>
                            </a>
                          )}
                        </div>

                        <div className="rounded-xl bg-[#FFF9EB] dark:bg-amber-950/40 border border-[#F5A623]/40 dark:border-amber-500/35 p-4 text-sm sm:text-base text-ink leading-[1.6] space-y-1.5">
                          <p className="flex items-start gap-2.5">
                            <ShieldAlert
                              className="w-5 h-5 text-[#9A5B00] dark:text-[#FFB830] shrink-0 mt-0.5"
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                            <span>{copy.skilledSafetyWarning}</span>
                          </p>
                          <div className="pl-7 flex flex-wrap items-center justify-between gap-2">
                            <Link
                              to="/blog/how-to-spot-fake-job-offers-and-stay-safe"
                              className="text-sm font-semibold text-primary-text underline underline-offset-2 hover:text-primary"
                            >
                              {copy.skilledSafetyGuideLink}
                            </Link>
                            <button
                              type="button"
                              onClick={() => setScamModalOpen(true)}
                              className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-primary-text hover:bg-primary-soft underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>यो जागिर रिपोर्ट गर्नुहोस् / Report this job</span>
                            </button>
                          </div>
                        </div>
                      </section>
                    </RevealSection>
                  );
                })()
              )}

              {/* Card 1: How to Apply (Application Steps ONLY) */}
              {hasApplyInfo && (
                <RevealSection>
                  <div className="space-y-5">
                    <section
                      id="how-to-apply"
                      style={{ scrollMarginTop: `${sectionScrollMarginTopPx}px` }}
                      className="glass-card rounded-2xl p-6 sm:p-8 space-y-5"
                    >
                      <h2 className="group flex items-center gap-2.5 font-heading text-[18px] font-bold text-navy dark:text-[#F1F5FF]">
                        <IconPod size="sm" {...ICON_TONE_META.apply} icon={Send} />
                        <span>{copy.howToApplyHeading}</span>
                      </h2>

                      {publicHowToApply ? (
                        <FormattedText text={publicHowToApply} variant="article" />
                      ) : safeApplyUrl ? (
                        <p className="max-w-[72ch] text-[16px] sm:text-[17px] leading-[1.75] [html[lang='ne']_&]:leading-[1.9] text-ink">
                          {copy.applyDirectHint}
                        </p>
                      ) : null}

                      {!expired && safeApplyUrl && (
                        <div className="flex flex-wrap gap-3">
                          <a
                            href={safeApplyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackJobApplyClick({
                                jobSlug: job.slug,
                                category: job.category,
                                location: job.location,
                                placement: 'main',
                              })
                            }
                            className="btn-apply group"
                          >
                            <ExternalLink className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
                            <span>{copy.applyOnline}</span>
                          </a>
                        </div>
                      )}

                      {(job.referenceNumber ||
                        (job.documentLinks && job.documentLinks.length > 0) ||
                        (job.sourceUrl &&
                          /^https?:\/\//i.test(job.sourceUrl) &&
                          job.sourceUrl !== safeApplyUrl)) && (
                        <div className="rounded-xl border border-primary-line bg-surface p-4 space-y-3">
                          {job.referenceNumber && (
                            <p className="text-xs sm:text-sm font-semibold text-primary-text break-words">
                              {common.referenceNumberPrefix}{' '}
                              <span className="font-mono text-ink">{job.referenceNumber}</span>
                            </p>
                          )}
                          {job.documentLinks && job.documentLinks.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-semibold text-ink">
                                {common.documentsHeading}
                              </p>
                              <ul className="space-y-1.5">
                                {job.documentLinks
                                  .filter((d) => /^(https?:\/\/|mailto:)/i.test(d.url))
                                  .map((docItem, idx) => (
                                    <li key={idx} className="min-w-0">
                                      <a
                                        href={docItem.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-start gap-1.5 text-xs sm:text-sm font-medium text-primary dark:text-[#7EB6FF] hover:underline underline-offset-2 break-all"
                                      >
                                        <ExternalLink
                                          className="w-3.5 h-3.5 shrink-0 mt-1"
                                          strokeWidth={1.75}
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {docItem.label || docItem.url}
                                          {docItem.doc_type && docItem.doc_type !== 'other'
                                            ? ` (${docItem.doc_type.toUpperCase()})`
                                            : ''}
                                        </span>
                                      </a>
                                    </li>
                                  ))}
                              </ul>
                            </div>
                          )}
                          {job.sourceUrl &&
                            /^https?:\/\//i.test(job.sourceUrl) &&
                            job.sourceUrl !== safeApplyUrl && (
                              <p className="text-xs text-muted break-all">
                                {common.officialSourceLabel}:{' '}
                                <a
                                  href={job.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium text-primary dark:text-[#7EB6FF] hover:underline"
                                >
                                  {job.sourceUrl}
                                </a>
                              </p>
                            )}
                        </div>
                      )}

                      <div className="border-t border-primary-line pt-4 space-y-3 max-w-[72ch]">
                        {!isSkilledField && (
                          <ol className="list-decimal pl-5 space-y-1.5 text-sm text-ink leading-relaxed">
                            <li>
                              {copy.applyHelperStep2}
                              {!showOpenUntilFilled && deadlineDual.combined ? ` (${deadlineDual.combined})` : ''}
                            </li>
                            <li>{copy.applyHelperStep3}</li>
                            <li>{copy.applyHelperStep3Official}</li>
                          </ol>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="flex items-start gap-2 text-xs text-muted leading-relaxed">
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-primary dark:text-[#7EB6FF] shrink-0 mt-0.5"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>{copy.applyCalmSafetyNote}</span>
                          </p>

                          <button
                            type="button"
                            onClick={() => setScamModalOpen(true)}
                            className="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-primary-text hover:bg-primary-soft underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>{copy.reportThisJob}</span>
                          </button>
                        </div>
                      </div>
                    </section>

                    {/* Card 2: Separate Prepare your CV card */}
                    {!isSkilledField && (
                      <section className="rounded-2xl p-5 sm:p-6 glass-card-featured flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <IconPod size="md" {...ICON_TONE_META.cv} icon={FileText} />
                          <div className="min-w-0 space-y-0.5">
                            <h3 className="font-heading font-bold text-[16px] text-navy dark:text-[#F1F5FF] leading-snug">
                              {copy.prepareCvHeading}
                            </h3>
                            <p className="text-[13px] text-muted leading-relaxed">
                              {copy.prepareCvDesc}
                            </p>
                          </div>
                        </div>
                        <Link
                          to="/resume-builder"
                          className="btn-energy shrink-0 group"
                        >
                          <span>{copy.prepareCvBtn}</span>
                          <ArrowRight
                            className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Link>
                      </section>
                    )}
                  </div>
                </RevealSection>
              )}
          </div>

          {/* Sidebar (4 of 12 columns, sticky below sticky bars on desktop) */}
          <aside
            style={isDesktop ? { top: `${asideStickyTopPx}px` } : undefined}
            className="lg:col-span-4 space-y-5 lg:sticky min-w-0"
          >
            {/* Desktop CV Checker under Apply panel area (hidden for expired & Skilled & Field jobs) */}
            {!expired && !isSkilledField && (
              <JobCvCheckerCard job={job} className="hidden lg:block" />
            )}

            {/* Card 1: Stay safe + Report menu (glass-card matching Check your CV) */}
            <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-3.5 border-[var(--tone-rose-fg)]/25">
              <div className="flex items-center gap-2.5">
                <IconPod size="sm" {...ICON_TONE_META.safety} icon={ShieldAlert} />
                <h2 className="font-heading text-[15px] font-bold text-navy dark:text-[#F1F5FF]">
                  {copy.safetyTitle}
                </h2>
              </div>

              <ul className="space-y-2 text-[13px] text-muted leading-relaxed">
                {copy.safetyBullets.map((bullet, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[var(--tone-rose-fg)] mt-2 shrink-0"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <div ref={reportMenuRef} className="relative pt-1">
                <button
                  type="button"
                  aria-expanded={reportMenuOpen}
                  aria-haspopup="menu"
                  aria-controls={reportMenuId}
                  onClick={() => setReportMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--tone-coral-fg)]/30 bg-[var(--tone-coral-bg)]/45 hover:bg-[var(--tone-coral-bg)] text-xs sm:text-sm font-semibold text-[var(--tone-coral-fg)] transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.reportThisJob}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                      reportMenuOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>

                {reportMenuOpen && (
                  <div
                    id={reportMenuId}
                    role="menu"
                    aria-label={copy.reportMenuAria}
                    className="mt-2 rounded-xl glass-modal p-1.5 space-y-0.5"
                  >
                    {copy.reportChoices.map((choice) => {
                      const subjectVal = `Report job: ${job.slug} - ${choice.en}`;
                      return (
                        <Link
                          key={choice.en}
                          to={`/contact?subject=${encodeURIComponent(subjectVal)}`}
                          onClick={() => setReportMenuOpen(false)}
                          className="flex items-center min-h-[44px] px-3 py-2 rounded-lg text-xs sm:text-sm font-medium text-ink hover:bg-primary-soft hover:text-primary-text transition-colors"
                        >
                          {choice.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Card 2: Need a CV for this job? (glass-card matching Check your CV) */}
            <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-3.5">
              <div className="flex items-start gap-3">
                <IconPod size="md" {...ICON_TONE_META.cv} icon={FileText} />
                <div className="min-w-0 space-y-1">
                  <h2 className="font-heading text-[15.5px] font-bold text-navy dark:text-[#F1F5FF] leading-[1.4]">
                    {copy.cvCtaHeading}
                  </h2>
                  <p className="text-xs sm:text-sm text-muted leading-[1.5]">
                    {copy.cvCtaBody}
                  </p>
                </div>
              </div>
              <Link
                to="/resume-builder"
                className="btn-primary w-full group"
              >
                <span>{copy.buildYourCv}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>

            {/* Desktop sidebar ad slot */}
            {!expired && <AdSlot placement="job_sidebar" className="hidden lg:block pt-1" />}
          </aside>
        </div>

        {/* Related Open Jobs (full width below article, server-rendered) */}
        {!expired &&
          (moreCategoryJobs.length > 0 ||
            moreDistrictJobs.length > 0 ||
            latestOpenJobs.length > 0) && (
            <div className="pt-6 space-y-10 border-t border-primary-line">
              {moreCategoryJobs.length > 0 && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-navy dark:text-[#F1F5FF]">
                      {copy.moreCategoryJobs(translatedCategory)}
                    </h2>
                    <Link
                      to={categoryPath}
                      className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary dark:text-[#7EB6FF] hover:underline"
                    >
                      <span>{copy.seeAllCategoryJobs(translatedCategory)}</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {moreCategoryJobs.map((item) => (
                      <JobCard key={item.slug} job={item} todayAd={todayAd} />
                    ))}
                  </div>
                </section>
              )}

              {moreDistrictJobs.length > 0 && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-navy dark:text-[#F1F5FF]">
                      {copy.moreDistrictJobs(translatedDistrict)}
                    </h2>
                    <Link
                      to={districtPath}
                      className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary dark:text-[#7EB6FF] hover:underline"
                    >
                      <span>{copy.seeAllDistrictJobs(translatedDistrict)}</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {moreDistrictJobs.map((item) => (
                      <JobCard key={item.slug} job={item} todayAd={todayAd} />
                    ))}
                  </div>
                </section>
              )}

              {moreCategoryJobs.length === 0 &&
                moreDistrictJobs.length === 0 &&
                latestOpenJobs.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-heading text-xl sm:text-2xl font-bold text-navy dark:text-[#F1F5FF]">
                        {copy.latestOpenJobs}
                      </h2>
                      <Link
                        to={isSkilledField ? '/kaam' : '/jobs'}
                        className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-primary dark:text-[#7EB6FF] hover:underline"
                      >
                        <span>
                          {isSkilledField ? copy.backToKaam : copy.seeAllJobs}
                        </span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {latestOpenJobs.map((item) => (
                        <JobCard key={item.slug} job={item} todayAd={todayAd} />
                      ))}
                    </div>
                  </section>
                )}
            </div>
          )}
      </div>

      {/* Sticky Desktop & Mobile Apply Bars when Header Apply Panel scrolls away */}
      <JobStickyBars
        job={job}
        lang={lang}
        visible={showStickyApplyBar}
        mobileVisible={showMobileStickyBar}
        navHeight={navHeight}
        showOpenUntilFilled={showOpenUntilFilled}
        daysLeft={daysLeft}
        daysLeftChipLabel={daysLeftChipLabel}
        safeApplyUrl={safeApplyUrl}
        kaamReveal={
          isSkilledField && !expired
            ? {
                revealed: kaamRevealed,
                loadingChannel: kaamLoadingChannel,
                onReveal: (ch) => {
                  void triggerKaamReveal(ch, true);
                },
              }
            : undefined
        }
        kaamInterest={kaamAcceptInterest ? kaamInterest : undefined}
        footerVisible={footerVisible}
        isCookieBannerVisible={isCookieBannerVisible}
        copied={copied}
        onScrollToApply={() =>
          scrollToElementById(
            isSkilledField || safeContactPhone ? 'direct-contact' : 'how-to-apply'
          )
        }
        onMobileShare={handleMobileBarShare}
      />

      {scamModalOpen && (
        <Suspense fallback={null}>
          <ScamReportModal
            open={scamModalOpen}
            onClose={() => setScamModalOpen(false)}
            jobId={job.id}
            jobTitle={job.title}
            company={job.company}
            section={isSkilledField ? 'kaam' : 'jobs'}
          />
        </Suspense>
      )}
    </div>
  );
}
