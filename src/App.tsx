import { CONSULTANCY_PATH, SHOW_BUSINESS } from './lib/features';
import { lazy, Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import type {
  BlogPost,
  FacetCounts,
  InitialAppData,
  Job,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  Tender,
} from './types/portal';
import { RouterProvider, useRouter, Link } from './lib/router';
import { LanguageProvider, SITE_COPY, useSiteLanguage } from './lib/i18n';
import { resolveHomeMeta, type PageMeta } from './lib/seoCore';
import { computeFacetCounts } from './lib/landingData';
import { parseKaamBrowsePath, resolveKaamDistrict } from './lib/kaamBrowse';
import { isKaamWorkTypeKey } from './lib/kaamWorkTypes';
import { mergeSitePage, mergeSiteSettings } from './lib/siteDefaults';
import { useCookieConsent } from './lib/consent';
import {
  isAnalyticsExcludedPath,
  scheduleLazyAnalytics,
  trackPageView,
} from './lib/analytics';
import {
  fetchPublishedJobsPublicRest,
  fetchPublishedPostsPublicRest,
  fetchPublishedTendersPublicRest,
  fetchSitePagesPublicRest,
  fetchSiteSettingsPublicRest,
} from './lib/firestorePublicRest';
import {
  getRegisteredComponent,
  getRegisteredSeoResolver,
  loadRouteChunk,
  loadSeoResolver,
  resolveSplitKeyForPath,
} from './lib/routeRegistry';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AdConfigProvider, useAdConfig } from './components/AdSlot';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { HomePage } from './pages/HomePage';
import { AppMotionProvider, RouteFade } from './components/MotionPrimitives';
import { LazyIllustration } from './components/LazyIllustration';
import { ScrollChrome } from './components/ScrollChrome';
import { buttonVariants } from './components/ui/button';

const DevKaamDemoPage = import.meta.env.DEV
  ? lazy(() => import('./dev/KaamDemoPage').then((m) => ({ default: m.KaamDemoPage })))
  : null;

const ADMIN_HINT_KEY = 'jobsghar_admin_hint';

function readAdminHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ADMIN_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string | undefined) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkRel(rel: 'canonical' | 'prev' | 'next', href: string | undefined) {
  let link = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', rel);
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(
  data: Record<string, unknown> | Array<Record<string, unknown>> | null | undefined
) {
  const existingScripts = Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]')
  ) as HTMLScriptElement[];

  existingScripts.forEach((s) => s.remove());
  if (!data) return;

  const items = Array.isArray(data) ? data : [data];
  for (const item of items) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-jobsghar-ld', 'true');
    script.textContent = JSON.stringify(item);
    document.head.appendChild(script);
  }
}

function normalizePath(path: string): string {
  return path === '/' ? '/' : path.replace(/\/+$/, '');
}

function RouteChunkFallback() {
  const { lang } = useSiteLanguage();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
      <div className="max-w-md mx-auto h-3 rounded-full skeleton-shimmer" aria-hidden="true" />
      <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-primary-soft border border-primary-line text-sm font-medium text-primary-dark">
        {SITE_COPY[lang].common.loadingPage}
      </div>
    </div>
  );
}

function ClientRedirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return <RouteChunkFallback />;
}

function NotFoundView({ siteName }: { siteName: string }) {
  const { lang } = useSiteLanguage();
  const notFoundCopy = SITE_COPY[lang].notFound;
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
      <div className="flex justify-center">
        <LazyIllustration name="notFound" eager />
      </div>
      <h1 className="page-title">{notFoundCopy.title}</h1>
      <p className="muted-text">
        {notFoundCopy.descriptionPrefix} {siteName}.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        <Link to="/" className={buttonVariants({ variant: 'primary' })}>
          {notFoundCopy.goHome}
        </Link>
        <Link to="/jobs" className={buttonVariants({ variant: 'secondary' })}>
          {notFoundCopy.browseJobs}
        </Link>
      </div>
    </div>
  );
}

