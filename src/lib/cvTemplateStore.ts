import { useEffect, useState } from 'react';
import type {
  CvDocumentData,
  CvFontFamilyId,
  LocalizedCvText,
} from '../types/cv';
import { normalizeHex } from './cvColor';
import { isKnownCvFontFamilyId } from './cvFonts';
import {
  CV_TEMPLATES,
  isBuiltinCvTemplateId,
  setActiveCvTemplates,
  type CvBulletStyle,
  type CvDensity,
  type CvHeaderStyle,
  type CvHeadingFont,
  type CvLayoutKind,
  type CvNameSize,
  type CvPhotoShape,
  type CvSectionHeadingStyle,
  type CvSkillStyle,
  type CvTemplateDefinition,
  type CvTemplateStyle,
} from './cvTemplates';

export interface CvTemplateFirestoreDoc {
  id: string;
  kind: 'builtin-override' | 'custom';
  enabled: boolean;
  featured: boolean;
  sortOrder: number;
  group: 'modern' | 'government';
  label: LocalizedCvText;
  description: LocalizedCvText;
  sectors: string[];
  badge?: LocalizedCvText;
  defaultAccent: string;
  defaultFontFamily: CvFontFamilyId;
  supportsPhoto: boolean;
  supportsColor: boolean;
  atsFriendly: boolean;
  layout?: CvLayoutKind;
  style?: CvTemplateStyle;
  docxMode: 'full' | 'simplified';
  createdAt?: unknown;
  updatedAt?: unknown;
  authorId?: string;
}

export interface CvExtraSkillTerm {
  term: string;
  aliases: string[];
}

export interface CvSettingsDoc {
  galleryTitle?: LocalizedCvText;
  galleryHelp?: LocalizedCvText;
  governmentCard?: {
    title: LocalizedCvText;
    line: LocalizedCvText;
    note: LocalizedCvText;
  };
  modernCard?: {
    title: LocalizedCvText;
    line: LocalizedCvText;
  };
  atsTip?: LocalizedCvText;
  disabledFontIds?: CvFontFamilyId[];
  disabledBuiltinTemplateIds?: string[];
  extraPaletteColors?: string[];
  matchingEnabled?: boolean;
  matchingTopN?: number;
  cvCheckerEnabled?: boolean;
  cvCheckerMaxMb?: number;
  extraSkillTerms?: CvExtraSkillTerm[];
  updatedAt?: unknown;
  authorId?: string;
}

export interface CvSampleOverrideDoc {
  id: string;
  sectorId: string;
  lang: 'en' | 'ne';
  sample: Partial<CvDocumentData>;
  updatedAt?: unknown;
  authorId?: string;
}

const VALID_LAYOUTS = new Set<CvLayoutKind>([
  'single-column',
  'sidebar-left',
  'sidebar-right',
  'header-band',
  'timeline',
  'gov-table',
]);
const VALID_HEADING_FONTS = new Set<CvHeadingFont>(['poppins', 'inter', 'serif']);
const VALID_NAME_SIZES = new Set<CvNameSize>(['md', 'lg', 'xl']);
const VALID_HEADER_STYLES = new Set<CvHeaderStyle>(['band', 'plain', 'rounded', 'split']);
const VALID_SECTION_STYLES = new Set<CvSectionHeadingStyle>([
  'underline',
  'left-bar',
  'filled-chip',
  'small-caps',
  'boxed',
]);
const VALID_BULLET_STYLES = new Set<CvBulletStyle>(['dot', 'dash', 'check', 'square']);
const VALID_PHOTO_SHAPES = new Set<CvPhotoShape>([
  'circle',
  'rounded-square',
  'square',
  'passport-box',
  'none',
]);
const VALID_DENSITIES = new Set<CvDensity>(['compact', 'normal']);
const VALID_SKILL_STYLES = new Set<CvSkillStyle>(['chips', 'bars', 'plain-list', 'two-columns']);

const SLUG_RE = /^[a-z0-9-]{3,40}$/;
const SAMPLE_ID_RE = /^[a-z0-9-]{2,40}_(en|ne)$/;

export function isValidCvTemplateSlug(id: unknown): id is string {
  return typeof id === 'string' && SLUG_RE.test(id);
}

function parseLocalizedText(
  raw: unknown,
  minLen: number,
  maxLen: number
): LocalizedCvText | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.en !== 'string' || typeof obj.ne !== 'string') return null;
  const en = obj.en.trim();
  const ne = obj.ne.trim();
  if (en.length < minLen || en.length > maxLen) return null;
  if (ne.length < minLen || ne.length > maxLen) return null;
  return { en, ne };
}

