import type { ComponentType } from 'react';
import type {
  BlogPost,
  FacetCounts,
  Job,
  PaginationMeta,
  SitePageContent,
  SiteSettings,
  Tender,
} from '../types/portal';
import type { KaamWorkTypeKey } from './kaamWorkTypes';
import { parseKaamBrowsePath } from './kaamBrowse';

export interface SplitRouteComponents {
  AdminPage?: ComponentType<{ onDataChanged: () => void }>;
  AdminReviewQueuePage?: ComponentType<{ onDataChanged?: () => void }>;
  ResumeBuilderPage?: ComponentType;
  ResumeEditorPage?: ComponentType<{ jobs?: Job[]; todayAd?: string }>;
  ResumePrintPage?: ComponentType;
  BlogListPage?: ComponentType<{
    posts: BlogPost[];
    categorySlug?: string;
    facetCounts?: FacetCounts;
    currentPage: number;
    ssrPagination?: PaginationMeta;
    hydratedFullData: boolean;
  }>;
  BlogDetailPage?: ComponentType<{
    slug: string;
    posts: BlogPost[];
    origin: string;
    jobs?: Job[];
    todayAd?: string;
  }>;
  PostJobPage?: ComponentType<{ todayAd: string }>;
  PostFieldJobPage?: ComponentType<{ todayAd: string }>;
  KaamPage?: ComponentType<{
    jobs: Job[];
    todayAd: string;
    ssrPagination?: PaginationMeta;
    hydratedFullData: boolean;
    contactEmail?: string;
    origin?: string;
  }>;
  KaamCategoryPage?: ComponentType<{
    typeKey: KaamWorkTypeKey;
    jobs: Job[];
    todayAd: string;
  }>;
  KaamDistrictPage?: ComponentType<{
    typeKey: KaamWorkTypeKey;
    districtSlug: string;
    districtName: string;
    isOther: boolean;
    jobs: Job[];
    todayAd: string;
    currentPage: number;
    ssrPagination?: PaginationMeta;
    hydratedFullData: boolean;
    contactEmail?: string;
    origin?: string;
  }>;
  KaamWorkersPage?: ComponentType<{ todayAd?: string; contactEmail?: string }>;
  KaamProfilePage?: ComponentType;
  KaamEmployerPage?: ComponentType;
  KaamEmployerJobsPage?: ComponentType<{ todayAd: string }>;
  AdminQuickEdit?: ComponentType<{
    pathname: string;
    jobs: Job[];
    tenders: Tender[];
    posts: BlogPost[];
    isVerifiedAdmin: boolean;
  }>;
  AboutPage?: ComponentType<{ page?: SitePageContent }>;
  ContactPage?: ComponentType<{ page?: SitePageContent; settings?: SiteSettings }>;
  PrivacyPage?: ComponentType<{ page?: SitePageContent }>;
  TermsPage?: ComponentType<{ page?: SitePageContent }>;
  SafetyPage?: ComponentType;
}

export type SplitRouteKey = keyof SplitRouteComponents;
type RouteLoader<K extends SplitRouteKey> = () => Promise<SplitRouteComponents[K]>;

const registry: SplitRouteComponents = {};
const loaders: Partial<Record<SplitRouteKey, RouteLoader<SplitRouteKey>>> = {};
const inflight: Partial<Record<SplitRouteKey, Promise<void>>> = {};

export function registerSsrRoutes(components: SplitRouteComponents): void {
  Object.assign(registry, components);
}

export function registerRouteLoader<K extends SplitRouteKey>(
  key: K,
  loader: RouteLoader<K>
): void {
  loaders[key] = loader as RouteLoader<SplitRouteKey>;
}

export function getRegisteredComponent<K extends SplitRouteKey>(
  key: K
): SplitRouteComponents[K] {
  return registry[key];
}

export function resolveSplitKeyForPath(cleanPath: string): SplitRouteKey | null {
  if (cleanPath === '/admin/review-queue') return 'AdminReviewQueuePage';
  if (cleanPath === '/admin') return 'AdminPage';
  if (cleanPath === '/resume-builder/print') return 'ResumePrintPage';
  if (cleanPath === '/resume-builder/editor') return 'ResumeEditorPage';
  if (cleanPath === '/resume-builder') return 'ResumeBuilderPage';
  if (cleanPath === '/kaam/employer/jobs') return 'KaamEmployerJobsPage';
  if (cleanPath === '/kaam/employer') return 'KaamEmployerPage';
  if (cleanPath === '/kaam/profile') return 'KaamProfilePage';
  if (cleanPath === '/kaam/workers') return 'KaamWorkersPage';
  if (cleanPath === '/kaam/post' || cleanPath === '/post-job/field') return 'PostFieldJobPage';
  if (cleanPath === '/kaam') return 'KaamPage';
  const kaamBrowse = parseKaamBrowsePath(cleanPath);
  if (kaamBrowse?.kind === 'category') return 'KaamCategoryPage';
  if (kaamBrowse?.kind === 'district') return 'KaamDistrictPage';
  if (cleanPath === '/post-job') return 'PostJobPage';
  if (cleanPath === '/blog' || cleanPath.startsWith('/blog/category/')) return 'BlogListPage';
  if (cleanPath.startsWith('/blog/')) return 'BlogDetailPage';
  if (cleanPath === '/about') return 'AboutPage';
  if (cleanPath === '/contact') return 'ContactPage';
  if (cleanPath === '/privacy') return 'PrivacyPage';
  if (cleanPath === '/terms') return 'TermsPage';
  if (cleanPath === '/safety') return 'SafetyPage';
  return null;
}

export function loadRouteChunk(key: SplitRouteKey): Promise<void> {
  if (registry[key]) return Promise.resolve();
  const existing = inflight[key];
  if (existing) return existing;

  const loader = loaders[key];
  if (!loader) return Promise.resolve();

  const promise = loader()
    .then((comp) => {
      if (comp) {
        (registry as Record<SplitRouteKey, unknown>)[key] = comp;
      }
    })
    .finally(() => {
      delete inflight[key];
    });

  inflight[key] = promise;
  return promise;
}

export function preloadRouteForPath(cleanPath: string): Promise<void> {
  const key = resolveSplitKeyForPath(cleanPath);
  return key ? loadRouteChunk(key) : Promise.resolve();
}
