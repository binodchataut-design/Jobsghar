import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CirclePlus,
  FileText,
  Home,
  Landmark,
  Megaphone,
  Menu,
  ShieldCheck,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { JobCategory, SiteSettings } from '../types/portal';
import { ANNOUNCEMENT_COLOR_STYLES, mergeSiteSettings } from '../lib/siteDefaults';
import { Link, useRouter } from '../lib/router';
import { SITE_COPY, getNepaliLangAttr, useSiteLanguage } from '../lib/i18n';
import { getPrimaryNavItems, type PrimaryNavKey } from '../lib/navConfig';
import type { IconTone } from '../lib/iconTones';
import { Icon } from './ui/icon';
import { IconPod } from './ui/icon-pod';
import { buttonVariants } from './ui/button';
import { LanguageSwitch } from './LanguageSwitch';
import { ThemeToggle } from './ThemeToggle';
import { DhakaZigzagBorder } from './DhakaPattern';

const NAV_ITEM_ICON: Record<PrimaryNavKey, { icon: LucideIcon; tone: IconTone }> = {
  home: { icon: Home, tone: 'blue' },
  jobs: { icon: Briefcase, tone: 'blue' },
  kaam: { icon: Wrench, tone: 'amber' },
  business: { icon: Landmark, tone: 'green' },
  guides: { icon: ShieldCheck, tone: 'rose' },
  freeCv: { icon: FileText, tone: 'violet' },
};

const KaamRoleChooser = lazy(() => import('./kaam/KaamRoleChooser'));