function parseTemplateStyle(raw: unknown): CvTemplateStyle | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (
    !VALID_HEADING_FONTS.has(s.headingFont as CvHeadingFont) ||
    !VALID_NAME_SIZES.has(s.nameSize as CvNameSize) ||
    !VALID_HEADER_STYLES.has(s.headerStyle as CvHeaderStyle) ||
    !VALID_SECTION_STYLES.has(s.sectionHeadingStyle as CvSectionHeadingStyle) ||
    !VALID_BULLET_STYLES.has(s.bulletStyle as CvBulletStyle) ||
    !VALID_PHOTO_SHAPES.has(s.photoShape as CvPhotoShape) ||
    !VALID_DENSITIES.has(s.density as CvDensity) ||
    !VALID_SKILL_STYLES.has(s.skillStyle as CvSkillStyle)
  ) {
    return null;
  }
  return {
    headingFont: s.headingFont as CvHeadingFont,
    nameSize: s.nameSize as CvNameSize,
    headerStyle: s.headerStyle as CvHeaderStyle,
    sectionHeadingStyle: s.sectionHeadingStyle as CvSectionHeadingStyle,
    bulletStyle: s.bulletStyle as CvBulletStyle,
    photoShape: s.photoShape as CvPhotoShape,
    density: s.density as CvDensity,
    skillStyle: s.skillStyle as CvSkillStyle,
  };
}

/**
 * Strictly validates a Firestore cvTemplates document client-side.
 * Returns null for any malformed or unsafe record so it is ignored silently.
 */
export function validateCvTemplateDoc(
  raw: unknown,
  docId?: string
): CvTemplateFirestoreDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const id = typeof d.id === 'string' ? d.id.trim() : docId;
  if (!isValidCvTemplateSlug(id)) return null;
  if (docId && id !== docId) return null;

  const kind = d.kind;
  if (kind !== 'builtin-override' && kind !== 'custom') return null;
  if (kind === 'builtin-override' && !isBuiltinCvTemplateId(id)) return null;
  if (typeof d.enabled !== 'boolean' || typeof d.featured !== 'boolean') return null;
  if (typeof d.sortOrder !== 'number' || !Number.isFinite(d.sortOrder)) return null;
  if (d.group !== 'modern' && d.group !== 'government') return null;

  const label = parseLocalizedText(d.label, 2, 60);
  const description = parseLocalizedText(d.description, 4, 200);
  if (!label || !description) return null;

  const badge = d.badge !== undefined ? parseLocalizedText(d.badge, 1, 40) ?? undefined : undefined;
  if (!Array.isArray(d.sectors) || d.sectors.length > 12) return null;
  const sectors = d.sectors
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 32)
    .map((s) => s.trim().toLowerCase());

  const defaultAccent = normalizeHex(typeof d.defaultAccent === 'string' ? d.defaultAccent : '');
  if (!defaultAccent) return null;

  const defaultFontFamily: CvFontFamilyId = isKnownCvFontFamilyId(d.defaultFontFamily)
    ? d.defaultFontFamily
    : 'template-default';

  if (
    typeof d.supportsPhoto !== 'boolean' ||
    typeof d.supportsColor !== 'boolean' ||
    typeof d.atsFriendly !== 'boolean'
  ) {
    return null;
  }

  const docxMode = d.docxMode;
  if (docxMode !== 'full' && docxMode !== 'simplified') return null;

  let layout: CvLayoutKind | undefined;
  let style: CvTemplateStyle | undefined;
  if (kind === 'custom') {
    if (!VALID_LAYOUTS.has(d.layout as CvLayoutKind)) return null;
    const parsedStyle = parseTemplateStyle(d.style);
    if (!parsedStyle) return null;
    layout = d.layout as CvLayoutKind;
    style = parsedStyle;
  }

  return {
    id,
    kind,
    enabled: d.enabled,
    featured: d.featured,
    sortOrder: d.sortOrder,
    group: d.group,
    label,
    description,
    sectors,
    badge,
    defaultAccent,
    defaultFontFamily,
    supportsPhoto: d.supportsPhoto,
    supportsColor: d.supportsColor,
    atsFriendly: d.atsFriendly,
    layout,
    style,
    docxMode,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
  };
}

