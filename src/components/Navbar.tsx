import { useState } from 'react';
import { ArrowRight, Megaphone, Menu, X } from 'lucide-react';
import type { SiteSettings } from '../types/portal';
import { ANNOUNCEMENT_COLOR_STYLES, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { JobsGharLogoIcon } from './Icons';

export function Navbar({ siteSettings }: { siteSettings?: SiteSettings }) {
  const { pathname } = useRouter();
  const { lang, setLang } = useSiteLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const settings = mergeSiteSettings(siteSettings);
  const copy = SITE_COPY[lang].nav;

  const navLinks = [
    { label: copy.home, to: '/' },
    { label: copy.jobs, to: '/jobs' },
    { label: copy.tenders, to: '/tenders' },
    { label: copy.blog, to: '/blog' },
    { label: copy.resumeBuilder, to: '/resume-builder' },
  ];

  const bannerStyle =
    ANNOUNCEMENT_COLOR_STYLES[settings.announcementColor] || ANNOUNCEMENT_COLOR_STYLES.blue;
  const showBanner = Boolean(settings.announcementEnabled && settings.announcementText?.trim());
  const bannerLink = settings.announcementLink?.trim() || '';
  const isInternalBannerLink = bannerLink.startsWith('/');
  const isExternalBannerLink = /^https?:\/\//i.test(bannerLink);

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2ECF7] print:hidden">
      {showBanner && (
        <div className={`border-b px-4 py-2 text-xs sm:text-sm font-medium ${bannerStyle.barClass}`}>
          <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-center">
            <Megaphone className="w-3.5 h-3.5 shrink-0 opacity-90" />
            {isInternalBannerLink ? (
              <Link
                to={bannerLink}
                className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
              >
                <span>{settings.announcementText}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            ) : isExternalBannerLink ? (
              <a
                href={bannerLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
              >
                <span>{settings.announcementText}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </a>
            ) : (
              <span>{settings.announcementText}</span>
            )}
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand wordmark + house-briefcase icon */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2F73BF] rounded-lg"
        >
          <JobsGharLogoIcon className="w-8 h-8 shrink-0" />
          <span className="font-heading text-xl font-bold tracking-tight text-[#1E4E8C]">
            {settings.logoText === 'JobsGhar' ? (
              <>
                Jobs<span className="text-[#2F73BF]">Ghar</span>
              </>
            ) : (
              settings.logoText
            )}
          </span>
        </Link>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          className="hidden md:flex items-center gap-5 lg:gap-7"
          aria-label="Primary navigation"
        >
          {navLinks.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                ariaCurrent={active ? 'page' : undefined}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                  lang === 'ne' ? 'font-nepali' : ''
                } ${
                  active
                    ? 'text-[#1E4E8C] border-[#2F73BF]'
                    : 'text-[#5B6B7E] border-transparent hover:text-[#1E4E8C] hover:border-[#2F73BF]/40'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: EN/NE Language Switch + Primary CTA + Mobile menu toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div
            role="group"
            aria-label="Language switch"
            className="inline-flex items-center rounded-lg border border-[#DCE8F6] bg-[#F8FBFF] p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#2F73BF] text-white'
                  : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('ne')}
              aria-pressed={lang === 'ne'}
              lang="ne"
              className={`font-nepali px-2 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                lang === 'ne'
                  ? 'bg-[#2F73BF] text-white'
                  : 'text-[#5B6B7E] hover:text-[#1E4E8C]'
              }`}
            >
              नेपाली
            </button>
          </div>

          <Link
            to="/post-job"
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              lang === 'ne' ? 'font-nepali' : ''
            }`}
          >
            {copy.postJob}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl text-[#1E4E8C] hover:bg-[#EAF3FC] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2ECF7] bg-white px-4 py-4 space-y-2">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {navLinks.map((item) => {
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  ariaCurrent={active ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    lang === 'ne' ? 'font-nepali' : ''
                  } ${
                    active
                      ? 'bg-[#EAF3FC] text-[#1E4E8C] font-semibold'
                      : 'text-[#1F2A37] hover:bg-[#EAF3FC]/60'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="pt-2">
            <Link
              to="/post-job"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-center w-full px-4 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold transition-colors ${
                lang === 'ne' ? 'font-nepali' : ''
              }`}
            >
              {copy.postJob}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
