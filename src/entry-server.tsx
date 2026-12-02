import { renderToString } from 'react-dom/server';
import App from './App';
import type { InitialAppData } from './types/portal';
import { resolvePageMeta } from './lib/seo';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function render(url: string, data: InitialAppData): { html: string; headTags: string; status: number } {
  const pathname = url.split('?')[0] || '/';
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  const meta = resolvePageMeta({
    pathname: cleanPath,
    origin: data.origin,
    jobs: data.jobs,
    tenders: data.tenders,
    todayAd: data.todayAd,
  });

  const html = renderToString(<App initialData={data} initialUrl={url} />);

  const jsonLdScript = meta.jsonLd
    ? `<script type="application/ld+json" data-jobsghar-ld="true">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>`
    : '';

  const headTags = [
    `<title>${escapeHtmlAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`,
    `<meta property="og:site_name" content="JobsGhar" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    jsonLdScript,
  ]
    .filter(Boolean)
    .join('\n    ');

  const isMissingJob =
    cleanPath.startsWith('/jobs/') &&
    !data.jobs.some((j) => j.slug === decodeURIComponent(cleanPath.slice('/jobs/'.length)));
  const isMissingTender =
    cleanPath.startsWith('/tenders/') &&
    !data.tenders.some((t) => t.slug === decodeURIComponent(cleanPath.slice('/tenders/'.length)));

  const knownStatic = [
    '/',
    '/jobs',
    '/tenders',
    '/resume-builder',
    '/resume-builder/print',
    '/post-job',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/admin',
  ];
  const isKnown =
    knownStatic.includes(cleanPath) ||
    (cleanPath.startsWith('/jobs/') && !isMissingJob) ||
    (cleanPath.startsWith('/tenders/') && !isMissingTender);

  return {
    html,
    headTags,
    status: isKnown ? 200 : 404,
  };
}
