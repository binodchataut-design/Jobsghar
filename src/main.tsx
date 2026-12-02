import { hydrateRoot, createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import type { InitialAppData } from './types/portal';
import { SAMPLE_JOBS, SAMPLE_TENDERS } from './lib/sampleData';
import { getTodayNepalAd } from './lib/bsDate';

function readInitialData(): InitialAppData {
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
  return {
    jobs: SAMPLE_JOBS,
    tenders: SAMPLE_TENDERS,
    posts: [],
    todayAd: getTodayNepalAd(),
    origin: typeof window !== 'undefined' ? window.location.origin : 'https://jobsghar.com',
    source: 'sample',
  };
}

const container = document.getElementById('root')!;
const initialData = readInitialData();
const initialUrl =
  typeof window !== 'undefined'
    ? `${window.location.pathname}${window.location.search}`
    : '/';

if (container.hasChildNodes() && !container.innerHTML.includes('<!--ssr-outlet-->')) {
  hydrateRoot(container, <App initialData={initialData} initialUrl={initialUrl} />);
} else {
  createRoot(container).render(<App initialData={initialData} initialUrl={initialUrl} />);
}
