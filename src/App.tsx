import { useState, useEffect, useCallback, useMemo } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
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
import { resolvePageMeta } from './lib/seo';
import { computeFacetCounts } from './lib/landingData';
import { mergeSitePage, mergeSiteSettings } from './lib/siteDefaults';
import { useCookieConsent } from './lib/consent';
import { scheduleLazyAnalytics, trackPageView } from './lib/analytics';
import {
  auth,
  checkIsAdminUser,
  testConnection,
  fetchPublishedJobsClient,
  fetchPublishedTendersClient,
  fetchPublishedPostsClient,
  fetchSiteSettingsClient,
  fetchSitePagesClient,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AdminQuickEdit } from './components/AdminQuickEdit';
import { AdConfigProvider } from './components/AdSlot';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { JobsLandingPage } from './pages/JobsLandingPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { TendersPage } from './pages/TendersPage';
import { TendersSectorPage } from './pages/TendersSectorPage';
import { TenderDetailPage } from './pages/TenderDetailPage';
import { BlogListPage } from './pages/BlogListPage';
import { BlogDetailPage } from './pages/BlogDetailPage';
import { ResumeBuilderPage } from './pages/ResumeBuilderPage';
import { ResumePrintPage } from './pages/ResumePrintPage';
import { PostJobPage } from './pages/PostJobPage';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/StaticPages';
import { AdminPage } from './pages/AdminPage';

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

function upsertJsonLd(data: Record<string, unknown> | null | undefined) {
  const existingScripts = Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]')
  ) as HTMLScriptElement[];

  if (!data) {
    existingScripts.forEach((s) => s.remove());
    return;
  }

  let script =
    existingScripts.find((s) => s.getAttribute('data-jobsghar-ld') === 'true') ||
    existingScripts[0] ||
    null;

  existingScripts.forEach((s) => {
    if (s !== script) s.remove();
  });

  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.setAttribute('data-jobsghar-ld', 'true');
  script.textContent = JSON.stringify(data);
}

function normalizePath(path: string): string {
  return path === '/' ? '/' : path.replace(/\/+$/, '');
}

