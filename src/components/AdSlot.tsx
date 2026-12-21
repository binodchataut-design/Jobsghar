import React, { createContext, useContext, useEffect, useRef } from 'react';
import type { AdPlacementKey, SiteSettings } from '../types/portal';
import { AD_PLACEMENT_META, DEFAULT_SITE_SETTINGS } from '../lib/siteDefaults';
import type { CookieConsentStatus } from '../lib/consent';
import { SITE_COPY, useSiteLanguage } from '../lib/i18n';

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  }
}

const PUBLISHER_ID_REGEX = /^ca-pub-[0-9]{16}$/;
const SLOT_ID_REGEX = /^[0-9]{6,20}$/;

export interface AdConfigContextValue {
  siteSettings: SiteSettings;
  isVerifiedAdmin: boolean;
  isNoindexPage: boolean;
  consent: CookieConsentStatus;
  consentHydrated: boolean;
}

const DEFAULT_AD_CONTEXT: AdConfigContextValue = {
  siteSettings: DEFAULT_SITE_SETTINGS,
  isVerifiedAdmin: false,
  isNoindexPage: false,
  consent: 'unset',
  consentHydrated: false,
};

const AdConfigContext = createContext<AdConfigContextValue>(DEFAULT_AD_CONTEXT);

export function AdConfigProvider({
  value,
  children,
}: {
  value: AdConfigContextValue;
  children: React.ReactNode;
}) {
  return <AdConfigContext.Provider value={value}>{children}</AdConfigContext.Provider>;
}

export function useAdConfig(): AdConfigContextValue {
  return useContext(AdConfigContext);
}

export function isValidAdsensePublisherId(val?: string): boolean {
  return Boolean(val && PUBLISHER_ID_REGEX.test(val.trim()));
}

export function isValidAdsenseSlotId(val?: string): boolean {
  return Boolean(val && SLOT_ID_REGEX.test(val.trim()));
}

export function getSlotIdForPlacement(
  settings: SiteSettings,
  placement: AdPlacementKey
): string {
  switch (placement) {
    case 'home_banner':
      return (settings.adSlotHomeBanner || '').trim();
    case 'jobs_feed':
      return (settings.adSlotJobsListFeed || '').trim();
    case 'job_sidebar':
      return (settings.adSlotJobDetailSidebar || '').trim();
    case 'job_after_desc':
      return (settings.adSlotJobDetailAfterDesc || '').trim();
    case 'tenders_feed':
      return (settings.adSlotTendersFeed || '').trim();
    case 'resume_sidebar':
      return (settings.adSlotResumeSidebar || '').trim();
    case 'resume_ready':
      return (settings.adSlotResumeReady || '').trim();
    case 'blog_middle':
      return (settings.adSlotBlogMiddle || '').trim();
    case 'blog_end':
      return (settings.adSlotBlogEnd || '').trim();
    case 'blog_feed':
      return (settings.adSlotBlogListFeed || '').trim();
    default:
      return '';
  }
}

let adsenseScriptInjectedForPub: string | null = null;
let adsenseTriggerScheduled = false;
const pendingAdPushCallbacks = new Set<() => void>();

function loadAdSenseOnceAndFlush(publisherId: string, consent: CookieConsentStatus) {
  if (typeof window === 'undefined') return;

  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = consent === 'accepted' ? 0 : 1;

  const flush = () => {
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consent === 'accepted' ? 0 : 1;
    pendingAdPushCallbacks.forEach((cb) => cb());
    pendingAdPushCallbacks.clear();
  };

  const existing = document.querySelector(
    'script[data-jobsghar-adsense="true"]'
  ) as HTMLScriptElement | null;

  if (existing && adsenseScriptInjectedForPub === publisherId) {
    flush();
    return;
  }

  if (!existing) {
    adsenseScriptInjectedForPub = publisherId;
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
    script.setAttribute('data-jobsghar-adsense', 'true');
    document.head.appendChild(script);
  }

  flush();
}

export function hasActiveAdPlacement(
  config: AdConfigContextValue,
  placement: AdPlacementKey,
  disabled = false
): boolean {
  if (disabled || config.isNoindexPage) return false;
  const publisherId = (config.siteSettings.adsensePublisherId || '').trim();
  const slotId = getSlotIdForPlacement(config.siteSettings, placement);
  const realAd =
    Boolean(config.siteSettings.adsEnabled) &&
    isValidAdsensePublisherId(publisherId) &&
    isValidAdsenseSlotId(slotId);
  const adminPreview =
    !realAd && config.isVerifiedAdmin && Boolean(config.siteSettings.adPreviewMode);
  return realAd || adminPreview;
}

