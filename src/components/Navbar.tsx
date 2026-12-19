import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Briefcase, ChevronDown, FileText, Megaphone, Menu, X } from 'lucide-react';
import type { JobCategory, SiteSettings } from '../types/portal';
import { ANNOUNCEMENT_COLOR_STYLES, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { getPrimaryNavItems, type PrimaryNavKey } from '../lib/navConfig';
import { JobsGharLogoIcon } from './Icons';
import { LanguageSwitch } from './LanguageSwitch';
import { DhakaZigzagBorder } from './DhakaPattern';

export function Navbar({
  siteSettings,
  activeJobCategory,
}: {
  siteSettings?: SiteSettings;
  activeJobCategory?: JobCategory | null;
}) {
  const { pathname } = useRouter();
  const { lang } = useSiteLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileJobsOpen, setMobileJobsOpen] = useState(false);
  const [jobsMenuOpen, setJobsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const jobsMenuRef = useRef<HTMLDivElement | null>(null);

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
      case 'kaam':
        return copy.kaam;
      case 'business':
        return copy.tenders;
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

  const isViewingFieldJobDetail =
    pathname.startsWith('/jobs/') && activeJobCategory === 'Skilled & Field';

  const isActive = (to: string, key?: PrimaryNavKey) => {
    if (to === '/') return pathname === '/';
    if (key === 'kaam' || to === '/kaam') {
      return pathname === '/kaam' || pathname.startsWith('/kaam/') || isViewingFieldJobDetail;
    }
    if (key === 'jobs' || to === '/jobs') {
      return (pathname === '/jobs' || pathname.startsWith('/jobs/')) && !isViewingFieldJobDetail;
    }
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

  // Close mobile drawer and jobs dropdown on route change
  useEffect(() => {
    setMobileOpen(false);
    setJobsMenuOpen(false);
    setMobileJobsOpen(false);
  }, [pathname]);

  // Close desktop jobs dropdown on Escape or outside click
  useEffect(() => {
    if (!jobsMenuOpen || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setJobsMenuOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (jobsMenuRef.current && !jobsMenuRef.current.contains(e.target as Node)) {
        setJobsMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [jobsMenuOpen]);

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
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
          >
            <JobsGharLogoIcon className="w-7 h-7 md:w-8 md:h-8 shrink-0" />
            <span
              lang="en"
              className="font-heading text-lg md:text-xl font-bold tracking-tight text-primary-dark"
            >
              {settings.logoText === 'JobsGhar' ? (
                <>
                  Jobs<span className="text-primary">Ghar</span>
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
              const active = isActive(item.to, item.key);
              const label = getLabel(item.key);

              if (item.highlight === 'freeCv') {
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    className={`group relative overflow-hidden inline-flex items-center gap-1.5 min-h-[38px] pl-2 pr-3 lg:pl-2.5 lg:pr-3.5 py-1.5 rounded-xl text-[14px] lg:text-[15px] font-semibold whitespace-nowrap shrink-0 border backdrop-blur-md transition-all duration-200 motion-reduce:transition-none hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      active
                        ? 'bg-[linear-gradient(135deg,rgba(234,243,252,0.98)_0%,rgba(212,232,252,0.94)_100%)] border-primary text-primary-dark ring-2 ring-primary/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_14px_rgba(47,115,191,0.18)]'
                        : 'bg-[linear-gradient(135deg,rgba(255,255,255,0.92)_0%,rgba(234,243,252,0.88)_58%,rgba(220,235,250,0.85)_100%)] border-[#B8D4F2] text-primary-dark hover:border-primary/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),inset_0_-1px_0_rgba(30,78,140,0.08),0_3px_10px_rgba(30,78,140,0.08)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,1),inset_0_-1px_0_rgba(30,78,140,0.12),0_6px_18px_rgba(47,115,191,0.18)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[52%] bg-[linear-gradient(180deg,rgba(255,255,255,0.68)_0%,rgba(255,255,255,0.14)_78%,transparent_100%)]"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-22deg] bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.75)_50%,transparent_100%)] opacity-0 group-hover:opacity-100 group-hover:translate-x-[340%] transition-all duration-700 ease-out motion-reduce:hidden"
                    />
                    <span
                      aria-hidden="true"
                      className="relative z-10 w-5 h-5 lg:w-6 lg:h-6 rounded-lg bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_6px_rgba(30,78,140,0.24)] transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    >
                      <FileText className="w-3 h-3 lg:w-3.5 lg:h-3.5" strokeWidth={2.1} />
                    </span>
                    <span className="relative z-10">{label}</span>
                  </Link>
                );
              }

              if (item.key === 'jobs') {
                return (
                  <div
                    key={item.to}
                    ref={jobsMenuRef}
                    className="relative"
                    onMouseEnter={() => setJobsMenuOpen(true)}
                    onMouseLeave={() => setJobsMenuOpen(false)}
                    onFocus={() => setJobsMenuOpen(true)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setJobsMenuOpen(false);
                      }
                    }}
                  >
                    <div className="inline-flex items-center gap-0.5">
                      <Link
                        to={item.to}
                        ariaCurrent={active ? 'page' : undefined}
                        className={`inline-flex items-center gap-1 text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 rounded-sm ${
                          active
                            ? 'text-primary-dark border-primary font-semibold'
                            : 'text-[#1F2A37] border-transparent hover:text-primary-dark hover:border-primary/40'
                        }`}
                      >
                        <span>{label}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-150 ${
                            jobsMenuOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </Link>
                    </div>

                    <div
                      aria-label={copy.jobsMenuAria}
                      className={`absolute left-0 top-full pt-2 z-50 w-72 transition-opacity duration-150 motion-reduce:transition-none ${
                        jobsMenuOpen
                          ? 'opacity-100 pointer-events-auto'
                          : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      <div className="rounded-2xl bg-white border border-[#E2ECF7] shadow-[0_10px_28px_rgba(30,78,140,0.14)] p-2 space-y-1">
                        <Link
                          to="/jobs"
                          onClick={() => setJobsMenuOpen(false)}
                          className="block rounded-xl px-3 py-2 text-sm font-semibold text-[#1F2A37] hover:bg-[#EAF3FC] hover:text-primary-dark transition-colors"
                        >
                          {copy.jobsAll}
                        </Link>
                        <Link
                          to="/jobs/category/government"
                          onClick={() => setJobsMenuOpen(false)}
                          className="block rounded-xl px-3 py-2 text-sm font-medium text-[#1F2A37] hover:bg-[#EAF3FC] hover:text-primary-dark transition-colors"
                        >
                          {copy.jobsGov}
                        </Link>
                        <Link
                          to="/jobs/category/ngo-ingo"
                          onClick={() => setJobsMenuOpen(false)}
                          className="block rounded-xl px-3 py-2 text-sm font-medium text-[#1F2A37] hover:bg-[#EAF3FC] hover:text-primary-dark transition-colors"
                        >
                          {copy.jobsNgo}
                        </Link>
                        <div className="pt-1 mt-1 border-t border-[#E2ECF7]">
                          <Link
                            to="/kaam"
                            onClick={() => setJobsMenuOpen(false)}
                            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#F0FDF9] transition-colors"
                          >
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0"
                            />
                            <span>{copy.jobsKaamLine}</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              if (item.key === 'kaam') {
                return (
                  <div key={item.to} className="relative group">
                    <Link
                      to={item.to}
                      ariaCurrent={active ? 'page' : undefined}
                      className={`inline-flex items-center gap-1.5 text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#0F766E] focus-visible:outline-offset-4 rounded-sm ${
                        active
                          ? 'text-[#0F766E] border-[#0F766E] font-semibold'
                          : 'text-[#1F2A37] border-transparent hover:text-[#0F766E] hover:border-[#0F766E]/45'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0"
                      />
                      <span>{label}</span>
                    </Link>
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-52"
                    >
                      <div className="rounded-xl bg-white border border-[#0F766E]/25 shadow-[0_8px_24px_rgba(15,118,110,0.12)] px-3.5 py-2 text-xs text-muted leading-[1.45] text-center">
                        <p className="font-semibold text-[#0F766E]">{label}</p>
                        <p>{copy.kaamHelper}</p>
                      </div>
                    </div>
                  </div>
                );
              }

              if (item.key === 'business') {
                return (
                  <div key={item.to} className="relative group">
                    <Link
                      to={item.to}
                      ariaCurrent={active ? 'page' : undefined}
                      className={`inline-flex items-center text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 rounded-sm ${
                        active
                          ? 'text-primary-dark border-primary font-semibold'
                          : 'text-[#1F2A37] border-transparent hover:text-primary-dark hover:border-primary/40'
                      }`}
                    >
                      {label}
                    </Link>
                    {/* Subtle hover helper popover for Business */}
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-64"
                    >
                      <div className="rounded-xl bg-white border border-[#E2ECF7] shadow-[0_8px_24px_rgba(30,78,140,0.12)] px-3.5 py-2.5 text-xs text-muted leading-[1.5]">
                        <p className="font-semibold text-primary-dark mb-0.5">{label}</p>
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
                  className={`inline-flex items-center text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 rounded-sm ${
                    active
                      ? 'text-primary-dark border-primary font-semibold'
                      : 'text-[#1F2A37] border-transparent hover:text-primary-dark hover:border-primary/40'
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
              <LanguageSwitch variant="light" compact />
            </div>

            <Link
              to="/post-job"
              ariaCurrent={isActive('/post-job') ? 'page' : undefined}
              className={`group relative overflow-hidden hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] pl-2 pr-3.5 lg:pl-2.5 lg:pr-4 py-1.5 rounded-xl border backdrop-blur-md text-[13.5px] lg:text-sm font-bold whitespace-nowrap shrink-0 transition-all duration-200 motion-reduce:transition-none hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2 ${
                isActive('/post-job')
                  ? 'bg-[linear-gradient(135deg,#FDE68A_0%,#F5A623_55%,#E58E09_100%)] border-[#B45309]/70 text-[#1F2A37] ring-2 ring-[#F5A623]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1px_0_rgba(146,64,14,0.22),0_6px_18px_rgba(245,166,35,0.38)]'
                  : 'bg-[linear-gradient(135deg,#FCD34D_0%,#F5A623_52%,#EA930D_100%)] border-[#E5940F]/85 text-[#1F2A37] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),inset_0_-1px_0_rgba(146,64,14,0.18),0_4px_14px_rgba(245,166,35,0.3)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(146,64,14,0.22),0_7px_20px_rgba(245,166,35,0.42)]'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[50%] bg-[linear-gradient(180deg,rgba(255,255,255,0.54)_0%,rgba(255,255,255,0.1)_80%,transparent_100%)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-22deg] bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.65)_50%,transparent_100%)] opacity-0 group-hover:opacity-100 group-hover:translate-x-[340%] transition-all duration-700 ease-out motion-reduce:hidden"
              />
              <span
                aria-hidden="true"
                className="relative z-10 w-6 h-6 rounded-lg bg-white/45 border border-white/60 text-[#1F2A37] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              >
                <Briefcase className="w-3.5 h-3.5" strokeWidth={2.1} />
              </span>
              <span className="relative z-10">{copy.postJob}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? common.closeMenuAria : common.openMenuAria}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-panel"
              className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-primary-dark hover:bg-[#EAF3FC] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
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
                const active = isActive(item.to, item.key);
                const label = getLabel(item.key);
                if (item.key === 'jobs') {
                  return (
                    <div key={item.to} className="space-y-1">
                      <div className="flex items-center gap-1">
                        <Link
                          to={item.to}
                          ariaCurrent={active ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={`flex-1 flex items-center min-h-[48px] px-3.5 py-2.5 rounded-xl text-[15px] leading-[1.45] transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                            active
                              ? 'bg-[#EAF3FC] text-primary-dark font-semibold border-l-[3px] border-primary'
                              : 'text-[#1F2A37] font-medium hover:bg-[#EAF3FC]/60'
                          }`}
                        >
                          {label}
                        </Link>
                        <button
                          type="button"
                          aria-expanded={mobileJobsOpen}
                          aria-label={copy.jobsMenuAria}
                          onClick={() => setMobileJobsOpen((v) => !v)}
                          className="inline-flex items-center justify-center min-w-[44px] min-h-[48px] rounded-xl text-primary-dark hover:bg-[#EAF3FC]/70 cursor-pointer"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              mobileJobsOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                      {mobileJobsOpen && (
                        <div className="pl-3 space-y-1">
                          <Link
                            to="/jobs"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#1F2A37] hover:bg-[#EAF3FC]/60"
                          >
                            {copy.jobsAll}
                          </Link>
                          <Link
                            to="/jobs/category/government"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#1F2A37] hover:bg-[#EAF3FC]/60"
                          >
                            {copy.jobsGov}
                          </Link>
                          <Link
                            to="/jobs/category/ngo-ingo"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center min-h-[44px] px-3 py-2 rounded-xl text-sm font-medium text-[#1F2A37] hover:bg-[#EAF3FC]/60"
                          >
                            {copy.jobsNgo}
                          </Link>
                          <Link
                            to="/kaam"
                            onClick={() => setMobileOpen(false)}
                            className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-[#0F766E] hover:bg-[#F0FDF9]"
                          >
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0"
                            />
                            <span>{copy.jobsKaamLine}</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex flex-col justify-center min-h-[48px] px-3.5 py-2.5 rounded-xl text-[15px] leading-[1.45] transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      active
                        ? item.key === 'kaam'
                          ? 'bg-[#F0FDF9] text-[#0F766E] font-semibold border-l-[3px] border-[#0F766E]'
                          : 'bg-[#EAF3FC] text-primary-dark font-semibold border-l-[3px] border-primary'
                        : 'text-[#1F2A37] font-medium hover:bg-[#EAF3FC]/60'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {item.key === 'kaam' && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0"
                        />
                      )}
                      <span>{label}</span>
                    </span>
                    {item.key === 'kaam' && (
                      <span className="text-xs font-normal text-[#0F766E] leading-[1.45] mt-0.5">
                        {copy.kaamHelper}
                      </span>
                    )}
                    {item.key === 'business' && (
                      <span className="text-xs font-normal text-muted leading-[1.45] mt-0.5">
                        {copy.businessHelper}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Full-width Free CV glass button */}
            {freeCvItem && (
              <Link
                to={freeCvItem.to}
                ariaCurrent={isActive(freeCvItem.to) ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className={`group relative overflow-hidden flex items-center justify-between w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border backdrop-blur-md text-[15px] font-semibold transition-all motion-reduce:transition-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                  isActive(freeCvItem.to)
                    ? 'bg-[linear-gradient(135deg,rgba(234,243,252,0.98)_0%,rgba(212,232,252,0.94)_100%)] border-primary text-primary-dark shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_14px_rgba(47,115,191,0.16)]'
                    : 'bg-[linear-gradient(135deg,rgba(255,255,255,0.94)_0%,rgba(234,243,252,0.88)_60%,rgba(220,235,250,0.86)_100%)] border-[#B8D4F2] text-primary-dark shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_3px_10px_rgba(30,78,140,0.08)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[50%] bg-[linear-gradient(180deg,rgba(255,255,255,0.65)_0%,rgba(255,255,255,0.12)_80%,transparent_100%)]"
                />
                <span className="relative z-10 inline-flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-lg bg-[linear-gradient(135deg,#2F73BF_0%,#1E4E8C_100%)] text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_6px_rgba(30,78,140,0.22)]"
                  >
                    <FileText className="w-4 h-4" strokeWidth={2} />
                  </span>
                  <span>{getLabel(freeCvItem.key)}</span>
                </span>
                <ArrowRight
                  className="relative z-10 w-4 h-4 text-primary shrink-0"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            )}

            {/* Full-width Post a Job glass button */}
            <Link
              to="/post-job"
              ariaCurrent={isActive('/post-job') ? 'page' : undefined}
              onClick={() => setMobileOpen(false)}
              className="group relative overflow-hidden flex items-center justify-center gap-2.5 w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[linear-gradient(135deg,#FCD34D_0%,#F5A623_52%,#EA930D_100%)] border border-[#E5940F]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),inset_0_-1px_0_rgba(146,64,14,0.18),0_4px_14px_rgba(245,166,35,0.28)] active:scale-[0.98] text-[#1F2A37] text-[15px] font-bold transition-all motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary-dark focus-visible:outline-offset-2"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[50%] bg-[linear-gradient(180deg,rgba(255,255,255,0.52)_0%,rgba(255,255,255,0.1)_80%,transparent_100%)]"
              />
              <span
                aria-hidden="true"
                className="relative z-10 w-7 h-7 rounded-lg bg-white/45 border border-white/60 text-[#1F2A37] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]"
              >
                <Briefcase className="w-4 h-4" strokeWidth={2.1} />
              </span>
              <span className="relative z-10">{copy.postJob}</span>
            </Link>

            {/* Language Switch row */}
            <div className="pt-3 flex items-center justify-between gap-3 border-t border-[#E2ECF7] min-h-[48px]">
              <span className="text-sm font-medium text-muted">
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
