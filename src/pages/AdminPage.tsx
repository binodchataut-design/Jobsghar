import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Star,
  Globe,
  EyeOff,
  Eye,
  CheckCircle,
  Clock,
  PhoneCall,
  Mail,
  X,
  ExternalLink,
  LayoutDashboard,
  Briefcase,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  BookOpen,
  SlidersHorizontal,
  Settings,
  FileText,
  Home,
  Copy,
  Check,
  ShieldCheck,
  User as UserIcon,
  Building2,
  Users,
  Flag,
} from 'lucide-react';
import { AdminReportsTab } from '../components/AdminReportsTab';
import { useRouter } from '../lib/router';
import {
  auth,
  checkIsAdminUser,
  signInAdminWithGoogle,
  signOutAdmin,
  fetchAllJobsAdmin,
  fetchAllTendersAdmin,
  fetchSavedLogosAdmin,
  fetchAllPostsAdmin,
  fetchSiteSettingsClient,
  fetchSitePagesClient,
  seedSampleCatalogToFirestore,
  seedStarterBlogDraftsAdmin,
  updateRecordStatusAdmin,
  updateRecordFeaturedAdmin,
  updatePostStatusAdmin,
  deleteRecordAdmin,
  deletePostAdmin,
  approvePendingJobAdmin,
  rejectPendingJobAdmin,
  fetchSubmissionContactAdmin,
  updateJobPanVerifiedAdmin,
  removeLegacyApplyEmailsAdmin,
  migrateExistingFieldJobPhonesToPrivateAdmin,
  describeFirestoreFailure,
} from '../lib/firebase';
import { daysBetweenAd, formatDualDate, getTodayNepalAd } from '../lib/bsDate';
import { calculateReadingTimeMinutes } from '../lib/blogRenderer';
import { STARTER_BLOG_DRAFTS } from '../lib/blogStarterPosts';
import {
  DEFAULT_SITE_PAGES,
  DEFAULT_SITE_SETTINGS,
  SITE_PAGE_LABELS,
  SITE_PAGE_SLUGS,
  mergeSitePage,
  mergeSiteSettings,
} from '../lib/siteDefaults';
import type {
  Job,
  Tender,
  BlogPost,
  BlogStatus,
  RecordStatus,
  CompanyLogoRecord,
  SitePageContent,
  SitePageSlug,
  SiteSettings,
  SubmissionContact,
  EmployerProfile,
  WorkerReveal,
  WorkerStatus,
} from '../types/portal';
import { formatJobLocation, isJobIncomplete } from '../types/portal';
import { CompanyLogo } from '../components/CompanyLogo';
import { FormattedText } from '../lib/richText';
import { ConfirmDialog } from '../components/admin/ConfirmDialog';
import { JobFormPanel } from '../components/admin/JobFormPanel';
import { TenderFormPanel } from '../components/admin/TenderFormPanel';
import { BlogFormPanel } from '../components/admin/BlogFormPanel';
import { PagesSettingsPanel, type PagesSubTab } from '../components/admin/PagesSettingsPanel';
import { ResumeAdminPanel } from '../components/admin/ResumeAdminPanel';
import { PanVerificationPanel, IRD_PAN_SEARCH_URL } from '../components/admin/PanVerificationPanel';
import { EmployersQueuePanel, WorkersQueuePanel } from '../components/admin/KaamAdminQueues';
import {
  fetchFieldJobRevealCountsAdmin,
  fetchFieldJobTapCountsAdmin,
} from '../lib/contactTaps';
import {
  applyVerifiedEmployerBusinessNameToJobsAdmin,
  fetchAllEmployersAdmin,
  fetchAllWorkersAdmin,
  fetchAllWorkerRevealsAdmin,
  updateEmployerVerifiedAdmin,
  updateWorkerStatusAdmin,
  type WorkerWithContact,
} from '../lib/kaamAdmin';
import { isSkilledFieldJob } from '../lib/skilledField';

type AdminTab =
  | 'dashboard'
  | 'pending'
  | 'jobs'
  | 'employers'
  | 'workers'
  | 'tenders'
  | 'blog'
  | 'resume'
  | 'pages'
  | 'reports';

function formatTimeHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatSubmissionTimestamp(job: Job): string {
  if (job.createdAt) {
    const parsed = new Date(job.createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  const dual = formatDualDate(job.publishedAt);
  return dual.bs ? `${dual.ad} (${dual.bs})` : dual.ad;
}

export function AdminPage({ onDataChanged }: { onDataChanged: () => void }) {
  const { search, navigate } = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [pagesSubTab, setPagesSubTab] = useState<PagesSubTab>('settings');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [savedLogos, setSavedLogos] = useState<CompanyLogoRecord[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [cmsSettings, setCmsSettings] = useState<SiteSettings>(() => mergeSiteSettings(null));
  const [cmsPages, setCmsPages] = useState<Record<SitePageSlug, SitePageContent>>(() => ({
    about: { ...DEFAULT_SITE_PAGES.about },
    contact: { ...DEFAULT_SITE_PAGES.contact },
    privacy: { ...DEFAULT_SITE_PAGES.privacy },
    terms: { ...DEFAULT_SITE_PAGES.terms },
  }));
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const [tendersLoaded, setTendersLoaded] = useState(false);
  const [employers, setEmployers] = useState<EmployerProfile[]>([]);
  const [workers, setWorkers] = useState<WorkerWithContact[]>([]);
  const [workerReveals, setWorkerReveals] = useState<WorkerReveal[]>([]);
  const [employersError, setEmployersError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [workersError, setWorkersError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [kaamBusyId, setKaamBusyId] = useState<string | null>(null);
  const [applyingBusinessUid, setApplyingBusinessUid] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [jobsError, setJobsError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [tendersError, setTendersError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [logosError, setLogosError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [postsError, setPostsError] = useState<{ reason: string; technicalLine: string } | null>(null);
  const [cmsError, setCmsError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const lastFetchStartedAtRef = useRef<number>(0);
  const fetchSeqRef = useRef<number>(0);
  const autoSeedAttemptedRef = useRef<boolean>(false);
  const handledSearchRef = useRef<string>('');

  // Jobs list filters & form mode
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | RecordStatus>('all');
  const [jobFormMode, setJobFormMode] = useState<'list' | 'add' | 'edit'>('list');
  const [editingJob, setEditingJob] = useState<Job | null>(null);

  // Tenders list filters & form mode
  const [tenderSearch, setTenderSearch] = useState('');
  const [tenderStatusFilter, setTenderStatusFilter] = useState<'all' | RecordStatus>('all');
  const [tenderFormMode, setTenderFormMode] = useState<'list' | 'add' | 'edit'>('list');
  const [editingTender, setEditingTender] = useState<Tender | null>(null);

  // Blog list filters & form mode
  const [blogSearch, setBlogSearch] = useState('');
  const [blogStatusFilter, setBlogStatusFilter] = useState<'all' | BlogStatus>('all');
  const [blogFormMode, setBlogFormMode] = useState<'list' | 'add' | 'edit'>('list');
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);

  // Pending tab edit/preview/contact states
  const [pendingEditingJob, setPendingEditingJob] = useState<Job | null>(null);
  const [previewJob, setPreviewJob] = useState<Job | null>(null);
  const [previewPanError, setPreviewPanError] = useState('');
  const [pendingFieldContacts, setPendingFieldContacts] = useState<
    Record<string, { loading: boolean; contact: SubmissionContact | null; error?: string }>
  >({});
  const [panUpdatingId, setPanUpdatingId] = useState<string | null>(null);
  const [contactModalJob, setContactModalJob] = useState<Job | null>(null);
  const [contactLoading, setContactLoading] = useState(false);
  const [contactDetails, setContactDetails] = useState<SubmissionContact | null>(null);
  const [contactError, setContactError] = useState('');
  const [contactPanCopied, setContactPanCopied] = useState(false);
  const [fieldTapCounts, setFieldTapCounts] = useState<Record<string, number>>({});
  const [fieldRevealCounts, setFieldRevealCounts] = useState<Record<string, number>>({});
  const tapCountsSigRef = useRef('');

  // Delete / reject confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<{
    collection: 'jobs' | 'tenders' | 'posts';
    id: string;
    title: string;
    isPendingReject?: boolean;
  } | null>(null);
  const [panPublishTarget, setPanPublishTarget] = useState<{
    job: Job;
    employer: EmployerProfile;
  } | null>(null);

  // Collapsible developer tools at bottom
  const [devOpen, setDevOpen] = useState(false);
  const [cleanupConfirmOpen, setCleanupConfirmOpen] = useState(false);
  const [migratePhonesConfirmOpen, setMigratePhonesConfirmOpen] = useState(false);

  const todayAd = getTodayNepalAd();

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      setUser(u);
      setLoadingAuth(false);
      if (!u) {
        try {
          window.localStorage.removeItem('jobsghar_admin_hint');
          window.dispatchEvent(new Event('jobsghar-admin-auth-changed'));
        } catch {
          // ignore
        }
        return;
      }
      checkIsAdminUser(u)
        .then((ok) => {
          if (!active) return;
          try {
            if (ok) {
              window.localStorage.setItem('jobsghar_admin_hint', '1');
            } else {
              window.localStorage.removeItem('jobsghar_admin_hint');
            }
            window.dispatchEvent(new Event('jobsghar-admin-auth-changed'));
          } catch {
            // ignore
          }
        })
        .catch(() => {
          // ignore
        });
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const loadAdminRecords = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    lastFetchStartedAtRef.current = Date.now();
    setRefreshing(true);
    setJobsError(null);
    setTendersError(null);
    setLogosError(null);
    setPostsError(null);
    setCmsError(null);
    setEmployersError(null);
    setWorkersError(null);
    tapCountsSigRef.current = '';

    const jobsPromise = fetchAllJobsAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setJobs(items);
        setJobsLoaded(true);
        setJobsError(null);
        setLastRefreshedAt(new Date());
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: jobs — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setJobsError(detail);
      });

    const tendersPromise = fetchAllTendersAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setTenders(items);
        setTendersLoaded(true);
        setTendersError(null);
        setLastRefreshedAt(new Date());
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: tenders — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setTendersError(detail);
      });

    const logosPromise = fetchSavedLogosAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setSavedLogos(items);
        setLogosError(null);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: logos — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setLogosError(detail);
      });

    const postsPromise = fetchAllPostsAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setPosts(items);
        setPostsLoaded(true);
        setPostsError(null);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: posts — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setPostsError(detail);
      });

    const cmsPromise = Promise.all([fetchSiteSettingsClient(), fetchSitePagesClient()])
      .then(([settings, pages]) => {
        if (fetchSeqRef.current !== seq) return;
        setCmsSettings(settings);
        setCmsPages({
          about: mergeSitePage('about', pages.about),
          contact: mergeSitePage('contact', pages.contact),
          privacy: mergeSitePage('privacy', pages.privacy),
          terms: mergeSitePage('terms', pages.terms),
        });
        setCmsError(null);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: cms — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setCmsError(
          `Saved site settings or static pages could not be loaded (${detail.reason}). Showing defaults until refreshed.`
        );
      });

    const employersPromise = fetchAllEmployersAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setEmployers(items);
        setEmployersError(null);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: employers — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setEmployersError(detail);
      });

    const workersPromise = fetchAllWorkersAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setWorkers(items);
        setWorkersError(null);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: workers — ${detail.reason}`, err);
        if (fetchSeqRef.current !== seq) return;
        setWorkersError(detail);
      });

    const revealsPromise = fetchAllWorkerRevealsAdmin()
      .then((items) => {
        if (fetchSeqRef.current !== seq) return;
        setWorkerReveals(items);
      })
      .catch((err) => {
        const detail = describeFirestoreFailure(err, 'admin');
        console.error(`[JobsGhar Admin] Request failed: workerReveals — ${detail.reason}`, err);
      });

    await Promise.allSettled([
      jobsPromise,
      tendersPromise,
      logosPromise,
      postsPromise,
      cmsPromise,
      employersPromise,
      workersPromise,
      revealsPromise,
    ]);
    if (fetchSeqRef.current === seq) {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadAdminRecords();
    } else {
      fetchSeqRef.current++;
      setJobs([]);
      setTenders([]);
      setSavedLogos([]);
      setPosts([]);
      setEmployers([]);
      setWorkers([]);
      setWorkerReveals([]);
      setJobsLoaded(false);
      setTendersLoaded(false);
      setPostsLoaded(false);
      setCmsSettings(mergeSiteSettings(null));
      setCmsPages({
        about: { ...DEFAULT_SITE_PAGES.about },
        contact: { ...DEFAULT_SITE_PAGES.contact },
        privacy: { ...DEFAULT_SITE_PAGES.privacy },
        terms: { ...DEFAULT_SITE_PAGES.terms },
      });
      setJobsError(null);
      setTendersError(null);
      setLogosError(null);
      setPostsError(null);
      setCmsError(null);
      setEmployersError(null);
      setWorkersError(null);
      setLastRefreshedAt(null);
      setFieldTapCounts({});
      tapCountsSigRef.current = '';
    }
  }, [user, loadAdminRecords]);

  // Reload automatically when the admin returns focus to this browser tab
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;

    const triggerFocusRefresh = () => {
      if (Date.now() - lastFetchStartedAtRef.current < 1500) return;
      void loadAdminRecords();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerFocusRefresh();
      }
    };

    window.addEventListener('focus', triggerFocusRefresh);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', triggerFocusRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, loadAdminRecords]);

  const pendingEmployersCount = useMemo(
    () => employers.filter((e) => !e.verified).length,
    [employers]
  );

  const pendingWorkersCount = useMemo(
    () => workers.filter((w) => w.status === 'pending').length,
    [workers]
  );

  const pendingJobsList = useMemo(() => {
    return jobs
      .filter((j) => j.status === 'pending')
      .sort((a, b) => {
        const keyB = b.createdAt || b.publishedAt || '';
        const keyA = a.createdAt || a.publishedAt || '';
        return keyB.localeCompare(keyA);
      });
  }, [jobs]);

  const fieldFormContactTargets = useMemo(() => {
    const map = new Map<string, Job>();
    for (const j of pendingJobsList) {
      if (j.submittedVia === 'field-form') map.set(j.id, j);
    }
    if (previewJob && previewJob.submittedVia === 'field-form') {
      map.set(previewJob.id, previewJob);
    }
    return Array.from(map.values());
  }, [pendingJobsList, previewJob]);

  useEffect(() => {
    if (!user) {
      setPendingFieldContacts({});
      return;
    }
    const missing = fieldFormContactTargets.filter((j) => !pendingFieldContacts[j.id]);
    if (missing.length === 0) return;

    let active = true;
    setPendingFieldContacts((prev) => {
      const next = { ...prev };
      for (const j of missing) {
        if (!next[j.id]) {
          next[j.id] = { loading: true, contact: null };
        }
      }
      return next;
    });

    for (const j of missing) {
      fetchSubmissionContactAdmin(j.id)
        .then((contact) => {
          if (!active) return;
          setPendingFieldContacts((prev) => ({
            ...prev,
            [j.id]: { loading: false, contact },
          }));
        })
        .catch((err) => {
          if (!active) return;
          setPendingFieldContacts((prev) => ({
            ...prev,
            [j.id]: {
              loading: false,
              contact: null,
              error: err instanceof Error ? err.message : 'Unable to load private PAN details.',
            },
          }));
        });
    }

    return () => {
      active = false;
    };
  }, [user, fieldFormContactTargets, pendingFieldContacts]);

  useEffect(() => {
    if (!user || !jobsLoaded) return;
    if (activeTab !== 'jobs' && activeTab !== 'pending') return;

    const fieldIds = jobs.filter((j) => isSkilledFieldJob(j)).map((j) => j.id);
    if (fieldIds.length === 0) return;

    const sig = fieldIds.join(',');
    if (tapCountsSigRef.current === sig) return;
    tapCountsSigRef.current = sig;

    let active = true;
    Promise.allSettled([
      fetchFieldJobTapCountsAdmin(fieldIds),
      fetchFieldJobRevealCountsAdmin(fieldIds),
    ])
      .then(([tapRes, revealRes]) => {
        if (!active) return;
        if (tapRes.status === 'fulfilled') {
          setFieldTapCounts(tapRes.value);
        }
        if (revealRes.status === 'fulfilled') {
          setFieldRevealCounts(revealRes.value);
        }
      })
      .catch(() => {
        // Admin-only aggregate counters should fail silently without blocking UI
      });

    return () => {
      active = false;
    };
  }, [user, jobsLoaded, activeTab, jobs]);

  // Dashboard metrics (Pending Jobs count comes directly from pendingJobsList)
  const metrics = useMemo(() => {
    const publishedJobs = jobs.filter((j) => j.status === 'published').length;
    const publishedTenders = tenders.filter((t) => t.status === 'published').length;
    const closingSoonJobsList = jobs.filter((j) => {
      if (j.status !== 'published' || j.deadlineAuto) return false;
      const diff = daysBetweenAd(todayAd, j.deadline);
      return diff >= 0 && diff <= 7;
    });
    return {
      publishedJobs,
      pendingJobs: pendingJobsList.length,
      publishedTenders,
      closingSoonJobsCount: closingSoonJobsList.length,
      closingSoonJobsList,
    };
  }, [jobs, tenders, pendingJobsList, todayAd]);

  // Deep-link handler for quick edit / dashboard links (?tab=...&edit=...&sub=...)
  useEffect(() => {
    if (!user || !search || handledSearchRef.current === search) return;
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const tabParam = params.get('tab') as AdminTab | null;
    const editParam = params.get('edit');
    const actionParam = params.get('action');
    const subParam = params.get('sub') as PagesSubTab | null;

    if (!tabParam) return;

    if (tabParam === 'pages') {
      setActiveTab('pages');
      if (
        subParam === 'settings' ||
        subParam === 'home' ||
        subParam === 'ads' ||
        subParam === 'about' ||
        subParam === 'contact' ||
        subParam === 'privacy' ||
        subParam === 'terms'
      ) {
        setPagesSubTab(subParam);
      }
      handledSearchRef.current = search;
      navigate('/admin', { replace: true });
      return;
    }

    if (
      tabParam === 'pending' ||
      tabParam === 'dashboard' ||
      tabParam === 'resume' ||
      tabParam === 'employers' ||
      tabParam === 'workers'
    ) {
      setActiveTab(tabParam);
      handledSearchRef.current = search;
      navigate('/admin', { replace: true });
      return;
    }

    if (tabParam === 'jobs') {
      if (actionParam === 'add') {
        setActiveTab('jobs');
        setEditingJob(null);
        setJobFormMode('add');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else if (editParam) {
        if (!jobsLoaded) return;
        const found = jobs.find((j) => j.id === editParam || j.slug === editParam);
        setActiveTab('jobs');
        if (found) {
          setEditingJob(found);
          setJobFormMode('edit');
        } else {
          setJobFormMode('list');
        }
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else {
        setActiveTab('jobs');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      }
      return;
    }

    if (tabParam === 'tenders') {
      if (actionParam === 'add') {
        setActiveTab('tenders');
        setEditingTender(null);
        setTenderFormMode('add');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else if (editParam) {
        if (!tendersLoaded) return;
        const found = tenders.find((t) => t.id === editParam || t.slug === editParam);
        setActiveTab('tenders');
        if (found) {
          setEditingTender(found);
          setTenderFormMode('edit');
        } else {
          setTenderFormMode('list');
        }
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else {
        setActiveTab('tenders');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      }
      return;
    }

    if (tabParam === 'blog') {
      if (actionParam === 'add') {
        setActiveTab('blog');
        setEditingPost(null);
        setBlogFormMode('add');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else if (editParam) {
        if (!postsLoaded) return;
        const found = posts.find((p) => p.id === editParam || p.slug === editParam);
        setActiveTab('blog');
        if (found) {
          setEditingPost(found);
          setBlogFormMode('edit');
        } else {
          setBlogFormMode('list');
        }
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      } else {
        setActiveTab('blog');
        handledSearchRef.current = search;
        navigate('/admin', { replace: true });
      }
    }
  }, [user, search, jobs, tenders, posts, jobsLoaded, tendersLoaded, postsLoaded, navigate]);

  const latestChanges = useMemo(() => {
    type ChangeEntry = {
      key: string;
      kind: 'Job' | 'Tender' | 'Blog' | 'Page' | 'Settings';
      title: string;
      subtitle: string;
      sortTime: string;
      displayTime: string;
      open: () => void;
    };

    const entries: ChangeEntry[] = [];

    const toSortIso = (primary?: string, fallback?: string): string => {
      const raw = primary || fallback || '';
      if (!raw) return '';
      return raw.length === 10 ? `${raw}T00:00:00.000Z` : raw;
    };

    const toDisplayDate = (primary?: string, fallback?: string): string => {
      const raw = primary || fallback || '';
      if (!raw) return '—';
      if (raw.length > 10) {
        const d = new Date(raw);
        if (!Number.isNaN(d.getTime())) {
          return d.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });
        }
      }
      return raw.slice(0, 10);
    };

    for (const j of jobs) {
      const sortTime = toSortIso(j.updatedAt || j.createdAt, j.publishedAt);
      if (!sortTime) continue;
      entries.push({
        key: `job-${j.id}`,
        kind: 'Job',
        title: j.title,
        subtitle: `${j.company} · ${j.status}`,
        sortTime,
        displayTime: toDisplayDate(j.updatedAt || j.createdAt, j.publishedAt),
        open: () => {
          setActiveTab('jobs');
          setEditingJob(j);
          setJobFormMode('edit');
        },
      });
    }

    for (const t of tenders) {
      const sortTime = toSortIso(t.updatedAt || t.createdAt, t.publishedDate);
      if (!sortTime) continue;
      entries.push({
        key: `tender-${t.id}`,
        kind: 'Tender',
        title: t.title,
        subtitle: `${t.organization} · ${t.status}`,
        sortTime,
        displayTime: toDisplayDate(t.updatedAt || t.createdAt, t.publishedDate),
        open: () => {
          setActiveTab('tenders');
          setEditingTender(t);
          setTenderFormMode('edit');
        },
      });
    }

    for (const p of posts) {
      const sortTime = toSortIso(p.updatedAt || p.createdAt, p.publishedAt);
      if (!sortTime) continue;
      entries.push({
        key: `post-${p.id}`,
        kind: 'Blog',
        title: p.title,
        subtitle: `${p.category} · ${p.status}`,
        sortTime,
        displayTime: toDisplayDate(p.updatedAt || p.createdAt, p.publishedAt),
        open: () => {
          setActiveTab('blog');
          setEditingPost(p);
          setBlogFormMode('edit');
        },
      });
    }

    for (const slug of SITE_PAGE_SLUGS) {
      const pg = cmsPages[slug];
      if (!pg || pg.updatedAt === DEFAULT_SITE_PAGES[slug].updatedAt) continue;
      const sortTime = toSortIso(pg.updatedAt);
      entries.push({
        key: `page-${slug}`,
        kind: 'Page',
        title: pg.title,
        subtitle: `/${slug}`,
        sortTime,
        displayTime: toDisplayDate(pg.updatedAt),
        open: () => {
          setActiveTab('pages');
          setPagesSubTab(slug);
        },
      });
    }

    if (cmsSettings.updatedAt) {
      entries.push({
        key: 'settings-main',
        kind: 'Settings',
        title: `${cmsSettings.siteName} Settings & Home`,
        subtitle: 'siteSettings/main',
        sortTime: toSortIso(cmsSettings.updatedAt),
        displayTime: toDisplayDate(cmsSettings.updatedAt),
        open: () => {
          setActiveTab('pages');
          setPagesSubTab('settings');
        },
      });
    }

    return entries
      .sort((a, b) => b.sortTime.localeCompare(a.sortTime))
      .slice(0, 5);
  }, [jobs, tenders, posts, cmsPages, cmsSettings]);

  const filteredJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    return jobs
      .filter((j) => {
        if (jobStatusFilter !== 'all' && j.status !== jobStatusFilter) return false;
        if (q) {
          const hay = `${j.title} ${j.company} ${j.location} ${j.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [jobs, jobSearch, jobStatusFilter]);

  const filteredTenders = useMemo(() => {
    const q = tenderSearch.trim().toLowerCase();
    return tenders
      .filter((t) => {
        if (tenderStatusFilter !== 'all' && t.status !== tenderStatusFilter) return false;
        if (q) {
          const hay = `${t.title} ${t.organization} ${t.location} ${t.sector} ${t.noticeNumber || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.closingDate.localeCompare(b.closingDate));
  }, [tenders, tenderSearch, tenderStatusFilter]);

  const filteredPosts = useMemo(() => {
    const q = blogSearch.trim().toLowerCase();
    return posts
      .filter((p) => {
        if (blogStatusFilter !== 'all' && p.status !== blogStatusFilter) return false;
        if (q) {
          const hay = `${p.title} ${p.excerpt} ${p.category} ${p.slug}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }, [posts, blogSearch, blogStatusFilter]);

  const missingStarterCount = useMemo(() => {
    const existingSlugs = new Set(posts.map((p) => p.slug));
    return STARTER_BLOG_DRAFTS.filter((d) => !existingSlugs.has(d.slug)).length;
  }, [posts]);

  useEffect(() => {
    if (!user || activeTab !== 'blog' || !postsLoaded || postsError || autoSeedAttemptedRef.current) {
      return;
    }
    if (posts.length > 0) return;
    if (typeof window !== 'undefined' && window.localStorage.getItem('jg_starter_posts_seeded_v1')) {
      return;
    }
    autoSeedAttemptedRef.current = true;
    seedStarterBlogDraftsAdmin(user, [])
      .then(async (res) => {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('jg_starter_posts_seeded_v1', '1');
        }
        if (res.created > 0) {
          setFeedback(`Loaded ${res.created} starter career guide drafts into Blog (kept as drafts for your review).`);
          await loadAdminRecords();
        }
      })
      .catch((err) => {
        console.error('[JobsGhar Admin] Starter draft seeding failed:', err);
      });
  }, [user, activeTab, postsLoaded, postsError, posts.length, loadAdminRecords]);

  const handleSignIn = async () => {
    setError('');
    try {
      await signInAdminWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const handleSeed = async () => {
    if (!user) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await seedSampleCatalogToFirestore(user);
      setFeedback(`Seeded ${res.jobsSeeded} jobs and ${res.tendersSeeded} tenders into Firestore.`);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (
    col: 'jobs' | 'tenders',
    id: string,
    currentStatus: RecordStatus
  ) => {
    const nextStatus: RecordStatus = currentStatus === 'published' ? 'pending' : 'published';
    if (col === 'jobs' && nextStatus === 'published') {
      const targetJob = jobs.find((j) => j.id === id);
      if (targetJob?.submittedVia === 'field-form' && !targetJob.panVerified) {
        setFeedback('');
        setError(
          `Cannot publish "${targetJob.title}". Verify the employer's PAN on IRD and tick "PAN verified" first.`
        );
        return;
      }
    }
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await updateRecordStatusAdmin(col, id, nextStatus);
      setFeedback(
        nextStatus === 'published' ? 'Listing published to site.' : 'Listing moved to pending.'
      );
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFeatured = async (
    col: 'jobs' | 'tenders',
    id: string,
    currentFeatured: boolean
  ) => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await updateRecordFeaturedAdmin(col, id, !currentFeatured);
      setFeedback(!currentFeatured ? 'Marked as featured.' : 'Removed featured mark.');
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update featured state.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePanVerified = async (job: Job, nextVerified: boolean) => {
    setPanUpdatingId(job.id);
    setError('');
    setFeedback('');
    setPreviewPanError('');
    try {
      await updateJobPanVerifiedAdmin(job.id, nextVerified);
      setJobs((prev) =>
        prev.map((item) => (item.id === job.id ? { ...item, panVerified: nextVerified } : item))
      );
      setPreviewJob((prev) =>
        prev && prev.id === job.id ? { ...prev, panVerified: nextVerified } : prev
      );
      setFeedback(
        nextVerified
          ? `Marked PAN as verified for "${job.title}".`
          : `Removed PAN verified mark for "${job.title}".`
      );
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update PAN verification status.');
    } finally {
      setPanUpdatingId(null);
    }
  };

  const handleSetEmployerVerified = async (uid: string, verified: boolean) => {
    setKaamBusyId(uid);
    setError('');
    setFeedback('');
    try {
      await updateEmployerVerifiedAdmin(uid, verified);
      setEmployers((prev) =>
        prev.map((emp) => (emp.id === uid ? { ...emp, verified } : emp))
      );
      setFeedback(
        verified ? 'Employer PAN marked as verified.' : 'Employer verification removed.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update employer verification.');
    } finally {
      setKaamBusyId(null);
    }
  };

  const handleConfirmVerifyPanAndPublish = async () => {
    if (!panPublishTarget) return;
    const { job, employer } = panPublishTarget;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await updateEmployerVerifiedAdmin(employer.id, true);
      await updateJobPanVerifiedAdmin(job.id, true);
      await updateRecordStatusAdmin('jobs', job.id, 'published');
      setEmployers((prev) =>
        prev.map((emp) => (emp.id === employer.id ? { ...emp, verified: true } : emp))
      );
      setPanPublishTarget(null);
      setFeedback(`Verified PAN for "${employer.businessName}" and published "${job.title}".`);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify PAN and publish job.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyEmployerBusinessName = async (emp: EmployerProfile) => {
    if (!emp.verified) {
      setError('Verify the employer PAN first before applying their business name to jobs.');
      return;
    }
    setApplyingBusinessUid(emp.id);
    setError('');
    setFeedback('');
    try {
      const res = await applyVerifiedEmployerBusinessNameToJobsAdmin(
        emp.id,
        emp.businessName,
        todayAd
      );
      if (res.openCount === 0) {
        setFeedback(`No open Kaam jobs found for "${emp.businessName}".`);
      } else if (res.updatedCount === 0) {
        setFeedback(
          `All ${res.openCount} open job(s) for "${emp.businessName}" already show the verified business name.`
        );
      } else {
        setFeedback(
          `Applied verified business name "${emp.businessName}" to ${res.updatedCount} open job(s).`
        );
        onDataChanged();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not apply verified business name to this employer’s jobs.'
      );
    } finally {
      setApplyingBusinessUid(null);
    }
  };

  const handleSetWorkerStatus = async (uid: string, status: WorkerStatus) => {
    setKaamBusyId(uid);
    setError('');
    setFeedback('');
    try {
      await updateWorkerStatusAdmin(uid, status);
      setWorkers((prev) =>
        prev.map((w) => (w.id === uid ? { ...w, status } : w))
      );
      setFeedback(
        status === 'active'
          ? 'Worker profile approved and active.'
          : 'Worker profile hidden.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update worker profile status.');
    } finally {
      setKaamBusyId(null);
    }
  };

  const handleApprovePending = async (job: Job): Promise<boolean> => {
    if (job.submittedVia === 'field-form' && !job.panVerified) {
      setFeedback('');
      const msg = `Cannot approve or publish "${job.title}" yet. Verify the employer's PAN on IRD and tick "PAN verified" first.`;
      setError(msg);
      if (previewJob && previewJob.id === job.id) {
        setPreviewPanError(msg);
      }
      return false;
    }
    setBusy(true);
    setError('');
    setFeedback('');
    setPreviewPanError('');
    try {
      await approvePendingJobAdmin(job.id, todayAd);
      setFeedback(`Approved and published "${job.title}" (published date: ${todayAd}).`);
      await loadAdminRecords();
      onDataChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve pending job.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleOpenContactModal = async (job: Job) => {
    setContactModalJob(job);
    setContactDetails(null);
    setContactError('');
    setContactPanCopied(false);
    setContactLoading(true);
    try {
      const contact = await fetchSubmissionContactAdmin(job.id);
      setContactDetails(contact);
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : 'Unable to load private contact details.'
      );
    } finally {
      setContactLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      if (deleteTarget.collection === 'jobs') {
        await rejectPendingJobAdmin(deleteTarget.id);
      } else if (deleteTarget.collection === 'posts') {
        await deletePostAdmin(deleteTarget.id);
      } else {
        await deleteRecordAdmin(deleteTarget.collection, deleteTarget.id);
      }
      setFeedback(
        deleteTarget.isPendingReject
          ? `Rejected and deleted "${deleteTarget.title}".`
          : `Deleted "${deleteTarget.title}".`
      );
      setDeleteTarget(null);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete record.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePostStatus = async (post: BlogPost) => {
    const nextStatus: BlogStatus = post.status === 'published' ? 'draft' : 'published';
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await updatePostStatusAdmin(
        post.id,
        nextStatus,
        nextStatus === 'published' ? post.publishedAt || todayAd : undefined
      );
      setFeedback(
        nextStatus === 'published'
          ? `Published article "${post.title}".`
          : `Moved article "${post.title}" back to draft.`
      );
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update article status.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadStarterDrafts = async () => {
    if (!user) return;
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await seedStarterBlogDraftsAdmin(user, posts);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('jg_starter_posts_seeded_v1', '1');
      }
      setFeedback(
        res.created > 0
          ? `Added ${res.created} starter career guide drafts (saved as draft).`
          : 'All 5 starter drafts already exist.'
      );
      await loadAdminRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load starter drafts.');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanupLegacyEmails = async () => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await removeLegacyApplyEmailsAdmin();
      setFeedback(
        res.cleared > 0
          ? `Removed legacy public applyEmail field from ${res.cleared} of ${res.scanned} jobs.`
          : `Checked ${res.scanned} jobs — no legacy applyEmail fields remain.`
      );
      setCleanupConfirmOpen(false);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove legacy apply emails.');
    } finally {
      setBusy(false);
    }
  };

  const handleMigrateFieldPhonesToPrivate = async () => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await migrateExistingFieldJobPhonesToPrivateAdmin();
      setFeedback(
        `Scanned ${res.scanned} Kaam jobs: migrated ${res.migratedContacts} private phone record(s), cleaned ${res.cleanedJobDocs} job doc(s), skipped ${res.alreadyPrivate} already in jobContacts${
          res.skippedInvalid > 0 ? `, ignored ${res.skippedInvalid} invalid phone(s)` : ''
        }.`
      );
      setMigratePhonesConfirmOpen(false);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not migrate existing field job phone numbers.'
      );
    } finally {
      setBusy(false);
    }
  };

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setPendingEditingJob(null);
    setJobFormMode('list');
    setEditingJob(null);
    setTenderFormMode('list');
    setEditingTender(null);
    setBlogFormMode('list');
    setEditingPost(null);
    setFeedback('');
    setError('');
    if (user) {
      void loadAdminRecords();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="bg-surface rounded-3xl border border-primary-line shadow-[0_4px_20px_rgba(0,1,94,0.05)] p-5 sm:p-8 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-primary-line pb-5">
          <div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-primary-text">
              JobsGhar Admin
            </h1>
            <p className="text-sm text-muted">
              Manage jobs, tenders, blog articles, site pages, and settings in plain language.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] border border-[#D4E6FA] text-xs font-semibold text-primary-text transition-colors"
            >
              <span>View site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {user ? (
              <>
                <span className="text-xs text-muted truncate max-w-[220px]">{user.email}</span>
                <button
                  type="button"
                  onClick={() => signOutAdmin()}
                  className="px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-ink cursor-pointer"
                >
                  Sign out
                </button>
              </>
            ) : null}
          </div>
        </div>

        {loadingAuth ? (
          <p className="text-sm text-muted">Checking authentication...</p>
        ) : !user ? (
          <div className="py-10 text-center space-y-4">
            <p className="text-sm text-muted max-w-md mx-auto">
              Sign in with the verified administrator Google account to manage JobsGhar jobs,
              tenders, and company logos.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="px-6 py-3 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Navigation Tabs + Visible Refresh Button */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Admin sections"
                className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#F2F7FD] border border-primary-line overflow-x-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'dashboard'}
                  onClick={() => switchTab('dashboard')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'dashboard'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pending'}
                  onClick={() => switchTab('pending')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'pending'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Pending</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold tabular-nums ${
                      activeTab === 'pending'
                        ? 'bg-[#F5A623] text-ink'
                        : pendingJobsList.length > 0
                          ? 'bg-[#F5A623] text-ink'
                          : 'bg-[#DCE8F6] text-primary-text'
                    }`}
                  >
                    {pendingJobsList.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'jobs'}
                  onClick={() => switchTab('jobs')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'jobs'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>Jobs ({jobs.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'employers'}
                  onClick={() => switchTab('employers')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'employers'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  <span>Employers</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold tabular-nums ${
                      pendingEmployersCount > 0
                        ? 'bg-[#F5A623] text-ink'
                        : activeTab === 'employers'
                          ? 'bg-white/20 text-white'
                          : 'bg-[#DCE8F6] text-primary-text'
                    }`}
                  >
                    {pendingEmployersCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'workers'}
                  onClick={() => switchTab('workers')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'workers'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Workers</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold tabular-nums ${
                      pendingWorkersCount > 0
                        ? 'bg-[#F5A623] text-ink'
                        : activeTab === 'workers'
                          ? 'bg-white/20 text-white'
                          : 'bg-[#DCE8F6] text-primary-text'
                    }`}
                  >
                    {pendingWorkersCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'tenders'}
                  onClick={() => switchTab('tenders')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'tenders'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Tenders ({tenders.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'blog'}
                  onClick={() => switchTab('blog')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'blog'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Blog ({posts.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'resume'}
                  onClick={() => switchTab('resume')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'resume'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Resume</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pages'}
                  onClick={() => switchTab('pages')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'pages'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Pages &amp; Settings</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'reports'}
                  onClick={() => switchTab('reports')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    activeTab === 'reports'
                      ? 'bg-primary-dark text-white shadow-xs'
                      : 'text-primary-text hover:bg-white/70'
                  }`}
                >
                  <Flag className="w-4 h-4" />
                  <span>Reports</span>
                </button>
              </div>

              <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => navigate('/admin/review-queue')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F5A623] hover:opacity-90 text-sm font-bold text-ink whitespace-nowrap shrink-0 cursor-pointer transition-opacity"
                >
                  <span>Review Queue</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={refreshing || busy}
                  onClick={() => void loadAdminRecords()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] border border-[#D4E6FA] text-sm font-semibold text-primary-text whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {feedback && (
              <div className="text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                {feedback}
              </div>
            )}
            {jobsError &&
              (activeTab === 'dashboard' || activeTab === 'pending' || activeTab === 'jobs') && (
                <div
                  role="alert"
                  className="bg-rose-50 dark:bg-rose-950/60 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-bold">Failed to load jobs</p>
                    <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{jobsError.reason}</p>
                    <p className="text-xs font-mono text-rose-700 dark:text-rose-300 break-words">
                      {jobsError.technicalLine}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={() => void loadAdminRecords()}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    Try Again
                  </button>
                </div>
              )}
            {tendersError && (activeTab === 'dashboard' || activeTab === 'tenders') && (
              <div
                role="alert"
                className="bg-rose-50 dark:bg-rose-950/60 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold">Failed to load tenders</p>
                  <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{tendersError.reason}</p>
                  <p className="text-xs font-mono text-rose-700 dark:text-rose-300 break-words">
                    {tendersError.technicalLine}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void loadAdminRecords()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
                >
                  Try Again
                </button>
              </div>
            )}
            {postsError && activeTab === 'blog' && (
              <div
                role="alert"
                className="bg-rose-50 dark:bg-rose-950/60 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold">Failed to load blog articles</p>
                  <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{postsError.reason}</p>
                  <p className="text-xs font-mono text-rose-700 dark:text-rose-300 break-words">
                    {postsError.technicalLine}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void loadAdminRecords()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
                >
                  Try Again
                </button>
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="text-xs sm:text-sm text-rose-900 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 rounded-xl p-3.5 break-words"
              >
                {error}
              </div>
            )}

            {/* DASHBOARD TAB */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-primary-soft border border-[#D4E6FA] p-5 space-y-1">
                    <p className="text-xs font-semibold text-primary">Published Jobs</p>
                    <p className="font-heading text-3xl font-bold text-primary-text tabular-nums">
                      {metrics.publishedJobs}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => switchTab('pending')}
                    className="text-left rounded-2xl bg-primary-soft hover:bg-primary-soft/70 border border-primary-line p-5 space-y-1 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-muted">Pending Jobs</p>
                    <p className="font-heading text-3xl font-bold text-ink tabular-nums">
                      {metrics.pendingJobs}
                    </p>
                  </button>

                  <div className="rounded-2xl bg-primary-soft border border-[#D4E6FA] p-5 space-y-1">
                    <p className="text-xs font-semibold text-primary">Published Tenders</p>
                    <p className="font-heading text-3xl font-bold text-primary-text tabular-nums">
                      {metrics.publishedTenders}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#FEF3DC] border border-[#F5A623]/40 p-5 space-y-1">
                    <p className="text-xs font-semibold text-[#9A5B00]">
                      Jobs Closing Within 7 Days
                    </p>
                    <p className="font-heading text-3xl font-bold text-[#9A5B00] tabular-nums">
                      {metrics.closingSoonJobsCount}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-primary-line bg-primary-soft p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-bold text-primary-text">
                      Quick Actions
                    </h2>
                    <p className="text-xs text-muted tabular-nums">
                      {lastRefreshedAt
                        ? `Last refreshed at ${formatTimeHHMM(lastRefreshedAt)}`
                        : refreshing
                          ? 'Refreshing records...'
                          : 'Waiting to refresh'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('jobs');
                        setEditingJob(null);
                        setJobFormMode('add');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add job
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('tenders');
                        setEditingTender(null);
                        setTenderFormMode('add');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add tender
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('blog');
                        setEditingPost(null);
                        setBlogFormMode('add');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-4 h-4" />
                      Write blog post
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPagesSubTab('about');
                        switchTab('pages');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-primary-text text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      Edit About page
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPagesSubTab('contact');
                        switchTab('pages');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-primary-text text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      Edit Contact page
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPagesSubTab('home');
                        switchTab('pages');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-primary-text text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <Home className="w-4 h-4" />
                      Edit home page
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPagesSubTab('settings');
                        switchTab('pages');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-primary-text text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4" />
                      Site settings
                    </button>
                  </div>
                </div>

                {/* 5 Latest Changes */}
                <div className="rounded-2xl border border-primary-line p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-heading text-base font-bold text-ink">
                      5 Latest Changes
                    </h2>
                    <span className="text-xs text-muted">
                      Across jobs, tenders, blog &amp; site pages
                    </span>
                  </div>
                  {latestChanges.length === 0 ? (
                    <p className="text-sm text-muted">
                      No saved changes recorded yet. Create or update a listing, article, or page to see activity here.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F0F4F9]">
                      {latestChanges.map((entry) => (
                        <div
                          key={entry.key}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-primary-soft text-primary-text text-xs font-semibold shrink-0">
                              {entry.kind}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-ink truncate">
                                {entry.title}
                              </p>
                              <p className="text-xs text-muted truncate">{entry.subtitle}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                            <span className="text-xs text-muted tabular-nums">
                              {entry.displayTime}
                            </span>
                            <button
                              type="button"
                              onClick={entry.open}
                              className="px-2.5 py-1 rounded-lg bg-primary-soft hover:bg-[#D7E9FA] text-primary-text text-xs font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {metrics.closingSoonJobsList.length > 0 && (
                  <div className="rounded-2xl border border-primary-line p-5 space-y-3">
                    <h2 className="font-heading text-base font-bold text-ink">
                      Jobs Closing Within 7 Days
                    </h2>
                    <div className="divide-y divide-[#F0F4F9]">
                      {metrics.closingSoonJobsList.map((j) => (
                        <div
                          key={j.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                        >
                          <div>
                            <span className="font-semibold text-ink">{j.title}</span>
                            <span className="text-muted"> · {j.company}</span>
                          </div>
                          <span className="text-xs font-semibold text-[#9A5B00] tabular-nums">
                            Deadline: {j.deadline}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PENDING TAB */}
            {activeTab === 'pending' && (
              <div>
                {pendingEditingJob ? (
                  <JobFormPanel
                    editingJob={pendingEditingJob}
                    user={user}
                    savedLogos={savedLogos}
                    logosLoadWarning={Boolean(logosError)}
                    onLogoUploaded={(logo) => setSavedLogos((prev) => [logo, ...prev])}
                    onSaved={async (msg) => {
                      setFeedback(msg);
                      setPendingEditingJob(null);
                      await loadAdminRecords();
                      onDataChanged();
                    }}
                    onCancel={() => setPendingEditingJob(null)}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <h2 className="font-heading text-lg font-bold text-primary-text">
                          Pending Job Submissions ({pendingJobsList.length})
                        </h2>
                        <p className="text-xs sm:text-sm text-muted">
                          Review submitted jobs, verify employer contact details, and approve or
                          reject them.
                        </p>
                      </div>
                    </div>

                    {pendingJobsList.length === 0 ? (
                      jobsError ? (
                        <div className="rounded-2xl border border-rose-300 bg-rose-50 dark:bg-rose-950/60 p-6 text-center space-y-2 text-rose-900">
                          <p className="text-sm font-bold">Unable to load pending submissions</p>
                          <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200">{jobsError.reason}</p>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-primary-line bg-primary-soft p-8 text-center space-y-2">
                          <p className="text-sm font-semibold text-ink">
                            No pending job submissions right now
                          </p>
                          <p className="text-xs text-muted">
                            New jobs submitted through the public /post-job form will appear here for
                            your review.
                          </p>
                        </div>
                      )
                    ) : (
                      <div className="space-y-3">
                        {pendingJobsList.map((job) => {
                          const deadlineDual = formatDualDate(job.deadline);
                          const isFieldForm = job.submittedVia === 'field-form';
                          const isKaamEmployer = job.submittedVia === 'kaam-employer';
                          const kaamEmployer =
                            isKaamEmployer && job.employerUid
                              ? employers.find((e) => e.id === job.employerUid)
                              : undefined;
                          const isPublicSubmission =
                            job.submittedVia === 'public-form' ||
                            isFieldForm ||
                            isKaamEmployer ||
                            job.authorId === 'public';
                          const fieldContactEntry = isFieldForm
                            ? pendingFieldContacts[job.id]
                            : undefined;
                          const isBlockedByPan = isFieldForm && !job.panVerified;
                          return (
                            <div
                              key={job.id}
                              className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4"
                            >
                              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                                <div className="flex items-start gap-3.5 min-w-0">
                                  <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h3 className="font-heading text-base font-bold text-primary-text">
                                        {job.title}
                                      </h3>
                                      {isPublicSubmission && (
                                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-primary-soft border border-[#D4E6FA] text-primary-text text-xs font-semibold">
                                          {isKaamEmployer
                                            ? 'Kaam employer'
                                            : isFieldForm
                                              ? 'Submitted via field form'
                                              : 'Submitted via public form'}
                                        </span>
                                      )}
                                      {isJobIncomplete(job) && (
                                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#FEF3DC] border border-[#F5A623]/40 text-[#9A5B00] text-xs font-semibold">
                                          Incomplete listing
                                        </span>
                                      )}
                                      <span className="inline-block px-2 py-0.5 rounded-md bg-surface border border-primary-line text-muted text-xs font-mono">
                                        Ref: {job.id.slice(-8)}
                                      </span>
                                      {isSkilledFieldJob(job) &&
                                        (typeof fieldRevealCounts[job.id] === 'number' ||
                                          typeof fieldTapCounts[job.id] === 'number') && (
                                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#F0FDF9] border border-[#0F766E]/25 text-[#0F766E] text-xs font-semibold tabular-nums">
                                            Reveals {fieldRevealCounts[job.id] ?? 0} - Taps {fieldTapCounts[job.id] ?? 0}
                                          </span>
                                        )}
                                    </div>
                                    <p className="text-sm font-medium text-ink">
                                      {job.company}
                                    </p>
                                    {kaamEmployer && (
                                      <p className="text-xs text-ink flex flex-wrap items-center gap-2">
                                        <span>
                                          Business: <strong>{kaamEmployer.businessName}</strong>
                                        </span>
                                        <span>·</span>
                                        <span className="font-mono">PAN: {kaamEmployer.panNumber}</span>
                                        <span>·</span>
                                        <span
                                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold ${
                                            kaamEmployer.verified
                                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                                          }`}
                                        >
                                          {kaamEmployer.verified ? 'PAN verified' : 'PAN unverified'}
                                        </span>
                                      </p>
                                    )}
                                    <p className="text-xs text-muted tabular-nums">
                                      {job.category} · {formatJobLocation(job.location)} · {job.jobType} · Submitted:{' '}
                                      {formatSubmissionTimestamp(job)} · Deadline:{' '}
                                      {job.deadlineAuto && daysBetweenAd(todayAd, job.deadline) >= 0
                                        ? 'Open until filled'
                                        : `${deadlineDual.ad}${deadlineDual.bs ? ` (${deadlineDual.bs})` : ''}`}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {isFieldForm && (
                                <PanVerificationPanel
                                  panNumber={fieldContactEntry?.contact?.panNumber}
                                  contactName={fieldContactEntry?.contact?.contactName}
                                  contactPhone={fieldContactEntry?.contact?.contactPhone}
                                  loading={fieldContactEntry?.loading ?? true}
                                  loadError={fieldContactEntry?.error}
                                  panVerified={Boolean(job.panVerified)}
                                  updatingVerified={panUpdatingId === job.id}
                                  checkboxId={`pending-pan-${job.id}`}
                                  onToggleVerified={(checked) =>
                                    void handleTogglePanVerified(job, checked)
                                  }
                                />
                              )}

                              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-primary-line">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setPreviewPanError('');
                                    setPreviewJob(job);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-xs font-semibold text-primary-text cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Preview</span>
                                </button>

                                {kaamEmployer && !kaamEmployer.verified && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setPanPublishTarget({ job, employer: kaamEmployer })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>PAN प्रमाणित गरेर प्रकाशित गर्नुहोस्</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-disabled={isBlockedByPan}
                                  title={
                                    isBlockedByPan
                                      ? 'Verify PAN on IRD and tick "PAN verified" first'
                                      : undefined
                                  }
                                  onClick={() => handleApprovePending(job)}
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                                    isBlockedByPan
                                      ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 border border-primary-line'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  }`}
                                >
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>Approve &amp; Publish</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => setPendingEditingJob(job)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] text-xs font-semibold text-primary-text cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleOpenContactModal(job)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF3DC] hover:bg-[#FCE6B6] text-xs font-semibold text-[#9A5B00] cursor-pointer"
                                >
                                  <PhoneCall className="w-3.5 h-3.5" />
                                  <span>Contact Details</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    setDeleteTarget({
                                      collection: 'jobs',
                                      id: job.id,
                                      title: job.title,
                                      isPendingReject: true,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 hover:bg-rose-100 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* JOBS TAB */}
            {activeTab === 'jobs' && (
              <div>
                {jobFormMode !== 'list' ? (
                  <JobFormPanel
                    editingJob={editingJob}
                    user={user}
                    savedLogos={savedLogos}
                    logosLoadWarning={Boolean(logosError)}
                    onLogoUploaded={(logo) => setSavedLogos((prev) => [logo, ...prev])}
                    onSaved={async (msg) => {
                      setFeedback(msg);
                      setJobFormMode('list');
                      setEditingJob(null);
                      await loadAdminRecords();
                      onDataChanged();
                    }}
                    onCancel={() => {
                      setJobFormMode('list');
                      setEditingJob(null);
                    }}
                  />
                ) : (
                  <div className="space-y-4">
                    {/* Search + Filter + Add button */}
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus-within:border-primary-hover focus-within:bg-surface">
                        <Search className="w-4 h-4 text-muted shrink-0" />
                        <input
                          type="text"
                          value={jobSearch}
                          onChange={(e) => setJobSearch(e.target.value)}
                          placeholder="Search jobs by title, company, or district..."
                          aria-label="Search admin jobs"
                          className="w-full bg-transparent text-sm focus:outline-none"
                        />
                      </div>

                      <select
                        value={jobStatusFilter}
                        onChange={(e) =>
                          setJobStatusFilter(e.target.value as 'all' | RecordStatus)
                        }
                        aria-label="Filter jobs by status"
                        className="px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                      >
                        <option value="all">All statuses</option>
                        <option value="published">Published</option>
                        <option value="pending">Pending</option>
                        <option value="closed">Closed</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingJob(null);
                          setJobFormMode('add');
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Add job
                      </button>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-primary-line">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-[#F2F7FD] text-xs font-semibold text-primary-text border-b border-primary-line">
                          <tr>
                            <th className="py-3 px-4">Job &amp; Company</th>
                            <th className="py-3 px-3">District</th>
                            <th className="py-3 px-3">Deadline</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F4F9]">
                          {filteredJobs.map((job) => (
                            <tr key={job.id} className="hover:bg-primary-soft">
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-ink truncate max-w-[260px]">
                                      {job.title}
                                    </p>
                                    <p className="text-xs text-muted truncate max-w-[260px]">
                                      {job.company} · {job.category}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                      {job.submittedVia === 'public-form' && (
                                        <span className="text-xs font-semibold text-primary">
                                          Submitted via public form
                                        </span>
                                      )}
                                      {job.submittedVia === 'field-form' && (
                                        <>
                                          <span className="text-xs font-semibold text-primary">
                                            Submitted via field form
                                          </span>
                                          <span
                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${
                                              job.panVerified
                                                ? 'bg-[#E8F8EE] text-[#146C3B]'
                                                : 'bg-[#FEF3DC] text-[#9A5B00]'
                                            }`}
                                          >
                                            {job.panVerified ? 'PAN verified' : 'PAN unverified'}
                                          </span>
                                        </>
                                      )}
                                      {isSkilledFieldJob(job) &&
                                        (typeof fieldRevealCounts[job.id] === 'number' ||
                                          typeof fieldTapCounts[job.id] === 'number') && (
                                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#F0FDF9] border border-[#0F766E]/25 text-[#0F766E] text-xs font-semibold tabular-nums">
                                            Reveals {fieldRevealCounts[job.id] ?? 0} - Taps {fieldTapCounts[job.id] ?? 0}
                                          </span>
                                        )}
                                      {isJobIncomplete(job) && (
                                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#FEF3DC] text-[#9A5B00] text-xs font-semibold">
                                          Incomplete listing
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-xs text-ink whitespace-nowrap">
                                {formatJobLocation(job.location)}
                              </td>
                              <td className="py-3.5 px-3 text-xs text-muted tabular-nums whitespace-nowrap">
                                {job.deadlineAuto && daysBetweenAd(todayAd, job.deadline) >= 0
                                  ? 'Open until filled'
                                  : job.deadline}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold ${
                                    job.status === 'published'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : job.status === 'pending'
                                        ? 'bg-[#FEF3DC] text-[#9A5B00]'
                                        : 'bg-primary-soft text-slate-600'
                                  }`}
                                >
                                  {job.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setEditingJob(job);
                                      setJobFormMode('edit');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-[#D7E9FA] text-primary-text text-xs font-semibold cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleTogglePublish('jobs', job.id, job.status)}
                                    className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-primary-tint text-ink text-xs font-semibold cursor-pointer"
                                  >
                                    {job.status === 'published' ? 'Unpublish' : 'Publish'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleToggleFeatured('jobs', job.id, job.featured)
                                    }
                                    title={job.featured ? 'Remove featured' : 'Mark featured'}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                      job.featured
                                        ? 'bg-[#FEF3DC] text-[#9A5B00]'
                                        : 'bg-primary-soft text-muted hover:text-ink'
                                    }`}
                                  >
                                    {job.featured ? 'Featured' : 'Feature'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setDeleteTarget({
                                        collection: 'jobs',
                                        id: job.id,
                                        title: job.title,
                                      })
                                    }
                                    aria-label={`Delete ${job.title}`}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:bg-rose-950/60 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredJobs.length === 0 && (
                        jobsError ? (
                          <p className="p-8 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60">
                            Unable to load jobs: {jobsError.reason}
                          </p>
                        ) : (
                          <p className="p-8 text-center text-sm text-muted">
                            No jobs match your search or status filter.
                          </p>
                        )
                      )}
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredJobs.map((job) => (
                        <div
                          key={job.id}
                          className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-3"
                        >
                          <div className="flex items-start gap-3">
                            <CompanyLogo company={job.company} logoUrl={job.logoUrl} />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-ink">{job.title}</p>
                              <p className="text-xs text-muted">
                                {job.company} · {formatJobLocation(job.location)}
                              </p>
                              <p className="text-xs text-muted tabular-nums mt-0.5">
                                Deadline:{' '}
                                {job.deadlineAuto && daysBetweenAd(todayAd, job.deadline) >= 0
                                  ? 'Open until filled'
                                  : job.deadline}{' '}
                                · Status: <strong>{job.status}</strong>
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                {job.submittedVia === 'public-form' && (
                                  <span className="text-xs font-semibold text-primary">
                                    Submitted via public form
                                  </span>
                                )}
                                {job.submittedVia === 'field-form' && (
                                  <>
                                    <span className="text-xs font-semibold text-primary">
                                      Submitted via field form
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold ${
                                        job.panVerified
                                          ? 'bg-[#E8F8EE] text-[#146C3B]'
                                          : 'bg-[#FEF3DC] text-[#9A5B00]'
                                      }`}
                                    >
                                      {job.panVerified ? 'PAN verified' : 'PAN unverified'}
                                    </span>
                                  </>
                                )}
                                {isSkilledFieldJob(job) &&
                                  (typeof fieldRevealCounts[job.id] === 'number' ||
                                    typeof fieldTapCounts[job.id] === 'number') && (
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#F0FDF9] border border-[#0F766E]/25 text-[#0F766E] text-xs font-semibold tabular-nums">
                                      Reveals {fieldRevealCounts[job.id] ?? 0} - Taps {fieldTapCounts[job.id] ?? 0}
                                    </span>
                                  )}
                                {isJobIncomplete(job) && (
                                  <span className="inline-block px-2 py-0.5 rounded-md bg-[#FEF3DC] text-[#9A5B00] text-xs font-semibold">
                                    Incomplete listing
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setEditingJob(job);
                                setJobFormMode('edit');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-primary-text cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTogglePublish('jobs', job.id, job.status)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-ink cursor-pointer"
                            >
                              {job.status === 'published' ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" /> Unpublish
                                </>
                              ) : (
                                <>
                                  <Globe className="w-3.5 h-3.5" /> Publish
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleFeatured('jobs', job.id, job.featured)}
                              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                                job.featured
                                  ? 'bg-[#FEF3DC] border-[#F5A623] text-[#9A5B00]'
                                  : 'bg-surface border-primary-line text-muted'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" />
                              {job.featured ? 'Featured' : 'Feature'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                setDeleteTarget({
                                  collection: 'jobs',
                                  id: job.id,
                                  title: job.title,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </div>
                      ))}
                      {filteredJobs.length === 0 && (
                        jobsError ? (
                          <p className="p-6 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 rounded-xl border border-rose-200">
                            Unable to load jobs: {jobsError.reason}
                          </p>
                        ) : (
                          <p className="p-6 text-center text-sm text-muted">
                            No jobs match your search or status filter.
                          </p>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TENDERS TAB */}
            {activeTab === 'tenders' && (
              <div>
                {tenderFormMode !== 'list' ? (
                  <TenderFormPanel
                    editingTender={editingTender}
                    user={user}
                    onSaved={async (msg) => {
                      setFeedback(msg);
                      setTenderFormMode('list');
                      setEditingTender(null);
                      await loadAdminRecords();
                      onDataChanged();
                    }}
                    onCancel={() => {
                      setTenderFormMode('list');
                      setEditingTender(null);
                    }}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus-within:border-primary-hover focus-within:bg-surface">
                        <Search className="w-4 h-4 text-muted shrink-0" />
                        <input
                          type="text"
                          value={tenderSearch}
                          onChange={(e) => setTenderSearch(e.target.value)}
                          placeholder="Search tenders by title, organization, or district..."
                          aria-label="Search admin tenders"
                          className="w-full bg-transparent text-sm focus:outline-none"
                        />
                      </div>

                      <select
                        value={tenderStatusFilter}
                        onChange={(e) =>
                          setTenderStatusFilter(e.target.value as 'all' | RecordStatus)
                        }
                        aria-label="Filter tenders by status"
                        className="px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                      >
                        <option value="all">All statuses</option>
                        <option value="published">Published</option>
                        <option value="pending">Pending</option>
                        <option value="closed">Closed</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingTender(null);
                          setTenderFormMode('add');
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Add tender
                      </button>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-primary-line">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-[#F2F7FD] text-xs font-semibold text-primary-text border-b border-primary-line">
                          <tr>
                            <th className="py-3 px-4">Tender &amp; Organization</th>
                            <th className="py-3 px-3">District</th>
                            <th className="py-3 px-3">Closing (AD / BS)</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F4F9]">
                          {filteredTenders.map((t) => {
                            const closeDual = formatDualDate(t.closingDate);
                            return (
                              <tr key={t.id} className="hover:bg-primary-soft">
                                <td className="py-3.5 px-4">
                                  <p className="font-semibold text-ink max-w-[300px] truncate">
                                    {t.title}
                                  </p>
                                  <p className="text-xs text-muted max-w-[300px] truncate">
                                    {t.organization} · {t.sector}
                                  </p>
                                </td>
                                <td className="py-3.5 px-3 text-xs text-ink whitespace-nowrap">
                                  {t.location}
                                </td>
                                <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap">
                                  <p className="font-medium text-ink">{closeDual.ad}</p>
                                  {closeDual.bs && (
                                    <p className="text-primary">{closeDual.bs}</p>
                                  )}
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold ${
                                      t.status === 'published'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : t.status === 'pending'
                                          ? 'bg-[#FEF3DC] text-[#9A5B00]'
                                          : 'bg-primary-soft text-slate-600'
                                    }`}
                                  >
                                    {t.status}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        setEditingTender(t);
                                        setTenderFormMode('edit');
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-[#D7E9FA] text-primary-text text-xs font-semibold cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        handleTogglePublish('tenders', t.id, t.status)
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-primary-tint text-ink text-xs font-semibold cursor-pointer"
                                    >
                                      {t.status === 'published' ? 'Unpublish' : 'Publish'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        handleToggleFeatured('tenders', t.id, t.featured)
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                        t.featured
                                          ? 'bg-[#FEF3DC] text-[#9A5B00]'
                                          : 'bg-primary-soft text-muted hover:text-ink'
                                      }`}
                                    >
                                      {t.featured ? 'Featured' : 'Feature'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() =>
                                        setDeleteTarget({
                                          collection: 'tenders',
                                          id: t.id,
                                          title: t.title,
                                        })
                                      }
                                      aria-label={`Delete ${t.title}`}
                                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:bg-rose-950/60 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {filteredTenders.length === 0 && (
                        tendersError ? (
                          <p className="p-8 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60">
                            Unable to load tenders: {tendersError.reason}
                          </p>
                        ) : (
                          <p className="p-8 text-center text-sm text-muted">
                            No tenders match your search or status filter.
                          </p>
                        )
                      )}
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredTenders.map((t) => {
                        const closeDual = formatDualDate(t.closingDate);
                        return (
                          <div
                            key={t.id}
                            className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-3"
                          >
                            <div>
                              <p className="text-sm font-semibold text-ink">{t.title}</p>
                              <p className="text-xs text-muted mt-0.5">
                                {t.organization} · {t.location}
                              </p>
                              <p className="text-xs text-primary tabular-nums mt-1">
                                Closing: {closeDual.ad}
                                {closeDual.bs ? ` (${closeDual.bs})` : ''} ·{' '}
                                <span className="text-ink font-semibold">{t.status}</span>
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2 pt-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingTender(t);
                                  setTenderFormMode('edit');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-primary-text cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleTogglePublish('tenders', t.id, t.status)}
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-ink cursor-pointer"
                              >
                                {t.status === 'published' ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" /> Unpublish
                                  </>
                                ) : (
                                  <>
                                    <Globe className="w-3.5 h-3.5" /> Publish
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleToggleFeatured('tenders', t.id, t.featured)
                                }
                                className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                                  t.featured
                                    ? 'bg-[#FEF3DC] border-[#F5A623] text-[#9A5B00]'
                                    : 'bg-surface border-primary-line text-muted'
                                }`}
                              >
                                <Star className="w-3.5 h-3.5" />
                                {t.featured ? 'Featured' : 'Feature'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setDeleteTarget({
                                    collection: 'tenders',
                                    id: t.id,
                                    title: t.title,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {filteredTenders.length === 0 && (
                        tendersError ? (
                          <p className="p-6 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 rounded-xl border border-rose-200">
                            Unable to load tenders: {tendersError.reason}
                          </p>
                        ) : (
                          <p className="p-6 text-center text-sm text-muted">
                            No tenders match your search or status filter.
                          </p>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BLOG TAB */}
            {activeTab === 'blog' && (
              <div>
                {blogFormMode !== 'list' ? (
                  <BlogFormPanel
                    editingPost={editingPost}
                    user={user}
                    onSaved={async (msg) => {
                      setFeedback(msg);
                      setBlogFormMode('list');
                      setEditingPost(null);
                      await loadAdminRecords();
                      onDataChanged();
                    }}
                    onCancel={() => {
                      setBlogFormMode('list');
                      setEditingPost(null);
                    }}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line focus-within:border-primary-hover focus-within:bg-surface">
                        <Search className="w-4 h-4 text-muted shrink-0" />
                        <input
                          type="text"
                          value={blogSearch}
                          onChange={(e) => setBlogSearch(e.target.value)}
                          placeholder="Search articles by title, category, or slug..."
                          aria-label="Search blog articles"
                          className="w-full bg-transparent text-sm focus:outline-none"
                        />
                      </div>

                      <select
                        value={blogStatusFilter}
                        onChange={(e) =>
                          setBlogStatusFilter(e.target.value as 'all' | BlogStatus)
                        }
                        aria-label="Filter articles by status"
                        className="px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
                      >
                        <option value="all">All statuses</option>
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                      </select>

                      {missingStarterCount > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleLoadStarterDrafts}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary-soft hover:bg-[#D7E9FA] border border-primary-line text-primary-text text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>Load Starter Drafts ({missingStarterCount})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingPost(null);
                          setBlogFormMode('add');
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Add article
                      </button>
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto rounded-2xl border border-primary-line">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead className="bg-[#F2F7FD] text-xs font-semibold text-primary-text border-b border-primary-line">
                          <tr>
                            <th className="py-3 px-4">Article</th>
                            <th className="py-3 px-3">Category</th>
                            <th className="py-3 px-3">Date</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F4F9]">
                          {filteredPosts.map((post) => (
                            <tr key={post.id} className="hover:bg-primary-soft">
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-ink max-w-[320px] truncate">
                                  {post.title}
                                </p>
                                <p className="text-xs text-muted max-w-[320px] truncate tabular-nums">
                                  /blog/{post.slug} · {calculateReadingTimeMinutes(post.body)} min read
                                </p>
                              </td>
                              <td className="py-3.5 px-3 text-xs text-ink whitespace-nowrap">
                                {post.category}
                              </td>
                              <td className="py-3.5 px-3 text-xs text-muted tabular-nums whitespace-nowrap">
                                {post.publishedAt}
                              </td>
                              <td className="py-3.5 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold ${
                                    post.status === 'published'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-[#FEF3DC] text-[#9A5B00]'
                                  }`}
                                >
                                  {post.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setEditingPost(post);
                                      setBlogFormMode('edit');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-[#D7E9FA] text-primary-text text-xs font-semibold cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleTogglePostStatus(post)}
                                    className="px-2.5 py-1.5 rounded-lg bg-primary-soft hover:bg-primary-tint text-ink text-xs font-semibold cursor-pointer"
                                  >
                                    {post.status === 'published' ? 'Unpublish' : 'Publish'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      setDeleteTarget({
                                        collection: 'posts',
                                        id: post.id,
                                        title: post.title,
                                      })
                                    }
                                    aria-label={`Delete ${post.title}`}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:bg-rose-950/60 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredPosts.length === 0 && (
                        postsError ? (
                          <p className="p-8 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60">
                            Unable to load blog articles: {postsError.reason}
                          </p>
                        ) : (
                          <p className="p-8 text-center text-sm text-muted">
                            No blog articles match your filter yet. Click &ldquo;Load Starter Drafts&rdquo; or &ldquo;Add article&rdquo;.
                          </p>
                        )
                      )}
                    </div>

                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden space-y-3">
                      {filteredPosts.map((post) => (
                        <div
                          key={post.id}
                          className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-ink">{post.title}</p>
                            <p className="text-xs text-muted mt-0.5">
                              {post.category} · {post.publishedAt} ·{' '}
                              <strong className="text-ink">{post.status}</strong>
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setEditingPost(post);
                                setBlogFormMode('edit');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-primary-text cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleTogglePostStatus(post)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-surface border border-primary-line text-xs font-semibold text-ink cursor-pointer"
                            >
                              {post.status === 'published' ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" /> Unpublish
                                </>
                              ) : (
                                <>
                                  <Globe className="w-3.5 h-3.5" /> Publish
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                setDeleteTarget({
                                  collection: 'posts',
                                  id: post.id,
                                  title: post.title,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          </div>
                        </div>
                      ))}
                      {filteredPosts.length === 0 && (
                        postsError ? (
                          <p className="p-6 text-center text-sm font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 rounded-xl border border-rose-200">
                            Unable to load blog articles: {postsError.reason}
                          </p>
                        ) : (
                          <p className="p-6 text-center text-sm text-muted">
                            No blog articles match your filter.
                          </p>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* EMPLOYERS QUEUE TAB */}
            {activeTab === 'employers' && (
              <EmployersQueuePanel
                employers={employers}
                busyId={kaamBusyId}
                applyingBusinessUid={applyingBusinessUid}
                loadError={employersError}
                onRetry={() => void loadAdminRecords()}
                onSetVerified={handleSetEmployerVerified}
                onApplyBusinessNameToJobs={handleApplyEmployerBusinessName}
              />
            )}

            {/* WORKERS QUEUE TAB */}
            {activeTab === 'workers' && (
              <WorkersQueuePanel
                workers={workers}
                employers={employers}
                reveals={workerReveals}
                todayAd={todayAd}
                busyId={kaamBusyId}
                loadError={workersError}
                onRetry={() => void loadAdminRecords()}
                onSetStatus={handleSetWorkerStatus}
              />
            )}

            {/* RESUME TAB */}
            {activeTab === 'resume' && (
              <ResumeAdminPanel user={user} onDataChanged={onDataChanged} />
            )}

            {/* REPORTS TAB */}
            {activeTab === 'reports' && <AdminReportsTab jobs={jobs} />}

            {/* PAGES & SETTINGS TAB */}
            {activeTab === 'pages' && (
              <PagesSettingsPanel
                user={user}
                siteSettings={cmsSettings}
                sitePages={cmsPages}
                subTab={pagesSubTab}
                onChangeSubTab={setPagesSubTab}
                cmsLoadWarning={cmsError}
                onSavedSettings={(updated, msg) => {
                  setCmsSettings(updated);
                  setFeedback(msg);
                  onDataChanged();
                }}
                onSavedPage={(updated, msg) => {
                  setCmsPages((prev) => ({ ...prev, [updated.slug]: updated }));
                  setFeedback(msg);
                  onDataChanged();
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Subtle Developer Tools section at the bottom */}
      {user && (
        <section className="bg-primary-soft rounded-2xl border border-primary-line px-5 py-3.5">
          <button
            type="button"
            onClick={() => setDevOpen((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-semibold text-muted hover:text-primary-text cursor-pointer"
          >
            <span>Developer tools</span>
            {devOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {devOpen && (
            <div className="pt-3 mt-3 border-t border-primary-line flex flex-wrap items-center gap-3">
              {import.meta.env.DEV && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSeed}
                  className="px-4 py-2 rounded-xl bg-primary-soft border border-primary-line hover:bg-primary-tint text-primary-text text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Seed 8 Sample Jobs &amp; 5 Tenders to Firestore
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={loadAdminRecords}
                className="px-4 py-2 rounded-xl bg-surface border border-primary-line hover:border-primary-hover text-primary-text text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Refresh Firestore Records
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setMigratePhonesConfirmOpen(true)}
                className="px-4 py-2 rounded-xl bg-primary-soft border border-primary-line hover:bg-primary-tint text-primary-text text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Move existing field job phone numbers to private
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setCleanupConfirmOpen(true)}
                className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Remove legacy public apply emails
              </button>
            </div>
          )}
        </section>
      )}

      {/* Job Preview Modal */}
      {previewJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-job-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-surface rounded-3xl border border-primary-line shadow-xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-primary-line pb-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <CompanyLogo company={previewJob.company} logoUrl={previewJob.logoUrl} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-primary">
                      {previewJob.category} · {previewJob.jobType}
                      {previewJob.experienceLevel && previewJob.experienceLevel !== 'Not specified'
                        ? ` · ${previewJob.experienceLevel}`
                        : ''}
                    </p>
                    {isJobIncomplete(previewJob) && (
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FEF3DC] text-[#9A5B00] text-xs font-semibold">
                        Incomplete listing
                      </span>
                    )}
                  </div>
                  <h3
                    id="preview-job-title"
                    className="font-heading text-xl font-bold text-primary-text mt-0.5"
                  >
                    {previewJob.title}
                  </h3>
                  <p className="text-sm font-medium text-ink">{previewJob.company}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJob(null)}
                aria-label="Close preview"
                className="p-2 rounded-xl text-muted hover:bg-primary-soft cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-muted">
              <div>
                <strong className="text-ink">District:</strong>{' '}
                {!previewJob.location?.trim() || previewJob.location.trim().toLowerCase() === 'nepal'
                  ? 'Nationwide'
                  : `${formatJobLocation(previewJob.location)}, Nepal`}
              </div>
              <div>
                <strong className="text-ink">Deadline:</strong>{' '}
                {previewJob.deadlineAuto && daysBetweenAd(todayAd, previewJob.deadline) >= 0
                  ? `Open until filled (auto-expires ${previewJob.deadline})`
                  : `${formatDualDate(previewJob.deadline).ad}${
                      formatDualDate(previewJob.deadline).bs
                        ? ` (${formatDualDate(previewJob.deadline).bs})`
                        : ''
                    }`}
              </div>
              {previewJob.salary?.trim() && (
                <div>
                  <strong className="text-ink">Salary:</strong> {previewJob.salary}
                </div>
              )}
              <div>
                <strong className="text-ink">Slug:</strong> /jobs/{previewJob.slug}
              </div>
            </div>

            {!previewJob.description?.trim() &&
            !(previewJob.requirementsText && previewJob.requirementsText.trim()) &&
            !(previewJob.requirements && previewJob.requirements.length > 0) ? (
              <p className="text-sm text-muted rounded-2xl border border-primary-line bg-primary-soft p-4">
                Full details not provided. Please contact the employer.
              </p>
            ) : (
              <>
                {previewJob.description?.trim() && (
                  <div className="space-y-2">
                    <h4 className="font-heading text-base font-semibold text-ink">
                      Job Description
                    </h4>
                    <FormattedText text={previewJob.description} />
                  </div>
                )}

                {((previewJob.requirementsText && previewJob.requirementsText.trim()) ||
                  (previewJob.requirements && previewJob.requirements.length > 0)) && (
                  <div className="space-y-2">
                    <h4 className="font-heading text-base font-semibold text-ink">
                      Requirements
                    </h4>
                    {previewJob.requirementsText && previewJob.requirementsText.trim() ? (
                      <FormattedText text={previewJob.requirementsText} />
                    ) : previewJob.requirements && previewJob.requirements.length > 0 ? (
                      <ul className="list-disc pl-5 text-sm text-ink/90 space-y-1.5">
                        {previewJob.requirements.map((req, idx) => (
                          <li key={idx}>{req}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )}
              </>
            )}

            {(previewJob.aboutCompany?.trim() ||
              (previewJob.companyWebsite &&
                /^https:\/\//i.test(previewJob.companyWebsite.trim()))) && (
              <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-heading text-base font-semibold text-ink">
                    About the Company
                  </h4>
                  {previewJob.companyWebsite &&
                    /^https:\/\//i.test(previewJob.companyWebsite.trim()) && (
                      <a
                        href={previewJob.companyWebsite.trim()}
                        target="_blank"
                        rel="nofollow noopener"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text underline"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>Visit website</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                </div>
                {previewJob.aboutCompany?.trim() && (
                  <FormattedText text={previewJob.aboutCompany} />
                )}
              </div>
            )}

            {previewJob.howToApply?.trim() ||
            (previewJob.applyUrl && /^https?:\/\//i.test(previewJob.applyUrl)) ? (
              <div className="rounded-2xl bg-primary-soft p-4 space-y-2">
                <h4 className="font-heading text-sm font-bold text-primary-text">How to Apply</h4>
                {previewJob.howToApply?.trim() ? (
                  <FormattedText text={previewJob.howToApply} variant="article" />
                ) : previewJob.applyUrl ? (
                  <p className="text-sm text-ink">
                    Apply online via the employer&apos;s application link below.
                  </p>
                ) : null}
                {previewJob.applyUrl && /^https?:\/\//i.test(previewJob.applyUrl) && (
                  <div className="flex flex-wrap gap-3 text-xs font-medium text-primary-text pt-1">
                    <a
                      href={previewJob.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> {previewJob.applyUrl}
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted rounded-2xl border border-primary-line bg-primary-soft p-4">
                How to apply: not provided by the employer.
              </p>
            )}

            {previewJob.submittedVia === 'field-form' && (
              <PanVerificationPanel
                panNumber={pendingFieldContacts[previewJob.id]?.contact?.panNumber}
                contactName={pendingFieldContacts[previewJob.id]?.contact?.contactName}
                contactPhone={pendingFieldContacts[previewJob.id]?.contact?.contactPhone}
                loading={pendingFieldContacts[previewJob.id]?.loading ?? true}
                loadError={pendingFieldContacts[previewJob.id]?.error}
                panVerified={Boolean(previewJob.panVerified)}
                updatingVerified={panUpdatingId === previewJob.id}
                checkboxId={`preview-pan-${previewJob.id}`}
                blockingError={previewPanError}
                onToggleVerified={(checked) => void handleTogglePanVerified(previewJob, checked)}
              />
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-primary-line">
              <button
                type="button"
                onClick={() => {
                  setPreviewPanError('');
                  setPreviewJob(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-ink cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={busy}
                aria-disabled={
                  previewJob.submittedVia === 'field-form' && !previewJob.panVerified
                }
                onClick={async () => {
                  const ok = await handleApprovePending(previewJob);
                  if (ok) {
                    setPreviewJob(null);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${
                  previewJob.submittedVia === 'field-form' && !previewJob.panVerified
                    ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 border border-primary-line'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                <CheckCircle className="w-4 h-4" />
                Approve &amp; Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Private Employer Contact Modal */}
      {contactModalJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-md bg-surface rounded-2xl border border-primary-line shadow-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-primary">
                  PRIVATE VERIFICATION CONTACT
                </p>
                <h3
                  id="contact-dialog-title"
                  className="font-heading text-lg font-bold text-primary-text mt-0.5"
                >
                  {contactModalJob.company}
                </h3>
                <p className="text-xs text-muted">{contactModalJob.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setContactModalJob(null)}
                aria-label="Close contact dialog"
                className="p-1.5 rounded-lg text-muted hover:bg-primary-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {contactLoading ? (
              <p className="text-sm text-muted">Loading employer contact details...</p>
            ) : contactError ? (
              <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 rounded-xl p-3">
                {contactError}
              </p>
            ) : !contactDetails ||
              (!contactDetails.contactEmail &&
                !contactDetails.contactPhone &&
                !contactDetails.contactName &&
                !contactDetails.panNumber) ? (
              <p className="text-sm text-muted bg-primary-soft border border-primary-line rounded-xl p-4">
                No private submission contact was recorded for this job (contact fields are optional
                on the public form, or it may have been created in Admin).
              </p>
            ) : (
              <div className="space-y-3 bg-primary-soft border border-primary-line rounded-2xl p-4 text-sm">
                {contactDetails.contactName && (
                  <div className="flex items-center gap-2.5">
                    <UserIcon className="w-4 h-4 text-primary shrink-0" />
                    <span className="font-medium text-ink">
                      {contactDetails.contactName}
                    </span>
                  </div>
                )}
                {contactDetails.contactEmail && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-primary shrink-0" />
                    <a
                      href={`mailto:${contactDetails.contactEmail}`}
                      className="font-medium text-primary-text hover:underline break-all"
                    >
                      {contactDetails.contactEmail}
                    </a>
                  </div>
                )}
                {contactDetails.contactPhone && (
                  <div className="flex items-center gap-2.5">
                    <PhoneCall className="w-4 h-4 text-primary shrink-0" />
                    <a
                      href={`tel:${contactDetails.contactPhone}`}
                      className="font-medium text-ink hover:underline tabular-nums"
                    >
                      {contactDetails.contactPhone}
                    </a>
                  </div>
                )}
                {contactDetails.panNumber && (
                  <div className="pt-2 border-t border-primary-line space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#146C3B] shrink-0" />
                      <span className="text-xs font-semibold text-muted">PAN:</span>
                      <code className="px-2 py-0.5 rounded bg-surface border border-primary-line font-mono font-bold text-primary-text tracking-wider select-all">
                        {contactDetails.panNumber}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!contactDetails.panNumber) return;
                          try {
                            await navigator.clipboard.writeText(contactDetails.panNumber);
                            setContactPanCopied(true);
                            setTimeout(() => setContactPanCopied(false), 2000);
                          } catch {
                            // Ignore clipboard error
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface hover:bg-primary-soft border border-primary-line text-xs font-semibold text-primary-text cursor-pointer"
                      >
                        {contactPanCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <a
                      href={IRD_PAN_SEARCH_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text hover:underline"
                    >
                      <span>Check PAN on IRD</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </div>
                )}
                {contactDetails.submittedAt && (
                  <p className="text-xs text-muted pt-1 border-t border-primary-line tabular-nums">
                    Submitted: {new Date(contactDetails.submittedAt).toLocaleString()}
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setContactModalJob(null)}
                className="px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-ink cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Deletes / Pending Rejects */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.isPendingReject
            ? 'Reject and delete submission?'
            : deleteTarget?.collection === 'jobs'
              ? 'Delete this job?'
              : deleteTarget?.collection === 'posts'
                ? 'Delete this blog article?'
                : 'Delete this tender?'
        }
        message={
          deleteTarget?.isPendingReject
            ? `Are you sure you want to reject and permanently delete "${deleteTarget?.title ?? ''}" and its private contact record? This cannot be undone.`
            : `Are you sure you want to permanently delete "${deleteTarget?.title ?? ''}"? This cannot be undone.`
        }
        confirmLabel={deleteTarget?.isPendingReject ? 'Yes, reject & delete' : 'Yes, delete'}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Confirmation Dialog for Legacy applyEmail Cleanup */}
      <ConfirmDialog
        open={cleanupConfirmOpen}
        title="Remove legacy public apply emails?"
        message="This one-time cleanup permanently removes the old public applyEmail field from any existing job documents in Firestore. Private submissionContacts remain untouched."
        confirmLabel="Yes, remove legacy emails"
        busy={busy}
        onCancel={() => setCleanupConfirmOpen(false)}
        onConfirm={handleCleanupLegacyEmails}
      />

      {/* Confirmation Dialog for Moving Existing Kaam Phones to Private jobContacts */}
      <ConfirmDialog
        open={migratePhonesConfirmOpen}
        title="Move existing field job phone numbers to private?"
        message="For every Skilled & Field job that still has contactPhone on the public document, this creates a private jobContacts/{jobId} record (if missing), removes contactPhone from the public job document, and defaults missing contactCall/contactWhatsapp fields on legacy jobs without employerUid to true. Safe to run more than once."
        confirmLabel="Yes, move phones to private"
        busy={busy}
        onCancel={() => setMigratePhonesConfirmOpen(false)}
        onConfirm={handleMigrateFieldPhonesToPrivate}
      />

      {/* Confirmation Dialog for Verifying Employer PAN and Publishing Kaam Job */}
      <ConfirmDialog
        open={Boolean(panPublishTarget)}
        title="Verify employer PAN & publish job?"
        message={`Verify PAN (${panPublishTarget?.employer.panNumber ?? ''}) for "${panPublishTarget?.employer.businessName ?? ''}" and publish "${panPublishTarget?.job.title ?? ''}"?`}
        confirmLabel="Yes, verify PAN & publish"
        busy={busy}
        onCancel={() => setPanPublishTarget(null)}
        onConfirm={handleConfirmVerifyPanAndPublish}
      />
    </div>
  );
}