export function AdSlot({
  placement,
  disabled = false,
  className = '',
}: {
  placement: AdPlacementKey;
  disabled?: boolean;
  className?: string;
}) {
  const { siteSettings, isVerifiedAdmin, isNoindexPage, consent } = useAdConfig();
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);

  const meta =
    AD_PLACEMENT_META.find((m) => m.key === placement) || AD_PLACEMENT_META[0];
  const publisherId = (siteSettings.adsensePublisherId || '').trim();
  const slotId = getSlotIdForPlacement(siteSettings, placement);

  const isSuppressed = disabled || isNoindexPage;
  const shouldRenderRealAd =
    !isSuppressed &&
    Boolean(siteSettings.adsEnabled) &&
    isValidAdsensePublisherId(publisherId) &&
    isValidAdsenseSlotId(slotId);

  const shouldRenderAdminPreview =
    !isSuppressed && !shouldRenderRealAd && isVerifiedAdmin && Boolean(siteSettings.adPreviewMode);

  useEffect(() => {
    if (!shouldRenderRealAd || typeof window === 'undefined') return;
    if (pushedRef.current) return;

    const pushThisUnit = () => {
      if (pushedRef.current || !insRef.current) return;
      pushedRef.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.requestNonPersonalizedAds = consent === 'accepted' ? 0 : 1;
        window.adsbygoogle.push({});
      } catch {
        // Ignore AdSense push errors from blockers
      }
    };

    if (document.querySelector('script[data-jobsghar-adsense="true"]')) {
      pushThisUnit();
      return;
    }

    pendingAdPushCallbacks.add(pushThisUnit);

    if (!adsenseTriggerScheduled) {
      adsenseTriggerScheduled = true;

      let triggered = false;
      let idleId: number | null = null;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        window.removeEventListener('pointerdown', fire);
        window.removeEventListener('keydown', fire);
        window.removeEventListener('scroll', fire);
        if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
          window.cancelIdleCallback(idleId);
        }
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }
      };

      const fire = () => {
        if (triggered) return;
        triggered = true;
        cleanup();
        loadAdSenseOnceAndFlush(publisherId, consent);
      };

      window.addEventListener('pointerdown', fire, { passive: true, once: true });
      window.addEventListener('keydown', fire, { passive: true, once: true });
      window.addEventListener('scroll', fire, { passive: true, once: true });

      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(fire, { timeout: 2000 });
      } else {
        timeoutId = setTimeout(fire, 1800);
      }
    }

    return () => {
      pendingAdPushCallbacks.delete(pushThisUnit);
    };
  }, [shouldRenderRealAd, publisherId, slotId, consent]);

  const { lang } = useSiteLanguage();
  const commonCopy = SITE_COPY[lang].common;

  if (shouldRenderRealAd) {
    const isSidebar = placement === 'job_sidebar';
    return (
      <aside
        aria-label={commonCopy.advertisement}
        data-ad-placement={placement}
        className={`print:hidden rounded-2xl border border-primary-line bg-primary-soft px-3 py-3 text-center ${meta.minHeightClass} ${className}`}
      >
        <p className="text-[13px] font-medium uppercase tracking-wider text-muted mb-2">
          {commonCopy.advertisement}
        </p>
        <div className="w-full overflow-hidden flex items-center justify-center">
          <ins
            ref={insRef}
            className="adsbygoogle block w-full"
            style={{ display: 'block' }}
            data-ad-client={publisherId}
            data-ad-slot={slotId}
            data-ad-format={isSidebar ? 'rectangle' : 'auto'}
            data-full-width-responsive={isSidebar ? 'false' : 'true'}
            {...(consent !== 'accepted' ? { 'data-npa': '1' } : {})}
          />
        </div>
      </aside>
    );
  }

  if (shouldRenderAdminPreview) {
    return (
      <div
        data-ad-preview={placement}
        className={`print:hidden rounded-2xl border-2 border-dashed border-primary-line bg-primary-soft px-4 py-5 flex flex-col items-center justify-center text-center gap-1 ${meta.minHeightClass} ${className}`}
      >
        <span className="text-xs font-semibold text-[#1F2A37]">{commonCopy.adPreviewTitle}</span>
        <span className="text-[13px] text-muted">
          {meta.label} · {slotId ? `Slot ${slotId}` : meta.sizeHint}
        </span>
      </div>
    );
  }

  return null;
}