export function validateCvSettingsDoc(raw: unknown): CvSettingsDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const out: CvSettingsDoc = {};

  const galleryTitle = parseLocalizedText(d.galleryTitle, 2, 120);
  if (galleryTitle) out.galleryTitle = galleryTitle;
  const galleryHelp = parseLocalizedText(d.galleryHelp, 2, 240);
  if (galleryHelp) out.galleryHelp = galleryHelp;
  const atsTip = parseLocalizedText(d.atsTip, 2, 240);
  if (atsTip) out.atsTip = atsTip;

  if (d.governmentCard && typeof d.governmentCard === 'object') {
    const gc = d.governmentCard as Record<string, unknown>;
    const title = parseLocalizedText(gc.title, 2, 80);
    const line = parseLocalizedText(gc.line, 2, 180);
    const note = parseLocalizedText(gc.note, 2, 200);
    if (title && line && note) {
      out.governmentCard = { title, line, note };
    }
  }

  if (d.modernCard && typeof d.modernCard === 'object') {
    const mc = d.modernCard as Record<string, unknown>;
    const title = parseLocalizedText(mc.title, 2, 80);
    const line = parseLocalizedText(mc.line, 2, 180);
    if (title && line) {
      out.modernCard = { title, line };
    }
  }

  if (Array.isArray(d.disabledFontIds)) {
    out.disabledFontIds = d.disabledFontIds
      .filter((id): id is CvFontFamilyId => isKnownCvFontFamilyId(id) && id !== 'template-default')
      .slice(0, 12);
  }

  if (Array.isArray(d.disabledBuiltinTemplateIds)) {
    out.disabledBuiltinTemplateIds = d.disabledBuiltinTemplateIds
      .filter((id): id is string => typeof id === 'string' && isBuiltinCvTemplateId(id))
      .slice(0, 30);
  }

  if (Array.isArray(d.extraPaletteColors)) {
    out.extraPaletteColors = d.extraPaletteColors
      .map((c) => normalizeHex(typeof c === 'string' ? c : ''))
      .filter((c): c is string => Boolean(c))
      .slice(0, 8);
  }

  if (typeof d.matchingEnabled === 'boolean') out.matchingEnabled = d.matchingEnabled;
  if (typeof d.matchingTopN === 'number' && Number.isInteger(d.matchingTopN)) {
    out.matchingTopN = Math.min(10, Math.max(3, d.matchingTopN));
  }
  if (typeof d.cvCheckerEnabled === 'boolean') out.cvCheckerEnabled = d.cvCheckerEnabled;
  if (typeof d.cvCheckerMaxMb === 'number' && Number.isInteger(d.cvCheckerMaxMb)) {
    out.cvCheckerMaxMb = Math.min(10, Math.max(1, d.cvCheckerMaxMb));
  }

  if (Array.isArray(d.extraSkillTerms)) {
    out.extraSkillTerms = d.extraSkillTerms
      .slice(0, 300)
      .filter(
        (item): item is CvExtraSkillTerm =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as CvExtraSkillTerm).term === 'string' &&
          (item as CvExtraSkillTerm).term.trim().length > 0 &&
          Array.isArray((item as CvExtraSkillTerm).aliases)
      )
      .map((item) => ({
        term: item.term.trim().slice(0, 60),
        aliases: item.aliases
          .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
          .map((a) => a.trim().slice(0, 60))
          .slice(0, 12),
      }));
  }

  out.updatedAt = d.updatedAt;
  if (typeof d.authorId === 'string') out.authorId = d.authorId;
  return out;
}

