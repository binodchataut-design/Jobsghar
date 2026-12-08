import type { CookieConsentStatus } from './consent';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_REGEX = /^G-[A-Z0-9]{6,14}$/;

let activeConfig: {
  enabled: boolean;
  measurementId: string;
  consent: CookieConsentStatus;
} = {
  enabled: false,
  measurementId: '',
  consent: 'unset',
};

let initializedMeasurementId: string | null = null;
let pendingPageView: { path: string; title: string } | null = null;
let lastSentPagePath: string | null = null;

export function isValidGaMeasurementId(id?: string): boolean {
  return Boolean(id && GA_MEASUREMENT_REGEX.test(id.trim()));
}

export function isAnalyticsExcludedPath(pathname: string): boolean {
  const rawPath = pathname.split('?')[0] || '/';
  const clean = (rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '')).toLowerCase();
  return (
    clean === '/admin' ||
    clean.startsWith('/admin/') ||
    clean === '/resume-builder/print' ||
    clean.startsWith('/resume-builder/print/')
  );
}

function isAnalyticsAllowedNow(): boolean {
  return (
    typeof window !== 'undefined' &&
    !isAnalyticsExcludedPath(window.location.pathname) &&
    activeConfig.enabled &&
    activeConfig.consent === 'accepted' &&
    isValidGaMeasurementId(activeConfig.measurementId)
  );
}

function ensureGtagQueueInitialized(measurementId: string) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }

  if (initializedMeasurementId !== measurementId) {
    initializedMeasurementId = measurementId;
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      anonymize_ip: true,
      send_page_view: false,
    });
  }

  const existingScript = document.querySelector(
    'script[data-jobsghar-ga4="true"]'
  ) as HTMLScriptElement | null;

  if (!existingScript) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.setAttribute('data-jobsghar-ga4', 'true');
    document.head.appendChild(script);
  }
}

function flushPendingPageView() {
  if (!isAnalyticsAllowedNow() || !pendingPageView || typeof window.gtag !== 'function') return;
  if (lastSentPagePath === pendingPageView.path) return;
  lastSentPagePath = pendingPageView.path;
  window.gtag('event', 'page_view', {
    page_path: pendingPageView.path,
    page_title: pendingPageView.title,
  });
}

export function scheduleLazyAnalytics(params: {
  enabled: boolean;
  measurementId?: string;
  consent: CookieConsentStatus;
}): () => void {
  const cleanId = (params.measurementId || '').trim();
  activeConfig = {
    enabled: Boolean(params.enabled),
    measurementId: cleanId,
    consent: params.consent,
  };

  if (!isAnalyticsAllowedNow()) {
    return () => undefined;
  }

  // If already initialized on an earlier navigation, flush immediately
  if (initializedMeasurementId === cleanId && document.querySelector('script[data-jobsghar-ga4="true"]')) {
    flushPendingPageView();
    return () => undefined;
  }

  let triggered = false;
  let idleId: number | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cleanupListeners = () => {
    window.removeEventListener('pointerdown', triggerLoad);
    window.removeEventListener('keydown', triggerLoad);
    window.removeEventListener('scroll', triggerLoad);
    if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId);
      idleId = null;
    }
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const triggerLoad = () => {
    if (triggered) return;
    triggered = true;
    cleanupListeners();
    if (!isAnalyticsAllowedNow()) return;
    ensureGtagQueueInitialized(cleanId);
    flushPendingPageView();
  };

  window.addEventListener('pointerdown', triggerLoad, { passive: true, once: true });
  window.addEventListener('keydown', triggerLoad, { passive: true, once: true });
  window.addEventListener('scroll', triggerLoad, { passive: true, once: true });

  if (typeof window.requestIdleCallback === 'function') {
    idleId = window.requestIdleCallback(triggerLoad, { timeout: 2500 });
  } else {
    timeoutId = setTimeout(triggerLoad, 2200);
  }

  return cleanupListeners;
}

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (typeof window === 'undefined') return;
  if (isAnalyticsExcludedPath(pagePath) || isAnalyticsExcludedPath(window.location.pathname)) {
    pendingPageView = null;
    return;
  }
  pendingPageView = { path: pagePath, title: pageTitle };
  if (!isAnalyticsAllowedNow()) return;
  if (initializedMeasurementId === activeConfig.measurementId && typeof window.gtag === 'function') {
    flushPendingPageView();
  }
}

function sendSafeEvent(eventName: string, params: Record<string, string | number | boolean>) {
  if (!isAnalyticsAllowedNow()) return;
  if (!initializedMeasurementId) {
    ensureGtagQueueInitialized(activeConfig.measurementId);
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

export function trackJobApplyClick(params: {
  jobSlug: string;
  category: string;
  location: string;
  placement: 'main' | 'sidebar';
}): void {
  sendSafeEvent('job_apply_click', {
    job_slug: params.jobSlug.slice(0, 120),
    job_category: params.category.slice(0, 60),
    job_location: params.location.slice(0, 60),
    button_placement: params.placement,
  });
}

export function trackJobShareClick(params: {
  method: 'whatsapp' | 'viber' | 'facebook' | 'copy' | 'native';
  itemSlug: string;
  contentType: 'job' | 'blog';
}): void {
  sendSafeEvent('job_share_click', {
    share_method: params.method,
    item_slug: params.itemSlug.slice(0, 120),
    content_type: params.contentType,
  });
}

export function trackResumeDownload(params: {
  format: 'pdf' | 'docx' | 'print';
  template: string;
}): void {
  sendSafeEvent('resume_download', {
    file_format: params.format,
    cv_template: params.template.slice(0, 40),
  });
}

export function trackResumeMatchPanelOpened(surface: 'card' | 'modal' | 'post_download'): void {
  sendSafeEvent('resume_match_panel_opened', {
    surface,
  });
}

export function trackPostJobSubmitted(params: {
  category: string;
  location: string;
  jobType: string;
}): void {
  sendSafeEvent('post_job_submitted', {
    job_category: params.category.slice(0, 60),
    job_location: params.location.slice(0, 60),
    job_type: params.jobType.slice(0, 30),
  });
}

export function trackBlogRead75(params: {
  articleSlug: string;
  category: string;
}): void {
  sendSafeEvent('blog_read_75', {
    article_slug: params.articleSlug.slice(0, 120),
    article_category: params.category.slice(0, 60),
  });
}
