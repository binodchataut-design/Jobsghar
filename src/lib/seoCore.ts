import type { SiteSettings } from '../types/portal.ts';
import { DEFAULT_SITE_SETTINGS, mergeSiteSettings } from './siteDefaults.ts';

export type JsonLdPayload = Record<string, unknown> | Array<Record<string, unknown>> | null;

export interface PageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  prevUrl?: string;
  nextUrl?: string;
  ogImage?: string;
  robots: string;
  ogType: 'website' | 'article';
  jsonLd?: JsonLdPayload;
  googleSiteVerification?: string;
  bingSiteVerification?: string;
}

export function resolveHomeMeta(
  origin: string,
  siteSettings?: SiteSettings
): PageMeta {
  const settings = mergeSiteSettings(siteSettings);
  const brand = settings.siteName || 'JobsGhar';
  const base = origin.replace(/\/+$/, '');

  const isDefaultBranding =
    brand === DEFAULT_SITE_SETTINGS.siteName &&
    settings.tagline === DEFAULT_SITE_SETTINGS.tagline;
  const homeTitle = isDefaultBranding
    ? 'Jobs in Nepal – Latest Vacancies, Consultancy Services & Free CV | JobsGhar'
    : settings.tagline
      ? `${brand} – ${settings.tagline}`
      : brand;

  const isDefaultHeroDesc =
    settings.homeHeroDescription === DEFAULT_SITE_SETTINGS.homeHeroDescription;
  const homeDescription = isDefaultHeroDesc
    ? 'Find reviewed jobs and consultancy services in Nepal with BS and AD dates, and build your CV with our free resume builder on JobsGhar across all 77 districts.'
    : settings.homeHeroDescription ||
      settings.tagline ||
      'Browse reviewed jobs, consultancy services, and resume tools in Nepal.';

  return {
    title: homeTitle,
    description: homeDescription,
    canonicalUrl: `${base}/`,
    robots: 'index, follow',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: brand,
      url: `${base}/`,
      description:
        settings.tagline ||
        "Nepal's simple job portal across all 77 districts.",
      potentialAction: {
        '@type': 'SearchAction',
        target: `${base}/jobs?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    googleSiteVerification: settings.googleSiteVerification?.trim() || undefined,
    bingSiteVerification: settings.bingSiteVerification?.trim() || undefined,
  };
}
