import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Megaphone, Menu, Sparkles, X } from 'lucide-react';
import type { SiteSettings } from '../types/portal';
import { ANNOUNCEMENT_COLOR_STYLES, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { getPrimaryNavItems, type PrimaryNavKey } from '../lib/navConfig';
import { JobsGharLogoIcon } from './Icons';
import { LanguageSwitch } from './LanguageSwitch';
import { DhakaZigzagBorder } from './DhakaPattern';

export function Navbar({ siteSettings }: { siteSettings?: SiteSettings }) {
  const { pathname } = useRouter();
  const { lang } = useSiteLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const settings = mergeSiteSettings(siteSettings);
  const copy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;

  const desktopItems = getPrimaryNavItems(false);
  const mobileItems = getPrimaryNavItems(true);

  const getLabel = (key: PrimaryNavKey): string => {
    switch (key) {
      case 'home':
        return copy.home;
      case 'jobs':
        return copy.jobs;
      case 'business':
        return copy.tenders;
      case 'students':
        return copy.students;
      case 'guides':
        return copy.blog;
      case 'freeCv':
        return copy.resumeBuilder;
    }
  };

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

  // Add subtle shadow once the page is scrolled (SSR-safe)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      setScrolled(window.scrollY > 4);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close on Escape, tap outside, and lock page scroll while mobile drawer is open
  useEffect(() => {
    if (!mobileOpen || typeof window === 'undefined') return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
      }
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [mobileOpen]);

  const regularMobileItems = mobileItems.filter((item) => item.highlight !== 'freeCv');
  const freeCvItem = mobileItems.find((item) => item.highlight === 'freeCv');

  return (
    <>
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2ECF7] transition-shadow duration-150 motion-reduce:transition-none print:hidden ${
          scrolled ? 'shadow-[0_4px_18px_rgba(30,78,140,0.08)]' : ''
        }`}
      >
        {showBanner && (
          <div
            className={`border-b px-4 py-2 text-xs sm:text-sm font-medium ${bannerStyle.barClass}`}
          >
            <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-center">
              <Megaphone className="w-3.5 h-3.5 shrink-0 opacity-90" aria-hidden="true" />
              {isInternalBannerLink ? (
                <Link
                  to={bannerLink}
                  className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
                >
                  <span>{settings.announcementText}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </Link>
              ) : isExternalBannerLink ? (
                <a
                  href={bannerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
                >
                  <span>{settings.announcementText}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <span>{settings.announcementText}</span>
              )}
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 lg:gap-6">
          {/* Zone 1: Brand wordmark + house-briefcase icon (links to /) */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            ariaCurrent={pathname === '/' ? 'page' : undefined}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2"
          >
            <JobsGharLogoIcon className="w-7 h-7 md:w-8 md:h-8 shrink-0" />
            <span
              lang="en"
              className="font-heading text-lg md:text-xl font-bold tracking-tight text-[#1E4E8C]"
            >
              {settings.logoText === 'JobsGhar' ? (
                <>
                  Jobs<span className="text-[#2F73BF]">Ghar</span>
                </>
              ) : (
                settings.logoText
              )}
            </span>
          </Link>

          {/* Zone 2: Centered desktop navigation */}
          <nav
            className="hidden md:flex flex-1 items-center justify-center gap-5 lg:gap-7"
            aria-label={common.primaryNavAria}
          >
            {desktopItems.map((item) => {
              const active = isActive(item.to);
              const label = getLabel(item.key);

              if (item.highlight === 'freeCv') {
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-[15px] font-semibold whitespace-nowrap shrink-0 border transition-all focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 ${
                      active
                        ? 'bg-[#FEF3DC] border-[#2F73BF] text-[#1E4E8C] shadow-[inset_0_-2px_0_#2F73BF]'
                        : 'bg-[#FEF3DC] border-[#F5A623]/70 text-[#1F2A37] hover:bg-[#FDE8BD] hover:border-[#F5A623]'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#F5A623] text-[#1F2A37] text-[11px] font-bold leading-none">
                      {copy.freeBadge}
                    </span>
                  </Link>
                );
              }

              if (item.key === 'business') {
                return (
                  <div key={item.to} className="relative group">
                    <Link
                      to={item.to}
                      ariaCurrent={active ? 'page' : undefined}
                      className={`inline-flex items-center text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-4 rounded-sm ${
                        active
                          ? 'text-[#1E4E8C] border-[#2F73BF] font-semibold'
                          : 'text-[#1F2A37] border-transparent hover:text-[#1E4E8C] hover:border-[#2F73BF]/40'
                      }`}
                    >
                      {label}
                    </Link>
                    {/* Subtle hover helper popover for Business */}
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-64"
                    >
                      <div className="rounded-xl bg-white border border-[#E2ECF7] shadow-[0_8px_24px_rgba(30,78,140,0.12)] px-3.5 py-2.5 text-xs text-[#5B6B7E] leading-[1.5]">
                        <p className="font-semibold text-[#1E4E8C] mb-0.5">{label}</p>
                        <p>{copy.businessHelper}</p>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <Link
                  key={item.to}
                  to={item.to}
                  ariaCurrent={active ? 'page' : undefined}
                  className={`inline-flex items-center text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-4 rounded-sm ${
                    active
                      ? 'text-[#1E4E8C] border-[#2F73BF] font-semibold'
                      : 'text-[#1F2A37] border-transparent hover:text-[#1E4E8C] hover:border-[#2F73BF]/40'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch + Post a Job + Mobile hamburger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:block">
              <LanguageSwitch variant="light" />
            </div>

            <Link
              to="/post-job"
              className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-[#F5A623] hover:opacity-90 active:scale-[0.98] text-[#1F2A37] text-sm font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-2 focus-visible:outline-[#1E4E8C] focus-visible:outline-offset-2"
            >
              {copy.postJob}
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? common.closeMenuAria : common.openMenuAria}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-panel"
              className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-[#1E4E8C] hover:bg-[#EAF3FC] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Thin low-opacity Dhaka-pattern accent line under header */}
        <DhakaZigzagBorder className="!h-[5px] opacity-25" />

        {/* Full-width Mobile Navigation Panel */}
        {mobileOpen && (
          <div
            id="mobile-nav-panel"
            className="md:hidden border-t border-[#E2ECF7] bg-white px-4 pt-3 pb-5 space-y-3 max-h-[calc(100dvh-56px)] overflow-y-auto shadow-[0_12px_32px_rgba(30,78,140,0.14)]"
          >
            <nav className="flex flex-col space-y-1" aria-label={common.mobileNavAria}>
              {regularMobileItems.map((item) => {
                const active = isActive(item.to);
                const label = getLabel(item.key);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex flex-col justify-center min-h-[48px] px-3.5 py-2.5 rounded-xl text-[15px] leading-[1.45] transition-colors focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 ${
                      active
                        ? 'bg-[#EAF3FC] text-[#1E4E8C] font-semibold border-l-[3px] border-[#2F73BF]'
                        : 'text-[#1F2A37] font-medium hover:bg-[#EAF3FC]/60'
                    }`}
                  >
                    <span>{label}</span>
                    {item.key === 'business' && (
                      <span className="text-xs font-normal text-[#5B6B7E] leading-[1.45] mt-0.5">
                        {copy.businessHelper}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Full-width Free CV pill row */}
            {freeCvItem && (
              <Link
                to={freeCvItem.to}
                ariaCurrent={isActive(freeCvItem.to) ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#2F73BF] focus-visible:outline-offset-2 ${
                  isActive(freeCvItem.to)
                    ? 'bg-[#FEF3DC] border-[#2F73BF] text-[#1E4E8C]'
                    : 'bg-[#FEF3DC] border-[#F5A623]/70 text-[#1F2A37] hover:bg-[#FDE8BD]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#B7791F] shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{getLabel(freeCvItem.key)}</span>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F5A623] text-[#1F2A37] text-xs font-bold">
                  {copy.freeBadge}
                </span>
              </Link>
            )}

            {/* Full-width Post a Job button */}
            <Link
              to="/post-job"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 active:scale-[0.98] text-[#1F2A37] text-[15px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-[#1E4E8C] focus-visible:outline-offset-2"
            >
              {copy.postJob}
            </Link>

            {/* Language Switch row */}
            <div className="pt-3 flex items-center justify-between gap-3 border-t border-[#E2ECF7] min-h-[48px]">
              <span className="text-sm font-medium text-[#5B6B7E]">
                {SITE_COPY[lang].footer.languageLabel}
              </span>
              <LanguageSwitch variant="light" />
            </div>
          </div>
        )}
      </header>

      {/* Backdrop overlay behind open mobile menu so tapping outside closes it */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="md:hidden fixed inset-0 z-30 bg-[#1F2A37]/30 backdrop-blur-[1px]"
        />
      )}
    </>
  );
}
