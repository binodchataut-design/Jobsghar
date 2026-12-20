import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { CvDocumentData, CvFontFamilyId, LocalizedCvText } from '../../types/cv';
import { deriveCvColorTokens, normalizeHex } from '../../lib/cvColor';
import { CV_FONT_OPTIONS } from '../../lib/cvFonts';
import { A4_WIDTH_PX } from '../../lib/cvPagination';
import { CV_SECTORS, CV_SECTOR_SAMPLES, buildSamplePreviewCv } from '../../lib/cvSamples';
import {
  CV_TEMPLATES,
  getActiveCvTemplates,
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
} from '../../lib/cvTemplates';
import {
  deleteCvTemplateAdmin,
  formatAdminCvWriteError,
  isValidCvTemplateSlug,
  saveCvTemplateAdmin,
  type CvTemplateFirestoreDoc,
  type SaveCvTemplateInput,
} from '../../lib/cvTemplateStore';
import { SITE_COPY } from '../../lib/i18n';
import { useRouter } from '../../lib/router';
import { CvPreviewSheet } from '../cv/CvPreviewSheet';
import { ConfirmDialog } from './ConfirmDialog';

const ADMIN_PREVIEW_ID = '__admin_tpl_preview__';

const DEFAULT_CUSTOM_STYLE: CvTemplateStyle = {
  headingFont: 'poppins',
  nameSize: 'lg',
  headerStyle: 'plain',
  sectionHeadingStyle: 'underline',
  bulletStyle: 'dot',
  photoShape: 'circle',
  density: 'normal',
  skillStyle: 'chips',
};

const LAYOUT_OPTIONS: Array<{ id: CvLayoutKind; label: string; hint: string }> = [
  { id: 'single-column', label: 'Single Column', hint: 'ATS-friendly linear flow' },
  { id: 'sidebar-left', label: 'Left Sidebar', hint: 'Dark/tinted left column + main right' },
  { id: 'sidebar-right', label: 'Right Sidebar', hint: 'Main left + contact/skills right' },
  { id: 'header-band', label: 'Header Band', hint: 'Full-width coloured top header' },
  { id: 'timeline', label: 'Timeline', hint: 'Vertical timeline dots for roles' },
  { id: 'gov-table', label: 'Government Table', hint: 'Structured formal table layout' },
];

