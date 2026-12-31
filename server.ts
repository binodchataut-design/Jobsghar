import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath, pathToFileURL } from 'url';
import express from 'express';
import {
  getPublishedPortalDataSSR,
  getLogoByIdSSR,
  getImageByIdSSR,
  fetchSiteSettingsSSR,
} from './src/lib/firestoreRest.ts';
import { CONSULTANCY_PATH, SHOW_BUSINESS } from './src/lib/features.ts';
import {
  getTodayNepalAd,
  isJobExpired,
  isTenderClosed,
  isTenderClosingSoon,
} from './src/lib/bsDate.ts';
import {
  blogCategoryToSlug,
  computeFacetCounts,
  districtToSlug,
  jobCategoryToSlug,
  slugToBlogCategory,
  slugToDistrict,
  slugToJobCategory,
  slugToTenderSector,
  tenderSectorToSlug,
} from './src/lib/landingData.ts';
import { compareSkilledFieldJobs, isSkilledFieldJob } from './src/lib/skilledField.ts';
import {
  getCategoryStats,
  getDistrictStats,
  getJobsFor,
  parseKaamBrowsePath,
  resolveKaamDistrict,
} from './src/lib/kaamBrowse.ts';
import { isKaamWorkTypeKey } from './src/lib/kaamWorkTypes.ts';
import type {
  BlogPost,
  InitialAppData,
  Job,
  PaginationMeta,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  Tender,
} from './src/types/portal.ts';
import {
  BLOG_CATEGORIES,
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
} from './src/types/portal.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const distClientDir = path.resolve(__dirname, 'dist/client');
const distServerEntry = path.resolve(__dirname, 'dist/server/entry-server.js');
const isProd =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(path.join(distClientDir, 'index.html')));

