import { renderToString } from 'react-dom/server';
import App from './App';
import type { InitialAppData } from './types/portal';
import { resolvePageMeta } from './lib/seo';
import {
  slugToBlogCategory,
  slugToDistrict,
  slugToJobCategory,
  slugToTenderSector,
} from './lib/landingData';
import { registerSsrRoutes, registerSsrSeoResolver } from './lib/routeRegistry';
import { JobsPage } from './pages/JobsPage';
import { JobsLandingPage } from './pages/JobsLandingPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { TendersPage } from './pages/TendersPage';
import { TendersSectorPage } from './pages/TendersSectorPage';
import { TenderDetailPage } from './pages/TenderDetailPage';
import { AdminQuickEdit } from './components/AdminQuickEdit';
import { BlogListPage } from './pages/BlogListPage';
import { BlogDetailPage } from './pages/BlogDetailPage';
import { ResumeBuilderPage } from './pages/ResumeBuilderPage';
import { ResumeEditorPage } from './pages/ResumeEditorPage';
import { ResumePrintPage } from './pages/ResumePrintPage';
import { PostJobPage } from './pages/PostJobPage';
import { PostFieldJobPage } from './pages/PostFieldJobPage';
import { KaamPage } from './pages/KaamPage';
import { KaamCategoryPage } from './pages/KaamCategoryPage';
import { KaamDistrictPage } from './pages/KaamDistrictPage';
import { KaamWorkersPage } from './pages/KaamWorkersPage';
import { KaamProfilePage } from './pages/KaamProfilePage';
import { KaamEmployerPage } from './pages/KaamEmployerPage';
import { KaamEmployerJobsPage } from './pages/KaamEmployerJobsPage';
import { KaamAuthPage } from './pages/KaamAuthPage';
import { parseKaamBrowsePath } from './lib/kaamBrowse';
import { AdminPage } from './pages/AdminPage';
import { AdminReviewQueuePage } from './pages/AdminReviewQueuePage';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/StaticPages';
import { SafetyPage } from './pages/SafetyPage';

registerSsrSeoResolver(resolvePageMeta);
registerSsrRoutes({
  JobsPage,
  JobsLandingPage,
  JobDetailPage,
  TendersPage,
  TendersSectorPage,
  TenderDetailPage,
  AdminPage,
  AdminReviewQueuePage,
  ResumeBuilderPage,
  ResumeEditorPage,
  ResumePrintPage,
  BlogListPage,
  BlogDetailPage,
  PostJobPage,
  PostFieldJobPage,
  KaamPage,
  KaamCategoryPage,
  KaamDistrictPage,
  KaamWorkersPage,
  KaamProfilePage,
  KaamEmployerPage,
  KaamEmployerJobsPage,
  KaamAuthPage,
  AdminQuickEdit,
  AboutPage,
  ContactPage,
  PrivacyPage,
  TermsPage,
  SafetyPage,
});

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function render(
  url: string,
  data: InitialAppData
): { html: string; headTags: string; status: number } {
  const qIdx = url.indexOf('?');
  const pathname = qIdx === -1 ? url || '/' : url.slice(0, qIdx) || '/';
  const search = qIdx === -1 ? '' : url.slice(qIdx);
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  const meta = resolvePageMeta({
    pathname: cleanPath,
    search,
    origin: data.origin,
    jobs: data.jobs,
    tenders: data.tenders,
    posts: data.posts,
    todayAd: data.todayAd,
    facetCounts: data.facetCounts,
    pagination: data.pagination,
    siteSettings: data.siteSettings,
    sitePages: data.sitePages,
  });

  const html = renderToString(<App initialData={data} initialUrl={url} />);

  const jsonLdItems = meta.jsonLd
    ? Array.isArray(meta.jsonLd)
      ? meta.jsonLd
      : [meta.jsonLd]
    : [];
  const jsonLdScript = jsonLdItems
    .map(
      (item) =>
        `<script type="application/ld+json" data-jobsghar-ld="true">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n    ');

  const siteName = data.siteSettings?.siteName || 'JobsGhar';
  const headTags = [
    `<title>${escapeHtmlAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
    meta.googleSiteVerification
      ? `<meta name="google-site-verification" content="${escapeHtmlAttr(meta.googleSiteVerification)}" />`
      : '',
    meta.bingSiteVerification
      ? `<meta name="msvalidate.01" content="${escapeHtmlAttr(meta.bingSiteVerification)}" />`
      : '',
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    meta.prevUrl ? `<link rel="prev" href="${escapeHtmlAttr(meta.prevUrl)}" />` : '',
    meta.nextUrl ? `<link rel="next" href="${escapeHtmlAttr(meta.nextUrl)}" />` : '',
    `<meta property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(siteName)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    meta.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(meta.ogImage)}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    meta.ogImage ? `<meta name="twitter:image" content="${escapeHtmlAttr(meta.ogImage)}" />` : '',
    jsonLdScript,
  ]
    .filter(Boolean)
    .join('\n    ');

  const knownStatic = new Set([
    '/',
    '/jobs',
    '/tenders',
    '/blog',
    '/resume-builder',
    '/resume-builder/editor',
    '/resume-builder/print',
    '/post-job',
    '/kaam',
    '/kaam/post',
    '/kaam/workers',
    '/kaam/profile',
    '/kaam/employer',
    '/kaam/employer/jobs',
    '/kaam/auth',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/admin',
    '/admin/review-queue',
  ]);

  let isKnown = knownStatic.has(cleanPath);

  if (!isKnown && cleanPath.startsWith('/jobs/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/category/'.length));
    isKnown = !slug.includes('/') && Boolean(slugToJobCategory(slug));
  } else if (!isKnown && cleanPath.startsWith('/jobs/location/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/location/'.length));
    isKnown = !slug.includes('/') && Boolean(slugToDistrict(slug));
  } else if (!isKnown && cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    isKnown = !slug.includes('/') && data.jobs.some((j) => j.slug === slug);
  } else if (!isKnown && cleanPath.startsWith('/tenders/sector/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/sector/'.length));
    isKnown = !slug.includes('/') && Boolean(slugToTenderSector(slug));
  } else if (!isKnown && cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    isKnown = !slug.includes('/') && data.tenders.some((t) => t.slug === slug);
  } else if (!isKnown && cleanPath.startsWith('/blog/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/category/'.length));
    isKnown = !slug.includes('/') && Boolean(slugToBlogCategory(slug));
  } else if (!isKnown && cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    isKnown =
      !slug.includes('/') &&
      data.posts.some((p) => p.slug === slug && p.status === 'published');
  } else if (!isKnown && parseKaamBrowsePath(cleanPath)) {
    isKnown = true;
  }

  return {
    html,
    headTags,
    status: isKnown ? 200 : 404,
  };
}