function LayoutDiagram({ layout }: { layout: CvLayoutKind }) {
  if (layout === 'sidebar-left') {
    return (
      <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x="2" y="2" width="13" height="48" rx="2" fill="#1E4E8C" />
        <circle cx="8.5" cy="10" r="3.5" fill="#fff" opacity="0.85" />
        <rect x="18" y="6" width="16" height="3" rx="1" fill="#1E4E8C" />
        <rect x="18" y="13" width="18" height="2" rx="1" fill="#CBD5E1" />
        <rect x="18" y="18" width="14" height="2" rx="1" fill="#CBD5E1" />
        <rect x="18" y="26" width="18" height="2" rx="1" fill="#CBD5E1" />
      </svg>
    );
  }
  if (layout === 'sidebar-right') {
    return (
      <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x="25" y="2" width="13" height="48" rx="2" fill="#EAF3FC" />
        <circle cx="31.5" cy="10" r="3.5" fill="#2F73BF" />
        <rect x="4" y="6" width="17" height="3" rx="1" fill="#1E4E8C" />
        <rect x="4" y="13" width="18" height="2" rx="1" fill="#CBD5E1" />
        <rect x="4" y="18" width="15" height="2" rx="1" fill="#CBD5E1" />
        <rect x="4" y="26" width="18" height="2" rx="1" fill="#CBD5E1" />
      </svg>
    );
  }
  if (layout === 'header-band') {
    return (
      <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x="2" y="2" width="36" height="13" rx="2" fill="#2F73BF" />
        <rect x="6" y="6" width="18" height="3" rx="1" fill="#fff" />
        <rect x="6" y="20" width="28" height="2" rx="1" fill="#CBD5E1" />
        <rect x="6" y="25" width="24" height="2" rx="1" fill="#CBD5E1" />
        <rect x="6" y="33" width="28" height="2" rx="1" fill="#CBD5E1" />
      </svg>
    );
  }
  if (layout === 'timeline') {
    return (
      <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x="5" y="5" width="20" height="3" rx="1" fill="#1E4E8C" />
        <line x1="9" y1="14" x2="9" y2="44" stroke="#2F73BF" strokeWidth="1.5" />
        <circle cx="9" cy="17" r="2" fill="#2F73BF" />
        <circle cx="9" cy="29" r="2" fill="#2F73BF" />
        <circle cx="9" cy="40" r="2" fill="#2F73BF" />
        <rect x="14" y="15" width="20" height="2.5" rx="1" fill="#CBD5E1" />
        <rect x="14" y="27" width="18" height="2.5" rx="1" fill="#CBD5E1" />
        <rect x="14" y="38" width="20" height="2.5" rx="1" fill="#CBD5E1" />
      </svg>
    );
  }
  if (layout === 'gov-table') {
    return (
      <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
        <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x="10" y="5" width="20" height="3" rx="1" fill="#1F2A37" />
        <rect x="5" y="12" width="30" height="12" fill="none" stroke="#64748B" strokeWidth="1" />
        <line x1="18" y1="12" x2="18" y2="24" stroke="#64748B" strokeWidth="1" />
        <line x1="5" y1="18" x2="35" y2="18" stroke="#64748B" strokeWidth="1" />
        <rect x="5" y="28" width="30" height="16" fill="none" stroke="#64748B" strokeWidth="1" />
        <line x1="5" y1="34" x2="35" y2="34" stroke="#64748B" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 52" className="w-8 h-10 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="38" height="50" rx="3" fill="#fff" stroke="#CBD5E1" />
      <rect x="5" y="5" width="22" height="3" rx="1" fill="#1E4E8C" />
      <line x1="5" y1="11" x2="35" y2="11" stroke="#CBD5E1" strokeWidth="1" />
      <rect x="5" y="15" width="30" height="2" rx="1" fill="#CBD5E1" />
      <rect x="5" y="20" width="26" height="2" rx="1" fill="#CBD5E1" />
      <rect x="5" y="28" width="16" height="2.5" rx="1" fill="#2F73BF" />
      <rect x="5" y="33" width="30" height="2" rx="1" fill="#CBD5E1" />
      <rect x="5" y="38" width="24" height="2" rx="1" fill="#CBD5E1" />
    </svg>
  );
}

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

interface AdminTemplateRow {
  id: string;
  isBuiltin: boolean;
  hasOverride: boolean;
  enabled: boolean;
  featured: boolean;
  sortOrder: number;
  group: 'modern' | 'government';
  label: LocalizedCvText;
  description: LocalizedCvText;
  badge?: LocalizedCvText;
  sectors: string[];
  defaultAccent: string;
  defaultFontFamily: CvFontFamilyId;
  supportsPhoto: boolean;
  supportsColor: boolean;
  atsFriendly: boolean;
  layout: CvLayoutKind;
  style: CvTemplateStyle;
  docxMode: 'full' | 'simplified';
}

function getBuiltinLabelAndDesc(id: string): {
  label: LocalizedCvText;
  description: LocalizedCvText;
  badge?: LocalizedCvText;
} {
  const enTemplates = SITE_COPY.en.resumeBuilder.templates as Record<
    string,
    { label: string; desc: string; shortLabel?: string; badge?: string }
  >;
  const neTemplates = SITE_COPY.ne.resumeBuilder.templates as Record<
    string,
    { label: string; desc: string; shortLabel?: string; badge?: string }
  >;
  const enEntry = enTemplates[id];
  const neEntry = neTemplates[id];
  return {
    label: {
      en: enEntry?.shortLabel || enEntry?.label || id,
      ne: neEntry?.shortLabel || neEntry?.label || id,
    },
    description: {
      en: enEntry?.desc || '',
      ne: neEntry?.desc || '',
    },
    badge:
      enEntry?.badge && neEntry?.badge
        ? { en: enEntry.badge, ne: neEntry.badge }
        : undefined,
  };
}

function buildAdminRows(overrides: CvTemplateFirestoreDoc[]): AdminTemplateRow[] {
  const ovMap = new Map<string, CvTemplateFirestoreDoc>();
  const customDocs: CvTemplateFirestoreDoc[] = [];

  for (const doc of overrides) {
    if (doc.kind === 'builtin-override') ovMap.set(doc.id, doc);
    else if (doc.kind === 'custom' && !isBuiltinCvTemplateId(doc.id)) customDocs.push(doc);
  }

  const rows: Array<{ row: AdminTemplateRow; baseIdx: number }> = [];

  CV_TEMPLATES.forEach((base, idx) => {
    const ov = ovMap.get(base.id);
    const builtinText = getBuiltinLabelAndDesc(base.id);
    rows.push({
      baseIdx: idx,
      row: {
        id: base.id,
        isBuiltin: true,
        hasOverride: Boolean(ov),
        enabled: ov ? ov.enabled : true,
        featured: ov ? ov.featured : false,
        sortOrder: ov ? ov.sortOrder : idx * 10,
        group: ov ? ov.group : base.group,
        label: ov ? ov.label : builtinText.label,
        description: ov ? ov.description : builtinText.description,
        badge: ov ? ov.badge : builtinText.badge,
        sectors: ov ? ov.sectors : base.sectors,
        defaultAccent: ov ? ov.defaultAccent : base.defaultAccent,
        defaultFontFamily: ov ? ov.defaultFontFamily : base.defaultFontFamily || 'template-default',
        supportsPhoto: ov ? ov.supportsPhoto : base.supportsPhoto,
        supportsColor: ov ? ov.supportsColor : base.supportsColor,
        atsFriendly: ov ? ov.atsFriendly : base.atsFriendly,
        layout: base.layout,
        style: base.style,
        docxMode: ov ? ov.docxMode : base.docxMode,
      },
    });
  });

  customDocs.forEach((doc, idx) => {
    if (!doc.layout || !doc.style) return;
    rows.push({
      baseIdx: CV_TEMPLATES.length + idx,
      row: {
        id: doc.id,
        isBuiltin: false,
        hasOverride: true,
        enabled: doc.enabled,
        featured: doc.featured,
        sortOrder: doc.sortOrder,
        group: doc.group,
        label: doc.label,
        description: doc.description,
        badge: doc.badge,
        sectors: doc.sectors,
        defaultAccent: doc.defaultAccent,
        defaultFontFamily: doc.defaultFontFamily,
        supportsPhoto: doc.supportsPhoto,
        supportsColor: doc.supportsColor,
        atsFriendly: doc.atsFriendly,
        layout: doc.layout,
        style: doc.style,
        docxMode: doc.docxMode,
      },
    });
  });

  rows.sort((a, b) => {
    const aFeat = a.row.featured ? 1 : 0;
    const bFeat = b.row.featured ? 1 : 0;
    if (bFeat !== aFeat) return bFeat - aFeat;
    if (a.row.sortOrder !== b.row.sortOrder) return a.row.sortOrder - b.row.sortOrder;
    return a.baseIdx - b.baseIdx;
  });

  return rows.map((r) => r.row);
}

const TinyThumb = React.memo(function TinyThumb({ row }: { row: AdminTemplateRow }) {
  const sample = useMemo(() => {
    const found =
      CV_SECTOR_SAMPLES.find((s) => row.sectors.includes(s.sector)) || CV_SECTOR_SAMPLES[0];
    const base = buildSamplePreviewCv(found, 'en', row.id, row.supportsPhoto, false);
    return {
      ...base,
      accentHex: row.supportsColor ? row.defaultAccent : undefined,
      fontFamily: row.defaultFontFamily,
    };
  }, [row.id, row.sectors, row.supportsPhoto, row.supportsColor, row.defaultAccent, row.defaultFontFamily]);

  const thumbW = 68;
  const scale = thumbW / A4_WIDTH_PX;
  const thumbH = Math.round(1123 * scale);

  return (
    <div
      className="rounded-lg border border-primary-line bg-white overflow-hidden shrink-0 shadow-2xs"
      style={{ width: thumbW, height: thumbH }}
    >
      <div
        style={{
          width: A4_WIDTH_PX,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
        }}
      >
        <CvPreviewSheet cv={sample} decorativePreview />
      </div>
    </div>
  );
});

export function ResumeTemplatesSubTab({
  user,
  overrides,
  onReload,
  onToast,
  onDirtyChange,
}: {
  user: User;
  overrides: CvTemplateFirestoreDoc[];
  onReload: () => Promise<void>;
  onToast: (type: 'success' | 'error', msg: string) => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { navigate } = useRouter();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'modern' | 'government'>('all');
  const [savingId, setSavingId] = useState<string | null>(null);

  // Add / Edit form state
  const [formMode, setFormMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [editingIsBuiltin, setEditingIsBuiltin] = useState(false);
  const [idTouched, setIdTouched] = useState(false);
  const [draft, setDraft] = useState<SaveCvTemplateInput | null>(null);
  const [hexInput, setHexInput] = useState('#2F73BF');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formSaving, setFormSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminTemplateRow | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminTemplateRow | null>(null);

  const rows = useMemo(() => buildAdminRows(overrides), [overrides]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (groupFilter !== 'all' && r.group !== groupFilter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.label.en.toLowerCase().includes(q) ||
        r.label.ne.toLowerCase().includes(q) ||
        r.sectors.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [rows, search, groupFilter]);

  useEffect(() => {
    onDirtyChange(formMode !== 'closed');
    return () => onDirtyChange(false);
  }, [formMode, onDirtyChange]);

  // Register live preview definition for custom template form
  useEffect(() => {
    if (formMode === 'closed' || !draft || editingIsBuiltin) return;
    const prevList = getActiveCvTemplates();
    const previewDef: CvTemplateDefinition = {
      id: ADMIN_PREVIEW_ID,
      kind: 'custom',
      enabled: true,
      featured: draft.featured,
      sortOrder: draft.sortOrder,
      group: draft.group,
      labelKey: ADMIN_PREVIEW_ID,
      descKey: ADMIN_PREVIEW_ID,
      labelOverride: draft.label,
      descriptionOverride: draft.description,
      badgeOverride: draft.badge,
      sectors: draft.sectors,
      layout: draft.layout || 'single-column',
      style: draft.style || DEFAULT_CUSTOM_STYLE,
      defaultAccent: normalizeHex(draft.defaultAccent) || '#2F73BF',
      defaultFontFamily: draft.defaultFontFamily,
      supportsPhoto: draft.supportsPhoto,
      supportsColor: draft.supportsColor,
      atsFriendly: draft.atsFriendly,
      docxMode: draft.docxMode,
    };
    setActiveCvTemplates([
      ...prevList.filter((t) => t.id !== ADMIN_PREVIEW_ID),
      previewDef,
    ]);
    return () => {
      setActiveCvTemplates(prevList.filter((t) => t.id !== ADMIN_PREVIEW_ID));
    };
  }, [formMode, draft, editingIsBuiltin]);

  const openAddForm = () => {
    setEditingIsBuiltin(false);
    setIdTouched(false);
    setFieldErrors({});
    const nextSort = rows.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10;
    setDraft({
      id: '',
      kind: 'custom',
      enabled: true,
      featured: false,
      sortOrder: nextSort,
      group: 'modern',
      label: { en: '', ne: '' },
      description: { en: '', ne: '' },
      badge: { en: '', ne: '' },
      sectors: ['it'],
      defaultAccent: '#2F73BF',
      defaultFontFamily: 'template-default',
      supportsPhoto: true,
      supportsColor: true,
      atsFriendly: true,
      layout: 'single-column',
      style: { ...DEFAULT_CUSTOM_STYLE },
      docxMode: 'full',
    });
    setHexInput('#2F73BF');
    setFormMode('add');
  };

  const openEditForm = (row: AdminTemplateRow) => {
    setEditingIsBuiltin(row.isBuiltin);
    setIdTouched(true);
    setFieldErrors({});
    setDraft({
      id: row.id,
      kind: row.isBuiltin ? 'builtin-override' : 'custom',
      enabled: row.enabled,
      featured: row.featured,
      sortOrder: row.sortOrder,
      group: row.group,
      label: { ...row.label },
      description: { ...row.description },
      badge: row.badge ? { ...row.badge } : { en: '', ne: '' },
      sectors: [...row.sectors],
      defaultAccent: row.defaultAccent,
      defaultFontFamily: row.defaultFontFamily,
      supportsPhoto: row.supportsPhoto,
      supportsColor: row.supportsColor,
      atsFriendly: row.atsFriendly,
      layout: row.isBuiltin ? undefined : row.layout,
      style: row.isBuiltin ? undefined : { ...row.style },
      docxMode: row.docxMode,
    });
    setHexInput(row.defaultAccent);
    setFormMode('edit');
  };

  const openDuplicateForm = (row: AdminTemplateRow) => {
    setEditingIsBuiltin(false);
    setIdTouched(false);
    setFieldErrors({});
    const copyId = slugifyId(`${row.id}-copy`);
    const nextSort = rows.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 10;
    setDraft({
      id: copyId,
      kind: 'custom',
      enabled: true,
      featured: false,
      sortOrder: nextSort,
      group: row.group,
      label: { en: `${row.label.en} Copy`, ne: `${row.label.ne} (प्रतिलिपि)` },
      description: { ...row.description },
      badge: row.badge ? { ...row.badge } : { en: '', ne: '' },
      sectors: [...row.sectors],
      defaultAccent: row.defaultAccent,
      defaultFontFamily: row.defaultFontFamily,
      supportsPhoto: row.supportsPhoto,
      supportsColor: row.supportsColor,
      atsFriendly: row.atsFriendly,
      layout: row.layout,
      style: { ...row.style },
      docxMode: row.docxMode,
    });
    setHexInput(row.defaultAccent);
    setFormMode('add');
  };

  const quickSaveRow = async (row: AdminTemplateRow, patch: Partial<SaveCvTemplateInput>) => {
    setSavingId(row.id);
    try {
      await saveCvTemplateAdmin(
        {
          id: row.id,
          kind: row.isBuiltin ? 'builtin-override' : 'custom',
          enabled: patch.enabled ?? row.enabled,
          featured: patch.featured ?? row.featured,
          sortOrder: patch.sortOrder ?? row.sortOrder,
          group: row.group,
          label: row.label,
          description: row.description,
          badge: row.badge,
          sectors: row.sectors,
          defaultAccent: row.defaultAccent,
          defaultFontFamily: row.defaultFontFamily,
          supportsPhoto: row.supportsPhoto,
          supportsColor: row.supportsColor,
          atsFriendly: row.atsFriendly,
          layout: row.isBuiltin ? undefined : row.layout,
          style: row.isBuiltin ? undefined : row.style,
          docxMode: row.docxMode,
        },
        user.uid
      );
      await onReload();
      onToast('success', `Updated "${row.label.en}".`);
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleMoveOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= filteredRows.length) return;
    const current = filteredRows[index];
    const neighbor = filteredRows[targetIdx];
    const nextOrder =
      neighbor.sortOrder === current.sortOrder
        ? current.sortOrder + direction * 5
        : neighbor.sortOrder;
    const neighborOrder =
      neighbor.sortOrder === current.sortOrder ? current.sortOrder : current.sortOrder;

    setSavingId(current.id);
    try {
      await quickSaveRow(current, { sortOrder: nextOrder });
      await quickSaveRow(neighbor, { sortOrder: neighborOrder });
    } finally {
      setSavingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSavingId(deleteTarget.id);
    try {
      await deleteCvTemplateAdmin(deleteTarget.id);
      await onReload();
      onToast('success', `Deleted custom template "${deleteTarget.label.en}".`);
      setDeleteTarget(null);
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleConfirmReset = async () => {
    if (!resetTarget) return;
    setSavingId(resetTarget.id);
    try {
      await deleteCvTemplateAdmin(resetTarget.id, user.uid);
      await onReload();
      onToast('success', `Reset "${resetTarget.label.en}" to built-in default.`);
      setResetTarget(null);
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setSavingId(null);
    }
  };

  const validateDraft = (d: SaveCvTemplateInput): Record<string, string> => {
    const errs: Record<string, string> = {};
    const slug = d.id.trim().toLowerCase();
    if (!isValidCvTemplateSlug(slug)) {
      errs.id = 'Use 3–40 lowercase letters, numbers, and hyphens only.';
    } else if (formMode === 'add' && rows.some((r) => r.id === slug)) {
      errs.id = 'This template ID already exists. Choose a unique ID.';
    }
    if (d.label.en.trim().length < 2 || d.label.en.trim().length > 60) {
      errs.labelEn = 'English name must be 2–60 characters.';
    }
    if (d.label.ne.trim().length < 2 || d.label.ne.trim().length > 60) {
      errs.labelNe = 'Nepali name must be 2–60 characters.';
    }
    if (d.description.en.trim().length < 4 || d.description.en.trim().length > 200) {
      errs.descEn = 'English description must be 4–200 characters.';
    }
    if (d.description.ne.trim().length < 4 || d.description.ne.trim().length > 200) {
      errs.descNe = 'Nepali description must be 4–200 characters.';
    }
    if (!normalizeHex(d.defaultAccent)) {
      errs.defaultAccent = 'Enter a valid #RRGGBB hex colour.';
    }
    if (d.badge && (d.badge.en.trim() || d.badge.ne.trim())) {
      if (!d.badge.en.trim() || !d.badge.ne.trim()) {
        errs.badge = 'Fill both English and Nepali badge text, or leave both empty.';
      }
    }
    return errs;
  };

  const compatibilityWarnings = useMemo(() => {
    if (!draft) return [];
    const warns: string[] = [];
    if (draft.supportsPhoto && draft.kind === 'custom' && draft.style?.photoShape === 'none') {
      warns.push(
        'Photo toggle is ON, but Photo Shape is set to "None". Choose a photo shape or turn Photo off.'
      );
    }
    if (draft.group === 'government' && draft.supportsColor) {
      warns.push(
        'Government templates normally stay black & white with no colour picker. You can override this if intended.'
      );
    }
    if (
      draft.kind === 'custom' &&
      draft.atsFriendly &&
      (draft.layout === 'sidebar-left' || draft.layout === 'sidebar-right')
    ) {
      warns.push(
        'Two-column sidebar layouts are usually not marked ATS-friendly. Consider turning ATS-friendly off or using Single Column.'
      );
    }
    return warns;
  }, [draft]);

  const livePreviewCv: CvDocumentData | null = useMemo(() => {
    if (!draft) return null;
    const sample =
      CV_SECTOR_SAMPLES.find((s) => draft.sectors.includes(s.sector)) || CV_SECTOR_SAMPLES[0];
    const tplId = editingIsBuiltin ? draft.id : ADMIN_PREVIEW_ID;
    const built = buildSamplePreviewCv(sample, 'en', tplId, draft.supportsPhoto, false);
    return {
      ...built,
      accentHex: draft.supportsColor ? normalizeHex(draft.defaultAccent) || '#2F73BF' : undefined,
      fontFamily: draft.defaultFontFamily,
    };
  }, [draft, editingIsBuiltin]);

  const handleSaveForm = async (openInGalleryAfter: boolean) => {
    if (!draft) return;
    const errs = validateDraft(draft);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setFormSaving(true);
    try {
      await saveCvTemplateAdmin(draft, user.uid);
      await onReload();
      onToast(
        'success',
        formMode === 'add'
          ? `Created template "${draft.label.en}".`
          : `Saved changes to "${draft.label.en}".`
      );
      setFormMode('closed');
      setDraft(null);
      if (openInGalleryAfter) {
        navigate('/resume-builder');
      }
    } catch (err) {
      onToast('error', formatAdminCvWriteError(err));
    } finally {
      setFormSaving(false);
    }
  };

  if (formMode !== 'closed' && draft) {
    const colorTokens = deriveCvColorTokens(normalizeHex(draft.defaultAccent) || '#2F73BF');
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-primary-line">
          <div>
            <h3 className="font-heading text-lg font-bold text-[#1E4E8C]">
              {formMode === 'add'
                ? 'Add Custom CV Template'
                : editingIsBuiltin
                  ? `Edit Built-in Template Override: ${draft.id}`
                  : `Edit Custom Template: ${draft.id}`}
            </h3>
            <p className="text-xs text-[#5B6B7E]">
              {editingIsBuiltin
                ? 'Built-in layouts stay in code. You can override labels, group, sectors, default colour/font, and visibility.'
                : 'Uses the built-in layout engines and style tokens with live A4 preview.'}
            </p>
          </div>
          <button
            type="button"
            disabled={formSaving}
            onClick={() => {
              setFormMode('closed');
              setDraft(null);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line text-xs font-semibold text-[#5B6B7E] hover:bg-[#EAF3FC] cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Cancel</span>
          </button>
        </div>

        {compatibilityWarnings.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-1">
            {compatibilityWarnings.map((w) => (
              <p key={w} className="text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <div className="xl:col-span-7 space-y-4 bg-white rounded-2xl border border-primary-line p-4 sm:p-5">
            {/* ID + Group + SortOrder */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Template ID (slug) *
                </label>
                <input
                  type="text"
                  value={draft.id}
                  disabled={formMode === 'edit'}
                  onChange={(e) => {
                    setIdTouched(true);
                    setDraft({ ...draft, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') });
                  }}
                  placeholder="e.g. nepal-ngo-modern"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm disabled:bg-primary-soft disabled:text-[#5B6B7E]"
                />
                {fieldErrors.id && <p className="text-xs text-rose-600 mt-1">{fieldErrors.id}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">Group *</label>
                <select
                  value={draft.group}
                  onChange={(e) => {
                    const nextGroup = e.target.value as 'modern' | 'government';
                    setDraft((prev) => {
                      if (!prev) return prev;
                      if (nextGroup === 'government') {
                        setHexInput('#111111');
                        return {
                          ...prev,
                          group: nextGroup,
                          defaultAccent: '#111111',
                          supportsColor: false,
                        };
                      }
                      return { ...prev, group: nextGroup };
                    });
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm bg-white"
                >
                  <option value="modern">Modern &amp; Professional</option>
                  <option value="government">Lok Sewa &amp; Government</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">Sort Order</label>
                <input
                  type="number"
                  value={draft.sortOrder}
                  onChange={(e) => setDraft({ ...draft, sortOrder: Number(e.target.value) || 0 })}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                />
              </div>
            </div>

            {/* English & Nepali Names */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  English Name *
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.label.en}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => {
                      if (!prev) return prev;
                      return {
                        ...prev,
                        id: formMode === 'add' && !idTouched ? slugifyId(val) : prev.id,
                        label: { ...prev.label, en: val },
                      };
                    });
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                />
                {fieldErrors.labelEn && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.labelEn}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Nepali Name (नेपाली) *
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.label.ne}
                  onChange={(e) =>
                    setDraft({ ...draft, label: { ...draft.label, ne: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
                />
                {fieldErrors.labelNe && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.labelNe}</p>
                )}
              </div>
            </div>

            {/* English & Nepali Descriptions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  English Description *
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={draft.description.en}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      description: { ...draft.description, en: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-primary-line text-sm"
                />
                {fieldErrors.descEn && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.descEn}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Nepali Description (नेपाली) *
                </label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={draft.description.ne}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      description: { ...draft.description, ne: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
                />
                {fieldErrors.descNe && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.descNe}</p>
                )}
              </div>
            </div>

            {/* Optional Badge */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Optional Badge (English)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.badge?.en || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      badge: { en: e.target.value, ne: draft.badge?.ne || '' },
                    })
                  }
                  placeholder="e.g. Popular"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Optional Badge (Nepali)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.badge?.ne || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      badge: { en: draft.badge?.en || '', ne: e.target.value },
                    })
                  }
                  placeholder="जस्तै: लोकप्रिय"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
                />
              </div>
              {fieldErrors.badge && (
                <p className="sm:col-span-2 text-xs text-rose-600">{fieldErrors.badge}</p>
              )}
            </div>

            {/* Sectors Multi-Select */}
            <div>
              <span className="block text-xs font-semibold text-[#1F2A37] mb-1.5">
                Sectors (select up to 12)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CV_SECTORS.map((sec) => {
                  const active = draft.sectors.includes(sec.id);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setDraft((prev) => {
                          if (!prev) return prev;
                          const exists = prev.sectors.includes(sec.id);
                          return {
                            ...prev,
                            sectors: exists
                              ? prev.sectors.filter((s) => s !== sec.id)
                              : [...prev.sectors, sec.id].slice(0, 12),
                          };
                        });
                      }}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1E4E8C] text-white border-[#1E4E8C]'
                          : 'bg-primary-soft text-[#1F2A37] border-primary-line hover:border-[#2F73BF]'
                      }`}
                    >
                      {SITE_COPY.en.resumeBuilder.gallery.sectors[sec.id]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom-only Layout & Style Tokens */}
            {draft.kind === 'custom' && draft.style && (
              <div className="space-y-4 pt-3 border-t border-[#EEF4FB]">
                <div>
                  <span className="block text-xs font-semibold text-[#1F2A37] mb-2">
                    Layout Engine *
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {LAYOUT_OPTIONS.map((opt) => {
                      const active = draft.layout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraft({ ...draft, layout: opt.id })}
                          className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                            active
                              ? 'border-[#2F73BF] bg-[#EAF3FC] ring-2 ring-[#2F73BF]/30'
                              : 'border-primary-line bg-white hover:border-[#4A90D9]'
                          }`}
                        >
                          <LayoutDiagram layout={opt.id} />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1F2A37] truncate">{opt.label}</p>
                            <p className="text-[11px] text-[#5B6B7E] line-clamp-2">{opt.hint}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Heading Font
                    </label>
                    <select
                      value={draft.style.headingFont}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, headingFont: e.target.value as CvHeadingFont },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="poppins">Poppins (Modern)</option>
                      <option value="inter">Inter (Clean Sans)</option>
                      <option value="serif">Serif (Formal)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Name Size
                    </label>
                    <select
                      value={draft.style.nameSize}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, nameSize: e.target.value as CvNameSize },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                      <option value="xl">Extra Large</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Header Style
                    </label>
                    <select
                      value={draft.style.headerStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, headerStyle: e.target.value as CvHeaderStyle },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="plain">Plain</option>
                      <option value="band">Coloured Band</option>
                      <option value="rounded">Rounded Band</option>
                      <option value="split">Split Header</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Section Headings
                    </label>
                    <select
                      value={draft.style.sectionHeadingStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: {
                            ...draft.style!,
                            sectionHeadingStyle: e.target.value as CvSectionHeadingStyle,
                          },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="underline">Underline</option>
                      <option value="left-bar">Left Accent Bar</option>
                      <option value="filled-chip">Filled Chip</option>
                      <option value="small-caps">Small Caps</option>
                      <option value="boxed">Boxed</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Bullet Style
                    </label>
                    <select
                      value={draft.style.bulletStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, bulletStyle: e.target.value as CvBulletStyle },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="dot">Dot (•)</option>
                      <option value="dash">Dash (–)</option>
                      <option value="check">Check (✓)</option>
                      <option value="square">Square (▪)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Photo Shape
                    </label>
                    <select
                      value={draft.style.photoShape}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, photoShape: e.target.value as CvPhotoShape },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="circle">Circle</option>
                      <option value="rounded-square">Rounded Square</option>
                      <option value="square">Square</option>
                      <option value="passport-box">Passport Box</option>
                      <option value="none">None</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Density
                    </label>
                    <select
                      value={draft.style.density}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, density: e.target.value as CvDensity },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="normal">Normal</option>
                      <option value="compact">Compact</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                      Skill Style
                    </label>
                    <select
                      value={draft.style.skillStyle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          style: { ...draft.style!, skillStyle: e.target.value as CvSkillStyle },
                        })
                      }
                      className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border border-primary-line text-xs bg-white"
                    >
                      <option value="chips">Chips</option>
                      <option value="bars">Level Bars</option>
                      <option value="plain-list">Plain List</option>
                      <option value="two-columns">Two Columns</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Default Colour, Font & DOCX Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#EEF4FB]">
              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Default Accent Colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={normalizeHex(draft.defaultAccent) || '#2F73BF'}
                    onChange={(e) => {
                      setHexInput(e.target.value.toUpperCase());
                      setDraft({ ...draft, defaultAccent: e.target.value.toUpperCase() });
                    }}
                    className="w-11 h-11 rounded-lg border border-primary-line cursor-pointer p-0.5 bg-white shrink-0"
                    aria-label="Pick default colour"
                  />
                  <input
                    type="text"
                    value={hexInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setHexInput(val);
                      const norm = normalizeHex(val);
                      if (norm) setDraft({ ...draft, defaultAccent: norm });
                    }}
                    placeholder="#2F73BF"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
                  />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold"
                    style={{
                      backgroundColor: colorTokens.accent,
                      color: colorTokens.textOnAccent,
                    }}
                  >
                    Band contrast OK
                  </span>
                  <span className="text-[11px] font-semibold" style={{ color: colorTokens.readableAccent }}>
                    Readable text
                  </span>
                </div>
                {fieldErrors.defaultAccent && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.defaultAccent}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">
                  Default Font
                </label>
                <select
                  value={draft.defaultFontFamily}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultFontFamily: e.target.value as CvFontFamilyId })
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs bg-white"
                >
                  {CV_FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F2A37] mb-1">DOCX Mode</label>
                <select
                  value={draft.docxMode}
                  onChange={(e) =>
                    setDraft({ ...draft, docxMode: e.target.value as 'full' | 'simplified' })
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs bg-white"
                >
                  <option value="full">Full layout</option>
                  <option value="simplified">Simplified single-column</option>
                </select>
              </div>
            </div>

            {/* Boolean Toggles */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              {(
                [
                  ['enabled', 'Enabled (visible)'],
                  ['featured', 'Featured'],
                  ['supportsPhoto', 'Supports Photo'],
                  ['supportsColor', 'Colour Picker'],
                  ['atsFriendly', 'ATS-Friendly'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-[#1F2A37] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft[key])}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                    className="w-4 h-4 rounded border-primary-line text-[#1E4E8C]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#EEF4FB]">
              <button
                type="button"
                disabled={formSaving}
                onClick={() => void handleSaveForm(false)}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{formSaving ? 'Saving...' : 'Save template'}</span>
              </button>
              <button
                type="button"
                disabled={formSaving}
                onClick={() => void handleSaveForm(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Save and view in gallery</span>
              </button>
            </div>
          </div>

          {/* Live Preview Column */}
          <div className="xl:col-span-5 bg-[#EAF3FC] rounded-2xl border border-primary-line p-4 space-y-2.5 xl:sticky xl:top-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[#1E4E8C]">
                Live A4 Preview
              </span>
              <span className="text-[11px] text-[#5B6B7E]">Sample data</span>
            </div>
            {livePreviewCv && (
              <div className="bg-white rounded-xl border border-[#D4E6FA] overflow-hidden shadow-sm mx-auto max-w-[420px]">
                <div
                  className="relative w-full overflow-hidden"
                  style={{ aspectRatio: '794 / 1123' }}
                >
                  <div
                    style={{
                      width: A4_WIDTH_PX,
                      transform: 'scale(0.51)',
                      transformOrigin: 'top left',
                      pointerEvents: 'none',
                    }}
                  >
                    <CvPreviewSheet cv={livePreviewCv} decorativePreview />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Search + Group Filter + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#5B6B7E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates by name, ID, or sector..."
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-primary-line bg-white text-sm"
            />
          </div>
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F7FD] border border-primary-line">
            {(['all', 'government', 'modern'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                  groupFilter === g
                    ? 'bg-[#1E4E8C] text-white'
                    : 'text-[#1E4E8C] hover:bg-white/70'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4E8C] hover:bg-[#2F73BF] text-white text-sm font-semibold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add template</span>
        </button>
      </div>

      {/* Templates Table/List */}
      <div className="space-y-2.5">
        {filteredRows.map((row, idx) => {
          const isBusy = savingId === row.id;
          return (
            <div
              key={row.id}
              className={`bg-white rounded-2xl border p-3.5 flex flex-col md:flex-row md:items-center gap-4 transition-colors ${
                row.enabled ? 'border-primary-line' : 'border-amber-200 bg-amber-50/30 opacity-85'
              }`}
            >
              <div className="flex items-start gap-3.5 flex-1 min-w-0">
                <TinyThumb row={row} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-sm font-bold text-[#1F2A37]">
                      {row.label.en}
                    </span>
                    <span className="text-xs text-[#5B6B7E] font-mono">({row.id})</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        row.group === 'government'
                          ? 'bg-[#FFF7E6] text-[#8A5200] border border-[#F5A623]/40'
                          : 'bg-[#EAF3FC] text-[#1E4E8C]'
                      }`}
                    >
                      {row.group === 'government' ? 'Government' : 'Modern'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F4F7FA] text-[#5B6B7E]">
                      {row.isBuiltin
                        ? row.hasOverride
                          ? 'Built-in (overridden)'
                          : 'Built-in'
                        : 'Custom'}
                    </span>
                  </div>
                  <p className="text-xs text-[#5B6B7E] line-clamp-1">{row.description.en}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5B6B7E]">
                    <span>Sectors: {row.sectors.join(', ') || 'All'}</span>
                    <span>•</span>
                    <span>Order: {row.sortOrder}</span>
                  </div>
                </div>
              </div>

              {/* Row Controls */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void quickSaveRow(row, { enabled: !row.enabled })}
                  aria-pressed={row.enabled}
                  className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                    row.enabled
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {row.enabled ? 'Enabled' : 'Disabled'}
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void quickSaveRow(row, { featured: !row.featured })}
                  aria-label={row.featured ? 'Unfeature template' : 'Feature template'}
                  aria-pressed={row.featured}
                  title="Featured"
                  className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border cursor-pointer disabled:opacity-50 ${
                    row.featured
                      ? 'bg-[#FFF7E6] border-[#F5A623] text-[#B45309]'
                      : 'bg-white border-primary-line text-[#5B6B7E] hover:bg-[#EAF3FC]'
                  }`}
                >
                  <Star className={`w-4 h-4 ${row.featured ? 'fill-[#F5A623]' : ''}`} />
                </button>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isBusy || idx === 0}
                    onClick={() => void handleMoveOrder(idx, -1)}
                    aria-label="Move template up"
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-primary-line text-[#1E4E8C] hover:bg-[#EAF3FC] cursor-pointer disabled:opacity-35"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || idx === filteredRows.length - 1}
                    onClick={() => void handleMoveOrder(idx, 1)}
                    aria-label="Move template down"
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-primary-line text-[#1E4E8C] hover:bg-[#EAF3FC] cursor-pointer disabled:opacity-35"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => openEditForm(row)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl bg-[#EAF3FC] hover:bg-primary-tint text-[#1E4E8C] text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                {row.isBuiltin ? (
                  row.hasOverride && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setResetTarget(row)}
                      title="Reset to built-in default"
                      className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openDuplicateForm(row)}
                      title="Duplicate template"
                      aria-label={`Duplicate ${row.label.en}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-primary-line text-[#1E4E8C] hover:bg-[#EAF3FC] cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(row)}
                      title="Delete custom template"
                      aria-label={`Delete ${row.label.en}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete custom template?"
        message={`This permanently deletes "${deleteTarget?.label.en || ''}" (${deleteTarget?.id || ''}). Visitors with this template in a saved draft will safely fall back to Classic.`}
        confirmLabel="Delete template"
        cancelLabel="Cancel"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="Reset built-in template?"
        message={`Remove Firestore overrides for "${resetTarget?.label.en || ''}" and restore the built-in defaults?`}
        confirmLabel="Reset to default"
        cancelLabel="Cancel"
        onCancel={() => setResetTarget(null)}
        onConfirm={() => void handleConfirmReset()}
      />
    </div>
  );
}
