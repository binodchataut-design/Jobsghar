import { useState, useEffect, useCallback } from 'react';
import type { InitialAppData, Job, Tender } from './types/portal';
import { RouterProvider, useRouter, Link } from './lib/router';
import { resolvePageMeta } from './lib/seo';
import {
  testConnection,
  fetchPublishedJobsClient,
  fetchPublishedTendersClient,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { JobsPage } from './pages/JobsPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { TendersPage } from './pages/TendersPage';
import { TenderDetailPage } from './pages/TenderDetailPage';
import { ResumeBuilderPage } from './pages/ResumeBuilderPage';
import { ResumePrintPage } from './pages/ResumePrintPage';
import { PostJobPage } from './pages/PostJobPage';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/StaticPages';
import { AdminPage } from './pages/AdminPage';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | null | undefined) {
  const existingScripts = Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]'),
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

function AppShell({ initialData }: { initialData: InitialAppData }) {
  const { pathname } = useRouter();
  const [jobs, setJobs] = useState<Job[]>(initialData.jobs);
  const [tenders, setTenders] = useState<Tender[]>(initialData.tenders);
  const todayAd = initialData.todayAd;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : initialData.origin;

  const refreshFromFirestore = useCallback(async () => {
    try {
      const [liveJobs, liveTenders] = await Promise.all([
        fetchPublishedJobsClient(),
        fetchPublishedTendersClient(),
      ]);
      if (liveJobs.length > 0) setJobs(liveJobs);
      if (liveTenders.length > 0) setTenders(liveTenders);
    } catch {
      // Keep SSR-rendered data if Firestore client read encounters transient error
    }
  }, []);

  useEffect(() => {
    testConnection();
    refreshFromFirestore();
  }, [refreshFromFirestore]);

  useEffect(() => {
    const meta = resolvePageMeta({
      pathname,
      origin,
      jobs,
      tenders,
      todayAd,
    });
    document.title = meta.title;
    upsertMeta('name', 'description', meta.description);
    upsertMeta('name', 'robots', meta.robots);
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:url', meta.canonicalUrl);
    upsertMeta('property', 'og:type', meta.ogType);
    upsertCanonical(meta.canonicalUrl);
    upsertJsonLd(meta.jsonLd);
  }, [pathname, origin, jobs, tenders, todayAd]);

  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (cleanPath === '/resume-builder/print') {
    return <ResumePrintPage />;
  }

  let pageContent: React.ReactNode;
  if (cleanPath === '/') {
    pageContent = <HomePage jobs={jobs} tenders={tenders} todayAd={todayAd} />;
  } else if (cleanPath === '/jobs') {
    pageContent = <JobsPage jobs={jobs} todayAd={todayAd} />;
  } else if (cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    pageContent = (
      <JobDetailPage slug={slug} jobs={jobs} todayAd={todayAd} origin={origin} />
    );
  } else if (cleanPath === '/tenders') {
    pageContent = <TendersPage tenders={tenders} todayAd={todayAd} />;
  } else if (cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    pageContent = (
      <TenderDetailPage slug={slug} tenders={tenders} todayAd={todayAd} origin={origin} />
    );
  } else if (cleanPath === '/resume-builder') {
    pageContent = <ResumeBuilderPage />;
  } else if (cleanPath === '/post-job') {
    pageContent = <PostJobPage todayAd={todayAd} />;
  } else if (cleanPath === '/about') {
    pageContent = <AboutPage />;
  } else if (cleanPath === '/contact') {
    pageContent = <ContactPage />;
  } else if (cleanPath === '/privacy') {
    pageContent = <PrivacyPage />;
  } else if (cleanPath === '/terms') {
    pageContent = <TermsPage />;
  } else if (cleanPath === '/admin') {
    pageContent = <AdminPage onDataChanged={refreshFromFirestore} />;
  } else {
    pageContent = (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-heading text-3xl font-bold text-[#1E4E8C]">Page Not Found</h1>
        <p className="text-sm text-[#6B7A8C]">
          The page you are looking for does not exist on JobsGhar.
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
    <div className="min-h-screen flex flex-col bg-white text-[#1F2A37]">
      <Navbar />
      <main className="flex-1">{pageContent}</main>
      <Footer />
    </div>
  );
}

export default function App({
  initialData,
  initialUrl = '/',
}: {
  initialData: InitialAppData;
  initialUrl?: string;
}) {
  return (
    <ErrorBoundary>
      <RouterProvider initialUrl={initialUrl}>
        <AppShell initialData={initialData} />
      </RouterProvider>
    </ErrorBoundary>
  );
}