export function validateCvSampleDoc(
  raw: unknown,
  docId?: string
): CvSampleOverrideDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const id = docId || (typeof d.sectorId === 'string' && (d.lang === 'en' || d.lang === 'ne') ? `${d.sectorId}_${d.lang}` : '');
  if (!SAMPLE_ID_RE.test(id)) return null;
  if (typeof d.sectorId !== 'string' || (d.lang !== 'en' && d.lang !== 'ne')) return null;
  if (typeof d.sampleJson !== 'string' || d.sampleJson.length > 20480) return null;
  if (/data:image\//i.test(d.sampleJson)) return null;

  try {
    const parsed = JSON.parse(d.sampleJson) as Partial<CvDocumentData>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.personal && 'photoDataUrl' in parsed.personal) {
      parsed.personal.photoDataUrl = '';
    }
    return {
      id,
      sectorId: d.sectorId,
      lang: d.lang,
      sample: parsed,
      updatedAt: d.updatedAt,
      authorId: typeof d.authorId === 'string' ? d.authorId : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Merges an optional admin-edited sample override onto a built-in preview CV
 * while preserving the requested template, photo flag, neutral avatar, and accent.
 */
export function applyCvSampleOverride(
  base: CvDocumentData,
  override?: CvSampleOverrideDoc
): CvDocumentData {
  if (!override?.sample) return base;
  const s = override.sample;
  return {
    ...base,
    ...s,
    template: base.template,
    accentHex: base.accentHex,
    accentColor: base.accentColor,
    personal: {
      ...base.personal,
      ...(s.personal || {}),
      showPhoto: base.personal.showPhoto,
      photoDataUrl: base.personal.photoDataUrl,
    },
  };
}

/**
 * Merges built-in CV templates with Firestore overrides and custom templates:
 * - Applies overrides to built-ins
 * - Adds validated custom templates
 * - Hides disabled templates (enabled === false or listed in disabledBuiltinIds)
 * - Sorts by featured (true first), then sortOrder ascending, then built-in order
 */
export function getEffectiveTemplates(
  builtin: CvTemplateDefinition[],
  overrides: CvTemplateFirestoreDoc[],
  disabledBuiltinIds?: string[]
): CvTemplateDefinition[] {
  const overrideMap = new Map<string, CvTemplateFirestoreDoc>();
  const customDocs: CvTemplateFirestoreDoc[] = [];
  const disabledBuiltinSet = new Set(disabledBuiltinIds ?? []);

  for (const rawDoc of overrides) {
    const valid = validateCvTemplateDoc(rawDoc);
    if (!valid) continue;
    if (valid.kind === 'builtin-override') {
      overrideMap.set(valid.id, valid);
    } else if (valid.kind === 'custom') {
      customDocs.push(valid);
    }
  }

  const merged: Array<{ def: CvTemplateDefinition; baseIndex: number }> = [];

  builtin.forEach((base, idx) => {
    const ov = overrideMap.get(base.id);
    if (disabledBuiltinSet.has(base.id) && (!ov || !ov.enabled)) {
      return; // Hidden for non-admins via cvSettings/main
    }
    if (!ov) {
      merged.push({
        def: {
          ...base,
          kind: 'builtin',
          enabled: true,
          featured: false,
          sortOrder: idx * 10,
        },
        baseIndex: idx,
      });
      return;
    }

    if (!ov.enabled) return; // Hidden by admin override

    merged.push({
      def: {
        ...base,
        kind: 'builtin-override',
        enabled: true,
        featured: ov.featured,
        sortOrder: ov.sortOrder,
        group: ov.group,
        sectors: ov.sectors.length > 0 ? ov.sectors : base.sectors,
        defaultAccent: ov.defaultAccent,
        defaultFontFamily: ov.defaultFontFamily,
        supportsPhoto: ov.supportsPhoto,
        supportsColor: ov.supportsColor,
        atsFriendly: ov.atsFriendly,
        docxMode: ov.docxMode,
        labelOverride: ov.label,
        descriptionOverride: ov.description,
        badgeOverride: ov.badge,
      },
      baseIndex: idx,
    });
  });

  customDocs.forEach((doc, idx) => {
    if (!doc.enabled || !doc.layout || !doc.style) return;
    if (isBuiltinCvTemplateId(doc.id)) return;
    merged.push({
      def: {
        id: doc.id,
        kind: 'custom',
        enabled: true,
        featured: doc.featured,
        sortOrder: doc.sortOrder,
        group: doc.group,
        labelKey: doc.id,
        descKey: doc.id,
        labelOverride: doc.label,
        descriptionOverride: doc.description,
        badgeOverride: doc.badge,
        sectors: doc.sectors,
        layout: doc.layout,
        style: doc.style,
        defaultAccent: doc.defaultAccent,
        defaultFontFamily: doc.defaultFontFamily,
        supportsPhoto: doc.supportsPhoto,
        supportsColor: doc.supportsColor,
        atsFriendly: doc.atsFriendly,
        docxMode: doc.docxMode,
      },
      baseIndex: builtin.length + idx,
    });
  });

  merged.sort((a, b) => {
    const aFeat = a.def.featured ? 1 : 0;
    const bFeat = b.def.featured ? 1 : 0;
    if (bFeat !== aFeat) return bFeat - aFeat;
    const aSort = a.def.sortOrder ?? a.baseIndex * 10;
    const bSort = b.def.sortOrder ?? b.baseIndex * 10;
    if (aSort !== bSort) return aSort - bSort;
    return a.baseIndex - b.baseIndex;
  });

  const result = merged.map((m) => m.def);
  const safeResult = result.length > 0 ? result : builtin;
  setActiveCvTemplates(safeResult);
  return safeResult;
}

/** Resolves localized display label/description/badge for both built-in and custom/overridden templates */
export function resolveTemplateDisplayText(
  tpl: CvTemplateDefinition,
  lang: 'en' | 'ne',
  i18nTemplates: Record<string, { label?: string; shortLabel?: string; desc?: string; badge?: string }>
): { label: string; desc: string; badge?: string } {
  const fallback = i18nTemplates[tpl.id];
  const label =
    tpl.labelOverride?.[lang] ||
    (tpl.id === 'loksewa' ? fallback?.shortLabel : undefined) ||
    fallback?.label ||
    tpl.id;
  const desc = tpl.descriptionOverride?.[lang] || fallback?.desc || '';
  const badge = tpl.badgeOverride?.[lang] || fallback?.badge;
  return { label, desc, badge };
}

// ==================== 5-MINUTE IN-MEMORY CACHE ====================

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheBucket<T> {
  data: T;
  fetchedAt: number;
}

let overridesCache: CacheBucket<CvTemplateFirestoreDoc[]> | null = null;
let settingsCache: CacheBucket<CvSettingsDoc | null> | null = null;
let samplesCache: CacheBucket<Record<string, CvSampleOverrideDoc>> | null = null;

function isFresh<T>(bucket: CacheBucket<T> | null): bucket is CacheBucket<T> {
  return Boolean(bucket && Date.now() - bucket.fetchedAt < CACHE_TTL_MS);
}

export function clearCvTemplateStoreCache(): void {
  overridesCache = null;
  settingsCache = null;
  samplesCache = null;
}

export async function fetchCvTemplateOverrides(options?: {
  includeDisabled?: boolean;
  forceRefresh?: boolean;
}): Promise<CvTemplateFirestoreDoc[]> {
  if (typeof window === 'undefined') return [];
  const includeDisabled = Boolean(options?.includeDisabled);
  if (!includeDisabled && !options?.forceRefresh && isFresh(overridesCache)) {
    return overridesCache.data;
  }

  try {
    const [{ collection, getDocs, query, where }, { db }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);
    const colRef = collection(db, 'cvTemplates');
    const q = includeDisabled ? colRef : query(colRef, where('enabled', '==', true));
    const snap = await getDocs(q);
    const docs: CvTemplateFirestoreDoc[] = [];
    snap.forEach((d) => {
      const valid = validateCvTemplateDoc(d.data(), d.id);
      if (valid) docs.push(valid);
    });
    if (!includeDisabled) {
      overridesCache = { data: docs, fetchedAt: Date.now() };
    }
    return docs;
  } catch {
    return overridesCache?.data ?? [];
  }
}

export async function fetchCvSettings(options?: {
  forceRefresh?: boolean;
}): Promise<CvSettingsDoc | null> {
  if (typeof window === 'undefined') return null;
  if (!options?.forceRefresh && isFresh(settingsCache)) {
    return settingsCache.data;
  }

  try {
    const [{ doc, getDoc }, { db }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);
    const snap = await getDoc(doc(db, 'cvSettings', 'main'));
    const validated = snap.exists() ? validateCvSettingsDoc(snap.data()) : null;
    settingsCache = { data: validated, fetchedAt: Date.now() };
    return validated;
  } catch {
    return settingsCache?.data ?? null;
  }
}

export async function fetchCvSamples(options?: {
  forceRefresh?: boolean;
}): Promise<Record<string, CvSampleOverrideDoc>> {
  if (typeof window === 'undefined') return {};
  if (!options?.forceRefresh && isFresh(samplesCache)) {
    return samplesCache.data;
  }

  try {
    const [{ collection, getDocs }, { db }] = await Promise.all([
      import('firebase/firestore'),
      import('./firebase'),
    ]);
    const snap = await getDocs(collection(db, 'cvSamples'));
    const out: Record<string, CvSampleOverrideDoc> = {};
    snap.forEach((d) => {
      const valid = validateCvSampleDoc(d.data(), d.id);
      if (valid) out[valid.id] = valid;
    });
    samplesCache = { data: out, fetchedAt: Date.now() };
    return out;
  } catch {
    return samplesCache?.data ?? {};
  }
}

/**
 * SSR-safe hook that merges built-in templates with Firestore overrides & settings.
 * - On SSR: returns built-ins immediately with loading=false (SEO indexable).
 * - On client: resolves cached or Firestore overrides within at most 1.5s, failing silently to built-ins.
 */
export function useEffectiveCvTemplates(): {
  templates: CvTemplateDefinition[];
  settings: CvSettingsDoc | null;
  samples: Record<string, CvSampleOverrideDoc>;
  loading: boolean;
} {
  const cacheWarm = typeof window !== 'undefined' && isFresh(overridesCache);

  const [templates, setTemplates] = useState<CvTemplateDefinition[]>(() =>
    cacheWarm && overridesCache
      ? getEffectiveTemplates(
          CV_TEMPLATES,
          overridesCache.data,
          settingsCache?.data?.disabledBuiltinTemplateIds
        )
      : CV_TEMPLATES
  );
  const [settings, setSettings] = useState<CvSettingsDoc | null>(() =>
    settingsCache ? settingsCache.data : null
  );
  const [samples, setSamples] = useState<Record<string, CvSampleOverrideDoc>>(() =>
    samplesCache ? samplesCache.data : {}
  );
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isFresh(overridesCache) && isFresh(settingsCache)) {
      setTemplates(
        getEffectiveTemplates(
          CV_TEMPLATES,
          overridesCache.data,
          settingsCache.data?.disabledBuiltinTemplateIds
        )
      );
      setSettings(settingsCache.data);
      if (samplesCache) setSamples(samplesCache.data);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    // Cap initial wait at 1.5s so slow/offline Firestore never blocks rendering
    const maxWaitTimer = window.setTimeout(() => {
      if (!cancelled) setLoading(false);
    }, 1500);

    Promise.all([
      fetchCvTemplateOverrides(),
      fetchCvSettings(),
      fetchCvSamples(),
    ])
      .then(([ov, cfg, smp]) => {
        if (cancelled) return;
        setTemplates(getEffectiveTemplates(CV_TEMPLATES, ov, cfg?.disabledBuiltinTemplateIds));
        setSettings(cfg);
        setSamples(smp);
      })
      .catch(() => {
        // Silent fallback to built-ins
      })
      .finally(() => {
        window.clearTimeout(maxWaitTimer);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(maxWaitTimer);
    };
  }, []);

  return { templates, settings, samples, loading };
}

/**
 * Formats Firestore write/read errors for the admin UI, explicitly calling out
 * permission-denied so admins know to publish the updated Firestore rules.
 */
export function formatAdminCvWriteError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : String(err || '');

  if (
    code === 'permission-denied' ||
    /permission[_ -]?denied|missing or insufficient permissions/i.test(msg)
  ) {
    return 'Permission denied. Check Firestore rules are published in Firebase Console.';
  }
  if (/unavailable|network|offline/i.test(code) || /offline|network/i.test(msg)) {
    return 'Network error: could not reach Firestore. Please try again.';
  }
  return msg || 'Failed to save changes to Firestore.';
}

