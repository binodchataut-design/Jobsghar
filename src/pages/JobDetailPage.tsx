import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Briefcase,
  Banknote,
  AlertTriangle,
  Share2,
  Check,
  Copy,
  ExternalLink,
  Globe,
  FileText,
  ArrowRight,
  ListChecks,
  Building2,
  Send,
  Clock,
} from 'lucide-react';
import type { Job } from '../types/portal';
import { formatJobLocation } from '../types/portal';
import { Link } from '../lib/router';
import { isJobExpired } from '../lib/bsDate';
import {
  SITE_COPY,
  formatLocalizedDualDate,
  translateExperienceLevel,
  translateJobCategory,
  translateJobType,
  translateLocation,
  useSiteLanguage,
} from '../lib/i18n';
import { JobCategoryIcon } from '../lib/domainIcons';
import { CompanyLogo } from '../components/CompanyLogo';
import { FormattedText } from '../lib/richText';
import { AdSlot } from '../components/AdSlot';
import { trackJobApplyClick, trackJobShareClick } from '../lib/analytics';
import { RevealSection } from '../components/MotionPrimitives';
import { LazyIllustration } from '../components/LazyIllustration';
import { IconBadge, getCategoryBadgeTone } from '../components/IconBadge';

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
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkFooter = () => {
      const footerEl = document.querySelector('footer');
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

  const expired = isJobExpired(job.deadline, todayAd);
  const pubDual = formatLocalizedDualDate(job.publishedAt, lang);
  const deadlineDual = formatLocalizedDualDate(job.deadline, lang);

  const rawLocation = formatJobLocation(job.location);
  const isNationwide = !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
  const translatedDistrict = translateLocation(rawLocation, lang);
  const fullLocationLabel = isNationwide
    ? common.nationwide
    : `${translatedDistrict}, ${common.nepal}`;
  const showOpenUntilFilled = !expired && Boolean(job.deadlineAuto);

  const shareUrl =
    typeof window !== 'undefined' ? window.location.href : `${origin}/jobs/${job.slug}`;
  const shareText = `${job.title} at ${job.company} (${fullLocationLabel}) on JobsGhar`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${shareText} — ${shareUrl}`)}`;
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

  return (
    <div className="page-container py-10">
      <div className="mb-6">
        <Link
          to="/jobs"
          className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#2F73BF] hover:text-[#1E4E8C] transition-colors"
        >
          <ArrowLeft
            className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="link-underline">{copy.backToJobs}</span>
        </Link>
      </div>

      {expired && (
        <div
          role="alert"
          className="mb-6 bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3.5 text-rose-900"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <article className="lg:col-span-8 ui-card shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-6 sm:p-10 space-y-8">
          {/* Header with Prominent Company Logo */}
          <header className="space-y-5 pb-6 border-b border-[#E2ECF7]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B7E]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2F73BF]">
                <JobCategoryIcon category={job.category} size={16} />
                <span>{translateJobCategory(job.category, lang)}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{translateJobType(job.jobType, lang)}</span>
              {job.experienceLevel && job.experienceLevel !== 'Not specified' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{translateExperienceLevel(job.experienceLevel, lang)}</span>
                </>
              )}
            </div>

            <div className="flex items-start gap-4 sm:gap-5">
              <CompanyLogo company={job.company} logoUrl={job.logoUrl} size="lg" />
              <div className="min-w-0 space-y-1.5 pt-0.5">
                <h1 className="page-title text-2xl sm:text-3xl">{job.title}</h1>
                <p className="text-lg font-medium text-[#1F2A37]">{job.company}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1 text-sm">
              <div className="flex items-center gap-2 text-[#5B6B7E]">
                <MapPin className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{fullLocationLabel}</span>
              </div>

              {job.salary?.trim() && (
                <div className="flex items-center gap-2 text-[#1F2A37] font-medium tabular-nums">
                  <Banknote className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{job.salary}</span>
                </div>
              )}

              <div className="flex items-center gap-2 text-[#5B6B7E] tabular-nums">
                <Briefcase className="w-4 h-4 text-[#2F73BF] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {copy.publishedLabel} {pubDual.primary}
                </span>
              </div>

              <div
                className={`flex items-center gap-2 font-medium tabular-nums sm:col-span-2 lg:col-span-3 ${
                  expired ? 'text-rose-700' : 'text-[#1E4E8C]'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {showOpenUntilFilled
                    ? `${copy.deadlineLabel} ${copy.openUntilFilled}`
                    : `${copy.deadlineLabel} ${deadlineDual.combined}`}
                </span>
              </div>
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

              {!expired && <AdSlot placement="job_after_desc" className="mt-2 mb-10" />}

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

          {!hasDescription && !hasRequirements && !expired && (
            <AdSlot placement="job_after_desc" className="mt-2 mb-10" />
          )}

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
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#4A90D9] active:scale-[0.98] text-xs font-semibold text-[#1E4E8C] transition-all shrink-0"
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

          {/* Share Buttons */}
          <footer className="pt-4 border-t border-[#E2ECF7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#5B6B7E]">
              <Share2 className="w-4 h-4 text-[#2F73BF]" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.shareThisJob}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackJobShareClick({ method: 'whatsapp', itemSlug: job.slug, contentType: 'job' })
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 active:scale-[0.98] text-emerald-700 text-xs font-semibold transition-all"
              >
                {common.whatsapp}
              </a>
              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  trackJobShareClick({ method: 'facebook', itemSlug: job.slug, contentType: 'job' })
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all"
              >
                {common.facebook}
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] active:scale-[0.98] text-[#1E4E8C] text-xs font-semibold transition-all cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{copied ? common.linkCopied : common.copyLink}</span>
              </button>
            </div>
          </footer>
        </article>

        {/* Job Detail Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          {/* Quick Summary Card */}
          <div className="ui-card shadow-[0_4px_20px_rgba(30,78,140,0.05)] p-6 space-y-4">
            <h2 className="font-heading text-base font-bold text-[#1E4E8C]">
              {copy.snapshotHeading}
            </h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E]">
                  <IconBadge size="sm" tone={getCategoryBadgeTone(job.category)}>
                    <JobCategoryIcon category={job.category} size={24} className="!text-current" />
                  </IconBadge>
                  <span>{copy.categoryLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">
                  {translateJobCategory(job.category, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E]">
                  <IconBadge size="sm" tone="teal">
                    <MapPin className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.districtLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">{translatedDistrict}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-[#E2ECF7] pb-2.5">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E]">
                  <IconBadge size="sm" tone="indigo">
                    <Clock className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                  </IconBadge>
                  <span>{copy.typeLabel}</span>
                </dt>
                <dd className="font-medium text-[#1F2A37] text-right">
                  {translateJobType(job.jobType, lang)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-2.5 text-[#5B6B7E]">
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
                  {showOpenUntilFilled ? copy.openUntilFilled : deadlineDual.primary}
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
              className="btn-primary flex-1 bg-[#1E4E8C] hover:bg-[#2F73BF]"
            >
              <span>{copy.mobileApplyBtn}</span>
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
          ) : !expired && job.howToApply?.trim() ? (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('how-to-apply');
                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="btn-primary flex-1 bg-[#1E4E8C] hover:bg-[#2F73BF]"
            >
              <span>{copy.mobileApplyBtn}</span>
              <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                navigator.share({ title: job.title, text: shareText, url: shareUrl }).catch(() => {
                  void handleCopy();
                });
              } else {
                void handleCopy();
              }
            }}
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
