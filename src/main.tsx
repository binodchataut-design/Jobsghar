import { hydrateRoot, createRoot } from 'react-dom/client';
import App from './App.tsx';
// Self-hosted fonts: Quicksand + Inter (latin) with Mukta + Noto Sans Devanagari (devanagari)
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/mukta/devanagari-400.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/devanagari-600.css';
import '@fontsource/mukta/devanagari-700.css';
import '@fontsource/mukta/devanagari-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import './index.css';
import type { InitialAppData } from './types/portal';
import { getTodayNepalAd } from './lib/bsDate';
import { preloadRouteForPath } from './lib/routeRegistry';
import { registerClientRouteLoaders } from './lib/registerClientRoutes';

registerClientRouteLoaders();

async function readInitialData(): Promise<InitialAppData> {
  if (typeof document !== 'undefined') {
    const el = document.getElementById('__INITIAL_DATA__');
    if (el && el.textContent) {
      try {
        return JSON.parse(el.textContent) as InitialAppData;
      } catch {
        // Fallback below
      }
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://jobsghar.com';
  if (import.meta.env.DEV) {
    const sample = await import('./lib/sampleData');
    return {
      jobs: sample.SAMPLE_JOBS,
      tenders: sample.SAMPLE_TENDERS,
      posts: [],
      todayAd: getTodayNepalAd(),
      origin,
      source: 'sample',
    };
  }

  return {
    jobs: [],
    tenders: [],
    posts: [],
    todayAd: getTodayNepalAd(),
    origin,
    source: 'firestore',
  };
}

async function bootstrap() {
  const container = document.getElementById('root')!;
  const initialUrl =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/';
  const rawPath = initialUrl.split('?')[0] || '/';
  const cleanPath = rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '');

  const [initialData] = await Promise.all([
    readInitialData(),
    preloadRouteForPath(cleanPath),
  ]);

  if (container.hasChildNodes() && !container.innerHTML.includes('<!--ssr-outlet-->')) {
    hydrateRoot(container, <App initialData={initialData} initialUrl={initialUrl} />);
  } else {
    createRoot(container).render(<App initialData={initialData} initialUrl={initialUrl} />);
  }
}

void bootstrap();
