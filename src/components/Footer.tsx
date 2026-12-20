import type { FacetCounts, SiteSettings } from '../types/portal';
import { JOB_CATEGORIES, TENDER_SECTORS } from '../types/portal';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from '../lib/siteDefaults';
import { Link } from '../lib/router';
import {
  districtToSlug,
  getTopLocationDistricts,
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../lib/landingData';
import {
  SITE_COPY,
  translateJobCategory,
  translateLocation,
  translateTenderSector,
  useSiteLanguage,
} from '../lib/i18n';
import { FileText, PlusCircle, ShieldCheck } from 'lucide-react';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeToggle } from './ThemeToggle';

type SocialId = 'facebook' | 'instagram' | 'tiktok' | 'linkedin' | 'whatsapp';

function SocialIcon({ id }: { id: SocialId }) {
  const commonProps = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  if (id === 'facebook') {
    return (
      <svg {...commonProps}>
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    );
  }
  if (id === 'instagram') {
    return (
      <svg {...commonProps}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <path d="M17.5 6.5h.01" />
      </svg>
    );
  }
  if (id === 'tiktok') {
    return (
      <svg {...commonProps}>
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
      </svg>
    );
  }
  if (id === 'linkedin') {
    return (
      <svg {...commonProps}>
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    );
  }
  return (
    <svg {...commonProps}>
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

export function Footer({
  facetCounts,
  siteSettings,
}: {
  facetCounts?: FacetCounts;
  siteSettings?: SiteSettings;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].footer;
  const settings = mergeSiteSettings(siteSettings);
  const topLocations = getTopLocationDistricts(facetCounts?.jobDistricts || {}, 12);

  const socialLinks: Array<{ id: SocialId; label: string; url: string }> = [
    { id: 'facebook' as const, label: 'Facebook', url: settings.facebookUrl },
    { id: 'instagram' as const, label: 'Instagram', url: settings.instagramUrl },
    { id: 'tiktok' as const, label: 'TikTok', url: settings.tiktokUrl },
    { id: 'linkedin' as const, label: 'LinkedIn', url: settings.linkedinUrl },
    { id: 'whatsapp' as const, label: 'WhatsApp', url: settings.whatsappUrl },
  ].filter((item): item is { id: SocialId; label: string; url: string } =>
    Boolean(item.url && /^https:\/\//i.test(item.url.trim()))
  );

  const copyrightDisplay =
    !settings.copyrightText?.trim() ||
    settings.copyrightText.trim() === DEFAULT_SITE_SETTINGS.copyrightText
      ? copy.copyrightDefault
      : settings.copyrightText;

  return (
    <footer
      id="site-footer"
      className="mt-16 px-3 sm:px-6 lg:px-8 pt-6 pb-4 sm:pb-6 print:hidden"
    >
      <div
        className="max-w-7xl mx-auto relative overflow-hidden rounded-[28px] sm:rounded-[32px] text-white border border-transparent dark:ring-1 dark:ring-cyan/20 dark:shadow-[0_28px_70px_-16px_rgba(0,0,0,0.88)]"
        style={{
          backgroundImage:
            'linear-gradient(160deg, #060911 0%, #0B0F1A 52%, #0D1630 100%), linear-gradient(135deg, rgba(0,198,255,0.48) 0%, rgba(255,255,255,0.16) 50%, rgba(254,143,23,0.45) 100%)',
          backgroundOrigin: 'border-box',
          backgroundClip: 'padding-box, border-box',
          boxShadow: '0 24px 60px -20px rgba(5, 19, 103, 0.48)',
        }}
      >
        {/* Tapered top energy hairline sheen */}
        <div
          aria-hidden="true"
          className="h-px w-3/4 mx-auto bg-[linear-gradient(90deg,transparent_0%,#00C6FF_30%,#0038A8_55%,#FE8F17_80%,transparent_100%)] opacity-85"
        />

        {/* Soft internal corner radial glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_52%_42%_at_10%_8%,rgba(0,198,255,0.16)_0%,transparent_68%),radial-gradient(ellipse_48%_40%_at_50%_0%,rgba(0,56,168,0.22)_0%,transparent_70%),radial-gradient(ellipse_46%_42%_at_92%_92%,rgba(254,143,23,0.14)_0%,transparent_68%)]"
        />

        <div className="relative z-10 px-5 sm:px-8 lg:px-10 pt-8 sm:pt-10 pb-6">
          {/* Row 1: Brand + Dual-Action Bento Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-7 border-b border-white/10">
            <div className="space-y-3 max-w-md">
              <Link
                to="/"
                aria-label={settings.siteName || 'JobsGhar'}
                className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
              >
                <img
                  src="/brand/logo-dark-1x.webp"
                  srcSet="/brand/logo-dark-1x.webp 1x, /brand/logo-dark-2x.webp 2x"
                  width={114}
                  height={40}
                  alt="JobsGhar"
                  className="h-10 w-auto shrink-0"
                />
              </Link>
              <p className="text-sm text-[#B8C6DC] leading-relaxed">{copy.tagline}</p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="glass-dark inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-white/90">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{lang === 'ne' ? 'कामदारलाई सधैँ निःशुल्क' : 'Always free for job seekers'}</span>
                </span>
              </div>
            </div>

            {/* Dual-action CTA pod echoing Navbar button DNA */}
            <div className="glass-dark rounded-2xl p-3 sm:p-3.5 flex flex-wrap items-center gap-2.5 self-start lg:self-center">
              <Link
                to="/post-job"
                className="btn-accent !min-h-[42px] !rounded-xl px-4 text-xs sm:text-sm font-bold"
              >
                <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{copy.postJob}</span>
              </Link>
              <Link
                to="/resume-builder"
                className="glass-dark inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white hover:brightness-125 transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
              >
                <FileText className="w-4 h-4 text-cyan shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{copy.resumeBuilder}</span>
              </Link>
            </div>
          </div>

          {/* Row 2: Balanced Navigation Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6 py-8 border-b border-white/10">
            <div className="lg:col-span-3 space-y-3">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/90">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan shrink-0" aria-hidden="true" />
                <span>{copy.exploreHeading}</span>
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/jobs"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.jobs}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/kaam"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.kaam}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/tenders"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.tenders}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/resume-builder"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.resumeBuilder}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/blog"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.blog}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/90">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
                <span>{copy.employersHeading}</span>
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/post-job"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.postJob}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/kaam/post"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {lang === 'ne' ? 'कामदार खोज्नुहोस् (काम)' : 'Post field job (Kaam)'}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/contact"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.contact}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/90">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan shrink-0" aria-hidden="true" />
                <span>{copy.companyHeading}</span>
              </p>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <Link
                    to="/about"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.about}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/privacy"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.privacy}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {copy.terms}
                  </Link>
                </li>
                <li>
                  <Link
                    to="/safety"
                    className="inline-flex items-center text-[#9FB0C8] hover:text-white hover:translate-x-0.5 transition-all duration-150"
                  >
                    {lang === 'ne' ? 'ठगीबाट बच्नुहोस्' : 'Avoid job scams'}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 lg:col-span-3 space-y-3">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/90">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
                <span>{lang === 'ne' ? 'सम्पर्क र सामाजिक' : 'Connect'}</span>
              </p>
              {socialLinks.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  {socialLinks.map((social, idx) => (
                    <a
                      key={social.id}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      title={social.label}
                      className={`glass-dark inline-flex items-center justify-center w-9 h-9 rounded-xl text-[#B8C6DC] hover:text-white hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 transition-all duration-150 ${
                        idx % 2 === 0 ? 'hover:ring-1 hover:ring-cyan/45' : 'hover:ring-1 hover:ring-accent/45'
                      }`}
                    >
                      <SocialIcon id={social.id} />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#9FB0C8] leading-relaxed">
                  {lang === 'ne'
                    ? 'नेपालभरका ताजा अवसर र सूचनाहरू।'
                    : 'Verified opportunities across Nepal.'}
                </p>
              )}
            </div>
          </div>

          {/* Row 3: Compact SEO Directory Links */}
          <div
            aria-label={copy.directoryAria}
            className="py-5 border-b border-white/10 space-y-2.5 text-[13px] leading-relaxed text-[#9FB0C8]"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-white/85 font-medium">{copy.jobsByCategory}</span>
              {JOB_CATEGORIES.filter((cat) => cat !== 'Skilled & Field').map((cat) => (
                <Link
                  key={cat}
                  to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                  className="hover:text-white hover:underline transition-colors"
                >
                  {translateJobCategory(cat, lang)}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-white/85 font-medium">{copy.jobsByLocation}</span>
              {topLocations.map((item) => (
                <Link
                  key={item.district}
                  to={`/jobs/location/${districtToSlug(item.district)}`}
                  className="hover:text-white hover:underline transition-colors"
                >
                  {translateLocation(item.district, lang)}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-white/85 font-medium">{copy.tendersBySector}</span>
              {TENDER_SECTORS.map((sec) => (
                <Link
                  key={sec}
                  to={`/tenders/sector/${tenderSectorToSlug(sec)}`}
                  className="hover:text-white hover:underline transition-colors"
                >
                  {translateTenderSector(sec, lang)}
                </Link>
              ))}
            </div>
          </div>

          {/* Row 4: Bottom Copyright Bar + Language Switch & Theme Toggle */}
          <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-[#9FB0C8]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <p>{copyrightDisplay}</p>
              <Link to="/privacy" className="hover:text-white transition-colors">
                {copy.privacy}
              </Link>
              <Link to="/terms" className="hover:text-white transition-colors">
                {copy.terms}
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#9FB0C8]">{copy.languageLabel}:</span>
              <LanguageSwitch variant="dark" compact />
              <ThemeToggle compact variant="dark" />
            </div>
          </div>
        </div>

        {/* Architectural ghost watermark clipped cleanly along bottom edge */}
        <div
          aria-hidden="true"
          className="font-hero font-bold tracking-[0.14em] text-white/[0.028] select-none pointer-events-none leading-none text-center text-[clamp(3.25rem,11vw,7.5rem)] -mb-3 sm:-mb-5"
        >
          JOBSGHAR
        </div>
      </div>
    </footer>
  );
}