/**
 * Admin-only fetch of ALL docs in cvTemplates (including disabled ones).
 */
export async function fetchAllCvTemplatesAdmin(): Promise<CvTemplateFirestoreDoc[]> {
  const { collection, getDocs } = await import('firebase/firestore');
  const { db } = await import('./firebase');
  const snap = await getDocs(collection(db, 'cvTemplates'));
  const out: CvTemplateFirestoreDoc[] = [];
  snap.forEach((d) => {
    const valid = validateCvTemplateDoc(d.data(), d.id);
    if (valid) out.push(valid);
  });
  return out;
}

export interface SaveCvTemplateInput {
  id: string;
  kind: 'builtin-override' | 'custom';
  enabled: boolean;
  featured: boolean;
  sortOrder: number;
  group: 'modern' | 'government';
  label: LocalizedCvText;
  description: LocalizedCvText;
  sectors: string[];
  badge?: LocalizedCvText;
  defaultAccent: string;
  defaultFontFamily: CvFontFamilyId;
  supportsPhoto: boolean;
  supportsColor: boolean;
  atsFriendly: boolean;
  layout?: CvLayoutKind;
  style?: CvTemplateStyle;
  docxMode: 'full' | 'simplified';
}

export async function saveCvTemplateAdmin(
  input: SaveCvTemplateInput,
  authorUid: string
): Promise<CvTemplateFirestoreDoc> {
  const { doc, getDoc, serverTimestamp, setDoc } = await import('firebase/firestore');
  const { db } = await import('./firebase');

  const id = input.id.trim().toLowerCase();
  if (!isValidCvTemplateSlug(id)) {
    throw new Error('Template ID must be 3–40 lowercase letters, numbers, or hyphens.');
  }
  const normalizedHex = normalizeHex(input.defaultAccent);
  if (!normalizedHex) {
    throw new Error('Default accent colour must be a valid #RRGGBB hex value.');
  }

  const ref = doc(db, 'cvTemplates', id);
  const existing = await getDoc(ref);

  const payload: Record<string, unknown> = {
    id,
    kind: input.kind,
    enabled: Boolean(input.enabled),
    featured: Boolean(input.featured),
    sortOrder: Math.max(-1000, Math.min(10000, Math.round(Number(input.sortOrder) || 0))),
    group: input.group,
    label: {
      en: input.label.en.trim().slice(0, 60),
      ne: input.label.ne.trim().slice(0, 60),
    },
    description: {
      en: input.description.en.trim().slice(0, 200),
      ne: input.description.ne.trim().slice(0, 200),
    },
    sectors: input.sectors.slice(0, 12),
    defaultAccent: normalizedHex,
    defaultFontFamily: isKnownCvFontFamilyId(input.defaultFontFamily)
      ? input.defaultFontFamily
      : 'template-default',
    supportsPhoto: Boolean(input.supportsPhoto),
    supportsColor: Boolean(input.supportsColor),
    atsFriendly: Boolean(input.atsFriendly),
    docxMode: input.docxMode === 'simplified' ? 'simplified' : 'full',
    authorId: authorUid,
    createdAt: existing.exists() ? existing.data()?.createdAt ?? serverTimestamp() : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.badge && input.badge.en.trim() && input.badge.ne.trim()) {
    payload.badge = {
      en: input.badge.en.trim().slice(0, 40),
      ne: input.badge.ne.trim().slice(0, 40),
    };
  }

  if (input.kind === 'custom') {
    if (!input.layout || !input.style) {
      throw new Error('Custom templates require a layout and style tokens.');
    }
    payload.layout = input.layout;
    payload.style = input.style;
  }

  await setDoc(ref, payload);

  // Keep cvSettings/main.disabledBuiltinTemplateIds in sync so non-admins hide disabled built-ins
  // without being allowed to read disabled cvTemplates docs.
  if (input.kind === 'builtin-override' && isBuiltinCvTemplateId(id)) {
    const currentSettings = (await fetchCvSettings({ forceRefresh: true })) || {};
    const prevSet = new Set(currentSettings.disabledBuiltinTemplateIds ?? []);
    if (input.enabled) {
      prevSet.delete(id);
    } else {
      prevSet.add(id);
    }
    await saveCvSettingsAdmin(
      {
        ...currentSettings,
        disabledBuiltinTemplateIds: Array.from(prevSet),
      },
      authorUid
    );
  }

  clearCvTemplateStoreCache();
  const validated = validateCvTemplateDoc(payload, id);
  if (!validated) {
    throw new Error('Saved template failed client validation.');
  }
  return validated;
}