function resolveOrigin(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'jobsghar.com';
  return `${proto}://${host}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildCspReportOnlyPolicy(): string {
  const scriptSrc = [
    "'self'",
    ...(!isProd ? ["'unsafe-inline'"] : []),
    'https://pagead2.googlesyndication.com',
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com',
    'https://*.googlesyndication.com',
    'https://*.adtrafficquality.google',
    'https://adservice.google.com',
    'https://www.googletagmanager.com',
    'https://*.google-analytics.com',
    'https://www.google.com',
    'https://www.gstatic.com',
    'https://apis.google.com',
  ].join(' ');

  const connectSrc = [
    "'self'",
    ...(!isProd ? ['ws:', 'wss:'] : []),
    'https://firestore.googleapis.com',
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
    'https://www.googleapis.com',
    'https://*.firebaseio.com',
    'wss://*.firebaseio.com',
    'https://www.google-analytics.com',
    'https://*.google-analytics.com',
    'https://*.analytics.google.com',
    'https://www.googletagmanager.com',
    'https://pagead2.googlesyndication.com',
    'https://googleads.g.doubleclick.net',
    'https://*.adtrafficquality.google',
    'https://csi.gstatic.com',
  ].join(' ');

  const frameSrc = [
    "'self'",
    'https://*.firebaseapp.com',
    'https://accounts.google.com',
    'https://googleads.g.doubleclick.net',
    'https://tpc.googlesyndication.com',
    'https://*.googlesyndication.com',
    'https://*.adtrafficquality.google',
    'https://www.google.com',
  ].join(' ');

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    "worker-src 'self' blob:",
    `connect-src ${connectSrc}`,
    `frame-src ${frameSrc}`,
    'report-uri /api/csp-report',
  ].join('; ');
}

const CSP_REPORT_ONLY_POLICY = buildCspReportOnlyPolicy();

function securityHeadersMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  res.setHeader('Content-Security-Policy-Report-Only', CSP_REPORT_ONLY_POLICY);

  const reqPath = req.path.toLowerCase();
  if (reqPath === '/admin' || reqPath.startsWith('/admin/')) {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  }
  next();
}

interface CspViolationEntry {
  directive: string;
  blockedUri: string;
  documentPath: string;
  count: number;
  lastSeenAt: string;
}

const cspViolationBuffer = new Map<string, CspViolationEntry>();

function sanitizeCspUri(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const trimmed = raw.trim().slice(0, 300);
  if (/^(inline|eval|self|data|blob|about|wasm-eval|unsafe-inline)$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  try {
    const u = new URL(trimmed);
    return `${u.origin}${u.pathname}`;
  } catch {
    return trimmed.split('?')[0].slice(0, 160);
  }
}

function compressionMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.method === 'HEAD') return next();

  const ae = String(req.headers['accept-encoding'] || '');
  const encoding: 'br' | 'gzip' | null = /\bbr\b/i.test(ae)
    ? 'br'
    : /\bgzip\b/i.test(ae)
      ? 'gzip'
      : null;

  if (!encoding) return next();

  res.vary('Accept-Encoding');

  const origWrite = res.write.bind(res) as (...args: unknown[]) => boolean;
  const origEnd = res.end.bind(res) as (...args: unknown[]) => express.Response;
  const origWriteHead = res.writeHead.bind(res) as (...args: unknown[]) => express.Response;

  let decided = false;
  let buffering = false;
  const chunks: Buffer[] = [];

  const isCompressibleContentType = () => {
    if (res.statusCode === 204 || res.statusCode === 304) return false;
    if (res.getHeader('content-encoding')) return false;
    const ct = String(res.getHeader('content-type') || '');
    return /^(text\/|application\/(javascript|x-javascript|json|xml|rss\+xml)|image\/svg\+xml)/i.test(
      ct
    );
  };

  res.writeHead = function (
    statusCode: number,
    ...rest: unknown[]
  ): express.Response {
    decided = true;
    buffering = false;
    return origWriteHead(statusCode, ...rest);
  } as express.Response['writeHead'];

  res.write = function (
    chunk: unknown,
    encodingOrCb?: BufferEncoding | ((error?: Error | null) => void),
    cb?: (error?: Error | null) => void
  ): boolean {
    if (!decided) {
      decided = true;
      buffering = isCompressibleContentType();
    }
    if (!buffering) {
      return origWrite(chunk, encodingOrCb, cb);
    }

    if (chunk != null) {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(
            String(chunk),
            typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8'
          );
      chunks.push(buf);
    }

    if (typeof encodingOrCb === 'function') encodingOrCb(null);
    else if (typeof cb === 'function') cb(null);
    return true;
  } as express.Response['write'];

  res.end = function (
    chunk?: unknown,
    encodingOrCb?: BufferEncoding | (() => void),
    cb?: () => void
  ): express.Response {
    const doneCb =
      typeof chunk === 'function'
        ? (chunk as () => void)
        : typeof encodingOrCb === 'function'
          ? (encodingOrCb as () => void)
          : cb;

    if (chunk != null && typeof chunk !== 'function') {
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(
            String(chunk),
            typeof encodingOrCb === 'string' ? encodingOrCb : 'utf8'
          );
      chunks.push(buf);
    }

    if (!decided) {
      decided = true;
      buffering = isCompressibleContentType();
    }

    if (!buffering) {
      return origEnd(chunk, encodingOrCb, cb);
    }

    const raw = Buffer.concat(chunks);
    if (raw.length < 512) {
      return origEnd(raw, doneCb);
    }

    const finishCompressed = (err: Error | null, compressed: Buffer) => {
      if (err || !compressed) {
        origEnd(raw, doneCb);
        return;
      }
      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);
      res.setHeader('Content-Length', String(compressed.length));
      origEnd(compressed, doneCb);
    };

    if (encoding === 'br') {
      zlib.brotliCompress(
        raw,
        { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } },
        finishCompressed
      );
    } else {
      zlib.gzip(raw, finishCompressed);
    }

    return res;
  } as express.Response['end'];

  next();
}

function canonicalRedirectMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  const origUrl = req.originalUrl || '/';
  const qIdx = origUrl.indexOf('?');
  const rawPath = qIdx === -1 ? origUrl : origUrl.slice(0, qIdx);
  const rawQuery = qIdx === -1 ? '' : origUrl.slice(qIdx);

  if (
    rawPath.startsWith('/api/') ||
    rawPath.startsWith('/assets/') ||
    rawPath.startsWith('/src/') ||
    rawPath.startsWith('/@') ||
    rawPath.startsWith('/node_modules/') ||
    rawPath.startsWith('/logo/') ||
    rawPath.startsWith('/img/') ||
    rawPath === '/robots.txt' ||
    rawPath === '/ads.txt' ||
    rawPath.startsWith('/sitemap')
  ) {
    return next();
  }

  let nextPath = rawPath;
  let pathChanged = false;

  if (nextPath.length > 1 && nextPath.endsWith('/')) {
    nextPath = nextPath.replace(/\/+$/, '') || '/';
    pathChanged = true;
  }

  const lowerPath = nextPath.toLowerCase();
  if (lowerPath !== nextPath) {
    nextPath = lowerPath;
    pathChanged = true;
  }

  let hostRedirectBase: string | null = null;
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    try {
      const appUrl = new URL(process.env.APP_URL);
      const targetHostname = appUrl.hostname.toLowerCase();
      const incomingHostHeader = String(
        req.headers['x-forwarded-host'] || req.get('host') || ''
      )
        .split(',')[0]
        .trim();
      const incomingHostname = incomingHostHeader.split(':')[0].toLowerCase();

      if (
        incomingHostname &&
        incomingHostname !== targetHostname &&
        (incomingHostname === `www.${targetHostname}` ||
          `www.${incomingHostname}` === targetHostname)
      ) {
        hostRedirectBase = `${appUrl.protocol}//${appUrl.host}`;
      }
    } catch {
      // Ignore malformed APP_URL
    }
  }

  if (hostRedirectBase) {
    return res.redirect(301, `${hostRedirectBase}${nextPath}${rawQuery}`);
  }
  // Business section is merged into Jobs > Consultancy Services
  if (!SHOW_BUSINESS && (nextPath === '/tenders' || nextPath.startsWith('/tenders/'))) {
    return res.redirect(301, CONSULTANCY_PATH);
  }
  if (nextPath === '/jobs/category/skilled-field') {
    return res.redirect(301, `/kaam${rawQuery}`);
  }
  if (nextPath === '/post-job/field') {
    return res.redirect(301, `/kaam/post${rawQuery}`);
  }
  if (nextPath === '/jobs' && rawQuery) {
    const qs = new URLSearchParams(rawQuery);
    if (qs.get('category') === 'Skilled & Field') {
      return res.redirect(301, '/kaam');
    }
  }
  if (nextPath === '/kaam' && rawQuery) {
    const qs = new URLSearchParams(rawQuery);
    const roleParam = (qs.get('role') || '').trim();
    if (roleParam && isKaamWorkTypeKey(roleParam)) {
      const locParam = (qs.get('location') || '').trim();
      const resolvedDist = locParam ? resolveKaamDistrict(locParam) : null;
      const target =
        resolvedDist && !resolvedDist.isOther
          ? `/kaam/${roleParam}/${resolvedDist.districtSlug}`
          : `/kaam/${roleParam}`;
      return res.redirect(301, target);
    }
  }
  if (pathChanged) {
    return res.redirect(301, `${nextPath}${rawQuery}`);
  }

  next();
}

