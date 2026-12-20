import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileText, Megaphone, Menu, PlusCircle, X } from 'lucide-react';
import type { JobCategory, SiteSettings } from '../types/portal';
import { ANNOUNCEMENT_COLOR_STYLES, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';
import { getPrimaryNavItems, type PrimaryNavKey } from '../lib/navConfig';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeToggle } from './ThemeToggle';
import { IconPod } from './ui/icon-pod';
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
        className={`sticky top-0 z-40 glass-chrome border-b transition-shadow duration-150 motion-reduce:transition-none print:hidden ${
          scrolled ? 'shadow-[0_6px_22px_-12px_rgba(5,19,103,0.22)]' : ''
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
          {/* Zone 1: Brand logo (links to /) */}
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            aria-label={settings.siteName || 'JobsGhar'}
            ariaCurrent={pathname === '/' ? 'page' : undefined}
            className="flex items-center whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
          >
            <img
              src="/brand/logo-light-1x.webp"
              srcSet="/brand/logo-light-1x.webp 1x, /brand/logo-light-2x.webp 2x"
              width={116}
              height={40}
              alt="JobsGhar"
              fetchPriority="high"
              className="h-9 md:h-10 w-auto shrink-0 dark:hidden"
            />
            <img
              src="/brand/logo-dark-1x.webp"
              srcSet="/brand/logo-dark-1x.webp 1x, /brand/logo-dark-2x.webp 2x"
              width={116}
              height={40}
              alt="JobsGhar"
              fetchPriority="high"
              className="h-9 md:h-10 w-auto shrink-0 hidden dark:block"
            />
          </Link>

          {/* Zone 2: Centered desktop navigation */}
          <nav
            className="hidden lg:flex flex-1 items-center justify-center gap-5 lg:gap-7"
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
                    className={`btn-energy !min-h-[36px] h-9 !rounded-full !pl-1.5 !pr-3 lg:!pr-3.5 !py-0 text-[13.5px] lg:text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      active ? 'ring-2 ring-primary/25 dark:ring-cyan/40' : ''
                    }`}
                  >
                    <IconPod size="xs" tone="energy" className="rounded-full" icon={FileText} />
                    <span>{label}</span>
                  </Link>
                );
              }

              if (item.key === 'kaam') {
                return (
                  <div key={item.to} className="relative group">
                    <Link
                      to={item.to}
                      ariaCurrent={active ? 'page' : undefined}
                      className={`inline-flex items-center gap-1.5 text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 rounded-sm ${
                        active
                          ? 'text-primary-text border-accent font-semibold'
                          : 'text-ink border-transparent hover:text-primary-text hover:border-primary/45 dark:hover:border-cyan/50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-accent shrink-0"
                      />
                      <span>{label}</span>
                    </Link>
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-52"
                    >
                      <div className="glass-modal rounded-xl px-3.5 py-2 text-xs text-muted leading-[1.45] text-center">
                        <p className="font-semibold text-primary-text">{label}</p>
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
                          ? 'text-primary-text border-primary dark:border-cyan font-semibold'
                          : 'text-ink border-transparent hover:text-primary-text hover:border-primary/40 dark:hover:border-cyan/45'
                      }`}
                    >
                      {label}
                    </Link>
                    {/* Subtle hover helper popover for Business */}
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-64"
                    >
                      <div className="glass-modal rounded-xl px-3.5 py-2.5 text-xs text-muted leading-[1.5]">
                        <p className="font-semibold text-primary-text mb-0.5">{label}</p>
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
                      ? 'text-primary-text border-primary dark:border-cyan font-semibold'
                      : 'text-ink border-transparent hover:text-primary-text hover:border-primary/40 dark:hover:border-cyan/45'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch + Theme Toggle + Post a Job + Mobile hamburger */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5">
              <LanguageSwitch variant="light" compact />
              <ThemeToggle compact />
            </div>

            <Link
              to="/post-job"
              ariaCurrent={isActive('/post-job') ? 'page' : undefined}
              className={`hidden sm:inline-flex btn-accent !min-h-[36px] h-9 !rounded-full !px-3.5 lg:!px-4 !py-0 text-[13.5px] font-bold focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                isActive('/post-job') ? 'ring-2 ring-primary/30' : ''
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{copy.postJob}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? common.closeMenuAria : common.openMenuAria}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-panel"
              className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-primary-text hover:bg-primary-soft transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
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
            className="lg:hidden border-t border-primary-line bg-white/95 dark:bg-[#0B0F1A]/95 backdrop-blur-md px-4 pt-3 pb-5 space-y-3 max-h-[calc(100dvh-56px)] overflow-y-auto shadow-[0_12px_32px_rgba(0,56,168,0.14)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
          >
            <nav className="flex flex-col space-y-1" aria-label={common.mobileNavAria}>
              {regularMobileItems.map((item) => {
                const active = isActive(item.to, item.key);
                const label = getLabel(item.key);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex flex-col justify-center min-h-[48px] px-3.5 py-2.5 rounded-xl text-[15px] leading-[1.45] transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      active
                        ? item.key === 'kaam'
                          ? 'bg-primary-soft text-primary-text font-semibold border-l-[3px] border-accent'
                          : 'bg-primary-soft text-primary-text font-semibold border-l-[3px] border-primary dark:border-cyan'
                        : 'text-ink font-medium hover:bg-primary-soft/60'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {item.key === 'kaam' && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-accent shrink-0"
                        />
                      )}
                      <span>{label}</span>
                    </span>
                    {item.key === 'kaam' && (
                      <span className="text-xs font-normal text-primary-text leading-[1.45] mt-0.5">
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

            {/* Full-width Free CV iridescent glass button */}
            {freeCvItem && (
              <Link
                to={freeCvItem.to}
                ariaCurrent={isActive(freeCvItem.to) ? 'page' : undefined}
                onClick={() => setMobileOpen(false)}
                className="btn-energy w-full min-h-[48px] !justify-between px-3.5 text-[15px]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <IconPod size="sm" tone="energy" className="rounded-full" icon={FileText} />
                  <span>{getLabel(freeCvItem.key)}</span>
                </span>
                <ArrowRight
                  className="w-4 h-4 text-primary-text shrink-0"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            )}

            {/* Full-width Post a Job warm orange button */}
            <Link
              to="/post-job"
              ariaCurrent={isActive('/post-job') ? 'page' : undefined}
              onClick={() => setMobileOpen(false)}
              className="btn-accent w-full min-h-[48px] px-4 text-[15px]"
            >
              <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{copy.postJob}</span>
            </Link>

            {/* Language Switch & Theme Toggle row */}
            <div className="pt-3 flex items-center justify-between gap-2 border-t border-primary-line min-h-[48px]">
              <ThemeToggle />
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
          className="lg:hidden fixed inset-0 z-30 bg-[#1F2A37]/30 dark:bg-black/60 backdrop-blur-[1px]"
        />
      )}
    </>
  );
}
