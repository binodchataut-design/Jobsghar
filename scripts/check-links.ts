/**
 * Navbar & Footer internal link checker.
 * Collects every internal link rendered by Navbar (desktop + mobile config) and Footer,
 * verifies each resolves to a real route in the client route registry and server SSR
 * (src/entry-server.tsx + server.ts), prints a link -> status table, and exits non-zero
 * if any link is broken.
 *
 * Run: npx tsx scripts/check-links.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { render } from '../src/entry-server';
import { getTodayNepalAd } from '../src/lib/bsDate';
import { getPrimaryNavItems } from '../src/lib/navConfig';
import { resolveSplitKeyForPath } from '../src/lib/routeRegistry';
import { SAMPLE_JOBS, SAMPLE_TENDERS } from '../src/lib/sampleData';
import { STARTER_BLOG_DRAFTS } from '../src/lib/blogStarterPosts';
import { DEFAULT_SITE_PAGES, DEFAULT_SITE_SETTINGS } from '../src/lib/siteDefaults';
import {
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
  type BlogPost,
  type FacetCounts,
  type InitialAppData,
} from '../src/types/portal';

const ORIGIN = 'https://jobsghar.com';

function buildFixtureData(): InitialAppData {
  const todayAd = getTodayNepalAd();
  const posts: BlogPost[] = STARTER_BLOG_DRAFTS.map((draft, idx) => ({
    id: `starter-${idx + 1}`,
    ...draft,
    publishedAt: todayAd,
    status: 'published',
  }));
  const facetCounts: FacetCounts = {
    jobCategories: Object.fromEntries(JOB_CATEGORIES.map((c) => [c, 1])),
    jobDistricts: Object.fromEntries(NEPAL_DISTRICTS.slice(0, 12).map((d) => [d, 1])),
    tenderSectors: Object.fromEntries(TENDER_SECTORS.map((s) => [s, 1])),
    blogCategories: {},
    totalOpenJobs: SAMPLE_JOBS.length,
    totalOpenTenders: SAMPLE_TENDERS.length,
    totalPublishedPosts: posts.length,
  };
  return {
    jobs: SAMPLE_JOBS,
    tenders: SAMPLE_TENDERS,
    posts,
    siteSettings: DEFAULT_SITE_SETTINGS,
    sitePages: DEFAULT_SITE_PAGES,
    facetCounts,
    todayAd,
    origin: ORIGIN,
    source: 'sample',
  };
}

function extractHrefs(htmlChunk: string): string[] {
  const found: string[] = [];
  const re = /<a\b[^>]*\bhref="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(htmlChunk)) !== null) {
    const href = m[1].trim();
    if (href.startsWith('/') && !href.startsWith('//')) {
      found.push(href.split('#')[0].split('?')[0] || '/');
    }
  }
  return Array.from(new Set(found));
}

function resolveClientRoute(routePath: string): { ok: boolean; target: string } {
  const clean = routePath === '/' ? '/' : routePath.replace(/\/+$/, '');
  const splitKey = resolveSplitKeyForPath(clean);
  if (splitKey) return { ok: true, target: `SplitChunk:${splitKey}` };

  // Eagerly loaded client routes in src/App.tsx
  if (clean === '/') return { ok: true, target: 'Eager:HomePage' };
  if (clean === '/jobs') return { ok: true, target: 'Eager:JobsPage' };
  if (clean.startsWith('/jobs/category/')) return { ok: true, target: 'Eager:JobsLandingPage(category)' };
  if (clean.startsWith('/jobs/location/')) return { ok: true, target: 'Eager:JobsLandingPage(location)' };
  if (clean.startsWith('/jobs/')) return { ok: true, target: 'Eager:JobDetailPage' };
  if (clean === '/tenders') return { ok: true, target: 'Eager:TendersPage' };
  if (clean.startsWith('/tenders/sector/')) return { ok: true, target: 'Eager:TendersSectorPage' };
  if (clean.startsWith('/tenders/')) return { ok: true, target: 'Eager:TenderDetailPage' };

  return { ok: false, target: 'UNMAPPED' };
}

async function main() {
  const data = buildFixtureData();
  const homeRendered = render('/', data);

  // Extract header & footer HTML from the SSR output
  const headerMatch = /<header\b[\s\S]*?<\/header>/i.exec(homeRendered.html);
  const footerMatch = /<footer\b[^>]*id="site-footer"[\s\S]*?<\/footer>/i.exec(homeRendered.html);

  const navConfigLinks = [
    ...getPrimaryNavItems(true).map((i) => i.to),
    '/post-job',
  ];
  const headerLinks = Array.from(
    new Set([...navConfigLinks, ...(headerMatch ? extractHrefs(headerMatch[0]) : [])])
  );
  const footerLinks = footerMatch ? extractHrefs(footerMatch[0]) : [];

  // Verify server.ts has wildcard SSR handler for all public SPA routes
  const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  const serverHasCatchAllSsr =
    /app\.get\(\s*['"]\*['"]/.test(serverSource) || /app\.use\(\s*['"]\*['"]/.test(serverSource);

  const allEntries: Array<{ source: string; link: string }> = [];
  const seen = new Map<string, string[]>();

  for (const link of headerLinks) {
    seen.set(link, [...(seen.get(link) || []), 'Navbar']);
  }
  for (const link of footerLinks) {
    seen.set(link, [...(seen.get(link) || []), 'Footer']);
  }
  for (const [link, sources] of seen.entries()) {
    allEntries.push({ source: sources.join(' + '), link });
  }

  let failures = 0;
  console.log('\nJobsGhar Navbar & Footer Link Verification\n');
  console.log('| Source | Link | Client Route | Server SSR | Status |');
  console.log('|---|---|---|---|---|');

  for (const entry of allEntries) {
    const client = resolveClientRoute(entry.link);
    const ssr = render(entry.link, data);
    const isNotFoundHtml = /<h1[^>]*>Page Not Found<\/h1>/i.test(ssr.html);
    const ssrOk = serverHasCatchAllSsr && ssr.status === 200 && !isNotFoundHtml;
    const ok = client.ok && ssrOk;
    if (!ok) failures += 1;

    console.log(
      `| ${entry.source} | \`${entry.link}\` | ${client.target} | HTTP ${ssr.status} | ${ok ? 'OK' : 'FAIL'} |`
    );
  }

  console.log(`\nChecked ${allEntries.length} unique Navbar & Footer links. Failures: ${failures}\n`);
  if (failures > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