export function Navbar({
  siteSettings,
  activeJobCategory,
}: {
  siteSettings?: SiteSettings;
  activeJobCategory?: JobCategory | null;
}) {
  const { pathname, navigate } = useRouter();
  const { lang } = useSiteLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const chooserTriggerRef = useRef<HTMLElement | null>(null);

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

  useEffect(() => {
    setMobileOpen(false);
    setChooserOpen(false);
  }, [pathname]);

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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenChooser = (event: Event) => {
      const custom = event as CustomEvent<{ triggerEl?: HTMLElement | null }>;
      const triggerEl = custom.detail?.triggerEl;
      chooserTriggerRef.current =
        triggerEl && triggerEl.isConnected
          ? triggerEl
          : (document.activeElement as HTMLElement | null);
      setMobileOpen(false);
      setChooserOpen(true);
    };
    window.addEventListener('jobsghar:open-kaam-chooser', onOpenChooser);
    return () => window.removeEventListener('jobsghar:open-kaam-chooser', onOpenChooser);
  }, []);

  const handleKaamNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    fromMobileDrawer: boolean
  ) => {
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();

    let remembered: string | null = null;
    try {
      remembered = window.localStorage.getItem('jobsghar_kaam_role');
    } catch {
      remembered = null;
    }

    if (remembered === 'seeker') {
      if (fromMobileDrawer) setMobileOpen(false);
      navigate('/kaam');
      return;
    }
    if (remembered === 'employer') {
      if (fromMobileDrawer) setMobileOpen(false);
      navigate('/kaam/employer');
      return;
    }

    if (fromMobileDrawer) {
      chooserTriggerRef.current = mobileMenuBtnRef.current;
      setMobileOpen(false);
    } else {
      chooserTriggerRef.current = e.currentTarget;
    }
    setChooserOpen(true);
  };

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-4 rounded-sm ${
      active
        ? 'text-primary-text border-primary dark:border-[#7EB6FF] font-semibold'
        : 'text-navy border-transparent hover:text-primary-text hover:border-primary/40 dark:hover:border-[#7EB6FF]/45'
    }`;

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-40 glass border-x-0 border-t-0 transition-shadow duration-150 motion-reduce:transition-none print:hidden"
      >
        {showBanner && (
          <div
            className={`border-b px-4 py-2 text-xs sm:text-sm font-medium ${bannerStyle.barClass}`}
          >
            <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-center">
              <Icon icon={Megaphone} size="xs" className="opacity-90" />
              {isInternalBannerLink ? (
                <Link
                  to={bannerLink}
                  className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
                >
                  <span>{settings.announcementText}</span>
                  <Icon icon={ArrowRight} size="xs" />
                </Link>
              ) : isExternalBannerLink ? (
                <a
                  href={bannerLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline underline-offset-2"
                >
                  <span>{settings.announcementText}</span>
                  <Icon icon={ArrowRight} size="xs" />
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
              const navMeta = NAV_ITEM_ICON[item.key];
              const navIconEl = <Icon icon={navMeta.icon} size="sm" tone={navMeta.tone} />;

              if (item.highlight === 'freeCv') {
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    className={navLinkClass(active)}
                  >
                    {navIconEl}
                    <span lang={getNepaliLangAttr(label, lang)}>{label}</span>
                    <span
                      lang={getNepaliLangAttr(copy.freeBadge, lang)}
                      className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-primary-soft border border-primary-line text-[10.5px] font-semibold text-primary-text leading-none"
                    >
                      {copy.freeBadge}
                    </span>
                  </Link>
                );
              }

              if (item.key === 'kaam') {
                return (
                  <div key={item.to} className="relative group">
                    <Link
                      to={item.to}
                      onClick={(e) => handleKaamNavClick(e, false)}
                      ariaCurrent={active ? 'page' : undefined}
                      className={navLinkClass(active)}
                    >
                      {navIconEl}
                      <span lang={getNepaliLangAttr(label, lang)}>{label}</span>
                    </Link>
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-52"
                    >
                      <div className="bg-surface border border-primary-line shadow-lg rounded-xl px-3.5 py-2 text-xs text-muted leading-[1.45] text-center">
                        <p lang={getNepaliLangAttr(label, lang)} className="font-semibold text-navy">{label}</p>
                        <p lang="ne">{copy.kaamHelper}</p>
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
                      className={navLinkClass(active)}
                    >
                      {navIconEl}
                      <span lang={getNepaliLangAttr(label, lang)}>{label}</span>
                    </Link>
                    <div
                      role="note"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 motion-reduce:transition-none absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-64"
                    >
                      <div className="bg-surface border border-primary-line shadow-lg rounded-xl px-3.5 py-2.5 text-xs text-muted leading-[1.5]">
                        <p lang={getNepaliLangAttr(label, lang)} className="font-semibold text-navy mb-0.5">{label}</p>
                        <p lang={getNepaliLangAttr(copy.businessHelper, lang)}>{copy.businessHelper}</p>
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
                  className={navLinkClass(active)}
                >
                  {navIconEl}
                  <span lang={getNepaliLangAttr(label, lang)}>{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Grouped EN/NE + Theme Control + Single Orange CTA (Post a Job) + Mobile hamburger */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="hidden lg:inline-flex items-center rounded-full border border-primary-line bg-surface p-0.5 h-8 shrink-0">
              <LanguageSwitch variant="light" compact frameless />
              <span aria-hidden="true" className="h-3.5 w-px bg-primary-line mx-0.5 shrink-0" />
              <ThemeToggle compact frameless />
            </div>

            <span className="hidden sm:inline-flex shrink-0">
              <Link
                to="/post-job"
                ariaCurrent={isActive('/post-job') ? 'page' : undefined}
                className={buttonVariants({
                  variant: 'primary',
                  size: 'sm',
                  className: isActive('/post-job') ? 'ring-2 ring-primary/30' : '',
                })}
              >
                <Icon icon={CirclePlus} size="md" />
                <span lang={getNepaliLangAttr(copy.postJob, lang)}>{copy.postJob}</span>
              </Link>
            </span>

            <button
              ref={mobileMenuBtnRef}
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? common.closeMenuAria : common.openMenuAria}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-panel"
              className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl text-primary-text hover:bg-primary-soft transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
            >
              <Icon icon={mobileOpen ? X : Menu} size="md" />
            </button>
          </div>
        </div>

        {/* Thin low-opacity Dhaka-pattern accent line under header */}
        <DhakaZigzagBorder className="!h-[5px] opacity-25" />

        {/* Full-width Mobile Navigation Panel */}
        {mobileOpen && (
          <div
            id="mobile-nav-panel"
            className="lg:hidden border-t border-primary-line bg-white/95 dark:bg-[#0B0F1A]/95 px-4 pt-3 pb-5 space-y-3 max-h-[calc(100dvh-56px)] overflow-y-auto shadow-[0_12px_32px_rgba(0,56,168,0.14)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.65)]"
          >
            <nav className="flex flex-col space-y-1" aria-label={common.mobileNavAria}>
              {mobileItems.map((item) => {
                const active = isActive(item.to, item.key);
                const label = getLabel(item.key);
                const navMeta = NAV_ITEM_ICON[item.key];
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    ariaCurrent={active ? 'page' : undefined}
                    onClick={(e) =>
                      item.key === 'kaam' ? handleKaamNavClick(e, true) : setMobileOpen(false)
                    }
                    className={`flex items-center gap-3 min-h-[48px] px-3.5 py-2.5 rounded-xl text-[15px] leading-[1.45] transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${
                      active
                        ? 'bg-primary-soft text-primary-text font-semibold border-l-[3px] border-primary dark:border-[#7EB6FF]'
                        : 'text-navy font-medium hover:bg-primary-soft/60'
                    }`}
                  >
                    <IconPod size="sm" look="soft" tone={navMeta.tone} icon={navMeta.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-2">
                        <span lang={getNepaliLangAttr(label, lang)}>{label}</span>
                        {item.highlight === 'freeCv' && (
                          <span
                            lang={getNepaliLangAttr(copy.freeBadge, lang)}
                            className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-soft border border-primary-line text-[11px] font-semibold text-primary-text leading-none"
                          >
                            {copy.freeBadge}
                          </span>
                        )}
                      </span>
                      {item.key === 'kaam' && (
                        <span lang="ne" className="block text-xs font-normal text-muted leading-[1.45] mt-0.5">
                          {copy.kaamHelper}
                        </span>
                      )}
                      {item.key === 'business' && (
                        <span
                          lang={getNepaliLangAttr(copy.businessHelper, lang)}
                          className="block text-xs font-normal text-muted leading-[1.45] mt-0.5"
                        >
                          {copy.businessHelper}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {/* Primary CTA in mobile drawer: Post a Job */}
            <Link
              to="/post-job"
              ariaCurrent={isActive('/post-job') ? 'page' : undefined}
              onClick={() => setMobileOpen(false)}
              className={buttonVariants({ variant: 'primary', size: 'full' })}
            >
              <Icon icon={CirclePlus} size="md" />
              <span lang={getNepaliLangAttr(copy.postJob, lang)}>{copy.postJob}</span>
            </Link>

            {/* Grouped compact EN/NE & Theme Toggle control */}
            <div className="pt-3 flex items-center justify-between gap-2 border-t border-primary-line min-h-[48px]">
              <span className="text-xs font-medium text-muted">
                {SITE_COPY[lang].footer.languageLabel}
              </span>
              <div className="inline-flex items-center rounded-full border border-primary-line bg-surface p-1 h-9 shrink-0">
                <LanguageSwitch variant="light" compact frameless />
                <span aria-hidden="true" className="h-4 w-px bg-primary-line mx-1 shrink-0" />
                <ThemeToggle compact frameless />
              </div>
            </div>
          </div>
        )}
      </header>

      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden fixed inset-0 z-30 bg-[#1F2A37]/30 dark:bg-black/60"
        />
      )}

      {chooserOpen && (
        <Suspense fallback={null}>
          <KaamRoleChooser
            open={chooserOpen}
            onClose={() => setChooserOpen(false)}
            returnFocusTo={chooserTriggerRef.current}
          />
        </Suspense>
      )}
    </>
  );
}