function AppChrome({
  cleanPath,
  siteSettings,
  activeJobCategory,
  facetCounts,
  pageContent,
  isVerifiedAdmin,
  QuickEditComp,
  jobs,
  tenders,
  posts,
  acceptConsent,
  declineConsent,
}: {
  cleanPath: string;
  siteSettings: SiteSettings;
  activeJobCategory?: Job['category'];
  facetCounts: FacetCounts;
  pageContent: React.ReactNode;
  isVerifiedAdmin: boolean;
  QuickEditComp: ReturnType<typeof getRegisteredComponent<'AdminQuickEdit'>>;
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  acceptConsent: () => void;
  declineConsent: () => void;
}) {
  const { lang } = useSiteLanguage();
  const { consent, consentHydrated } = useAdConfig();
  const cookieBannerVisible =
    consentHydrated &&
    consent === 'unset' &&
    cleanPath !== '/admin' &&
    cleanPath !== '/resume-builder/print';

  return (
    <div
      className={`relative min-h-screen flex flex-col text-ink ${
        cookieBannerVisible ? 'pb-40 sm:pb-36' : ''
      }`}
    >
      <div className="page-atmosphere" aria-hidden="true" />
      <ScrollChrome
        hideProgress={cleanPath === '/resume-builder/print'}
        backToTopLabel={SITE_COPY[lang].common.backToTop}
        cookieBannerVisible={cookieBannerVisible}
      />
      <Navbar siteSettings={siteSettings} activeJobCategory={activeJobCategory} />
      <main className="flex-1">
        <RouteFade routeKey={cleanPath}>{pageContent}</RouteFade>
      </main>
      <Footer facetCounts={facetCounts} siteSettings={siteSettings} />
      {isVerifiedAdmin && QuickEditComp && cleanPath !== '/admin' && (
        <QuickEditComp
          pathname={cleanPath}
          jobs={jobs}
          tenders={tenders}
          posts={posts}
          isVerifiedAdmin={isVerifiedAdmin}
        />
      )}
      <CookieConsentBanner
        cleanPath={cleanPath}
        onAccept={acceptConsent}
        onDecline={declineConsent}
      />
    </div>
  );
}

