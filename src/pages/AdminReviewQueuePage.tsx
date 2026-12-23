import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Globe,
  Inbox,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DraftConfidence,
  DraftContentType,
  DraftStatus,
  StagingDraft,
} from '../types/draft';
import {
  BLOG_CATEGORIES,
  EXPERIENCE_YEARS_OPTIONS,
  GENDER_PREFERENCE_OPTIONS,
  JOB_CATEGORIES,
  TENDER_SECTORS,
  VACANCY_COUNT_OPTIONS,
} from '../types/portal';
import { CONFIGURED_AGENT_SOURCES } from '../lib/agentSources';
import {
  auth,
  checkIsAdminUser,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../lib/firebase';
import {
  approveAndPublishDraftAdmin,
  createDraftAdmin,
  deleteDraftAdmin,
  fetchAgentSourceStatsAdmin,
  fetchAllDraftsAdmin,
  fetchLatestNewsroomRunAdmin,
  normalizeBlogCategory,
  normalizeJobCategory,
  normalizeTenderSector,
  rejectDraftAdmin,
  updateDraftAdmin,
  type AgentSourceStat,
  type NewsroomRunSummary,
} from '../lib/draftStore';
import { Link } from '../lib/router';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { DraftPublicPreview } from '../components/admin/DraftPublicPreview';
import { IconPod } from '../components/ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';

const REJECT_REASONS = [
  'Duplicate',
  'Low Quality',
  'Expired',
  'Scam / Unverified',
  'Wrong Category',
];

function formatDraftError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (/permission[_ -]?denied|missing or insufficient permissions/i.test(msg)) {
    return 'Permission denied. Publish the updated firestore.rules in Firebase Console first.';
  }
  return msg || 'Operation failed. Please try again.';
}

function formatNepalDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso || 'Unknown';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return iso;
  }
}

function getNextScheduledNepalRunLabel(): string {
  // Schedule is every 6 hours at 00:00, 06:00, 12:00, 18:00 Nepal time (UTC+05:45)
  const nptOffsetMs = (5 * 60 + 45) * 60 * 1000;
  const nowNpt = new Date(Date.now() + nptOffsetMs);
  const h = nowNpt.getUTCHours();
  const nextSlot = h < 6 ? 6 : h < 12 ? 12 : h < 18 ? 18 : 24;
  const displayHour = nextSlot % 24;
  const hh = String(displayHour).padStart(2, '0');
  const dayNote = nextSlot === 24 ? ' (midnight)' : '';
  return `${hh}:00 Nepal time${dayNote}`;
}

function isRunOlderThan8Hours(iso: string | undefined): boolean {
  if (!iso) return true;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return true;
  return Date.now() - ms > 8 * 3600 * 1000;
}

function ConfidencePill({ score }: { score: DraftConfidence }) {
  if (score === 'green') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
        <span className="w-2 h-2 rounded-full bg-emerald-500" />
        Green
      </span>
    );
  }
  if (score === 'yellow') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
        <span className="w-2 h-2 rounded-full bg-[#F5A623]" />
        Yellow
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200">
      <span className="w-2 h-2 rounded-full bg-rose-500" />
      Red
    </span>
  );
}

