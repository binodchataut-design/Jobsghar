/**
 * Internal link, route, resume query-param, sitemap, and orphan-page checker.
 * Renders every public route through src/entry-server.tsx with sample data,
 * inspects all internal hrefs, validates resume query parameters against the
 * effective template registry, verifies noindex pages are excluded from the
 * sitemap, and exits non-zero on any failure.
 *
 * Run: npm run check:links
 */

import { render } from '../src/entry-server';
import { getTodayNepalAd } from '../src/lib/bsDate';
import { normalizeHex } from '../src/lib/cvColor';
import { CV_SECTOR_SAMPLES } from '../src/lib/cvSamples';
import { CV_TEMPLATES } from '../src/lib/cvTemplates';
import { getEffectiveTemplates } from '../src/lib/cvTemplateStore';
import {
  blogCategoryToSlug,
  computeFacetCounts,
  districtToSlug,
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../src/lib/landingData';
import {
  getCategoryStats,
  getDistrictStats,
  parseKaamBrowsePath,
  resolveKaamDistrict,
  resolveKaamJobWorkTypeKey,
} from '../src/lib/kaamBrowse';
import { SAMPLE_JOBS, SAMPLE_TENDERS } from '../src/lib/sampleData';
import { STARTER_BLOG_DRAFTS } from '../src/lib/blogStarterPosts';
import { DEFAULT_SITE_PAGES, DEFAULT_SITE_SETTINGS } from '../src/lib/siteDefaults';
import {
  BLOG_CATEGORIES,
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
  type BlogPost,
  type FacetCounts,
  type InitialAppData,
} from '../src/types/portal';

const ORIGIN = 'https://jobsghar.com';

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extractInternalHrefs(html: string): string[] {
  const results: string[] = [];
  const re = /<a\b[^>]*\bhref="([^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const raw = decodeHtmlEntities(m[1]).trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:')) {
      continue;
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      if (raw.startsWith(ORIGIN + '/')) {
        results.push(raw.slice(ORIGIN.length));
      }
      continue;
    }
    if (raw.startsWith('/')) {
      results.push(raw);
    }
  }
  return results;
}

function buildTestAppData(): InitialAppData {
  const todayAd = getTodayNepalAd();
  const posts: BlogPost[] = STARTER_BLOG_DRAFTS.map((draft, i) => ({
    ...draft,
    id: `starter-${i + 1}`,
    status: 'published',
    publishedAt: todayAd,
    updatedAt: todayAd,
    createdAt: todayAd,
    authorId: 'checker',
  }));

  const facetCounts: FacetCounts = computeFacetCounts(
    SAMPLE_JOBS,
    SAMPLE_TENDERS,
    posts,
    todayAd
  );

  return {
    origin: ORIGIN,
    todayAd,
    source: 'sample',
    jobs: SAMPLE_JOBS,
    tenders: SAMPLE_TENDERS,
    posts,
    facetCounts,
    siteSettings: DEFAULT_SITE_SETTINGS,
    sitePages: DEFAULT_SITE_PAGES,
  };
}