function AppShell({
  initialData,
  initialCleanPath,
}: {
  initialData: InitialAppData;
  initialCleanPath: string;
}) {
  const { pathname, search } = useRouter();
  const [jobs, setJobs] = useState<Job[]>(initialData.jobs);
  const [tenders, setTenders] = useState<Tender[]>(initialData.tenders);
  const [posts, setPosts] = useState<BlogPost[]>(initialData.posts || []);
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
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);
  const { consent, hydrated: consentHydrated, acceptConsent, declineConsent } = useCookieConsent();

  const todayAd = initialData.todayAd;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : initialData.origin;

  const facetCounts: FacetCounts = useMemo(() => {
    if (!hydratedFullData && initialData.facetCounts) {
      return initialData.facetCounts;
    }
    return computeFacetCounts(jobs, tenders, posts, todayAd);
  }, [hydratedFullData, initialData.facetCounts, jobs, tenders, posts, todayAd]);

  const refreshFromFirestore = useCallback(async () => {
    try {
      const [liveJobs, liveTenders, livePosts, liveSettings, livePages] = await Promise.all([
        fetchPublishedJobsClient().catch(() => [] as Job[]),
        fetchPublishedTendersClient().catch(() => [] as Tender[]),
        fetchPublishedPostsClient().catch(() => [] as BlogPost[]),
        fetchSiteSettingsClient().catch(() => null),
        fetchSitePagesClient().catch(() => null),
      ]);

      let nextJobs = liveJobs;
      let nextTenders = liveTenders;

      if (
        (nextJobs.length === 0 || nextTenders.length === 0) &&
        initialData.source === 'sample'
      ) {
        const sample = await import('./lib/sampleData');
        if (nextJobs.length === 0) nextJobs = sample.SAMPLE_JOBS;
        if (nextTenders.length === 0) nextTenders = sample.SAMPLE_TENDERS;
      }

      if (nextJobs.length > 0) setJobs(nextJobs);
      if (nextTenders.length > 0) setTenders(nextTenders);
      setPosts(livePosts);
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
      // Keep SSR-rendered data if Firestore client read encounters transient error
    } finally {
      setHydratedFullData(true);
    }
  }, [initialData.source]);

  useEffect(() => {
    testConnection();
    void refreshFromFirestore();
  }, [refreshFromFirestore]);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) {
        if (active) setIsVerifiedAdmin(false);
        return;
      }
      checkIsAdminUser(u)
        .then((ok) => {
          if (active) setIsVerifiedAdmin(ok);
        })
        .catch(() => {
          if (active) setIsVerifiedAdmin(false);
        });
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const cleanPath = normalizePath(pathname);
  const rawPage = Number(new URLSearchParams(search).get('page') || '1');
  const currentPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const activeSsrPagination =
    !hydratedFullData && cleanPath === initialCleanPath ? initialData.pagination : undefined;

  const currentMeta = useMemo(
    () =>
      resolvePageMeta({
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
      }),
    [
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
    ]
  );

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
    trackPageView(`${cleanPath}${search}`, currentMeta.title);
  }, [currentMeta, siteSettings.siteName, cleanPath, search]);

  useEffect(() => {
    return scheduleLazyAnalytics({
      enabled: siteSettings.analyticsEnabled,
      measurementId: siteSettings.gaMeasurementId,
      consent,
    });
  }, [siteSettings.analyticsEnabled, siteSettings.gaMeasurementId, consent]);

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
    return (
      <AdConfigProvider value={adConfigValue}>
        <ResumePrintPage />
      </AdConfigProvider>
    );
  }

  let pageContent: React.ReactNode;
  if (cleanPath === '/') {
    pageContent = (
      <HomePage
        jobs={jobs}
        tenders={tenders}
        posts={posts}
        todayAd={todayAd}
        facetCounts={facetCounts}
        siteSettings={siteSettings}
      />
    );
  } else if (cleanPath === '/jobs') {
    pageContent = (
      <JobsPage
        jobs={jobs}
        todayAd={todayAd}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    );
  } else if (cleanPath.startsWith('/jobs/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/category/'.length));
    pageContent = !slug.includes('/') ? (
      <JobsLandingPage
        mode="category"
        slug={slug}
        jobs={jobs}
        todayAd={todayAd}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    ) : null;
  } else if (cleanPath.startsWith('/jobs/location/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/location/'.length));
    pageContent = !slug.includes('/') ? (
      <JobsLandingPage
        mode="location"
        slug={slug}
        jobs={jobs}
        todayAd={todayAd}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    ) : null;
  } else if (cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    pageContent = !slug.includes('/') ? (
      <JobDetailPage slug={slug} jobs={jobs} todayAd={todayAd} origin={origin} />
    ) : null;
  } else if (cleanPath === '/tenders') {
    pageContent = (
      <TendersPage
        tenders={tenders}
        todayAd={todayAd}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    );
  } else if (cleanPath.startsWith('/tenders/sector/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/sector/'.length));
    pageContent = !slug.includes('/') ? (
      <TendersSectorPage
        slug={slug}
        tenders={tenders}
        todayAd={todayAd}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    ) : null;
  } else if (cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    pageContent = !slug.includes('/') ? (
      <TenderDetailPage slug={slug} tenders={tenders} todayAd={todayAd} origin={origin} />
    ) : null;
  } else if (cleanPath === '/blog') {
    pageContent = (
      <BlogListPage
        posts={posts}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    );
  } else if (cleanPath.startsWith('/blog/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/category/'.length));
    pageContent = !slug.includes('/') ? (
      <BlogListPage
        posts={posts}
        categorySlug={slug}
        facetCounts={facetCounts}
        currentPage={currentPage}
        ssrPagination={activeSsrPagination}
        hydratedFullData={hydratedFullData}
      />
    ) : null;
  } else if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    pageContent = !slug.includes('/') ? (
      <BlogDetailPage slug={slug} posts={posts} origin={origin} />
    ) : null;
  } else if (cleanPath === '/resume-builder') {
    pageContent = <ResumeBuilderPage />;
  } else if (cleanPath === '/post-job') {
    pageContent = <PostJobPage todayAd={todayAd} />;
  } else if (cleanPath === '/about') {
    pageContent = <AboutPage page={sitePages.about} />;
  } else if (cleanPath === '/contact') {
    pageContent = <ContactPage page={sitePages.contact} settings={siteSettings} />;
  } else if (cleanPath === '/privacy') {
    pageContent = <PrivacyPage page={sitePages.privacy} />;
  } else if (cleanPath === '/terms') {
    pageContent = <TermsPage page={sitePages.terms} />;
  } else if (cleanPath === '/admin') {
    pageContent = <AdminPage onDataChanged={refreshFromFirestore} />;
  }

  if (!pageContent) {
    pageContent = (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Page Not Found</h1>
        <p className="text-sm text-[#6B7A8C]">
          The page you are looking for does not exist on {siteSettings.siteName}.
        </p>
        <div className="pt-2 flex justify-center gap-3">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-[#4A90D9] text-white text-sm font-semibold hover:bg-[#1E4E8C] transition-colors"
          >
            Go Home
          </Link>
          <Link
            to="/jobs"
            className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] text-[#1E4E8C] text-sm font-semibold hover:bg-[#D7E9FA] transition-colors"
          >
            Browse Jobs
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdConfigProvider value={adConfigValue}>
      <div className="min-h-screen flex flex-col bg-white text-[#1F2A37]">
        <Navbar siteSettings={siteSettings} />
        <main className="flex-1">{pageContent}</main>
        <Footer facetCounts={facetCounts} siteSettings={siteSettings} />
        {cleanPath !== '/admin' && (
          <AdminQuickEdit pathname={cleanPath} jobs={jobs} tenders={tenders} posts={posts} />
        )}
        <CookieConsentBanner
          cleanPath={cleanPath}
          onAccept={acceptConsent}
          onDecline={declineConsent}
        />
      </div>
    </AdConfigProvider>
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
      <RouterProvider initialUrl={initialUrl}>
        <AppShell initialData={initialData} initialCleanPath={initialCleanPath} />
      </RouterProvider>
    </ErrorBoundary>
  );
}
