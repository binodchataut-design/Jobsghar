import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Banknote,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  ListChecks,
  MapPin,
  Send,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link } from '../lib/router';
import { daysBetweenAd, isJobExpired, isJobNew } from '../lib/bsDate';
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
import { JobCategoryIcon } from '../lib/domainIcons';
import { CompanyLogo } from '../components/CompanyLogo';
import { JobCard } from '../components/JobCard';
import { FormattedText } from '../lib/richText';
import { AdSlot } from '../components/AdSlot';
import { trackJobApplyClick, trackJobShareClick } from '../lib/analytics';
import { RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { IconBadge, getCategoryBadgeTone } from '../components/IconBadge';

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

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trim()}…`;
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

function WhatsAppIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11.6a8 8 0 0 1-11.8 7l-4.2 1.1 1.2-4A8 8 0 1 1 20 11.6Z" />
      <path d="M9.4 9.2c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.1 1.4 1.9 1.8.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .7-.4 1.4-1.1 1.6-.6.2-1.6.1-3-.5-1.5-.7-2.8-2-3.4-3.4-.6-1.3-.6-2.3-.2-3Z" />
    </svg>
  );
}

function ViberIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 4.5C5 3.7 5.7 3 6.5 3h11c.8 0 1.5.7 1.5 1.5v10.8c0 .8-.7 1.5-1.5 1.5h-6.1l-3.9 3.4v-3.4H6.5c-.8 0-1.5-.7-1.5-1.5V4.5Z" />
      <path d="M9.7 7.6c.2-.3.5-.4.7-.3l1.1.7c.2.1.3.4.2.6l-.4.7c.4.8 1.1 1.4 1.9 1.8l.7-.4c.2-.1.5 0 .6.2l.7 1.1c.1.2 0 .5-.3.7-.6.4-1.5.4-2.5-.1-1.3-.6-2.5-1.8-3.1-3.1-.5-1-.5-1.9.4-2.4Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3Z" />
    </svg>
  );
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
  const copy = SITE_COPY[lang].jobDetail;
  const common = SITE_COPY[lang].common;

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    setSaved(readSavedSlugs().includes(slug));
  }, [slug]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setCanNativeShare(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkFooter = () => {
      const footerEl = document.getElementById('site-footer');
      if (!footerEl) {
        setFooterVisible(false);
        return;
      }
      setFooterVisible(footerEl.getBoundingClientRect().top < window.innerHeight);
    };
    checkFooter();
    window.addEventListener('scroll', checkFooter, { passive: true });
    window.addEventListener('resize', checkFooter, { passive: true });
    return () => {
      window.removeEventListener('scroll', checkFooter);
      window.removeEventListener('resize', checkFooter);
    };
  }, [slug]);

  const job = jobs.find((j) => j.slug === slug);

  if (!job) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="ui-card p-10 text-center space-y-4">
          <LazyIllustration name="notFound" eager />
          <h1 className="section-title text-[#1E4E8C]">{copy.notFoundTitle}</h1>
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
  const expired = isJobExpired(job.deadline, todayAd);
  const fresh = isJobNew(job.publishedAt, job.deadline, todayAd);
  const daysAgo = Math.max(0, daysBetweenAd(job.publishedAt, todayAd));

  const pubDual = formatLocalizedDualDate(job.publishedAt, lang);
  const deadlineDual = formatLocalizedDualDate(job.deadline, lang);

  const rawLocation = formatJobLocation(job.location);
  const isNationwide = !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
  const translatedDistrict = translateLocation(rawLocation, lang);
  const fullLocationLabel = isNationwide
    ? common.nationwide
    : `${translatedDistrict}, ${common.nepal}`;
  const showOpenUntilFilled = !expired && Boolean(job.deadlineAuto);

  const translatedCategory = translateJobCategory(job.category, lang);
  const categoryPath = `/jobs/category/${jobCategoryToSlug(job.category)}`;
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

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/jobs/${job.slug}`;
  const shareText = `${job.title} at ${job.company} (${fullLocationLabel}) on JobsGhar`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
  const viberHref = `viber://forward?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  const safeApplyUrl =
    job.applyUrl && /^https?:\/\//i.test(job.applyUrl.trim()) ? job.applyUrl.trim() : undefined;
  const safeCompanyWebsite =
    job.companyWebsite && /^https:\/\//i.test(job.companyWebsite.trim())
      ? job.companyWebsite.trim()
      : undefined;
  const hasDescription = Boolean(job.description?.trim());
  const hasRequirements = Boolean(
    (job.requirementsText && job.requirementsText.trim()) ||
      (job.requirements && job.requirements.length > 0)
  );
  const hasApplyInfo = Boolean(safeApplyUrl || job.howToApply?.trim());
  const hasAboutCompany = Boolean(job.aboutCompany?.trim() || safeCompanyWebsite);

  // Related / fallback jobs (pre-sliced deterministically for both SSR and CSR)
  const openOtherJobs = jobs
    .filter(
      (j) =>
        j.slug !== job.slug && j.status === 'published' && !isJobExpired(j.deadline, todayAd)
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const moreCategoryJobs = !expired
    ? openOtherJobs.filter((j) => j.category === job.category).slice(0, 3)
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

  const handleNativeShare = () => {
    trackJobShareClick({ method: 'native', itemSlug: job.slug, contentType: 'job' });
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      navigator.share({ title: job.title, text: shareText, url: shareUrl }).catch(() => {
        void handleCopy();
      });
    } else {
      void handleCopy();
    }
  };

  const reportHref = `/contact?subject=${encodeURIComponent(`Report job: ${job.slug}`)}`;

  return (
    <div className="page-container py-6 sm:py-10 pb-24 md:pb-10 space-y-6">
      {expired && (
        <div
          role="alert"
          className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3.5 text-rose-900"
        >
          <AlertTriangle
            className="w-5 h-5 text-rose-600 shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-heading text-base font-bold">{copy.expiredTitle}</p>
            <p className="text-sm text-rose-800">
              {copy.expiredBodyPrefix}
              {deadlineDual.combined}
              {copy.expiredBodySuffix}
            </p>
          </div>
        </div>
      )}

      {/* Prominent Similar Open Jobs right below Expired Notice */}
      {expired && similarOpenJobs.length > 0 && (
        <section className="rounded-2xl border border-[#DCEBFA] bg-[#F8FBFF] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1E4E8C]">
              {copy.similarOpenJobs}
            </h2>
            <Link
              to={categoryPath}
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] min-h-[44px]"
            >
              <span className="link-underline">{copy.seeAllCategoryJobs(translatedCategory)}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <article className="lg:col-span-8 ui-card shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-5 sm:p-10 space-y-8 min-w-0">
          {/* Header with Breadcrumb, Logo, Status Chips, Pills, and Action Buttons */}
          <header className="space-y-5 pb-6 border-b border-[#E2ECF7]">
            <nav
              aria-label={common.breadcrumbAria}
              className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E] leading-relaxed"
            >
              <Link to="/" className="hover:text-[#1E4E8C] transition-colors py-1">
                {common.home}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <Link to="/jobs" className="hover:text-[#1E4E8C] transition-colors py-1">
                {common.jobs}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <Link to={categoryPath} className="hover:text-[#1E4E8C] transition-colors py-1">
                {translatedCategory}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-medium text-[#1E4E8C] max-w-full truncate">
                {truncateText(job.title, 44)}
              </span>
            </nav>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7E]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2F73BF]">
                <JobCategoryIcon category={job.category} size={16} />
                <span>{translatedCategory}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{translatedJobType}</span>
              {hasExperience && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{translatedExperience}</span>
                </>
              )}
            </div>

            <div className="flex items-start gap-4 sm:gap-5">
              <CompanyLogo company={job.company} logoUrl={job.logoUrl} size="lg" />
              <div className="min-w-0 flex-1 space-y-2 pt-0.5">
                <h1 className="page-title text-2xl sm:text-3xl leading-snug">{job.title}</h1>
                <p className="text-base sm:text-lg font-medium text-[#1F2A37]">{job.company}</p>

                {/* Status Chip Row */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {fresh && (
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] whitespace-nowrap">
                      {copy.newBadge}
                    </span>
                  )}

                  {expired ? (
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold bg-rose-50 text-rose-700 whitespace-nowrap">
                      {copy.expiredBadge}
                    </span>
                  ) : showOpenUntilFilled ? (
                    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E] whitespace-nowrap">
                      {copy.openUntilFilled}
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap ${
                        daysLeft <= 7
                          ? 'bg-[#FEF3DC] text-[#9A5B00]'
                          : 'bg-[#F4F8FD] border border-[#E2ECF7] text-[#5B6B7E]'
                      }`}
                    >
                      {daysLeft <= 7 && (
                        <span
                          aria-hidden="true"
                          className="closing-soon-dot w-1.5 h-1.5 rounded-full bg-[#9A5B00] shrink-0"
                        />
                      )}
                      <span>{daysLeftChipLabel}</span>
                    </span>
                  )}

                  <span className="text-xs text-[#5B6B7E] tabular-nums whitespace-nowrap">
                    {postedAgoLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Wrapping Row of Fact Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 max-w-full rounded-full bg-[#F4F8FD] border border-[#E2ECF7] px-3 py-1.5 text-xs sm:text-sm text-[#1F2A37] whitespace-nowrap">
                <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{fullLocationLabel}</span>
              </span>

              {job.salary?.trim() && (
                <span className="inline-flex items-center gap-1.5 w-full sm:w-auto max-w-full rounded-full bg-[#F4F8FD] border border-[#E2ECF7] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1F2A37] tabular-nums whitespace-nowrap">
                  <Banknote className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{job.salary.trim()}</span>
                </span>
              )}

              <span className="inline-flex items-center gap-1.5 max-w-full rounded-full bg-[#F4F8FD] border border-[#E2ECF7] px-3 py-1.5 text-xs sm:text-sm text-[#1F2A37] whitespace-nowrap">
                <Clock className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{translatedJobType}</span>
              </span>

              {hasExperience && (
                <span className="inline-flex items-center gap-1.5 max-w-full rounded-full bg-[#F4F8FD] border border-[#E2ECF7] px-3 py-1.5 text-xs sm:text-sm text-[#1F2A37] whitespace-nowrap">
                  <Award className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{translatedExperience}</span>
                </span>
              )}
            </div>

            {/* Primary Header Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {!expired && safeApplyUrl ? (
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
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98]"
                >
                  <span>{copy.applyNow}</span>
                  <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </a>
              ) : !expired && job.howToApply?.trim() ? (
                <button
                  type="button"
                  onClick={() => scrollToElementById('how-to-apply')}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
                >
                  <span>{copy.applyNow}</span>
                  <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}

              <button
                type="button"
                aria-pressed={saved}
                onClick={handleToggleSave}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                  saved
                    ? 'bg-[#EAF3FC] border-[#2F73BF] text-[#1E4E8C]'
                    : 'bg-white border-[#E2ECF7] hover:border-[#2F73BF] hover:bg-[#F8FBFF] text-[#1F2A37]'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${saved ? 'fill-[#2F73BF] text-[#2F73BF]' : 'text-[#5B6B7E]'}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{saved ? copy.savedJob : copy.saveJob}</span>
              </button>

              <button
                type="button"
                onClick={() => scrollToElementById('share-job')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] hover:bg-[#F8FBFF] text-[#1F2A37] text-sm font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.shareBtn}</span>
              </button>
            </div>
          </header>

          {/* Description & Requirements */}
          {!hasDescription && !hasRequirements ? (
            <section className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-5">
              <p className="muted-text">{copy.detailsNotProvided}</p>
            </section>
          ) : (
            <>
              {hasDescription && (
                <section className="space-y-3.5">
                  <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-[#1F2A37]">
                    <IconBadge size="sm" tone="blue">
                      <FileText className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                    </IconBadge>
                    <span>{copy.jobDescriptionHeading}</span>
                  </h2>
                  <FormattedText text={job.description} />
                </section>
              )}

              {hasRequirements && (
                <section className="space-y-3.5">
                  <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-[#1F2A37]">
                    <IconBadge size="sm" tone="teal">
                      <ListChecks className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                    </IconBadge>
                    <span>{copy.requirementsHeading}</span>
                  </h2>
                  {job.requirementsText && job.requirementsText.trim() ? (
                    <FormattedText text={job.requirementsText} />
                  ) : job.requirements && job.requirements.length > 0 ? (
                    <ul className="space-y-2.5 list-disc pl-5 text-base text-[#1F2A37]/90 leading-relaxed">
                      {job.requirements.map((req, idx) => (
                        <li key={idx}>{req}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              )}
            </>
          )}

          {/* Ad slot positioned after Requirements (or after Description/fallback) */}
          {!expired && <AdSlot placement="job_after_desc" className="my-6" />}

          {/* About the Company */}
          {hasAboutCompany && (
            <RevealSection>
              <section className="space-y-4 pt-6 border-t border-[#E2ECF7]">
                <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-[#1F2A37]">
                  <IconBadge size="sm" tone="indigo">
                    <Building2 className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.aboutCompanyHeading}</span>
                </h2>
                <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
                      <p className="font-heading text-base font-bold text-[#1E4E8C] truncate">
                        {job.company}
                      </p>
                    </div>
                    {safeCompanyWebsite && (
                      <a
                        href={safeCompanyWebsite}
                        target="_blank"
                        rel="nofollow noopener"
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#4A90D9] active:scale-[0.98] text-xs font-semibold text-[#1E4E8C] transition-all shrink-0"
                      >
                        <Globe className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
                        <span>{copy.visitWebsite}</span>
                        <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  {job.aboutCompany?.trim() && <FormattedText text={job.aboutCompany} />}
                </div>
              </section>
            </RevealSection>
          )}

          {/* How to Apply */}
          <RevealSection>
            {hasApplyInfo ? (
              <section id="how-to-apply" className="bg-[#EAF3FC] rounded-2xl p-6 space-y-4 scroll-mt-24">
                <h2 className="group flex items-center gap-3 font-heading text-xl font-semibold text-[#1E4E8C]">
                  <IconBadge size="sm" tone="blue">
                    <Send className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.howToApplyHeading}</span>
                </h2>
                {job.howToApply?.trim() ? (
                  <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed whitespace-pre-line">
                    {job.howToApply}
                  </p>
                ) : safeApplyUrl ? (
                  <p className="text-sm sm:text-base text-[#1F2A37] leading-relaxed">
                    {copy.applyDirectHint}
                  </p>
                ) : null}

                {!expired && safeApplyUrl && (
                  <div className="flex flex-wrap gap-3 pt-1">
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
                      className="btn-primary bg-[#1E4E8C] hover:bg-[#2F73BF]"
                    >
                      <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>{copy.applyOnline}</span>
                    </a>
                  </div>
                )}
              </section>
            ) : (
              <p className="text-sm text-[#5B6B7E] rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] px-5 py-4">
                {copy.howToApplyNotProvided}
              </p>
            )}
          </RevealSection>

          {/* Share Section */}
          <div
            id="share-job"
            className="pt-5 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 scroll-mt-24"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[#5B6B7E]">
              <Share2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.shareThisJob}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={copy.shareActionAria(common.whatsapp)}
                title={common.whatsapp}
                onClick={() =>
                  trackJobShareClick({ method: 'whatsapp', itemSlug: job.slug, contentType: 'job' })
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.98] text-emerald-700 text-xs font-semibold transition-all"
              >
                <WhatsAppIcon />
                <span>{common.whatsapp}</span>
              </a>

              <a
                href={viberHref}
                aria-label={copy.shareActionAria(common.viber)}
                title={common.viber}
                onClick={() =>
                  trackJobShareClick({ method: 'viber', itemSlug: job.slug, contentType: 'job' })
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 active:scale-[0.98] text-violet-800 text-xs font-semibold transition-all"
              >
                <ViberIcon />
                <span>{common.viber}</span>
              </a>

              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={copy.shareActionAria(common.facebook)}
                title={common.facebook}
                onClick={() =>
                  trackJobShareClick({ method: 'facebook', itemSlug: job.slug, contentType: 'job' })
                }
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all"
              >
                <FacebookIcon />
                <span>{common.facebook}</span>
              </a>

              <button
                type="button"
                aria-label={copied ? common.linkCopied : common.copyLink}
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? common.linkCopied : common.copyLink}</span>
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  aria-label={copy.shareNativeBtn}
                  className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl bg-[#F4F8FD] border border-[#E2ECF7] hover:border-[#2F73BF] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all cursor-pointer"
                >
                  <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>{copy.shareNativeBtn}</span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Job Detail Sidebar (on phones rendered cleanly below Share: Snapshot -> Safety -> CV card) */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24 min-w-0">
          {/* Job Snapshot */}
          <div className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-6 space-y-4">
            <h2 className="font-heading text-base font-bold text-[#1E4E8C]">
              {copy.snapshotHeading}
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                  <IconBadge size="sm" tone={getCategoryBadgeTone(job.category)}>
                    <JobCategoryIcon category={job.category} size={24} className="!text-current" />
                  </IconBadge>
                  <span>{copy.categoryLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">
                  {translatedCategory}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                  <IconBadge size="sm" tone="teal">
                    <MapPin className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.locationLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">{fullLocationLabel}</dd>
              </div>

              <div className="flex items-center justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                  <IconBadge size="sm" tone="indigo">
                    <Clock className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.typeLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">
                  {translatedJobType}
                </dd>
              </div>

              {hasExperience && (
                <div className="flex items-center justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                  <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                    <IconBadge size="sm" tone="blue">
                      <Award className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                    </IconBadge>
                    <span>{copy.experienceLabel}</span>
                  </dt>
                  <dd className="font-medium text-[#1F2A37] text-right">
                    {translatedExperience}
                  </dd>
                </div>
              )}

              {job.salary?.trim() && (
                <div className="flex items-center justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                  <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                    <IconBadge size="sm" tone="amber">
                      <Banknote className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                    </IconBadge>
                    <span>{copy.salaryLabel}</span>
                  </dt>
                  <dd className="font-medium text-[#1F2A37] text-right tabular-nums">
                    {job.salary.trim()}
                  </dd>
                </div>
              )}

              <div className="flex items-start justify-between gap-3 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                  <IconBadge size="sm" tone="blue">
                    <Calendar className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.postedLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right tabular-nums">
                  {pubDual.combined}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E] shrink-0">
                  <IconBadge size="sm" tone={expired ? 'rose' : 'amber'}>
                    <Calendar className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.deadlineShortLabel}</span>
                </dt>
                <dd
                  className={`font-semibold text-right tabular-nums ${
                    expired ? 'text-rose-700' : 'text-[#1E4E8C]'
                  }`}
                >
                  {showOpenUntilFilled ? copy.openUntilFilled : deadlineDual.combined}
                </dd>
              </div>
            </dl>
            {!expired && safeApplyUrl && (
              <a
                href={safeApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackJobApplyClick({
                    jobSlug: job.slug,
                    category: job.category,
                    location: job.location,
                    placement: 'sidebar',
                  })
                }
                className="btn-primary w-full bg-[#1E4E8C] hover:bg-[#2F73BF]"
              >
                <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.applyOnline}</span>
              </a>
            )}
          </div>

          {/* Trust and Safety Card */}
          <div className="rounded-2xl border border-[#F5A623]/35 bg-[#FFFDF7] p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-heading font-bold text-[#1F2A37]">
              <ShieldAlert className="w-4 h-4 text-[#F5A623] shrink-0" strokeWidth={2} aria-hidden="true" />
              <h2>{copy.safetyTitle}</h2>
            </div>
            <p className="text-xs sm:text-sm text-[#5B6B7E] leading-relaxed">{copy.safetyBody}</p>
            <div className="pt-1">
              <Link
                to={reportHref}
                className="inline-flex items-center min-h-[44px] text-xs sm:text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C] link-underline"
              >
                {copy.reportThisJob}
              </Link>
            </div>
          </div>

          {/* Build Your CV Sidebar CTA */}
          <div className="bg-[#EAF3FC] rounded-2xl border border-[#D3E4F6] p-6 space-y-3.5">
            <IconBadge size="sm" tone="amber">
              <FileText className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
            </IconBadge>
            <h2 className="card-title text-[#1E4E8C]">{copy.cvCtaHeading}</h2>
            <p className="text-sm text-[#1F2A37] leading-relaxed">{copy.cvCtaBody}</p>
            <Link
              to="/resume-builder"
              className="group w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold transition-all"
            >
              <span>{copy.buildYourCv}</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          </div>

          {!expired && <AdSlot placement="job_sidebar" className="hidden lg:block pt-2" />}
        </aside>
      </div>

      {/* Related Open Jobs (full width below article, server-rendered) */}
      {!expired && (moreCategoryJobs.length > 0 || moreDistrictJobs.length > 0 || latestOpenJobs.length > 0) && (
        <div className="pt-6 space-y-10 border-t border-[#E2ECF7]">
          {moreCategoryJobs.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title text-xl sm:text-2xl text-[#1E4E8C]">
                  {copy.moreCategoryJobs(translatedCategory)}
                </h2>
                <Link
                  to={categoryPath}
                  className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C]"
                >
                  <span className="link-underline">{copy.seeAllCategoryJobs(translatedCategory)}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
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
                <h2 className="section-title text-xl sm:text-2xl text-[#1E4E8C]">
                  {copy.moreDistrictJobs(translatedDistrict)}
                </h2>
                <Link
                  to={districtPath}
                  className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C]"
                >
                  <span className="link-underline">{copy.seeAllDistrictJobs(translatedDistrict)}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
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

          {moreCategoryJobs.length === 0 && moreDistrictJobs.length === 0 && latestOpenJobs.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="section-title text-xl sm:text-2xl text-[#1E4E8C]">
                  {copy.latestOpenJobs}
                </h2>
                <Link
                  to="/jobs"
                  className="group inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#2F73BF] hover:text-[#1E4E8C]"
                >
                  <span className="link-underline">{copy.seeAllJobs}</span>
                  <ArrowRight
                    className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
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

      {/* Sticky mobile bottom action bar (hidden on desktop and when footer is visible) */}
      {!footerVisible && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E2ECF7] px-4 py-1.5 min-h-[56px] pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center gap-2.5 shadow-[0_-4px_16px_rgba(30,78,140,0.08)] print:hidden">
          {!expired && safeApplyUrl ? (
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
              className="btn-primary flex-1 bg-[#2F73BF] hover:bg-[#1E4E8C]"
            >
              <span>{copy.applyNow}</span>
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : !expired && job.howToApply?.trim() ? (
            <button
              type="button"
              onClick={() => scrollToElementById('how-to-apply')}
              className="btn-primary flex-1 bg-[#2F73BF] hover:bg-[#1E4E8C]"
            >
              <span>{copy.applyNow}</span>
              <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleNativeShare}
            className={`btn-secondary ${!expired && hasApplyInfo ? 'shrink-0' : 'flex-1'}`}
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copied ? common.linkCopied : copy.mobileShareBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}
