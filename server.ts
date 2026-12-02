import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import express from 'express';
import { getPublishedPortalDataSSR, getLogoByIdSSR } from './src/lib/firestoreRest.ts';
import { getTodayNepalAd, isJobExpired } from './src/lib/bsDate.ts';
import type { InitialAppData } from './src/types/portal.ts';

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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Serve generated assets in both dev and prod
  app.use('/src/assets', express.static(path.resolve(__dirname, 'src/assets')));

  let vite: import('vite').ViteDevServer | null = null;

  if (!isProd) {
    const { createServer } = await import('vite');
    vite = await createServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distClientDir, { index: false }));
  }

  // robots.txt
  app.get('/robots.txt', (req, res) => {
    const origin = resolveOrigin(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  // Dynamic sitemap.xml omitting expired jobs
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs, tenders } = await getPublishedPortalDataSSR();

      const staticPaths = [
        '/',
        '/jobs',
        '/tenders',
        '/resume-builder',
        '/post-job',
        '/about',
        '/contact',
        '/privacy',
        '/terms',
      ];

      const activeJobs = jobs.filter((j) => !isJobExpired(j.deadline, todayAd));
      const urls = [
        ...staticPaths.map((p) => `${origin}${p === '/' ? '/' : p}`),
        ...activeJobs.map((j) => `${origin}/jobs/${j.slug}`),
        ...tenders.map((t) => `${origin}/tenders/${t.slug}`),
      ];

      const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeXml(u)}</loc></url>`).join('\n')}
</urlset>`;

      res.type('application/xml').send(xml);
    } catch {
      res.status(500).send('Unable to generate sitemap');
    }
  });

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'jobsghar' });
  });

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

  // SSR handler for all public pages
  app.get('*', async (req, res, next) => {
    const url = req.originalUrl;
    if (url.startsWith('/api/')) {
      return next();
    }

    try {
      const origin = resolveOrigin(req);
      const todayAd = getTodayNepalAd();
      const { jobs, tenders, source } = await getPublishedPortalDataSSR();

      const initialData: InitialAppData = {
        jobs,
        tenders,
        todayAd,
        origin,
        source,
      };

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
      const safeJson = JSON.stringify(initialData).replace(/</g, '\\u003c');
      const dataScript = `<script id="__INITIAL_DATA__" type="application/json">${safeJson}</script>`;

      const fullHtml = template
        .replace('<!--ssr-head-->', headTags)
        .replace('<!--ssr-outlet-->', html)
        .replace('<!--ssr-data-->', dataScript);

      res.status(status).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(fullHtml);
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