export async function deleteCvTemplateAdmin(
  templateId: string,
  authorUid?: string
): Promise<void> {
  const { deleteDoc, doc } = await import('firebase/firestore');
  const { db } = await import('./firebase');
  await deleteDoc(doc(db, 'cvTemplates', templateId));

  if (authorUid && isBuiltinCvTemplateId(templateId)) {
    const currentSettings = (await fetchCvSettings({ forceRefresh: true })) || {};
    const prevList = currentSettings.disabledBuiltinTemplateIds ?? [];
    if (prevList.includes(templateId)) {
      await saveCvSettingsAdmin(
        {
          ...currentSettings,
          disabledBuiltinTemplateIds: prevList.filter((x) => x !== templateId),
        },
        authorUid
      );
    }
  }

  clearCvTemplateStoreCache();
}

export async function saveCvSettingsAdmin(
  settings: Omit<CvSettingsDoc, 'updatedAt' | 'authorId'>,
  authorUid: string
): Promise<CvSettingsDoc> {
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  const { db } = await import('./firebase');

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
    authorId: authorUid,
  };

  if (settings.galleryTitle && settings.galleryTitle.en.trim() && settings.galleryTitle.ne.trim()) {
    payload.galleryTitle = {
      en: settings.galleryTitle.en.trim().slice(0, 120),
      ne: settings.galleryTitle.ne.trim().slice(0, 120),
    };
  }
  if (settings.galleryHelp && settings.galleryHelp.en.trim() && settings.galleryHelp.ne.trim()) {
    payload.galleryHelp = {
      en: settings.galleryHelp.en.trim().slice(0, 240),
      ne: settings.galleryHelp.ne.trim().slice(0, 240),
    };
  }
  if (
    settings.governmentCard &&
    settings.governmentCard.title.en.trim() &&
    settings.governmentCard.title.ne.trim() &&
    settings.governmentCard.line.en.trim() &&
    settings.governmentCard.line.ne.trim() &&
    settings.governmentCard.note.en.trim() &&
    settings.governmentCard.note.ne.trim()
  ) {
    payload.governmentCard = {
      title: {
        en: settings.governmentCard.title.en.trim().slice(0, 80),
        ne: settings.governmentCard.title.ne.trim().slice(0, 80),
      },
      line: {
        en: settings.governmentCard.line.en.trim().slice(0, 180),
        ne: settings.governmentCard.line.ne.trim().slice(0, 180),
      },
      note: {
        en: settings.governmentCard.note.en.trim().slice(0, 200),
        ne: settings.governmentCard.note.ne.trim().slice(0, 200),
      },
    };
  }
  if (
    settings.modernCard &&
    settings.modernCard.title.en.trim() &&
    settings.modernCard.title.ne.trim() &&
    settings.modernCard.line.en.trim() &&
    settings.modernCard.line.ne.trim()
  ) {
    payload.modernCard = {
      title: {
        en: settings.modernCard.title.en.trim().slice(0, 80),
        ne: settings.modernCard.title.ne.trim().slice(0, 80),
      },
      line: {
        en: settings.modernCard.line.en.trim().slice(0, 180),
        ne: settings.modernCard.line.ne.trim().slice(0, 180),
      },
    };
  }
  if (settings.atsTip && settings.atsTip.en.trim() && settings.atsTip.ne.trim()) {
    payload.atsTip = {
      en: settings.atsTip.en.trim().slice(0, 240),
      ne: settings.atsTip.ne.trim().slice(0, 240),
    };
  }
  if (Array.isArray(settings.disabledFontIds)) {
    payload.disabledFontIds = settings.disabledFontIds
      .filter((id) => id !== 'template-default' && isKnownCvFontFamilyId(id))
      .slice(0, 12);
  }
  if (Array.isArray(settings.disabledBuiltinTemplateIds)) {
    payload.disabledBuiltinTemplateIds = settings.disabledBuiltinTemplateIds
      .filter((id) => typeof id === 'string' && isBuiltinCvTemplateId(id))
      .slice(0, 30);
  }
  if (Array.isArray(settings.extraPaletteColors)) {
    payload.extraPaletteColors = settings.extraPaletteColors
      .map((hex) => normalizeHex(hex))
      .filter((hex): hex is string => Boolean(hex))
      .slice(0, 8);
  }
  if (typeof settings.matchingEnabled === 'boolean') {
    payload.matchingEnabled = settings.matchingEnabled;
  }
  if (typeof settings.matchingTopN === 'number') {
    payload.matchingTopN = Math.min(10, Math.max(3, Math.round(settings.matchingTopN)));
  }
  if (typeof settings.cvCheckerEnabled === 'boolean') {
    payload.cvCheckerEnabled = settings.cvCheckerEnabled;
  }
  if (typeof settings.cvCheckerMaxMb === 'number') {
    payload.cvCheckerMaxMb = Math.min(10, Math.max(1, Math.round(settings.cvCheckerMaxMb)));
  }
  if (Array.isArray(settings.extraSkillTerms)) {
    payload.extraSkillTerms = settings.extraSkillTerms
      .filter((t) => t.term.trim().length > 0)
      .slice(0, 300)
      .map((t) => ({
        term: t.term.trim().slice(0, 60),
        aliases: t.aliases
          .map((a) => a.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 12),
      }));
  }

  await setDoc(doc(db, 'cvSettings', 'main'), payload);
  clearCvTemplateStoreCache();
  return validateCvSettingsDoc(payload) || { ...settings, authorId: authorUid };
}