function AppShell({
  initialData,
  initialCleanPath,
}: {
  initialData: InitialAppData;
  initialCleanPath: string;
}) {
  const { pathname, search } = useRouter();
  const cleanPath = normalizePath(pathname);

  const stripProdSamples = !import.meta.env.DEV && initialData.source === 'sample';
  const [jobs, setJobs] = useState<Job[]>(stripProdSamples ? [] : initialData.jobs);
  const [tenders, setTenders] = useState<Tender[]>(stripProdSamples ? [] : initialData.tenders);
  const [posts, setPosts] = useState<BlogPost[]>(initialData.posts || []);
  const [jobsLoadError, setJobsLoadError] = useState(false);
  const [tendersLoadError, setTendersLoadError] = useState(false);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    mergeSiteSettings(initialData.siteSettings)
  );
  const [sitePages, setSitePages] = useState<Record<SitePageSlug, SitePageContent>>(() => ({
    about: mergeSitePage('about', initialData.sitePages?.about),
    contact: mergeSitePage('contact', initialData.sitePages?.contact),
    privacy: mergeSitePage('privacy', initialData.sitePages?.privacy),
    terms: mergeSitePage('terms', initialData.sitePages?.terms),
  }));
  const [hydratedFullData, setHydratedFullData] = useState(false);
  const [adminHint, setAdminHint] = useState<boolean>(() => readAdminHint());
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);
  const [, setChunkTick] = useState(0);

  const { consent, hydrated: consentHydrated, acceptConsent, declineConsent } = useCookieConsent();

  const todayAd = initialData.todayAd;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : initialData.origin;

  const facetCounts: FacetCounts = useMemo(() => {
    if (!hydratedFullData && initialData.facetCounts && !stripProdSamples) {
      return initialData.facetCounts;
    }
    return computeFacetCounts(jobs, tenders, posts, todayAd);
  }, [hydratedFullData, initialData.facetCounts, stripProdSamples, jobs, tenders, posts, todayAd]);

  const refreshFromFirestore = useCallback(async () => {
    try {
      const [liveJobs, liveTenders, livePosts, liveSettings, livePages] = await Promise.all([
        fetchPublishedJobsPublicRest().catch(() => null),
        fetchPublishedTendersPublicRest().catch(() => null),
        fetchPublishedPostsPublicRest().catch(() => null),
        fetchSiteSettingsPublicRest().catch(() => null),
        fetchSitePagesPublicRest().catch(() => null),
      ]);

      let nextJobs = liveJobs;
      let nextTenders = liveTenders;

      if (import.meta.env.DEV && initialData.source === 'sample') {
        if ((nextJobs && nextJobs.length === 0) || (nextTenders && nextTenders.length === 0)) {
          const sample = await import('./lib/sampleData');
          if (nextJobs && nextJobs.length === 0) nextJobs = sample.SAMPLE_JOBS;
          if (nextTenders && nextTenders.length === 0) nextTenders = sample.SAMPLE_TENDERS;
        }
      }

      if (nextJobs !== null) {
        setJobs(nextJobs);
        setJobsLoadError(false);
      } else if (!import.meta.env.DEV) {
        setJobsLoadError(true);
      }

      if (nextTenders !== null) {
        setTenders(nextTenders);
        setTendersLoadError(false);
      } else if (!import.meta.env.DEV) {
        setTendersLoadError(true);
      }

      if (livePosts !== null) setPosts(livePosts);
      if (liveSettings) setSiteSettings(liveSettings);
      if (livePages) {
        setSitePages({
          about: mergeSitePage('about', livePages.about),
          contact: mergeSitePage('contact', livePages.contact),
          privacy: mergeSitePage('privacy', livePages.privacy),
          terms: mergeSitePage('terms', livePages.terms),
        });
      }
    } catch {
      if (!import.meta.env.DEV) {
        setJobsLoadError(true);
        setTendersLoadError(true);
      }
    } finally {
      setHydratedFullData(true);
    }
  }, [initialData.source]);

  useEffect(() => {
    void refreshFromFirestore();
  }, [refreshFromFirestore]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncHint = () => setAdminHint(readAdminHint());
    window.addEventListener('jobsghar-admin-auth-changed', syncHint);
    window.addEventListener('storage', syncHint);
    return () => {
      window.removeEventListener('jobsghar-admin-auth-changed', syncHint);
      window.removeEventListener('storage', syncHint);
    };
  }, []);

  // Load Firebase Auth SDK only when an admin session hint exists (or on /admin)
  useEffect(() => {
    if (!adminHint && cleanPath !== '/admin') {
      setIsVerifiedAdmin(false);
      return;
    }

    let active = true;
    let unsub: (() => void) | undefined;

    Promise.all([import('firebase/auth'), import('./lib/firebase')])
      .then(([{ onAuthStateChanged }, { auth, checkIsAdminUser, testConnection }]) => {
        if (!active) return;
        void testConnection();
        unsub = onAuthStateChanged(auth, (u) => {
          if (!u) {
            if (active) setIsVerifiedAdmin(false);
            try {
              window.localStorage.removeItem(ADMIN_HINT_KEY);
              setAdminHint(false);
            } catch {
              // ignore
            }
            return;
          }
          checkIsAdminUser(u)
            .then((ok) => {
              if (!active) return;
              setIsVerifiedAdmin(ok);
              try {
                if (ok) {
                  window.localStorage.setItem(ADMIN_HINT_KEY, '1');
                  setAdminHint(true);
                } else {
                  window.localStorage.removeItem(ADMIN_HINT_KEY);
                  setAdminHint(false);
                }
              } catch {
                // ignore
              }
            })
            .catch(() => {
              if (active) setIsVerifiedAdmin(false);
            });
        });
      })
      .catch(() => {
        if (active) setIsVerifiedAdmin(false);
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [adminHint, cleanPath]);

  // Lazy-load floating AdminQuickEdit only for verified admins
  useEffect(() => {
    if (!isVerifiedAdmin || cleanPath === '/admin' || cleanPath === '/resume-builder/print') {
      return;
    }
    if (getRegisteredComponent('AdminQuickEdit')) return;
    let active = true;
    void loadRouteChunk('AdminQuickEdit').then(() => {
      if (active) setChunkTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [isVerifiedAdmin, cleanPath]);

  // Lazy-load split route chunk during SPA navigation
  const neededSplitKey = resolveSplitKeyForPath(cleanPath);
  const splitLoaded = !neededSplitKey || Boolean(getRegisteredComponent(neededSplitKey));

  useEffect(() => {
    if (!neededSplitKey || getRegisteredComponent(neededSplitKey)) return;
    let active = true;
    void loadRouteChunk(neededSplitKey).then(() => {
      if (active) setChunkTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [neededSplitKey, splitLoaded]);

  const seoLoaded = cleanPath === '/' || Boolean(getRegisteredSeoResolver());

  useEffect(() => {
    if (cleanPath === '/' || getRegisteredSeoResolver()) return;
    let active = true;
    void loadSeoResolver().then(() => {
      if (active) setChunkTick((t) => t + 1);
    });
    return () => {
      active = false;
    };
  }, [cleanPath, seoLoaded]);

  const rawPage = Number(new URLSearchParams(search).get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const activeSsrPagination =
    !hydratedFullData && cleanPath === initialCleanPath ? initialData.pagination : undefined;

  const currentMeta: PageMeta = useMemo(() => {
    if (cleanPath === '/') {
      return resolveHomeMeta(origin, siteSettings);
    }
    const seoResolver = getRegisteredSeoResolver();
    if (seoResolver) {
      return seoResolver({
        pathname: cleanPath,
        search,
        origin,
        jobs,
        tenders,
        posts,
        todayAd,
        facetCounts,
        pagination: activeSsrPagination,
        siteSettings,
        sitePages,
      });
    }
    const base = origin.replace(/\/+$/, '');
    const isNoindex =
      cleanPath === '/admin' ||
      cleanPath.startsWith('/admin/') ||
      cleanPath === '/kaam/workers' ||
      cleanPath === '/kaam/profile' ||
      cleanPath === '/kaam/employer' ||
      cleanPath === '/kaam/employer/jobs' ||
      cleanPath === '/resume-builder/editor' ||
      cleanPath === '/resume-builder/print';
    return {
      title: siteSettings.siteName || 'JobsGhar',
      description: '',
      canonicalUrl: `${base}${cleanPath}`,
      robots: isNoindex ? 'noindex, nofollow' : 'index, follow',
      ogType: 'website',
    };
  }, [
    cleanPath,
    search,
    origin,
    jobs,
    tenders,
    posts,
    todayAd,
    facetCounts,
    activeSsrPagination,
    siteSettings,
    sitePages,
    seoLoaded,
  ]);

  const analyticsExcluded = isAnalyticsExcludedPath(cleanPath);

  useEffect(() => {
    document.title = currentMeta.title;
    upsertMeta('name', 'description', currentMeta.description);
    upsertMeta('name', 'robots', currentMeta.robots);
    upsertMeta('name', 'google-site-verification', currentMeta.googleSiteVerification);
    upsertMeta('name', 'msvalidate.01', currentMeta.bingSiteVerification);
    upsertMeta('property', 'og:site_name', siteSettings.siteName || 'JobsGhar');
    upsertMeta('property', 'og:title', currentMeta.title);
    upsertMeta('property', 'og:description', currentMeta.description);
    upsertMeta('property', 'og:url', currentMeta.canonicalUrl);
    upsertMeta('property', 'og:type', currentMeta.ogType);
    upsertMeta('property', 'og:image', currentMeta.ogImage);
    upsertMeta('name', 'twitter:title', currentMeta.title);
    upsertMeta('name', 'twitter:description', currentMeta.description);
    upsertMeta('name', 'twitter:image', currentMeta.ogImage);
    upsertLinkRel('canonical', currentMeta.canonicalUrl);
    upsertLinkRel('prev', currentMeta.prevUrl);
    upsertLinkRel('next', currentMeta.nextUrl);
    upsertJsonLd(currentMeta.jsonLd);
    if (!analyticsExcluded) {
      trackPageView(`${cleanPath}${search}`, currentMeta.title);
    }
  }, [currentMeta, siteSettings.siteName, cleanPath, search, analyticsExcluded]);

  useEffect(() => {
    if (analyticsExcluded) {
      return undefined;
    }
    return scheduleLazyAnalytics({
      enabled: siteSettings.analyticsEnabled,
      measurementId: siteSettings.gaMeasurementId,
      consent,
    });
  }, [siteSettings.analyticsEnabled, siteSettings.gaMeasurementId, consent, analyticsExcluded]);

  const adConfigValue = useMemo(
    () => ({
      siteSettings,
      isVerifiedAdmin,
      isNoindexPage: currentMeta.robots.includes('noindex'),
      consent,
      consentHydrated,
    }),
    [siteSettings, isVerifiedAdmin, currentMeta.robots, consent, consentHydrated]
  );

  if (cleanPath === '/resume-builder/print') {
    const PrintComp = getRegisteredComponent('ResumePrintPage');
    return (
      <AdConfigProvider value={adConfigValue}>
        {PrintComp ? <PrintComp /> : <RouteChunkFallback />}
      </AdConfigProvider>
    );
  }

  let pageContent: React.ReactNode;
  if (import.meta.env.DEV && cleanPath === '/__dev/kaam-demo' && DevKaamDemoPage) {
    pageContent = (
      <Suspense fallback={<RouteChunkFallback />}>
        <DevKaamDemoPage />
      </Suspense>
    );
  } else if (cleanPath === '/') {
    pageContent = (
      <HomePage
        jobs={jobs}
        tenders={tenders}
        posts={posts}
        todayAd={todayAd}
        facetCounts={facetCounts}
        siteSettings={siteSettings}
        jobsLoadError={jobsLoadError}
        tendersLoadError={tendersLoadError}
        onRetryLoad={() => void refreshFromFirestore()}
      />
    );
  } else if (cleanPath === '/jobs') {
    const JobsPageComp = getRegisteredComponent('JobsPage');
    pageContent = JobsPageComp ? (
      <JobsPageComp
        jobs={jobs}
        todayAd={todayAd}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
        loadError={jobsLoadError}
        onRetryLoad={() => void refreshFromFirestore()}
      />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath.startsWith('/jobs/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/category/'.length));
    const JobsLandingComp = getRegisteredComponent('JobsLandingPage');
    pageContent = !slug.includes('/') ? (
      JobsLandingComp ? (
        <JobsLandingComp
          mode="category"
          slug={slug}
          jobs={jobs}
          todayAd={todayAd}
          facetCounts={facetCounts}
          currentPage={currentPage}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
        />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath.startsWith('/jobs/location/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/location/'.length));
    const JobsLandingComp = getRegisteredComponent('JobsLandingPage');
    pageContent = !slug.includes('/') ? (
      JobsLandingComp ? (
        <JobsLandingComp
          mode="location"
          slug={slug}
          jobs={jobs}
          todayAd={todayAd}
          facetCounts={facetCounts}
          currentPage={currentPage}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
        />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    const JobDetailComp = getRegisteredComponent('JobDetailPage');
    pageContent = !slug.includes('/') ? (
      JobDetailComp ? (
        <JobDetailComp slug={slug} jobs={jobs} todayAd={todayAd} origin={origin} />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath === '/kaam') {
    const kaamQs = new URLSearchParams(search ? (search.startsWith('?') ? search.slice(1) : search) : '');
    const legacyRole = (kaamQs.get('role') || '').trim();
    if (legacyRole && isKaamWorkTypeKey(legacyRole)) {
      const legacyLoc = (kaamQs.get('location') || '').trim();
      const resolvedDist = legacyLoc ? resolveKaamDistrict(legacyLoc) : null;
      const redirectTo =
        resolvedDist && !resolvedDist.isOther
          ? `/kaam/${legacyRole}/${resolvedDist.districtSlug}`
          : `/kaam/${legacyRole}`;
      pageContent = <ClientRedirect to={redirectTo} />;
    } else {
      const KaamComp = getRegisteredComponent('KaamPage');
      pageContent = KaamComp ? (
        <KaamComp
          jobs={jobs}
          todayAd={todayAd}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
          contactEmail={siteSettings.contactEmail}
          origin={origin}
        />
      ) : (
        <RouteChunkFallback />
      );
    }
  } else if (cleanPath === '/kaam/post') {
    const PostFieldComp = getRegisteredComponent('PostFieldJobPage');
    pageContent = PostFieldComp ? <PostFieldComp todayAd={todayAd} /> : <RouteChunkFallback />;
  } else if (cleanPath === '/kaam/workers') {
    const KaamWorkersComp = getRegisteredComponent('KaamWorkersPage');
    pageContent = KaamWorkersComp ? (
      <KaamWorkersComp todayAd={todayAd} contactEmail={siteSettings.contactEmail} />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath === '/kaam/profile') {
    const KaamProfileComp = getRegisteredComponent('KaamProfilePage');
    pageContent = KaamProfileComp ? <KaamProfileComp /> : <RouteChunkFallback />;
  } else if (cleanPath === '/kaam/employer') {
    const KaamEmployerComp = getRegisteredComponent('KaamEmployerPage');
    pageContent = KaamEmployerComp ? <KaamEmployerComp /> : <RouteChunkFallback />;
  } else if (cleanPath === '/kaam/employer/jobs') {
    const KaamEmployerJobsComp = getRegisteredComponent('KaamEmployerJobsPage');
    pageContent = KaamEmployerJobsComp ? (
      <KaamEmployerJobsComp todayAd={todayAd} />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath === '/kaam/auth') {
    const KaamAuthComp = getRegisteredComponent('KaamAuthPage');
    pageContent = KaamAuthComp ? <KaamAuthComp /> : <RouteChunkFallback />;
  } else if (cleanPath.startsWith('/kaam/')) {
    const kaamBrowse = parseKaamBrowsePath(cleanPath);
    if (kaamBrowse?.kind === 'category') {
      const KaamCatComp = getRegisteredComponent('KaamCategoryPage');
      pageContent = KaamCatComp ? (
        <KaamCatComp typeKey={kaamBrowse.typeKey} jobs={jobs} todayAd={todayAd} />
      ) : (
        <RouteChunkFallback />
      );
    } else if (kaamBrowse?.kind === 'district') {
      const KaamDistComp = getRegisteredComponent('KaamDistrictPage');
      pageContent = KaamDistComp ? (
        <KaamDistComp
          typeKey={kaamBrowse.typeKey}
          districtSlug={kaamBrowse.districtSlug}
          districtName={kaamBrowse.districtName}
          isOther={kaamBrowse.isOther}
          jobs={jobs}
          todayAd={todayAd}
          currentPage={currentPage}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
          contactEmail={siteSettings.contactEmail}
          origin={origin}
        />
      ) : (
        <RouteChunkFallback />
      );
    }
  } else if (cleanPath === '/tenders') {
    const TendersComp = getRegisteredComponent('TendersPage');
    pageContent = TendersComp ? (
      <TendersComp
        tenders={tenders}
        todayAd={todayAd}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
        loadError={tendersLoadError}
        onRetryLoad={() => void refreshFromFirestore()}
      />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath.startsWith('/tenders/sector/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/sector/'.length));
    const TendersSectorComp = getRegisteredComponent('TendersSectorPage');
    pageContent = !slug.includes('/') ? (
      TendersSectorComp ? (
        <TendersSectorComp
          slug={slug}
          tenders={tenders}
          todayAd={todayAd}
          facetCounts={facetCounts}
          currentPage={currentPage}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
        />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    const TenderDetailComp = getRegisteredComponent('TenderDetailPage');
    pageContent = !slug.includes('/') ? (
      TenderDetailComp ? (
        <TenderDetailComp slug={slug} tenders={tenders} todayAd={todayAd} origin={origin} />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath === '/blog') {
    const BlogListComp = getRegisteredComponent('BlogListPage');
    pageContent = BlogListComp ? (
      <BlogListComp
        posts={posts}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath.startsWith('/blog/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/category/'.length));
    const BlogListComp = getRegisteredComponent('BlogListPage');
    pageContent = !slug.includes('/') ? (
      BlogListComp ? (
        <BlogListComp
          posts={posts}
          categorySlug={slug}
          facetCounts={facetCounts}
          currentPage={currentPage}
          ssrPagination={activeSsrPagination}
          hydratedFullData={hydratedFullData}
        />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    const BlogDetailComp = getRegisteredComponent('BlogDetailPage');
    pageContent = !slug.includes('/') ? (
      BlogDetailComp ? (
        <BlogDetailComp
          slug={slug}
          posts={posts}
          origin={origin}
          jobs={jobs}
          todayAd={todayAd}
        />
      ) : (
        <RouteChunkFallback />
      )
    ) : null;
  } else if (cleanPath === '/resume-builder') {
    const ResumeComp = getRegisteredComponent('ResumeBuilderPage');
    pageContent = ResumeComp ? <ResumeComp /> : <RouteChunkFallback />;
  } else if (cleanPath === '/resume-builder/editor') {
    const ResumeEditorComp = getRegisteredComponent('ResumeEditorPage');
    pageContent = ResumeEditorComp ? (
      <ResumeEditorComp jobs={jobs} todayAd={todayAd} />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath === '/post-job/field') {
    pageContent = <ClientRedirect to="/kaam/post" />;
  } else if (cleanPath === '/post-job') {
    const PostJobComp = getRegisteredComponent('PostJobPage');
    pageContent = PostJobComp ? <PostJobComp todayAd={todayAd} /> : <RouteChunkFallback />;
  } else if (cleanPath === '/about') {
    const AboutComp = getRegisteredComponent('AboutPage');
    pageContent = AboutComp ? <AboutComp page={sitePages.about} /> : <RouteChunkFallback />;
  } else if (cleanPath === '/contact') {
    const ContactComp = getRegisteredComponent('ContactPage');
    pageContent = ContactComp ? (
      <ContactComp page={sitePages.contact} settings={siteSettings} />
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath === '/privacy-policy') {
    pageContent = <ClientRedirect to="/privacy" />;
  } else if (cleanPath === '/privacy') {
    const PrivacyComp = getRegisteredComponent('PrivacyPage');
    pageContent = PrivacyComp ? <PrivacyComp page={sitePages.privacy} /> : <RouteChunkFallback />;
  } else if (cleanPath === '/terms') {
    const TermsComp = getRegisteredComponent('TermsPage');
    pageContent = TermsComp ? <TermsComp page={sitePages.terms} /> : <RouteChunkFallback />;
  } else if (cleanPath === '/safety') {
    const SafetyComp = getRegisteredComponent('SafetyPage');
    pageContent = SafetyComp ? <SafetyComp /> : <RouteChunkFallback />;
  } else if (cleanPath === '/admin/review-queue') {
    const ReviewQueueComp = getRegisteredComponent('AdminReviewQueuePage');
    pageContent = ReviewQueueComp ? (
      <div lang="en">
        <ReviewQueueComp onDataChanged={refreshFromFirestore} />
      </div>
    ) : (
      <RouteChunkFallback />
    );
  } else if (cleanPath === '/admin') {
    const AdminComp = getRegisteredComponent('AdminPage');
    pageContent = AdminComp ? (
      <div lang="en">
        <AdminComp onDataChanged={refreshFromFirestore} />
      </div>
    ) : (
      <RouteChunkFallback />
    );
  }

  if (!pageContent) {
    pageContent = <NotFoundView siteName={siteSettings.siteName} />;
  }

  const QuickEditComp = isVerifiedAdmin ? getRegisteredComponent('AdminQuickEdit') : undefined;
  // Old Business links now open Jobs > Consultancy Services
  useEffect(() => {
    if (!SHOW_BUSINESS && (cleanPath === '/tenders' || cleanPath.startsWith('/tenders/'))) {
      window.location.replace(CONSULTANCY_PATH);
    }
  }, [cleanPath]);

  const activeJobCategory = useMemo(() => {
    if (
      cleanPath.startsWith('/jobs/') &&
      !cleanPath.startsWith('/jobs/category/') &&
      !cleanPath.startsWith('/jobs/location/')
    ) {
      const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
      if (!slug.includes('/')) {
        return jobs.find((j) => j.slug === slug)?.category;
      }
    }
    return undefined;
  }, [cleanPath, jobs]);

  const forceNepali = activeJobCategory === 'Skilled & Field';

  return (
    <LanguageProvider pathname={cleanPath} forceNepali={forceNepali}>
      <AdConfigProvider value={adConfigValue}>
        <AppChrome
          cleanPath={cleanPath}
          siteSettings={siteSettings}
          activeJobCategory={activeJobCategory}
          facetCounts={facetCounts}
          pageContent={pageContent}
          isVerifiedAdmin={isVerifiedAdmin}
          QuickEditComp={QuickEditComp}
          jobs={jobs}
          tenders={tenders}
          posts={posts}
          acceptConsent={acceptConsent}
          declineConsent={declineConsent}
        />
      </AdConfigProvider>
    </LanguageProvider>
  );
}

export default function App({
  initialData,
  initialUrl = '/',
}: {
  initialData: InitialAppData;
  initialUrl?: string;
}) {
  const initialPathname = initialUrl.split('?')[0] || '/';
  const initialCleanPath = normalizePath(initialPathname);
  return (
    <ErrorBoundary>
      <AppMotionProvider>
        <RouterProvider initialUrl={initialUrl}>
          <AppShell initialData={initialData} initialCleanPath={initialCleanPath} />
        </RouterProvider>
      </AppMotionProvider>
    </ErrorBoundary>
  );
}
