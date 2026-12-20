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
import { Building2, Compass, Info } from 'lucide-react';
import { LanguageSwitch } from './LanguageSwitch';
import { DhakaZigzagBorder } from './DhakaPattern';
import { IconBadge } from './IconBadge';

type SocialId = 'facebook' | 'instagram' | 'tiktok' | 'linkedin' | 'whatsapp';

function SocialIcon({ id }: { id: SocialId }) {
  if (id === 'facebook') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.6c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3Z" />
      </svg>
    );
  }
  if (id === 'instagram') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (id === 'tiktok') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.6 5.8A4.7 4.7 0 0 1 15 2.5h-2.9v12.8a2.5 2.5 0 1 1-1.8-2.4V9.9a5.4 5.4 0 1 0 4.7 5.4V9a7.4 7.4 0 0 0 4.3 1.4V7.5a4.6 4.6 0 0 1-2.7-1.7Z" />
      </svg>
    );
  }
  if (id === 'linkedin') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M6.5 8.5A1.75 1.75 0 1 1 6.5 5a1.75 1.75 0 0 1 0 3.5ZM5 10h3v9.5H5V10Zm5 0h2.9v1.3h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7v5.1h-3v-4.5c0-1.1 0-2.5-1.5-2.5s-1.8 1.2-1.8 2.4v4.6H10V10Z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11.6a8 8 0 0 1-11.8 7l-4.2 1.1 1.2-4A8 8 0 1 1 20 11.6Z" />
      <path d="M9.4 9.2c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.7 1.7c.1.2.1.4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.7 1.1 1.4 1.9 1.8.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .7-.4 1.4-1.1 1.6-.6.2-1.6.1-3-.5-1.5-.7-2.8-2-3.4-3.4-.6-1.3-.6-2.3-.2-3Z" />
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
    <div className="mt-20 print:hidden">
      <DhakaZigzagBorder />
      <footer id="site-footer" className="relative overflow-hidden bg-midnight text-white">
        <div className="energy-hairline" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_15%_15%,rgba(0,198,255,0.08)_0%,transparent_70%),radial-gradient(ellipse_45%_40%_at_88%_85%,rgba(254,143,23,0.06)_0%,transparent_70%)]"
        />
      <div className="page-container relative z-10 py-12">
        {/* Main Minimal Row: Brand Left + 3 Short Link Columns Right */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/15">
          <div className="md:col-span-5 space-y-3.5 max-w-sm">
            <Link to="/" aria-label={settings.siteName || 'JobsGhar'} className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2">
              <img
                src="/brand/logo-dark-1x.webp"
                srcSet="/brand/logo-dark-1x.webp 1x, /brand/logo-dark-2x.webp 2x"
                width={114}
                height={40}
                alt="JobsGhar"
                className="h-10 w-auto shrink-0"
              />
            </Link>
            <p className="text-sm text-white/80 leading-relaxed">{copy.tagline}</p>

            {socialLinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {socialLinks.map((social) => (
                  <a
                    key={social.id}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="glass-dark inline-flex items-center justify-center w-10 h-10 rounded-xl text-primary-soft hover:text-white hover:border-white/25 transition-colors"
                  >
                    <SocialIcon id={social.id} />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <IconBadge size="sm" tone="blue">
                  <Compass className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                </IconBadge>
                <p className="font-heading text-sm font-semibold text-white">{copy.exploreHeading}</p>
              </div>
              <ul className="space-y-2.5 text-sm text-primary-soft/90">
                <li>
                  <Link to="/jobs" className="hover:text-white transition-colors">
                    {copy.jobs}
                  </Link>
                </li>
                <li>
                  <Link to="/kaam" className="hover:text-white transition-colors">
                    {copy.kaam}
                  </Link>
                </li>
                <li>
                  <Link to="/tenders" className="hover:text-white transition-colors">
                    {copy.tenders}
                  </Link>
                </li>
                <li>
                  <Link to="/resume-builder" className="hover:text-white transition-colors">
                    {copy.resumeBuilder}
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="hover:text-white transition-colors">
                    {copy.blog}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <IconBadge size="sm" tone="amber">
                  <Building2 className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                </IconBadge>
                <p className="font-heading text-sm font-semibold text-white">
                  {copy.employersHeading}
                </p>
              </div>
              <ul className="space-y-2.5 text-sm text-primary-soft/90">
                <li>
                  <Link to="/post-job" className="hover:text-white transition-colors">
                    {copy.postJob}
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-white transition-colors">
                    {copy.contact}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <IconBadge size="sm" tone="teal">
                  <Info className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
                </IconBadge>
                <p className="font-heading text-sm font-semibold text-white">{copy.companyHeading}</p>
              </div>
              <ul className="space-y-2.5 text-sm text-primary-soft/90">
                <li>
                  <Link to="/about" className="hover:text-white transition-colors">
                    {copy.about}
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-white transition-colors">
                    {copy.privacy}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-white transition-colors">
                    {copy.terms}
                  </Link>
                </li>
                <li>
                  <Link to="/safety" className="hover:text-white transition-colors">
                    {lang === 'ne' ? 'ठगीबाट बच्नुहोस्' : 'Avoid job scams'}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Compact SEO Directory Links */}
        <div
          aria-label={copy.directoryAria}
          className="py-6 border-b border-white/15 space-y-2.5 text-[13px] leading-relaxed text-primary-soft/80"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-white/80 font-medium">{copy.jobsByCategory}</span>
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
            <span className="text-white/80 font-medium">{copy.jobsByLocation}</span>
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
            <span className="text-white/80 font-medium">{copy.tendersBySector}</span>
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

        {/* Bottom Copyright Bar + Language Switch */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[13px] text-primary-soft/80">
          <p>{copyrightDisplay}</p>
          <div className="flex items-center gap-2.5">
            <span className="text-primary-soft/80">{copy.languageLabel}:</span>
            <LanguageSwitch variant="dark" compact />
          </div>
        </div>
      </div>
      </footer>
    </div>
  );
}