export async function saveCvSampleAdmin(
  sectorId: string,
  lang: 'en' | 'ne',
  sample: Partial<CvDocumentData>,
  authorUid: string
): Promise<CvSampleOverrideDoc> {
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
  const { db } = await import('./firebase');

  const sanitized: Partial<CvDocumentData> = {
    ...sample,
    personal: sample.personal
      ? {
          ...sample.personal,
          photoDataUrl: '',
        }
      : undefined,
  };
  const sampleJson = JSON.stringify(sanitized);
  if (sampleJson.length > 20480) {
    throw new Error('Sample data exceeds the 20 KB limit. Please shorten some text.');
  }
  if (/data:image\//i.test(sampleJson)) {
    throw new Error('Sample data cannot contain embedded photo data.');
  }

  const sampleId = `${sectorId}_${lang}`;
  const payload = {
    sectorId,
    lang,
    sampleJson,
    updatedAt: serverTimestamp(),
    authorId: authorUid,
  };

  await setDoc(doc(db, 'cvSamples', sampleId), payload);
  clearCvTemplateStoreCache();
  return {
    id: sampleId,
    sectorId,
    lang,
    sample: sanitized,
    authorId: authorUid,
  };
}

export async function deleteCvSampleAdmin(
  sectorId: string,
  lang: 'en' | 'ne'
): Promise<void> {
  const { deleteDoc, doc } = await import('firebase/firestore');
  const { db } = await import('./firebase');
  await deleteDoc(doc(db, 'cvSamples', `${sectorId}_${lang}`));
  clearCvTemplateStoreCache();
}