function paginateSlice<T>(items: T[], rawPage: number, pageSize: number): {
  sliced: T[];
  pagination: PaginationMeta;
} {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, rawPage), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    sliced: items.slice(start, start + pageSize),
    pagination: {
      page: safePage,
      pageSize,
      totalItems,
      totalPages,
    },
  };
}

function buildScopedInitialData(params: {
  url: string;
  origin: string;
  todayAd: string;
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  siteSettings?: SiteSettings;
  sitePages?: Partial<Record<SitePageSlug, SitePageContent>>;
  source: 'firestore' | 'sample';
}): InitialAppData {
  const { url, origin, todayAd, jobs, tenders, posts, siteSettings, sitePages, source } = params;
  const qIdx = url.indexOf('?');
  const rawPathname = qIdx === -1 ? url || '/' : url.slice(0, qIdx) || '/';
  const rawSearch = qIdx === -1 ? '' : url.slice(qIdx);
  const cleanPath = rawPathname === '/' ? '/' : rawPathname.replace(/\/+$/, '');
  const searchParams = new URLSearchParams(rawSearch);
  const rawPageNum = Number(searchParams.get('page') || '1');
  const pageNum = Number.isFinite(rawPageNum) && rawPageNum >= 1 ? Math.floor(rawPageNum) : 1;

  const facetCounts = computeFacetCounts(jobs, tenders, posts, todayAd);

  if (cleanPath === '/resume-builder/print' || cleanPath === '/resume-builder/editor') {
    return {
      jobs: [],
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      scope: 'minimal',
    };
  }

  if (cleanPath === '/') {
    const sortedOfficeHome = [...jobs]
      .filter((j) => !isSkilledFieldJob(j))
      .sort((a, b) => {
        const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
        const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.publishedAt.localeCompare(a.publishedAt);
      })
      .slice(0, 12);

    const openFieldHome = [...jobs]
      .filter((j) => j.status === 'published' && !isJobExpired(j.deadline, todayAd) && isSkilledFieldJob(j))
      .sort(compareSkilledFieldJobs);

    const homeJobs = [...sortedOfficeHome, ...openFieldHome];

    const homeTenders = [...tenders]
      .sort((a, b) => {
        const aClosed = isTenderClosed(a.closingDate, todayAd) ? 1 : 0;
        const bClosed = isTenderClosed(b.closingDate, todayAd) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return a.closingDate.localeCompare(b.closingDate);
      })
      .slice(0, 8);

    const homePosts = [...posts]
      .filter((p) => p.status === 'published')
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, 3);

    return {
      jobs: homeJobs,
      tenders: homeTenders,
      posts: homePosts,
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      scope: 'home',
    };
  }

  if (cleanPath === '/jobs') {
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const cat = searchParams.get('category') || '';
    const loc = searchParams.get('location') || '';
    const typ = searchParams.get('type') || '';
    const lvl = searchParams.get('level') || '';
    const hasFilter = Boolean(q || cat || loc || typ || lvl);

    const sortedJobs = jobs
      .filter((job) => {
        if (isSkilledFieldJob(job)) return false;
        if (!hasFilter) return true;
        if (q) {
          const hay = `${job.title} ${job.company} ${job.category} ${job.location} ${job.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (cat && job.category !== cat) return false;
        if (loc && job.location.toLowerCase() !== loc.toLowerCase()) return false;
        if (typ && job.jobType !== typ) return false;
        if (lvl && job.experienceLevel !== lvl) return false;
        return true;
      })
      .sort((a, b) => {
        const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
        const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        return b.publishedAt.localeCompare(a.publishedAt);
      });

    const { sliced, pagination } = paginateSlice(sortedJobs, pageNum, 20);
    return {
      jobs: hasFilter ? sortedJobs.slice(0, 40) : sliced,
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination: hasFilter ? undefined : pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/jobs/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/category/'.length));
    const category = !slug.includes('/') ? slugToJobCategory(slug) : null;
    const matching = category
      ? jobs
          .filter(
            (j) =>
              j.status === 'published' &&
              !isJobExpired(j.deadline, todayAd) &&
              j.category === category
          )
          .sort((a, b) => {
            if (a.featured !== b.featured) return a.featured ? -1 : 1;
            return b.publishedAt.localeCompare(a.publishedAt);
          })
      : [];
    const { sliced, pagination } = paginateSlice(matching, pageNum, 20);
    return {
      jobs: sliced,
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/jobs/location/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/location/'.length));
    const district = !slug.includes('/') ? slugToDistrict(slug) : null;
    const matching = district
      ? jobs
          .filter(
            (j) =>
              j.status === 'published' &&
              !isJobExpired(j.deadline, todayAd) &&
              j.location.toLowerCase() === district.toLowerCase()
          )
          .sort((a, b) => {
            if (a.featured !== b.featured) return a.featured ? -1 : 1;
            return b.publishedAt.localeCompare(a.publishedAt);
          })
      : [];
    const { sliced, pagination } = paginateSlice(matching, pageNum, 20);
    return {
      jobs: sliced,
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination,
      scope: 'list',
    };
  }

  if (cleanPath === '/kaam') {
    const fieldJobs = jobs
      .filter(
        (j) =>
          j.status === 'published' &&
          !isJobExpired(j.deadline, todayAd) &&
          isSkilledFieldJob(j)
      )
      .sort(compareSkilledFieldJobs);

    return {
      jobs: fieldJobs,
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/kaam/')) {
    const kaamBrowse = parseKaamBrowsePath(cleanPath);
    if (kaamBrowse?.kind === 'category') {
      const typeJobs = getJobsFor(jobs, kaamBrowse.typeKey, undefined, todayAd);
      return {
        jobs: typeJobs,
        tenders: [],
        posts: [],
        todayAd,
        origin,
        source,
        facetCounts,
        siteSettings,
        scope: 'list',
      };
    }
    if (kaamBrowse?.kind === 'district') {
      const typeJobs = getJobsFor(jobs, kaamBrowse.typeKey, undefined, todayAd);
      const matching = getJobsFor(
        typeJobs,
        kaamBrowse.typeKey,
        kaamBrowse.districtSlug,
        todayAd
      );
      const { pagination } = paginateSlice(matching, pageNum, 20);
      return {
        jobs: typeJobs,
        tenders: [],
        posts: [],
        todayAd,
        origin,
        source,
        facetCounts,
        siteSettings,
        pagination,
        scope: 'list',
      };
    }
  }

  if (cleanPath.startsWith('/jobs/')) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    const job = !slug.includes('/') ? jobs.find((j) => j.slug === slug) : undefined;
    let related: Job[] = [];
    if (job) {
      const currentIsField = isSkilledFieldJob(job);
      const openPool = jobs
        .filter(
          (j) =>
            j.slug !== job.slug &&
            j.status === 'published' &&
            !isJobExpired(j.deadline, todayAd) &&
            isSkilledFieldJob(j) === currentIsField
        )
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

      const sameCategory = openPool.filter((j) => j.category === job.category).slice(0, 3);
      const isNationwide =
        !job.location?.trim() || job.location.trim().toLowerCase() === 'nepal';
      const catSlugs = new Set(sameCategory.map((j) => j.slug));
      const sameDistrict = isNationwide
        ? []
        : openPool
            .filter(
              (j) =>
                !catSlugs.has(j.slug) &&
                j.location.trim().toLowerCase() === job.location.trim().toLowerCase()
            )
            .slice(0, 3);
      const pickedSlugs = new Set([...sameCategory, ...sameDistrict].map((j) => j.slug));
      const latestFallback = openPool.filter((j) => !pickedSlugs.has(j.slug)).slice(0, 4);
      related = [...sameCategory, ...sameDistrict, ...latestFallback];
    }
    return {
      jobs: job ? [job, ...related] : [],
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      scope: 'detail',
    };
  }

  if (cleanPath === '/tenders') {
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const sectorFilter = searchParams.get('sector') || '';
    const locFilter = searchParams.get('location') || '';
    const closingOnly =
      searchParams.get('closing') === 'soon' || searchParams.get('closingSoon') === '1';
    const hasFilter = Boolean(q || sectorFilter || locFilter || closingOnly);

    const sortedTenders = tenders
      .filter((t) => {
        if (!hasFilter) return true;
        if (q) {
          const hay = `${t.title} ${t.organization} ${t.sector} ${t.location} ${t.noticeNumber || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (sectorFilter && t.sector !== sectorFilter) return false;
        if (locFilter && t.location.toLowerCase() !== locFilter.toLowerCase()) return false;
        if (closingOnly && !isTenderClosingSoon(t.closingDate, todayAd)) return false;
        return true;
      })
      .sort((a, b) => {
        const aClosed = isTenderClosed(a.closingDate, todayAd) ? 1 : 0;
        const bClosed = isTenderClosed(b.closingDate, todayAd) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        return a.closingDate.localeCompare(b.closingDate);
      });
    const { sliced, pagination } = paginateSlice(sortedTenders, pageNum, 20);
    return {
      jobs: [],
      tenders: hasFilter ? sortedTenders.slice(0, 40) : sliced,
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination: hasFilter ? undefined : pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/tenders/sector/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/sector/'.length));
    const sector = !slug.includes('/') ? slugToTenderSector(slug) : null;
    const matching = sector
      ? tenders
          .filter(
            (t) =>
              t.status === 'published' &&
              !isTenderClosed(t.closingDate, todayAd) &&
              t.sector === sector
          )
          .sort((a, b) => a.closingDate.localeCompare(b.closingDate))
      : [];
    const { sliced, pagination } = paginateSlice(matching, pageNum, 20);
    return {
      jobs: [],
      tenders: sliced,
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/tenders/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    const tender = !slug.includes('/') ? tenders.find((t) => t.slug === slug) : undefined;
    const related = tender
      ? tenders
          .filter(
            (t) =>
              t.slug !== tender.slug &&
              t.status === 'published' &&
              !isTenderClosed(t.closingDate, todayAd) &&
              t.sector === tender.sector
          )
          .slice(0, 4)
      : [];
    return {
      jobs: [],
      tenders: tender ? [tender, ...related] : [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      scope: 'detail',
    };
  }

  if (cleanPath === '/blog') {
    const published = posts
      .filter((p) => p.status === 'published')
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    const { sliced, pagination } = paginateSlice(published, pageNum, 9);
    return {
      jobs: [],
      tenders: [],
      posts: sliced,
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/blog/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/category/'.length));
    const category = !slug.includes('/') ? slugToBlogCategory(slug) : null;
    const published = category
      ? posts
          .filter((p) => p.status === 'published' && p.category === category)
          .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      : [];
    const { sliced, pagination } = paginateSlice(published, pageNum, 9);
    return {
      jobs: [],
      tenders: [],
      posts: sliced,
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      pagination,
      scope: 'list',
    };
  }

  if (cleanPath.startsWith('/blog/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    const post = !slug.includes('/')
      ? posts.find((p) => p.slug === slug && p.status === 'published')
      : undefined;
    const related = post
      ? posts
          .filter((p) => p.status === 'published' && p.slug !== post.slug)
          .sort((a, b) => {
            const aSame = a.category === post.category ? 0 : 1;
            const bSame = b.category === post.category ? 0 : 1;
            if (aSame !== bSame) return aSame - bSame;
            return b.publishedAt.localeCompare(a.publishedAt);
          })
          .slice(0, 3)
      : [];
    return {
      jobs: [],
      tenders: [],
      posts: post ? [post, ...related] : [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      scope: 'detail',
    };
  }

  const baseCms = { siteSettings };

  if (cleanPath === '/about' || cleanPath === '/contact' || cleanPath === '/privacy' || cleanPath === '/terms') {
    const slug = cleanPath.slice(1) as SitePageSlug;
    const scopedPage = sitePages?.[slug];
    return {
      jobs: [],
      tenders: [],
      posts: [],
      todayAd,
      origin,
      source,
      facetCounts,
      siteSettings,
      sitePages: scopedPage ? { [slug]: scopedPage } : undefined,
      scope: 'minimal',
    };
  }

  return {
    jobs: [],
    tenders: [],
    posts: [],
    todayAd,
    origin,
    source,
    facetCounts,
    ...baseCms,
    scope: 'minimal',
  };
}

interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

function renderUrlSetXml(entries: SitemapEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map((e) =>
    e.lastmod
      ? `  <url><loc>${escapeXml(e.loc)}</loc><lastmod>${escapeXml(e.lastmod)}</lastmod></url>`
      : `  <url><loc>${escapeXml(e.loc)}</loc></url>`
  )
  .join('\n')}
</urlset>`;
}

function renderSitemapIndexXml(locs: Array<{ loc: string; lastmod: string }>): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locs
  .map(
    (s) =>
      `  <sitemap><loc>${escapeXml(s.loc)}</loc><lastmod>${escapeXml(s.lastmod)}</lastmod></sitemap>`
  )
  .join('\n')}
</sitemapindex>`;
}

function buildLandingSitemapEntries(params: {
  origin: string;
  todayAd: string;
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
}): SitemapEntry[] {
  const { origin, todayAd, jobs, tenders, posts } = params;
  const counts = computeFacetCounts(jobs, tenders, posts, todayAd);

  const staticPaths = [
    '/',
    ...(counts.totalOpenJobs > 0 ? ['/jobs'] : []),
    '/kaam',
    '/kaam/post',
    ...(SHOW_BUSINESS && counts.totalOpenTenders > 0 ? ['/tenders'] : []),
    ...(counts.totalPublishedPosts > 0 ? ['/blog'] : []),
    '/resume-builder',
    '/post-job',
    '/safety',
    '/about',
    '/contact',
    '/privacy',
    '/terms',
  ];

  const entries: SitemapEntry[] = staticPaths.map((p) => ({
    loc: `${origin}${p === '/' ? '/' : p}`,
    lastmod: todayAd,
  }));

  for (const cat of JOB_CATEGORIES) {
    if ((counts.jobCategories[cat] || 0) > 0) {
      entries.push({
        loc: `${origin}/jobs/category/${jobCategoryToSlug(cat)}`,
        lastmod: todayAd,
      });
    }
  }

  for (const dist of NEPAL_DISTRICTS) {
    if ((counts.jobDistricts[dist] || 0) > 0) {
      entries.push({
        loc: `${origin}/jobs/location/${districtToSlug(dist)}`,
        lastmod: todayAd,
      });
    }
  }

  for (const sec of TENDER_SECTORS) {
    if (SHOW_BUSINESS && (counts.tenderSectors[sec] || 0) > 0) {
      entries.push({
        loc: `${origin}/tenders/sector/${tenderSectorToSlug(sec)}`,
        lastmod: todayAd,
      });
    }
  }

  for (const cat of BLOG_CATEGORIES) {
    if ((counts.blogCategories[cat] || 0) > 0) {
      entries.push({
        loc: `${origin}/blog/category/${blogCategoryToSlug(cat)}`,
        lastmod: todayAd,
      });
    }
  }

  for (const stat of getCategoryStats(jobs, todayAd)) {
    if (stat.jobCount > 0) {
      entries.push({
        loc: `${origin}/kaam/${stat.key}`,
        lastmod: todayAd,
      });
      for (const dist of getDistrictStats(jobs, stat.key, todayAd)) {
        if (dist.jobCount > 0) {
          entries.push({
            loc: `${origin}/kaam/${stat.key}/${dist.districtSlug}`,
            lastmod: todayAd,
          });
        }
      }
    }
  }

  return entries;
}

function buildJobsSitemapEntries(origin: string, jobs: Job[], todayAd: string): SitemapEntry[] {
  return jobs
    .filter((j) => j.status === 'published' && !isJobExpired(j.deadline, todayAd))
    .map((j) => ({
      loc: `${origin}/jobs/${j.slug}`,
      lastmod: j.publishedAt || todayAd,
    }));
}

function buildTendersSitemapEntries(
  origin: string,
  tenders: Tender[],
  todayAd: string
): SitemapEntry[] {
  if (!SHOW_BUSINESS) return [];
  return tenders
    .filter((t) => t.status === 'published' && !isTenderClosed(t.closingDate, todayAd))
    .map((t) => ({
      loc: `${origin}/tenders/${t.slug}`,
      lastmod: t.publishedDate || todayAd,
    }));
}

function buildBlogSitemapEntries(origin: string, posts: BlogPost[], todayAd: string): SitemapEntry[] {
  return posts
    .filter((p) => p.status === 'published')
    .map((p) => ({
      loc: `${origin}/blog/${p.slug}`,
      lastmod: p.updatedAt || p.publishedAt || todayAd,
    }));
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware);
  app.use(compressionMiddleware);

  let vite: import('vite').ViteDevServer | null = null;

  if (!isProd) {
    const { createServer } = await import('vite');
    vite = await createServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      '/assets',
      express.static(path.join(distClientDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
        redirect: false,
      })
    );
    app.use(express.static(distClientDir, { index: false, redirect: false }));
  }

  // Canonical 301 redirects (www <-> non-www, strip trailing slash, lowercase paths)
  app.use(canonicalRedirectMiddleware);

  // robots.txt
  app.get('/robots.txt', (req, res) => {
    const origin = resolveOrigin(req);
    res.type('text/plain').send(
      [
        'User-agent: Googlebot',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /resume-builder/editor',
        'Disallow: /resume-builder/print',
        '',
        'User-agent: Mediapartners-Google',
        'Allow: /',
        '',
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /resume-builder/editor',
        'Disallow: /resume-builder/print',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  // Dynamic ads.txt served from Firestore siteSettings/main
  app.get('/ads.txt', async (_req, res) => {
    try {
      const settings = await fetchSiteSettingsSSR();
      const match = /^ca-pub-([0-9]{16})$/.exec((settings.adsensePublisherId || '').trim());
      if (!match) {
        res
          .status(404)
          .set({
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=60',
          })
          .send('ads.txt is not configured yet.\n');
        return;
      }
      res
        .status(200)
        .set({
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        })
        .send(`google.com, pub-${match[1]}, DIRECT, f08c47fec0942fa0\n`);
    } catch {
      res
        .status(404)
        .set({
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        })
        .send('ads.txt is unavailable.\n');
    }
  });

  // Dedicated sub-sitemaps with lastmod
  app.get('/sitemap-landings.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs, tenders, posts } = await getPublishedPortalDataSSR();
      const entries = buildLandingSitemapEntries({ origin, todayAd, jobs, tenders, posts });
      res.type('application/xml').send(renderUrlSetXml(entries));
    } catch {
      res.status(500).send('Unable to generate landings sitemap');
    }
  });

  app.get('/sitemap-jobs.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs } = await getPublishedPortalDataSSR();
      res.type('application/xml').send(renderUrlSetXml(buildJobsSitemapEntries(origin, jobs, todayAd)));
    } catch {
      res.status(500).send('Unable to generate jobs sitemap');
    }
  });

  app.get('/sitemap-tenders.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { tenders } = await getPublishedPortalDataSSR();
      res
        .type('application/xml')
        .send(renderUrlSetXml(buildTendersSitemapEntries(origin, tenders, todayAd)));
    } catch {
      res.status(500).send('Unable to generate tenders sitemap');
    }
  });

  app.get('/sitemap-blog.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { posts } = await getPublishedPortalDataSSR();
      res.type('application/xml').send(renderUrlSetXml(buildBlogSitemapEntries(origin, posts, todayAd)));
    } catch {
      res.status(500).send('Unable to generate blog sitemap');
    }
  });

  // Main /sitemap.xml: single <urlset> when <= 1000 URLs, automatic <sitemapindex> above 1000 URLs
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs, tenders, posts } = await getPublishedPortalDataSSR();

      const landingEntries = buildLandingSitemapEntries({ origin, todayAd, jobs, tenders, posts });
      const jobEntries = buildJobsSitemapEntries(origin, jobs, todayAd);
      const tenderEntries = buildTendersSitemapEntries(origin, tenders, todayAd);
      const blogEntries = buildBlogSitemapEntries(origin, posts, todayAd);

      const allEntries = [
        ...landingEntries,
        ...jobEntries,
        ...tenderEntries,
        ...blogEntries,
      ];

      if (allEntries.length > 1000) {
        const indexXml = renderSitemapIndexXml([
          { loc: `${origin}/sitemap-landings.xml`, lastmod: todayAd },
          { loc: `${origin}/sitemap-jobs.xml`, lastmod: todayAd },
          ...(SHOW_BUSINESS ? [{ loc: `${origin}/sitemap-tenders.xml`, lastmod: todayAd }] : []),
          { loc: `${origin}/sitemap-blog.xml`, lastmod: todayAd },
        ]);
        res.type('application/xml').send(indexXml);
        return;
      }

      res.type('application/xml').send(renderUrlSetXml(allEntries));
    } catch {
      res.status(500).send('Unable to generate sitemap');
    }
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'jobsghar' });
  });

  // CSP Report-Only collector endpoint (bounded in-memory ring buffer, no PII stored)
  app.post(
    '/api/csp-report',
    express.json({
      type: ['application/csp-report', 'application/json', 'application/reports+json'],
      limit: '16kb',
    }),
    (req, res) => {
      const body = req.body as Record<string, unknown> | unknown[] | undefined;
      const reports: Array<Record<string, unknown>> = [];
      if (Array.isArray(body)) {
        for (const item of body.slice(0, 10)) {
          if (item && typeof item === 'object') {
            const nested = (item as Record<string, unknown>).body;
            reports.push(
              nested && typeof nested === 'object'
                ? (nested as Record<string, unknown>)
                : (item as Record<string, unknown>)
            );
          }
        }
      } else if (body && typeof body === 'object') {
        const nested = body['csp-report'];
        reports.push(
          nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : body
        );
      }

      for (const r of reports) {
        const directive = String(
          r['effective-directive'] || r['effectiveDirective'] || r['violated-directive'] || 'unknown'
        ).slice(0, 80);
        const blockedUri = sanitizeCspUri(r['blocked-uri'] || r['blockedURL']);
        const documentPath = sanitizeCspUri(r['document-uri'] || r['documentURL']);
        const key = `${directive}|${blockedUri}`;
        const existing = cspViolationBuffer.get(key);
        if (existing) {
          existing.count += 1;
          existing.lastSeenAt = new Date().toISOString();
        } else {
          if (cspViolationBuffer.size >= 100) {
            const oldestKey = cspViolationBuffer.keys().next().value;
            if (oldestKey) cspViolationBuffer.delete(oldestKey);
          }
          cspViolationBuffer.set(key, {
            directive,
            blockedUri,
            documentPath,
            count: 1,
            lastSeenAt: new Date().toISOString(),
          });
        }
        console.warn(`[CSP-Report-Only] ${directive} blocked: ${blockedUri || '(empty)'} on ${documentPath || '/'}`);
      }

      res.status(204).end();
    }
  );

  // Public company logo endpoint backed by Firestore "logos" collection
  app.get('/logo/:id', async (req, res) => {
    try {
      const logo = await getLogoByIdSSR(req.params.id);
      if (!logo) {
        res.status(404).type('text/plain').send('Logo not found');
        return;
      }
      res
        .status(200)
        .set({
          'Content-Type': logo.contentType,
          'Content-Length': String(logo.buffer.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        })
        .send(logo.buffer);
    } catch {
      res.status(404).type('text/plain').send('Logo not found');
    }
  });

  // Public blog cover image endpoint backed by Firestore "images" collection
  app.get('/img/:id', async (req, res) => {
    try {
      const img = await getImageByIdSSR(req.params.id);
      if (!img) {
        res.status(404).type('text/plain').send('Image not found');
        return;
      }
      res
        .status(200)
        .set({
          'Content-Type': img.contentType,
          'Content-Length': String(img.buffer.length),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Content-Type-Options': 'nosniff',
        })
        .send(img.buffer);
    } catch {
      res.status(404).type('text/plain').send('Image not found');
    }
  });

  // SSR handler for all public pages
  app.get('*', async (req, res, next) => {
    const url = req.originalUrl;
    if (url.startsWith('/api/')) {
      return next();
    }

    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs, tenders, posts, siteSettings, sitePages, source } =
        await getPublishedPortalDataSSR();

      const initialData = buildScopedInitialData({
        url,
        origin,
        todayAd,
        jobs,
        tenders,
        posts,
        siteSettings,
        sitePages,
        source,
      });

      let template: string;
      let renderFn: (
        url: string,
        data: InitialAppData
      ) => { html: string; headTags: string; status: number };

      if (!isProd && vite) {
        template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        const mod = await vite.ssrLoadModule('/src/entry-server.tsx');
        renderFn = mod.render;
      } else {
        template = fs.readFileSync(path.join(distClientDir, 'index.html'), 'utf-8');
        const mod = await import(pathToFileURL(distServerEntry).href);
        renderFn = mod.render;
      }

      const { html, headTags, status } = renderFn(url, initialData);
      const cleanReqPath = (req.path === '/' ? '/' : req.path.replace(/\/+$/, '')).toLowerCase();
      const responseStatus = cleanReqPath === '/safety' ? 200 : status;
      const safeJson = JSON.stringify(initialData).replace(/</g, '\\u003c');
      const dataScript = `<script id="__INITIAL_DATA__" type="application/json">${safeJson}</script>`;

      const fullHtml = template
        .replace('<!--ssr-head-->', headTags)
        .replace('<!--ssr-outlet-->', html)
        .replace('<!--ssr-data-->', dataScript);

      res.status(responseStatus).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(fullHtml);
    } catch (err) {
      if (!isProd && vite && err instanceof Error) {
        vite.ssrFixStacktrace(err);
      }
      console.error('SSR Error:', err);
      res.status(500).send('Internal Server Error');
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JobsGhar SSR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