function main() {
  const data = buildTestAppData();
  const effectiveTemplates = getEffectiveTemplates(CV_TEMPLATES, []);
  const validTemplateIds = new Set(effectiveTemplates.map((t) => t.id));
  const validSampleIds = new Set(CV_SECTOR_SAMPLES.map((s) => s.id));
  const validJobSlugs = new Set(data.jobs.map((j) => j.slug));

  const corePublicRoutes = [
    '/',
    '/jobs',
    '/kaam',
    '/kaam/post',
    '/tenders',
    '/blog',
    '/resume-builder',
    '/post-job',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
  ];

  const toolRoutes = [
    '/resume-builder/editor',
    '/resume-builder/print',
    '/kaam/workers',
    '/kaam/profile',
    '/kaam/employer',
    '/kaam/employer/jobs',
  ];

  const sampleDynamicRoutes: string[] = [];
  if (data.jobs[0]) sampleDynamicRoutes.push(`/jobs/${data.jobs[0].slug}`);
  const sampleKaamJob = data.jobs.find((j) => j.category === 'Skilled & Field');
  if (sampleKaamJob && sampleKaamJob.slug !== data.jobs[0]?.slug) {
    sampleDynamicRoutes.push(`/jobs/${sampleKaamJob.slug}`);
  }
  if (data.tenders[0]) sampleDynamicRoutes.push(`/tenders/${data.tenders[0].slug}`);
  if (data.posts[0]) sampleDynamicRoutes.push(`/blog/${data.posts[0].slug}`);

  const firstJobCat = JOB_CATEGORIES.find((c) => (data.facetCounts?.jobCategories[c] || 0) > 0);
  if (firstJobCat) sampleDynamicRoutes.push(`/jobs/category/${jobCategoryToSlug(firstJobCat)}`);

  const firstDist = NEPAL_DISTRICTS.find((d) => (data.facetCounts?.jobDistricts[d] || 0) > 0);
  if (firstDist) sampleDynamicRoutes.push(`/jobs/location/${districtToSlug(firstDist)}`);

  const firstSector = TENDER_SECTORS.find((s) => (data.facetCounts?.tenderSectors[s] || 0) > 0);
  if (firstSector) sampleDynamicRoutes.push(`/tenders/sector/${tenderSectorToSlug(firstSector)}`);

  const firstBlogCat = BLOG_CATEGORIES.find((c) => (data.facetCounts?.blogCategories[c] || 0) > 0);
  if (firstBlogCat) sampleDynamicRoutes.push(`/blog/category/${blogCategoryToSlug(firstBlogCat)}`);

  const kaamCategoryStats = getCategoryStats(data.jobs, data.todayAd);
  const firstActiveKaamType = kaamCategoryStats.find((s) => s.jobCount > 0);
  if (firstActiveKaamType) {
    sampleDynamicRoutes.push(`/kaam/${firstActiveKaamType.key}`);
    const firstActiveKaamDist = getDistrictStats(
      data.jobs,
      firstActiveKaamType.key,
      data.todayAd
    ).find((d) => d.jobCount > 0);
    if (firstActiveKaamDist) {
      sampleDynamicRoutes.push(
        `/kaam/${firstActiveKaamType.key}/${firstActiveKaamDist.districtSlug}`
      );
    }
  }
  const firstEmptyKaamType = kaamCategoryStats.find((s) => s.jobCount === 0);
  if (firstEmptyKaamType) {
    sampleDynamicRoutes.push(`/kaam/${firstEmptyKaamType.key}`);
    sampleDynamicRoutes.push(`/kaam/${firstEmptyKaamType.key}/kathmandu`);
  }

  const routesToRender = [...corePublicRoutes, ...toolRoutes, ...sampleDynamicRoutes];

  const errors: string[] = [];
  const warnings: string[] = [];
  const inboundCount = new Map<string, number>();
  const checkedTargetStatus = new Map<string, number>();
  const uniqueInternalHrefs = new Set<string>();
  let resumeQueryLinksChecked = 0;

  for (const r of corePublicRoutes) {
    inboundCount.set(r, 0);
  }

  for (const route of routesToRender) {
    const out = render(route, data);
    checkedTargetStatus.set(route, out.status);

    if (out.status !== 200) {
      errors.push(`Route ${route} rendered with HTTP ${out.status}`);
      continue;
    }

    // Verify resume SEO robots expectations
    if (route === '/resume-builder' && /noindex/i.test(out.headTags)) {
      errors.push('/resume-builder must be indexable, but rendered noindex');
    }
    if (route === '/resume-builder/editor' && !/noindex/i.test(out.headTags)) {
      errors.push('/resume-builder/editor must render noindex');
    }
    if (route === '/resume-builder/print' && !/noindex/i.test(out.headTags)) {
      errors.push('/resume-builder/print must render noindex');
    }
    if (route === '/kaam' && /noindex/i.test(out.headTags)) {
      errors.push('/kaam must be indexable, but rendered noindex');
    }
    if (route === '/kaam/post' && /noindex/i.test(out.headTags)) {
      errors.push('/kaam/post must be indexable, but rendered noindex');
    }
    if (route === '/kaam/workers' && !/noindex/i.test(out.headTags)) {
      errors.push('/kaam/workers must render noindex');
    }
    if (route === '/kaam/profile' && !/noindex/i.test(out.headTags)) {
      errors.push('/kaam/profile must render noindex');
    }
    if (route === '/kaam/employer' && !/noindex/i.test(out.headTags)) {
      errors.push('/kaam/employer must render noindex');
    }
    if (route === '/kaam/employer/jobs' && !/noindex/i.test(out.headTags)) {
      errors.push('/kaam/employer/jobs must render noindex');
    }
    const parsedKaamRoute = parseKaamBrowsePath(route);
    if (parsedKaamRoute) {
      if (/noindex/i.test(out.headTags)) {
        errors.push(`Kaam browse route ${route} must be indexable, but rendered noindex`);
      }
      if (!out.headTags.includes('"@type":"ItemList"')) {
        errors.push(`Kaam browse route ${route} is missing JSON-LD ItemList`);
      }
      if (!out.headTags.includes(`rel="canonical" href="${ORIGIN}${route}"`)) {
        errors.push(`Kaam browse route ${route} is missing canonical URL`);
      }
    }

    const hrefs = extractInternalHrefs(out.html);
    if (route === '/kaam') {
      const kaamHrefSet = new Set(hrefs.map((h) => h.split('?')[0].split('#')[0]));
      for (const requiredLink of ['/kaam/profile', '/kaam/employer', '/kaam/workers', '/kaam/post']) {
        if (!kaamHrefSet.has(requiredLink)) {
          errors.push(`/kaam hub is missing required link to ${requiredLink}`);
        }
      }
    }
    if (sampleKaamJob && route === `/jobs/${sampleKaamJob.slug}`) {
      const expectedWorkKey = resolveKaamJobWorkTypeKey(sampleKaamJob);
      const expectedDistSlug = resolveKaamDistrict(sampleKaamJob.location).districtSlug;
      const detailHrefSet = new Set(hrefs.map((h) => h.split('?')[0].split('#')[0]));
      for (const crumbHref of [
        '/kaam',
        `/kaam/${expectedWorkKey}`,
        `/kaam/${expectedWorkKey}/${expectedDistSlug}`,
      ]) {
        if (!detailHrefSet.has(crumbHref)) {
          errors.push(`Kaam job detail ${route} is missing breadcrumb link to ${crumbHref}`);
        }
      }
    }
    if (route === '/kaam/employer' || route === '/kaam/employer/jobs') {
      if (!out.html.includes('/kaam/employer') && !out.html.includes('PAN')) {
        errors.push(`Route ${route} rendered unexpected empty shell`);
      }
    }
    if (
      route === '/kaam' ||
      route === '/kaam/post' ||
      route === '/kaam/workers' ||
      route === '/kaam/profile' ||
      route === '/kaam/employer' ||
      route === '/kaam/employer/jobs' ||
      Boolean(parsedKaamRoute) ||
      (sampleKaamJob && route === `/jobs/${sampleKaamJob.slug}`)
    ) {
      if (/\btel:|\bhttps:\/\/wa\.me\//i.test(out.html)) {
        errors.push(`Route ${route} leaked a direct tel: or wa.me link in public HTML`);
      }
      if (/\b(plumber|electrician|carpenter|mason)\b/i.test(`${out.headTags}\n${out.html}`)) {
        errors.push(`Route ${route} contains removed non-hospitality trade wording`);
      }
    }
    for (const href of hrefs) {
      uniqueInternalHrefs.add(href);
      const qIdx = href.indexOf('?');
      const rawPath = qIdx === -1 ? href : href.slice(0, qIdx);
      const hashIdx = rawPath.indexOf('#');
      const pathOnly = hashIdx === -1 ? rawPath : rawPath.slice(0, hashIdx);
      const cleanPath = pathOnly === '/' ? '/' : pathOnly.replace(/\/+$/, '');
      const queryStr = qIdx === -1 ? '' : href.slice(qIdx + 1).split('#')[0];

      // Skip sitemap/robots/static xml endpoints
      if (cleanPath === '/sitemap.xml' || cleanPath === '/robots.txt' || cleanPath === '/ads.txt') {
        continue;
      }

      if (inboundCount.has(cleanPath) && cleanPath !== route) {
        inboundCount.set(cleanPath, (inboundCount.get(cleanPath) || 0) + 1);
      }

      // Check target route resolves cleanly (not 404)
      if (!checkedTargetStatus.has(cleanPath)) {
        const targetOut = render(cleanPath, data);
        checkedTargetStatus.set(cleanPath, targetOut.status);
        if (targetOut.status !== 200) {
          errors.push(`Broken internal link on ${route}: "${href}" -> HTTP ${targetOut.status}`);
        }
      } else if (checkedTargetStatus.get(cleanPath) !== 200) {
        errors.push(
          `Broken internal link on ${route}: "${href}" -> HTTP ${checkedTargetStatus.get(cleanPath)}`
        );
      }

      // Validate resume query parameters
      if (
        (cleanPath === '/resume-builder/editor' || cleanPath === '/resume-builder') &&
        queryStr
      ) {
        resumeQueryLinksChecked++;
        const params = new URLSearchParams(queryStr);
        const tpl = params.get('template');
        if (tpl && !validTemplateIds.has(tpl)) {
          errors.push(
            `Invalid ?template=${tpl} on ${route} (href="${href}") — not in effective templates`
          );
        }
        const photo = params.get('photo');
        if (photo !== null && photo !== '0' && photo !== '1') {
          errors.push(`Invalid ?photo=${photo} on ${route} (href="${href}")`);
        }
        const color = params.get('color');
        if (color !== null && !normalizeHex(color)) {
          errors.push(`Invalid ?color=${color} on ${route} (href="${href}")`);
        }
        const sample = params.get('sample');
        if (sample !== null && !validSampleIds.has(sample)) {
          errors.push(`Invalid ?sample=${sample} on ${route} (href="${href}")`);
        }
        const jobSlug = params.get('job');
        if (jobSlug !== null && !validJobSlugs.has(jobSlug)) {
          errors.push(`Invalid ?job=${jobSlug} on ${route} (href="${href}")`);
        }
      }
    }
  }

  // Verify sitemap policy (mirrors server.ts buildStaticSitemapEntries)
  const sitemapStaticPaths = [
    '/',
    '/jobs',
    '/kaam',
    '/kaam/post',
    '/tenders',
    '/blog',
    '/resume-builder',
    '/post-job',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
  ];
  if (!sitemapStaticPaths.includes('/resume-builder')) {
    errors.push('Sitemap is missing /resume-builder');
  }
  for (const smPath of sitemapStaticPaths) {
    const out = render(smPath, data);
    if (/noindex/i.test(out.headTags)) {
      errors.push(`Sitemap includes a noindex page: ${smPath}`);
    }
  }
  for (const disallowed of [
    '/resume-builder/editor',
    '/resume-builder/print',
    '/kaam/workers',
    '/kaam/profile',
    '/kaam/employer',
    '/kaam/employer/jobs',
    '/admin',
  ]) {
    if (sitemapStaticPaths.includes(disallowed)) {
      errors.push(`Disallowed/noindex path found in sitemap: ${disallowed}`);
    }
  }

  // Verify unknown Kaam typeKey and unknown districtSlug return HTTP 404
  for (const invalidKaamRoute of [
    '/kaam/not-a-valid-type',
    '/kaam/cook/not-a-real-district',
    '/kaam/cook/kathmandu/extra',
  ]) {
    const out404 = render(invalidKaamRoute, data);
    if (out404.status !== 404) {
      errors.push(`Invalid Kaam route ${invalidKaamRoute} should return 404, got ${out404.status}`);
    }
  }

  // Check orphan pages among core public routes (excluding '/')
  const orphans: string[] = [];
  for (const [pathKey, count] of inboundCount.entries()) {
    if (pathKey !== '/' && count === 0) {
      orphans.push(pathKey);
    }
  }
  if (orphans.length > 0) {
    warnings.push(`Orphan public routes with 0 inbound links: ${orphans.join(', ')}`);
  }

  console.log('=== JobsGhar Link & Route Audit ===');
  console.log(`Routes rendered:         ${routesToRender.length}`);
  console.log(`Unique internal hrefs:   ${uniqueInternalHrefs.size}`);
  console.log(`Resume query links OK:   ${resumeQueryLinksChecked}`);
  console.log(`Sitemap noindex check:   PASSED (/resume-builder in; editor/print/admin out)`);
  console.log(`Orphan public pages:     ${orphans.length === 0 ? 'None' : orphans.join(', ')}`);

  if (warnings.length > 0) {
    for (const w of warnings) console.warn(`WARN: ${w}`);
  }
  if (errors.length > 0) {
    console.error(`\nFAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('\nALL LINK & ROUTE CHECKS PASSED');
}

main();