export function AdminReviewQueuePage({
  onDataChanged,
}: {
  onDataChanged?: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState('');

  const [drafts, setDrafts] = useState<StagingDraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string; livePath?: string } | null>(null);

  // Filters
  const [typeFilter, setTypeFilter] = useState<'all' | DraftContentType>('all');
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | DraftConfidence>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DraftStatus>('pending');

  // Selected draft for inline editing / public preview
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<StagingDraft | null>(null);
  const [viewMode, setViewMode] = useState<'edit' | 'preview'>('edit');
  const [copiedField, setCopiedField] = useState<'fb' | 'tg' | null>(null);

  // Bulk selection + Reject panel + Import JSON modal + Delete confirm
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [sourcesPanelOpen, setSourcesPanelOpen] = useState(false);
  const [sourceStats, setSourceStats] = useState<Record<string, AgentSourceStat>>({});
  const [latestRun, setLatestRun] = useState<NewsroomRunSummary | null>(null);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!active) return;
      if (!u) {
        setUser(null);
        setAuthChecked(true);
        return;
      }
      const isAdmin = await checkIsAdminUser(u);
      if (!active) return;
      if (!isAdmin) {
        setAuthError('This Google account is not an authorized JobsGhar administrator.');
        setUser(null);
        await signOutAdmin();
      } else {
        setAuthError('');
        setUser(u);
      }
      setAuthChecked(true);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    try {
      const [items, stats, runSummary] = await Promise.all([
        fetchAllDraftsAdmin(),
        fetchAgentSourceStatsAdmin().catch(() => ({} as Record<string, AgentSourceStat>)),
        fetchLatestNewsroomRunAdmin().catch(() => null),
      ]);
      setDrafts(items);
      setSourceStats(stats);
      setLatestRun(runSummary);
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadDrafts();
    }
  }, [user, loadDrafts]);

  const filteredDrafts = useMemo(() => {
    const confRank = (c: DraftConfidence) => (c === 'green' ? 0 : c === 'yellow' ? 1 : 2);
    const filtered = drafts.filter((d) => {
      if (typeFilter !== 'all' && d.type !== typeFilter) return false;
      if (confidenceFilter !== 'all' && d.confidence_score !== confidenceFilter) return false;
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending') {
          if (d.status !== 'pending' && d.status !== 'draft') return false;
        } else if (d.status !== statusFilter) {
          return false;
        }
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      const rankA = typeof a.priority_rank === 'number' ? a.priority_rank : a.apply_route === 'direct' ? 1 : a.apply_route === 'portal' ? 2 : 3;
      const rankB = typeof b.priority_rank === 'number' ? b.priority_rank : b.apply_route === 'direct' ? 1 : b.apply_route === 'portal' ? 2 : 3;
      if (rankA !== rankB) return rankA - rankB;
      const cDiff = confRank(a.confidence_score) - confRank(b.confidence_score);
      if (cDiff !== 0) return cDiff;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  }, [drafts, typeFilter, confidenceFilter, statusFilter]);

  const normalizeCategoryForType = (type: DraftContentType, cat: string): string => {
    if (type === 'tender') return normalizeTenderSector(cat);
    if (type === 'blog') return normalizeBlogCategory(cat);
    return normalizeJobCategory(cat);
  };

  // Keep selection valid
  useEffect(() => {
    if (filteredDrafts.length === 0) {
      setSelectedId(null);
      setEditDraft(null);
      return;
    }
    const found = filteredDrafts.find((d) => d.id === selectedId);
    if (!found) {
      const first = filteredDrafts[0];
      setSelectedId(first.id);
      setEditDraft({
        ...first,
        category: normalizeCategoryForType(first.type, first.category),
        requirements: [...first.requirements],
        keywords: [...first.keywords],
      });
    }
  }, [filteredDrafts, selectedId]);

  const selectDraft = (d: StagingDraft) => {
    setSelectedId(d.id);
    setEditDraft({
      ...d,
      category: normalizeCategoryForType(d.type, d.category),
      requirements: [...d.requirements],
      keywords: [...d.keywords],
    });
    setRejectOpen(false);
  };

  const handleSignIn = async () => {
    setAuthError('');
    try {
      const signedIn = await signInAdminWithGoogle();
      const ok = await checkIsAdminUser(signedIn);
      if (!ok) {
        await signOutAdmin();
        setAuthError('This Google account is not authorized as an admin.');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleImportJson = async () => {
    setImportError('');
    try {
      const parsed = JSON.parse(importJsonText);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      if (items.length === 0) {
        setImportError('Paste at least one draft JSON object.');
        return;
      }
      setBusyAction('import');
      let count = 0;
      let skipped = 0;
      for (const raw of items) {
        if (!raw || typeof raw !== 'object' || !raw.title) continue;
        const res = await createDraftAdmin({
          type: raw.type === 'tender' || raw.type === 'blog' ? raw.type : 'job',
          status: 'pending',
          confidence_score:
            raw.confidence_score === 'green' || raw.confidence_score === 'red'
              ? raw.confidence_score
              : 'yellow',
          confidence_notes: Array.isArray(raw.confidence_notes) ? raw.confidence_notes.map(String) : ['Imported via JSON'],
          source_url: String(raw.source_url || 'https://jobsghar.com'),
          source_name: String(raw.source_name || 'JSON Import'),
          dedupe_hash: String(raw.dedupe_hash || ''),
          title: String(raw.title),
          organization: String(raw.organization || 'Nepal Organization'),
          location: String(raw.location || 'Kathmandu'),
          category: String(raw.category || 'Other'),
          deadline_ad: String(raw.deadline_ad || ''),
          deadline_bs: raw.deadline_bs ? String(raw.deadline_bs) : undefined,
          summary_en: String(raw.summary_en || raw.title),
          summary_np: String(raw.summary_np || ''),
          requirements: Array.isArray(raw.requirements) ? raw.requirements.map(String) : [],
          requirements_text: raw.requirements_text ? String(raw.requirements_text) : undefined,
          about_company: raw.about_company ? String(raw.about_company) : undefined,
          job_type: raw.job_type ? String(raw.job_type) : undefined,
          experience_level: raw.experience_level ? String(raw.experience_level) : undefined,
          vacancy_count: raw.vacancy_count ? String(raw.vacancy_count) : undefined,
          gender: raw.gender ? String(raw.gender) : undefined,
          experience_years: raw.experience_years ? String(raw.experience_years) : undefined,
          salary: raw.salary ? String(raw.salary) : undefined,
          notice_number: raw.notice_number ? String(raw.notice_number) : undefined,
          estimated_budget: raw.estimated_budget ? String(raw.estimated_budget) : undefined,
          how_to_apply: String(raw.how_to_apply || ''),
          contact_phone: raw.contact_phone ? String(raw.contact_phone) : undefined,
          seo_title: String(raw.seo_title || raw.title).slice(0, 60),
          meta_description: String(raw.meta_description || raw.summary_en || raw.title).slice(0, 155),
          slug: String(raw.slug || ''),
          keywords: Array.isArray(raw.keywords) ? raw.keywords.map(String) : [],
          logo_url: raw.logo_url ? String(raw.logo_url) : undefined,
          cover_image_url: raw.cover_image_url ? String(raw.cover_image_url) : undefined,
          social_card_url: raw.social_card_url ? String(raw.social_card_url) : undefined,
          social_caption_fb: String(raw.social_caption_fb || ''),
          social_caption_tg: String(raw.social_caption_tg || ''),
        });
        if (res.duplicate) skipped++;
        else count++;
      }
      setImportModalOpen(false);
      setImportJsonText('');
      setStatusFilter('pending');
      await loadDrafts();
      setToast({
        type: 'success',
        text: `Imported ${count} new draft(s) (skipped ${skipped} duplicate(s)).`,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid JSON.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveEdits = async () => {
    if (!editDraft) return;
    setBusyAction('save');
    try {
      await updateDraftAdmin(editDraft);
      await loadDrafts();
      setToast({ type: 'success', text: `Saved edits to "${editDraft.title}".` });
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveAndPublish = async () => {
    if (!editDraft || !user) return;
    const cleanDeadline = (editDraft.deadline_ad || '').trim();
    if (editDraft.type === 'job' || editDraft.type === 'tender') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDeadline)) {
        setToast({
          type: 'error',
          text: `Please enter a valid ${editDraft.type === 'tender' ? 'closing date' : 'deadline'} (YYYY-MM-DD) before approving.`,
        });
        return;
      }
      if (Number(cleanDeadline.slice(0, 4)) >= 2070) {
        setToast({
          type: 'error',
          text: `The ${editDraft.type === 'tender' ? 'closing date' : 'deadline'} (${cleanDeadline}) looks like a Nepali BS date. Please enter the AD date (YYYY-MM-DD) before approving.`,
        });
        return;
      }
    }
    setBusyAction('approve');
    setToast(null);
    try {
      const { livePath } = await approveAndPublishDraftAdmin(editDraft, user);
      await loadDrafts();
      onDataChanged?.();
      setToast({
        type: 'success',
        text: `Approved & published "${editDraft.title}" to live site (sitemap updates automatically).`,
        livePath,
      });
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!editDraft || !user) return;
    setBusyAction('reject');
    setToast(null);
    try {
      await rejectDraftAdmin(editDraft, rejectReason, user);
      setRejectOpen(false);
      await loadDrafts();
      setToast({
        type: 'success',
        text: `Rejected "${editDraft.title}" (${rejectReason}) and logged source domain to source_quality_log.`,
      });
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmId) return;
    setBusyAction('delete');
    try {
      await deleteDraftAdmin(deleteConfirmId);
      setCheckedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteConfirmId);
        return next;
      });
      setDeleteConfirmId(null);
      await loadDrafts();
      setToast({ type: 'success', text: 'Deleted draft permanently.' });
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleCheckedCount = useMemo(
    () => filteredDrafts.filter((d) => checkedIds.has(d.id)).length,
    [filteredDrafts, checkedIds]
  );

  const allVisibleChecked =
    filteredDrafts.length > 0 && visibleCheckedCount === filteredDrafts.length;

  const toggleSelectAll = () => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleChecked) {
        for (const d of filteredDrafts) next.delete(d.id);
      } else {
        for (const d of filteredDrafts) next.add(d.id);
      }
      return next;
    });
  };

  const handleConfirmBulkDelete = async () => {
    const idsToDelete = filteredDrafts
      .map((d) => d.id)
      .filter((id) => checkedIds.has(id));
    if (idsToDelete.length === 0) {
      setBulkDeleteConfirmOpen(false);
      return;
    }
    setBusyAction('bulk-delete');
    setToast(null);
    try {
      for (const id of idsToDelete) {
        await deleteDraftAdmin(id);
      }
      setCheckedIds((prev) => {
        const next = new Set(prev);
        for (const id of idsToDelete) next.delete(id);
        return next;
      });
      setBulkDeleteConfirmOpen(false);
      await loadDrafts();
      setToast({
        type: 'success',
        text: `Deleted ${idsToDelete.length} selected draft(s) permanently.`,
      });
    } catch (err) {
      setToast({ type: 'error', text: formatDraftError(err) });
    } finally {
      setBusyAction(null);
    }
  };

  const copyCaption = async (which: 'fb' | 'tg', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(which);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const counts = useMemo(() => {
    const pending = drafts.filter((d) => d.status === 'pending' || d.status === 'draft');
    return {
      all: pending.length,
      job: pending.filter((d) => d.type === 'job').length,
      tender: pending.filter((d) => d.type === 'tender').length,
      blog: pending.filter((d) => d.type === 'blog').length,
    };
  }, [drafts]);

  if (!authChecked) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-surface rounded-2xl border border-primary-line p-8 text-center space-y-4 shadow-sm">
          <IconPod
            size="lg"
            look="soft"
            tone={ICON_TONE_META.verified.tone}
            icon={ShieldCheck}
            className="mx-auto"
          />
          <h1 className="font-heading text-xl font-bold text-primary-text">
            Newsroom Review Queue (Admin Only)
          </h1>
          <p className="text-sm text-muted">
            Sign in with the verified administrator Google account to review, edit, and publish
            staged agent drafts.
          </p>
          {authError && (
            <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 rounded-xl p-3">
              {authError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary-dark hover:bg-primary text-white text-sm font-semibold cursor-pointer"
          >
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Header Bar */}
      <div className="bg-surface rounded-2xl border border-primary-line p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-primary-soft text-primary-text text-xs font-semibold hover:bg-primary-tint"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Admin</span>
            </Link>
            <h1 className="font-heading text-xl sm:text-2xl font-bold text-primary-text">
              Newsroom Review Queue
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF7E6] text-[#8A5200] border border-[#F5A623]/40">
              {counts.all} Pending
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted">
            Automated agent drafts stage here first. Nothing goes live until you review and approve.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted">
            <span>
              <strong className="font-semibold text-ink">Last newsroom run:</strong>{' '}
              {latestRun?.finished_at
                ? `${formatNepalDateTime(latestRun.finished_at)} Nepal time - ${latestRun.jobs_staged} jobs, ${latestRun.tenders_staged} RFQ, ${latestRun.blogs_staged} blogs staged`
                : 'Not recorded yet'}
            </span>
            <span className="text-[#DCE8F6]" aria-hidden="true">|</span>
            <span>
              <strong className="font-semibold text-ink">Next scheduled run:</strong> about{' '}
              {getNextScheduledNepalRunLabel()}
            </span>
          </div>
          {isRunOlderThan8Hours(latestRun?.finished_at) && (
            <p className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium mt-1">
              <AlertTriangle className="w-3.5 h-3.5 text-[#F5A623] shrink-0" />
              <span>Newsroom has not run recently - check GitHub Actions</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => {
              setImportError('');
              setImportModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint border border-[#D4E6FA] text-primary-text text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>Import Draft JSON</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadDrafts()}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-surface hover:bg-primary-soft border border-primary-line text-primary-text text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Toast Banner */}
      {toast && (
        <div
          role="status"
          className={`rounded-xl border p-3.5 text-sm flex flex-wrap items-center justify-between gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-700 dark:text-rose-300" />
            )}
            <span>{toast.text}</span>
            {toast.livePath && (
              <Link
                to={toast.livePath}
                className="inline-flex items-center gap-1 font-semibold underline text-primary-text"
              >
                <span>View live page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Configured Agent Sources Panel */}
      <div className="bg-surface rounded-2xl border border-primary-line overflow-hidden shadow-2xs">
        <button
          type="button"
          aria-expanded={sourcesPanelOpen}
          onClick={() => setSourcesPanelOpen((prev) => !prev)}
          className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-primary-soft cursor-pointer transition-colors"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Globe className="w-4 h-4 text-primary shrink-0" />
            <span className="font-heading text-sm font-bold text-primary-text">
              Configured Agent Sources ({CONFIGURED_AGENT_SOURCES.length})
            </span>
            <span className="text-xs text-muted">
              4 Official Tenders &amp; Lok Sewa · 10 Nepali Job Portals · 4 Blog Topic Discovery
            </span>
          </div>
          {sourcesPanelOpen ? (
            <ChevronUp className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>

        {sourcesPanelOpen && (
          <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-[#EEF4FB] grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                {
                  tier: 1 as const,
                  heading: 'Tier 1: Official Tenders & Lok Sewa',
                  badgeClass: 'bg-[#FFF7E6] text-[#8A5200] border-[#F5A623]/40',
                },
                {
                  tier: 2 as const,
                  heading: 'Tier 2: Top 10 Nepali Job Portals',
                  badgeClass: 'bg-primary-soft text-primary-text border-primary-line',
                },
                {
                  tier: 3 as const,
                  heading: 'Tier 3: Blog Topic Discovery (Headings Only)',
                  badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                },
              ] as const
            ).map(({ tier, heading, badgeClass }) => (
              <div key={tier} className="space-y-2">
                <p
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}
                >
                  {heading}
                </p>
                <ul className="space-y-2 text-xs">
                  {CONFIGURED_AGENT_SOURCES.filter((s) => s.tier === tier).map((src) => {
                    const st = sourceStats[src.id];
                    const hasError = Boolean(st?.last_error);
                    const hasRun = Boolean(st?.last_run_at);
                    const ok = hasRun && !hasError;
                    const shortTime = st?.last_run_at
                      ? st.last_run_at.replace('T', ' ').slice(0, 16)
                      : '';
                    return (
                      <li
                        key={src.id}
                        className="rounded-lg border border-[#EEF4FB] bg-[#FAFBFD] px-2.5 py-2 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-ink hover:text-primary hover:underline inline-flex items-center gap-1"
                          >
                            <span>{src.name}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                          </a>
                          <span className="text-[10px] uppercase font-semibold text-muted shrink-0">
                            {src.kind === 'blog-discovery' ? 'topics' : src.kind}
                          </span>
                        </div>

                        {hasRun ? (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold ${
                                ok
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-200'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  ok ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                              />
                              {ok ? 'OK' : `HTTP ${st.http_status || 'ERR'}`}
                            </span>
                            <span className="text-muted">
                              {st.links_found} links · {st.drafts_created} drafts
                            </span>
                            {shortTime && (
                              <span className="text-muted/80 text-[10px] ml-auto">
                                {shortTime} UTC
                              </span>
                            )}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted">
                            Not yet run by pipeline
                          </p>
                        )}

                        {hasError && st?.last_error && (
                          <p className="text-[11px] text-rose-700 dark:text-rose-300 leading-snug break-words">
                            {st.last_error}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Content Type Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F2F7FD] border border-primary-line overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${counts.all})`, icon: Inbox },
              { id: 'job', label: `Jobs (${counts.job})`, icon: Briefcase },
              { id: 'tender', label: `Tenders (${counts.tender})`, icon: FileSpreadsheet },
              { id: 'blog', label: `Blogs (${counts.blog})`, icon: BookOpen },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                typeFilter === id
                  ? 'bg-primary-dark text-white shadow-xs'
                  : 'text-primary-text hover:bg-white/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Confidence & Status Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-surface border border-primary-line">
            {(['all', 'green', 'yellow', 'red'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setConfidenceFilter(c)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  confidenceFilter === c
                    ? 'bg-primary-dark text-white'
                    : 'text-muted hover:bg-primary-soft'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by review status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DraftStatus)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-xs font-semibold text-ink"
          >
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="all">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      {filteredDrafts.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-primary-line p-10 text-center space-y-3">
          <IconPod
            size="lg"
            look="soft"
            tone={ICON_TONE_META.search.tone}
            icon={Sparkles}
            className="mx-auto"
          />
          <h2 className="font-heading text-lg font-bold text-primary-text">
            No drafts match these filters
          </h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Run the Newsroom agents workflow in GitHub Actions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Queue List with Bulk Select */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-line bg-primary-soft px-3 py-2">
              <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-semibold text-primary-text cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allVisibleChecked}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 rounded border-primary-line text-primary focus:ring-primary cursor-pointer"
                />
                <span>
                  Select all ({visibleCheckedCount}/{filteredDrafts.length})
                </span>
              </label>

              {visibleCheckedCount > 0 && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setBulkDeleteConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete selected ({visibleCheckedCount})</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-[74vh] overflow-y-auto pr-1">
              {filteredDrafts.map((item) => {
                const active = item.id === selectedId;
                const isChecked = checkedIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition-all flex items-start gap-2.5 ${
                      active
                        ? 'bg-primary-soft border-primary ring-2 ring-primary/30'
                        : 'bg-surface border-primary-line hover:border-primary-line'
                    }`}
                  >
                    <label
                      className="pt-0.5 flex items-center justify-center min-w-[28px] min-h-[28px] cursor-pointer shrink-0"
                      aria-label={`Select ${item.title}`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleChecked(item.id)}
                        className="w-4 h-4 rounded border-primary-line text-primary focus:ring-primary cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => selectDraft(item)}
                      className="min-w-0 flex-1 text-left space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-surface border border-primary-line text-[11px] font-bold uppercase text-primary-text">
                          {item.type}
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              (item.priority_rank ?? (item.apply_route === 'direct' ? 1 : item.apply_route === 'portal' ? 2 : 3)) === 1
                                ? 'bg-primary-soft border-primary-line text-primary-text'
                                : (item.priority_rank ?? (item.apply_route === 'portal' ? 2 : 3)) === 2
                                ? 'bg-primary-soft border-primary-line text-slate-700'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            {(item.priority_rank ?? (item.apply_route === 'direct' ? 1 : item.apply_route === 'portal' ? 2 : 3)) === 1
                              ? 'सिधै आवेदन · Direct apply'
                              : (item.priority_rank ?? (item.apply_route === 'portal' ? 2 : 3)) === 2
                              ? 'अर्को पोर्टलमा · Via portal'
                              : 'आवेदन लिङ्क छैन · No apply link'}
                          </span>
                          <ConfidencePill score={item.confidence_score} />
                          {item.status !== 'pending' && item.status !== 'draft' && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                item.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800 dark:text-rose-200'
                              }`}
                            >
                              {item.status}
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="font-heading text-sm font-bold text-ink line-clamp-2">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted">
                        <span className="truncate max-w-[60%]">{item.organization}</span>
                        <span>{item.deadline_ad || 'Editorial'}</span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Preview & Inline Editor */}
          {editDraft && (
            <div className="lg:col-span-8 bg-surface rounded-2xl border border-primary-line p-4 sm:p-6 space-y-5 shadow-2xs">
              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF4FB]">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center p-1 rounded-xl bg-primary-soft border border-primary-line">
                    <button
                      type="button"
                      onClick={() => setViewMode('edit')}
                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        viewMode === 'edit'
                          ? 'bg-primary-dark text-white shadow-2xs'
                          : 'text-primary-text hover:bg-white/70'
                      }`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('preview')}
                      className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        viewMode === 'preview'
                          ? 'bg-primary-dark text-white shadow-2xs'
                          : 'text-primary-text hover:bg-white/70'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>

                  <ConfidencePill score={editDraft.confidence_score} />
                  {editDraft.missing_apply_url && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                      Missing Apply URL
                    </span>
                  )}
                  {editDraft.missing_docs && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                      Missing Docs
                    </span>
                  )}
                  {editDraft.missing_ref_no && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900">
                      Missing Ref No.
                    </span>
                  )}
                  {editDraft.ocr_low_confidence && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:text-rose-200">
                      Low OCR Confidence
                    </span>
                  )}
                  <a
                    href={editDraft.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    <span>Source: {editDraft.source_name}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleSaveEdits()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line bg-primary-soft hover:bg-primary-soft text-primary-text text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save edits</span>
                  </button>

                  {editDraft.status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleApproveAndPublish()}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'approve' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>Approve &amp; Publish</span>
                    </button>
                  )}

                  {editDraft.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setRejectOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setDeleteConfirmId(editDraft.id)}
                    aria-label="Delete draft"
                    className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl border border-primary-line text-muted hover:text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:bg-rose-950/60 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Quick Reject Reason Picker */}
              {rejectOpen && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60/70 p-4 space-y-3">
                  <p className="text-xs font-bold text-rose-900">
                    Select rejection reason (logs source domain to source_quality_log):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {REJECT_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRejectReason(r)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                          rejectReason === r
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-surface text-rose-800 dark:text-rose-200 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleConfirmReject()}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectOpen(false)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-800 dark:text-rose-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Exact Public Page Preview Mode */}
              {viewMode === 'preview' ? (
                <DraftPublicPreview draft={editDraft} />
              ) : (
                <div className="space-y-5">

              {/* Confidence Notes */}
              {editDraft.confidence_notes.length > 0 && (
                <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-primary-text">
                    Agent Verification Notes
                  </p>
                  <ul className="space-y-1 text-xs text-ink">
                    {editDraft.confidence_notes.map((note, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#F5A623] shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Media Preview (Social Media Post hidden while ENABLE_SOCIAL_CARDS is disabled) */}
              <div
                className={`grid grid-cols-1 ${
                  import.meta.env.VITE_ENABLE_SOCIAL_CARDS === 'true' ? 'md:grid-cols-2' : ''
                } gap-4 rounded-2xl border border-primary-line bg-primary-soft p-4`}
              >
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-primary-text">
                    {editDraft.type === 'blog' ? 'Blog Cover Image' : 'Extracted Organization Logo'}
                  </p>
                  <div className="rounded-xl bg-surface border border-primary-line p-3 flex items-center justify-center min-h-[160px]">
                    {(editDraft.type === 'blog' ? editDraft.cover_image_url : editDraft.logo_url) ? (
                      <img
                        src={
                          editDraft.type === 'blog'
                            ? editDraft.cover_image_url
                            : editDraft.logo_url
                        }
                        alt={editDraft.organization}
                        className={
                          editDraft.type === 'blog'
                            ? 'w-full max-h-44 object-cover rounded-lg'
                            : 'w-28 h-28 object-contain rounded-xl'
                        }
                      />
                    ) : (
                      <span className="text-xs text-muted">No image attached</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={
                      editDraft.type === 'blog'
                        ? editDraft.cover_image_url || ''
                        : editDraft.logo_url || ''
                    }
                    onChange={(e) =>
                      setEditDraft(
                        editDraft.type === 'blog'
                          ? { ...editDraft, cover_image_url: e.target.value }
                          : { ...editDraft, logo_url: e.target.value }
                      )
                    }
                    placeholder="Image URL (https://... or data:image/...)"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-primary-line bg-surface text-xs font-mono"
                  />
                </div>

                {import.meta.env.VITE_ENABLE_SOCIAL_CARDS === 'true' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary-text">
                      Branded Social Media Post (4:5)
                    </p>
                    <div className="rounded-xl bg-surface border border-primary-line p-2 flex items-center justify-center min-h-[160px]">
                      {editDraft.social_card_url ? (
                        <img
                          src={editDraft.social_card_url}
                          alt="Generated branded social card"
                          className="max-h-56 w-auto rounded-lg shadow-2xs"
                        />
                      ) : (
                        <span className="text-xs text-muted">
                          No social card URL yet (generated by social_card.py)
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void copyCaption('fb', editDraft.social_caption_fb)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-primary-dark text-white text-xs font-semibold cursor-pointer"
                      >
                        {copiedField === 'fb' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedField === 'fb' ? 'Copied FB!' : 'Copy FB Caption'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyCaption('tg', editDraft.social_caption_tg)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-semibold cursor-pointer"
                      >
                        {copiedField === 'tg' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedField === 'tg' ? 'Copied TG!' : 'Copy Telegram'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Inline Editable Core Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink mb-1">Title</label>
                  <input
                    type="text"
                    value={editDraft.title}
                    onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Organization / Company
                  </label>
                  <input
                    type="text"
                    value={editDraft.organization}
                    onChange={(e) => setEditDraft({ ...editDraft, organization: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Location (Nepal District)
                  </label>
                  <input
                    type="text"
                    value={editDraft.location}
                    onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">Category / Sector</label>
                  <select
                    value={normalizeCategoryForType(editDraft.type, editDraft.category)}
                    onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                  >
                    {(editDraft.type === 'tender'
                      ? TENDER_SECTORS
                      : editDraft.type === 'blog'
                        ? BLOG_CATEGORIES
                        : JOB_CATEGORIES
                    ).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Deadline (AD)
                    </label>
                    <input
                      type="date"
                      value={editDraft.deadline_ad}
                      onChange={(e) => setEditDraft({ ...editDraft, deadline_ad: e.target.value })}
                      className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-primary-line text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">
                      Deadline (BS)
                    </label>
                    <input
                      type="text"
                      value={editDraft.deadline_bs || ''}
                      onChange={(e) => setEditDraft({ ...editDraft, deadline_bs: e.target.value })}
                      placeholder="2083-01-15"
                      className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-primary-line text-xs"
                    />
                  </div>
                </div>

                {editDraft.type === 'job' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Employment Type
                      </label>
                      <select
                        value={editDraft.job_type || 'Full-time'}
                        onChange={(e) => setEditDraft({ ...editDraft, job_type: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                      >
                        <option value="Full-time">Full-time</option>
                        <option value="Part-time">Part-time</option>
                        <option value="Contract">Contract</option>
                        <option value="Internship">Internship</option>
                        <option value="Remote">Remote</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Experience Level
                      </label>
                      <select
                        value={editDraft.experience_level || 'Mid Level'}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, experience_level: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                      >
                        <option value="Entry Level">Entry Level</option>
                        <option value="Mid Level">Mid Level</option>
                        <option value="Senior Level">Senior Level</option>
                        <option value="Executive">Executive</option>
                        <option value="Not specified">Not specified</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Number of positions (optional)
                      </label>
                      {(() => {
                        const vc = editDraft.vacancy_count || '';
                        const isStd = (VACANCY_COUNT_OPTIONS as readonly string[]).includes(vc);
                        const isMore = Boolean(vc) && !isStd;
                        return (
                          <div className="space-y-1.5">
                            <select
                              value={isMore ? '__more__' : vc}
                              onChange={(e) => {
                                const v = e.target.value;
                                setEditDraft({
                                  ...editDraft,
                                  vacancy_count: v === '__more__' ? '11' : v,
                                });
                              }}
                              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                            >
                              <option value="">Not specified</option>
                              {VACANCY_COUNT_OPTIONS.map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                              <option value="__more__">More than 10</option>
                            </select>
                            {isMore && (
                              <input
                                type="number"
                                min={11}
                                max={9999}
                                value={vc}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, vacancy_count: e.target.value })
                                }
                                placeholder="Enter number (e.g. 15)"
                                aria-label="Number of positions (more than 10)"
                                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                              />
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Gender (optional)
                      </label>
                      <select
                        value={editDraft.gender || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, gender: e.target.value })}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                      >
                        <option value="">Not specified</option>
                        {GENDER_PREFERENCE_OPTIONS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                        {editDraft.gender &&
                          !(GENDER_PREFERENCE_OPTIONS as readonly string[]).includes(
                            editDraft.gender
                          ) && <option value={editDraft.gender}>{editDraft.gender}</option>}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Years of experience (optional)
                      </label>
                      <select
                        value={editDraft.experience_years || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, experience_years: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line bg-surface text-sm"
                      >
                        <option value="">Not specified</option>
                        {EXPERIENCE_YEARS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                        {editDraft.experience_years &&
                          !(EXPERIENCE_YEARS_OPTIONS as readonly string[]).includes(
                            editDraft.experience_years
                          ) && (
                            <option value={editDraft.experience_years}>
                              {editDraft.experience_years}
                            </option>
                          )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Salary / Compensation (optional)
                      </label>
                      <input
                        type="text"
                        value={editDraft.salary || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, salary: e.target.value })}
                        placeholder="e.g. NPR 60,000 - 80,000 / month"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Employer phone (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        value={editDraft.contact_phone || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, contact_phone: e.target.value })
                        }
                        placeholder="e.g. 9801234567"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">
                    Original Source URL
                  </label>
                  <input
                    type="url"
                    value={editDraft.source_url}
                    onChange={(e) => setEditDraft({ ...editDraft, source_url: e.target.value })}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
                  />
                </div>

                {editDraft.type !== 'blog' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Apply URL (external button target)
                      </label>
                      <input
                        type="url"
                        value={editDraft.apply_url || ''}
                        onChange={(e) => setEditDraft({ ...editDraft, apply_url: e.target.value })}
                        placeholder="https://... or mailto:..."
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Reference / Notice Number
                      </label>
                      <input
                        type="text"
                        value={editDraft.reference_number || editDraft.notice_number || ''}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            reference_number: e.target.value,
                            notice_number: e.target.value,
                          })
                        }
                        placeholder="e.g. IFB-NCB-2082/83-01 or Vacancy Code"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                      />
                    </div>
                  </>
                )}

                {editDraft.type === 'tender' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Notice Subtype (EOI / RFQ / RFP / IFB / Bid)
                      </label>
                      <select
                        value={editDraft.notice_subtype || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, notice_subtype: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm bg-surface"
                      >
                        <option value="">Unspecified</option>
                        <option value="eoi">EOI</option>
                        <option value="rfq">RFQ</option>
                        <option value="rfp">RFP</option>
                        <option value="ifb">IFB</option>
                        <option value="bid">Bid</option>
                        <option value="tender">Tender</option>
                        <option value="corrigendum">Corrigendum</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink mb-1">
                        Estimated Budget (optional)
                      </label>
                      <input
                        type="text"
                        value={editDraft.estimated_budget || ''}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, estimated_budget: e.target.value })
                        }
                        placeholder="e.g. NPR 15,000,000"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-sm"
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Document Links Editor (for Jobs & Tenders) */}
              {editDraft.type !== 'blog' && (
                <div className="rounded-xl border border-primary-line bg-primary-soft p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      Document Links (ToR / Bid Doc / Syllabus / Corrigendum)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft({
                          ...editDraft,
                          document_links: [
                            ...(editDraft.document_links || []),
                            { label: '', url: '', doc_type: 'other' },
                          ],
                        })
                      }
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-primary-soft hover:bg-primary-tint text-primary-text text-xs font-semibold cursor-pointer"
                    >
                      + Add Document
                    </button>
                  </div>
                  {(editDraft.document_links || []).map((docLink, dIdx) => (
                    <div
                      key={dIdx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={docLink.label}
                        onChange={(e) => {
                          const next = [...(editDraft.document_links || [])];
                          next[dIdx] = { ...next[dIdx], label: e.target.value };
                          setEditDraft({ ...editDraft, document_links: next });
                        }}
                        placeholder="Label (e.g. Download ToR PDF)"
                        className="sm:col-span-4 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-primary-line bg-surface text-xs"
                      />
                      <input
                        type="url"
                        value={docLink.url}
                        onChange={(e) => {
                          const next = [...(editDraft.document_links || [])];
                          next[dIdx] = { ...next[dIdx], url: e.target.value };
                          setEditDraft({ ...editDraft, document_links: next });
                        }}
                        placeholder="https://..."
                        className="sm:col-span-5 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-primary-line bg-surface text-xs font-mono"
                      />
                      <select
                        value={docLink.doc_type || 'other'}
                        onChange={(e) => {
                          const next = [...(editDraft.document_links || [])];
                          next[dIdx] = { ...next[dIdx], doc_type: e.target.value };
                          setEditDraft({ ...editDraft, document_links: next });
                        }}
                        className="sm:col-span-2 min-h-[40px] px-2 py-1.5 rounded-lg border border-primary-line bg-surface text-xs"
                      >
                        <option value="tor">ToR</option>
                        <option value="rfp">RFP</option>
                        <option value="eoi">EOI</option>
                        <option value="rfq">RFQ</option>
                        <option value="bid_document">Bid Doc</option>
                        <option value="boq">BoQ</option>
                        <option value="corrigendum">Corrigendum</option>
                        <option value="addendum">Addendum</option>
                        <option value="syllabus">Syllabus</option>
                        <option value="application_form">Form</option>
                        <option value="notice_pdf">Notice PDF</option>
                        <option value="other">Other</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const next = (editDraft.document_links || []).filter((_, i) => i !== dIdx);
                          setEditDraft({ ...editDraft, document_links: next });
                        }}
                        className="sm:col-span-1 min-h-[40px] px-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Full Details (full-width large editor) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-ink">Full Details</label>
                  <span className="text-[11px] font-mono text-muted">
                    {editDraft.summary_en.length.toLocaleString()} / 15,000
                  </span>
                </div>
                <textarea
                  rows={18}
                  maxLength={15000}
                  value={editDraft.summary_en}
                  onChange={(e) => setEditDraft({ ...editDraft, summary_en: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-primary-line text-sm leading-relaxed"
                />
              </div>

              {/* Optional legacy secondary fields: shown only on non-blog drafts that have content */}
              {editDraft.type !== 'blog' && (() => {
                const orig = drafts.find((d) => d.id === editDraft.id);
                const showNepali = Boolean(orig?.summary_np?.trim() || editDraft.summary_np.trim());
                const showReqs = Boolean(
                  (orig?.requirements && orig.requirements.length > 0) ||
                    orig?.requirements_text?.trim() ||
                    editDraft.requirements.length > 0 ||
                    editDraft.requirements_text?.trim()
                );
                const showHowToApply = Boolean(orig?.how_to_apply?.trim() || editDraft.how_to_apply.trim());
                const showAboutOrg = Boolean(orig?.about_company?.trim() || editDraft.about_company?.trim());

                if (!showNepali && !showReqs && !showHowToApply && !showAboutOrg) return null;

                return (
                  <div className="space-y-3">
                    {showNepali && (
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">
                          Nepali Summary (नेपाली — internal reference, not mixed into English body)
                        </label>
                        <textarea
                          rows={5}
                          value={editDraft.summary_np}
                          onChange={(e) => setEditDraft({ ...editDraft, summary_np: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-primary-line text-sm font-nepali leading-[1.45]"
                        />
                      </div>
                    )}

                    {(showReqs || showHowToApply) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {showReqs && (
                          <div>
                            <label className="block text-xs font-semibold text-ink mb-1">
                              Requirements / Eligibility (one per line)
                            </label>
                            <textarea
                              rows={5}
                              value={editDraft.requirements.join('\n')}
                              onChange={(e) => {
                                const lines = e.target.value
                                  .split('\n')
                                  .map((s) => s.replace(/^[-•*]\s*/, '').trim())
                                  .filter(Boolean);
                                setEditDraft({
                                  ...editDraft,
                                  requirements: lines,
                                  requirements_text: lines.map((r) => `- ${r}`).join('\n'),
                                });
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-primary-line text-xs"
                            />
                          </div>
                        )}
                        {showHowToApply && (
                          <div>
                            <label className="block text-xs font-semibold text-ink mb-1">
                              How to Apply / Notice Instructions
                            </label>
                            <textarea
                              rows={5}
                              value={editDraft.how_to_apply}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, how_to_apply: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl border border-primary-line text-xs"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {showAboutOrg && (
                      <div>
                        <label className="block text-xs font-semibold text-ink mb-1">
                          About Organization / Employer (optional)
                        </label>
                        <textarea
                          rows={3}
                          value={editDraft.about_company || ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, about_company: e.target.value })
                          }
                          placeholder="Short factual organization profile (leave blank if not stated on source page)"
                          className="w-full px-3 py-2 rounded-xl border border-primary-line text-xs"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* SEO Fields */}
              <div className="pt-3 border-t border-[#EEF4FB] space-y-3">
                <p className="text-xs font-bold uppercase tracking-wide text-primary-text">SEO Metadata</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-ink">SEO Title</label>
                      <span
                        className={`text-[11px] font-mono ${
                          editDraft.seo_title.length > 60 ? 'text-rose-600' : 'text-muted'
                        }`}
                      >
                        {editDraft.seo_title.length}/60
                      </span>
                    </div>
                    <input
                      type="text"
                      value={editDraft.seo_title}
                      onChange={(e) => setEditDraft({ ...editDraft, seo_title: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">URL Slug</label>
                    <input
                      type="text"
                      value={editDraft.slug}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-ink">
                        Meta Description
                      </label>
                      <span
                        className={`text-[11px] font-mono ${
                          editDraft.meta_description.length > 155 ? 'text-rose-600' : 'text-muted'
                        }`}
                      >
                        {editDraft.meta_description.length}/155
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={editDraft.meta_description}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, meta_description: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-primary-line text-xs"
                    />
                  </div>
                </div>
              </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Import Draft JSON Modal */}
      {importModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setImportModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Import Draft JSON"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-surface rounded-2xl border border-primary-line p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-primary-text">
                Import Draft JSON
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-2 rounded-lg text-muted hover:bg-primary-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Paste a single draft JSON object or an array of drafts (e.g. from{' '}
              <code>agents/output/latest_drafts.json</code>).
            </p>
            <textarea
              rows={8}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='[{"type": "job", "title": "...", "organization": "...", ...}]'
              className="w-full px-3 py-2 rounded-xl border border-primary-line text-xs font-mono"
            />
            {importError && <p className="text-xs text-rose-600">{importError}</p>}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-primary-line text-xs font-semibold text-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleImportJson()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'import' ? 'Importing...' : 'Import to Queue'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteConfirmId)}
        title="Delete staging draft?"
        message="This permanently removes the draft from the Review Queue."
        confirmLabel="Delete draft"
        cancelLabel="Cancel"
        onCancel={() => setDeleteConfirmId(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ConfirmDialog
        open={bulkDeleteConfirmOpen}
        title={`Delete ${visibleCheckedCount} selected draft(s)?`}
        message={`This permanently removes ${visibleCheckedCount} selected draft(s) from the Review Queue. This action cannot be undone.`}
        confirmLabel={`Delete ${visibleCheckedCount} draft(s)`}
        cancelLabel="Cancel"
        onCancel={() => setBulkDeleteConfirmOpen(false)}
        onConfirm={() => void handleConfirmBulkDelete()}
      />
    </div>
  );
}
