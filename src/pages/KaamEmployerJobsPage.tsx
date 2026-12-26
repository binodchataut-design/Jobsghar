import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Link } from '../lib/router';
import { useSiteLanguage, SITE_COPY, translateLocation } from '../lib/i18n';
import { daysBetweenAd, isJobExpired } from '../lib/bsDate';
import type { EmployerProfile, Job, JobInterest, JobInterestStatus } from '../types/portal';
import {
  fetchOwnEmployerProfile,
  normalizeEmployerPhone,
} from '../lib/employerProfile';
import {
  signOutKaamSession,
  subscribeKaamSession,
  type KaamSessionState,
} from '../lib/kaamAuth';
import {
  closeEmployerJob,
  extendEmployerJobDeadline,
  fetchEmployerJobMetrics,
  fetchEmployerJobPhone,
  fetchEmployerKaamJobs,
  toggleEmployerJobChannel,
  updateEmployerJobCallHours,
  updateEmployerJobContactMode,
  updateEmployerJobPhone,
  updateEmployerJobText,
  type EmployerJobMetrics,
} from '../lib/employerJobs';
import { isValidCallWindow } from '../lib/callHours';
import {
  canSaveContactFlags,
  flagsToContactMode,
  toNepaliDigits,
  type ContactChannelFlags,
} from '../lib/interestHelpers';
import { CallHoursPicker } from '../components/kaam/CallHoursPicker';
import { ContactModePicker } from '../components/kaam/ContactModePicker';
import { KaamHero } from '../components/kaam/KaamHero';
import { KaamAuthPanel } from '../components/kaam/auth/KaamAuthPanel';
import { StatusChip } from '../components/kaam/StatusChip';
import { ToneIcon } from '../components/kaam/ToneIcon';
import { Button, buttonVariants } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Icon } from '../components/ui/icon';

function formatPostedAgoLabel(publishedAt: string, todayAd: string, lang: 'en' | 'ne'): string {
  const days = Math.max(0, daysBetweenAd(publishedAt.slice(0, 10), todayAd));
  if (days === 0) return lang === 'ne' ? 'आज' : 'Today';
  if (days === 1) return lang === 'ne' ? '१ दिन अघि' : '1d ago';
  return lang === 'ne' ? `${toNepaliDigits(days)} दिन अघि` : `${days}d ago`;
}

const LazyEmployerInterestsSection = lazy(() =>
  import('../components/kaam/EmployerInterestsSection').then((m) => ({
    default: m.EmployerInterestsSection,
  }))
);

const MAX_OPEN_KAAM_JOBS = 10;

function BigSwitchRow({
  id,
  label,
  checked,
  disabled,
  busy,
  icon,
  onToggle,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon: React.ReactNode;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-primary-line bg-primary-soft px-3.5 py-2.5 min-h-[54px]">
      <label
        htmlFor={id}
        className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none"
      >
        <span
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            checked && !disabled
              ? 'bg-primary-soft text-primary-text'
              : 'bg-slate-200/70 text-muted'
          }`}
        >
          {icon}
        </span>
        <span className="text-sm font-semibold text-ink leading-[1.4] break-words">
          {label}
        </span>
      </label>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled || busy}
        onClick={onToggle}
        className={`relative inline-flex items-center shrink-0 w-14 h-8 rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        } ${checked ? 'bg-primary' : 'bg-slate-300'}`}
      >
        <span className="sr-only">{label}</span>
        <span
          aria-hidden="true"
          className={`inline-flex items-center justify-center w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
            checked ? 'translate-x-7' : 'translate-x-1'
          }`}
        >
          {busy && <Icon icon={Loader2} size="xs" className="animate-spin text-primary" />}
        </span>
      </button>
    </div>
  );
}

export function KaamEmployerJobsPage({ todayAd }: { todayAd: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam.employerJobs;
  const employerCopy = SITE_COPY[lang].kaam.employer;
  const common = SITE_COPY[lang].common;
  const navCopy = SITE_COPY[lang].nav;

  const [session, setSession] = useState<KaamSessionState>({
    ready: false,
    uid: null,
    role: null,
    isSignedInAccount: false,
    isEmployee: false,
    isEmployer: false,
    phone: '',
    maskedPhone: '',
    name: '',
    isMock: false,
  });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);

  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [metrics, setMetrics] = useState<Record<string, EmployerJobMetrics>>({});
  const [interests, setInterests] = useState<JobInterest[]>([]);
  const [interestBusyId, setInterestBusyId] = useState<string | null>(null);

  // Per-job interaction state
  const [busyMap, setBusyMap] = useState<Record<string, string>>({});
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [editingPhoneId, setEditingPhoneId] = useState<string | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneLoadingId, setPhoneLoadingId] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState('');
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editTextError, setEditTextError] = useState('');
  const [feedbackMap, setFeedbackMap] = useState<Record<string, { tone: 'ok' | 'err'; text: string }>>({});
  const [openSettingsMap, setOpenSettingsMap] = useState<Record<string, boolean>>({});
  const [openMoreMap, setOpenMoreMap] = useState<Record<string, boolean>>({});

  const employerUid = session.isEmployer ? session.uid : null;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    return subscribeKaamSession((next) => {
      setSession(next);
      if (!next.isEmployer) {
        setProfile(null);
        setJobs([]);
        setMetrics({});
        setInterests([]);
      }
    });
  }, []);

  const loadEmployerAndJobs = useCallback(
    async (uid: string) => {
      setProfileLoading(true);
      setJobsError('');
      setAuthError('');
      try {
        const existing = await fetchOwnEmployerProfile(uid);
        setProfile(existing);
        setProfileLoading(false);

        if (!existing) {
          setJobs([]);
          setMetrics({});
          setInterests([]);
          return;
        }

        setJobsLoading(true);
        const list = await fetchEmployerKaamJobs(uid, todayAd);
        setJobs(list);
        setJobsLoading(false);

        if (list.length > 0) {
          const counts = await fetchEmployerJobMetrics(list.map((j) => j.id));
          setMetrics(counts);
        }

        if (existing.verified && list.length > 0) {
          void import('../lib/jobInterests')
            .then((mod) => mod.fetchEmployerJobInterests(uid))
            .then((items) => setInterests(items))
            .catch((err) => {
              console.error('[JobsGhar] Failed to load job interests:', err);
            });
        } else {
          setInterests([]);
        }
      } catch (err) {
        console.error('[JobsGhar] Failed to load employer jobs dashboard:', err);
        setProfileLoading(false);
        setJobsLoading(false);
        setJobsError(copy.loadJobsError);
      }
    },
    [copy.loadJobsError, todayAd]
  );

  useEffect(() => {
    if (!session.ready || !employerUid) return;
    void loadEmployerAndJobs(employerUid);
  }, [session.ready, employerUid, loadEmployerAndJobs]);

  const openJobsCount = useMemo(
    () =>
      jobs.filter(
        (j) => j.status === 'published' && (!j.deadline || !isJobExpired(j.deadline, todayAd))
      ).length,
    [jobs, todayAd]
  );

  const newInterestsCount = useMemo(
    () => interests.filter((i) => i.status === 'new').length,
    [interests]
  );

  const handleUpdateInterestStatus = async (
    interestId: string,
    status: JobInterestStatus
  ) => {
    const prev = interests.find((i) => i.id === interestId)?.status;
    setInterestBusyId(interestId);
    setInterests((list) =>
      list.map((item) => (item.id === interestId ? { ...item, status } : item))
    );
    try {
      const mod = await import('../lib/jobInterests');
      await mod.updateJobInterestStatus(interestId, status);
    } catch (err) {
      console.error('[JobsGhar] Failed to update interest status:', err);
      if (prev) {
        setInterests((list) =>
          list.map((item) =>
            item.id === interestId ? { ...item, status: prev } : item
          )
        );
      }
    } finally {
      setInterestBusyId(null);
    }
  };

  const setJobFeedback = (jobId: string, tone: 'ok' | 'err', text: string) => {
    setFeedbackMap((prev) => ({ ...prev, [jobId]: { tone, text } }));
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutKaamSession();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleToggleChannel = async (
    job: Job,
    field: 'contactCall' | 'contactWhatsapp'
  ) => {
    const current = field === 'contactCall' ? job.contactCall !== false : job.contactWhatsapp !== false;
    const next = !current;
    const nextFlags = {
      contactCall: field === 'contactCall' ? next : job.contactCall !== false,
      contactWhatsapp: field === 'contactWhatsapp' ? next : job.contactWhatsapp !== false,
      acceptInterest: job.acceptInterest !== false,
    };
    if (!canSaveContactFlags(nextFlags)) {
      setJobFeedback(job.id, 'err', 'कम्तीमा एउटा सम्पर्क माध्यम खुला राख्नुहोस्।');
      return;
    }
    const busyKey = `${job.id}:${field}`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));

    // Optimistic update
    setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, [field]: next } : j)));
    setFeedbackMap((prev) => {
      const nextMap = { ...prev };
      delete nextMap[job.id];
      return nextMap;
    });

    try {
      await toggleEmployerJobChannel(job.id, field, next);
    } catch (err) {
      console.error('[JobsGhar] Toggle contact switch failed:', err);
      // Revert optimistic update
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, [field]: current } : j)));
      setJobFeedback(job.id, 'err', copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const handleContactModeChange = async (job: Job, nextFlags: ContactChannelFlags) => {
    if (!canSaveContactFlags(nextFlags)) {
      setJobFeedback(job.id, 'err', 'कम्तीमा एउटा सम्पर्क माध्यम खुला राख्नुहोस्।');
      return;
    }
    const prevFlags = {
      contactCall: job.contactCall,
      contactWhatsapp: job.contactWhatsapp,
      acceptInterest: job.acceptInterest,
    };
    const busyKey = `${job.id}:contactMode`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    setJobs((prev) =>
      prev.map((j) =>
        j.id === job.id
          ? {
              ...j,
              contactCall: nextFlags.contactCall,
              contactWhatsapp: nextFlags.contactWhatsapp,
              acceptInterest: nextFlags.acceptInterest,
            }
          : j
      )
    );
    try {
      await updateEmployerJobContactMode(job.id, nextFlags);
    } catch (err) {
      console.error('[JobsGhar] Update contact mode failed:', err);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? {
                ...j,
                contactCall: prevFlags.contactCall,
                contactWhatsapp: prevFlags.contactWhatsapp,
                acceptInterest: prevFlags.acceptInterest,
              }
            : j
        )
      );
      setJobFeedback(job.id, 'err', copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const handleCallHoursChange = async (job: Job, nextFrom: number, nextTo: number) => {
    const prevFrom = job.callFromMin;
    const prevTo = job.callToMin;
    setJobs((prev) =>
      prev.map((j) => (j.id === job.id ? { ...j, callFromMin: nextFrom, callToMin: nextTo } : j))
    );
    if (!isValidCallWindow(nextFrom, nextTo)) {
      return;
    }
    const busyKey = `${job.id}:callHours`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    try {
      await updateEmployerJobCallHours(job.id, nextFrom, nextTo);
    } catch (err) {
      console.error('[JobsGhar] Update call hours failed:', err);
      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, callFromMin: prevFrom, callToMin: prevTo } : j))
      );
      setJobFeedback(job.id, 'err', copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const handleConfirmClose = async (job: Job) => {
    const busyKey = `${job.id}:close`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    try {
      await closeEmployerJob(job.id);
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'closed' } : j)));
      setConfirmCloseId(null);
      setJobFeedback(job.id, 'ok', copy.closedToast);
    } catch (err) {
      console.error('[JobsGhar] Close job failed:', err);
      setJobFeedback(job.id, 'err', copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const handleExtendDeadline = async (job: Job) => {
    const busyKey = `${job.id}:extend`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    try {
      const newDeadline = await extendEmployerJobDeadline(job.id, job.deadline, todayAd);
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, deadline: newDeadline } : j)));
      setJobFeedback(job.id, 'ok', copy.extendedToast(newDeadline));
    } catch (err) {
      console.error('[JobsGhar] Extend deadline failed:', err);
      setJobFeedback(job.id, 'err', copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const openPhoneEditor = async (job: Job) => {
    if (editingPhoneId === job.id) {
      setEditingPhoneId(null);
      setPhoneError('');
      return;
    }
    setEditingPhoneId(job.id);
    setPhoneError('');
    setPhoneInput(profile?.phone || '');
    setPhoneLoadingId(job.id);
    try {
      const currentPhone = await fetchEmployerJobPhone(job.id);
      setPhoneInput(currentPhone || profile?.phone || '');
    } catch (err) {
      console.error('[JobsGhar] Fetch job phone failed:', err);
      setPhoneError(copy.phoneLoadError);
    } finally {
      setPhoneLoadingId((prev) => (prev === job.id ? null : prev));
    }
  };

  const handleSavePhone = async (e: React.FormEvent, job: Job) => {
    e.preventDefault();
    const check = normalizeEmployerPhone(phoneInput);
    if (!check.valid) {
      setPhoneError(copy.invalidPhoneError);
      return;
    }

    const busyKey = `${job.id}:phone`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    setPhoneError('');
    try {
      await updateEmployerJobPhone(job.id, check.formatted);
      setEditingPhoneId(null);
      setJobFeedback(job.id, 'ok', copy.phoneSavedToast);
    } catch (err) {
      console.error('[JobsGhar] Update job phone failed:', err);
      setPhoneError(copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  const openTextEditor = (job: Job) => {
    setEditingPhoneId(null);
    setConfirmCloseId(null);
    setEditingTextId(job.id);
    setEditTitle(job.title || '');
    setEditDescription(job.description || '');
    setEditTextError('');
  };

  const handleSaveTextEdit = async (e: React.FormEvent, job: Job) => {
    e.preventDefault();
    const cleanTitle = editTitle.trim();
    const cleanDesc = editDescription.trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 140) {
      setEditTextError('शीर्षक कम्तीमा ३ अक्षरको हुनुपर्छ · Title must be 3 to 140 characters.');
      return;
    }
    if (cleanDesc.length > 5000) {
      setEditTextError('विवरण ५००० अक्षरभित्र राख्नुहोस् · Description must be 5000 characters or fewer.');
      return;
    }

    const busyKey = `${job.id}:editText`;
    setBusyMap((prev) => ({ ...prev, [busyKey]: '1' }));
    setEditTextError('');
    try {
      await updateEmployerJobText(job.id, cleanTitle, cleanDesc);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? { ...j, title: cleanTitle, description: cleanDesc, status: 'pending' }
            : j
        )
      );
      setEditingTextId(null);
      setJobFeedback(
        job.id,
        'ok',
        'परिवर्तन सेभ भयो — जागिर फेरि जाँचमा पठाइयो। · Saved and sent back for review.'
      );
    } catch (err) {
      console.error('[JobsGhar] Failed to update job text:', err);
      setEditTextError(copy.actionError);
    } finally {
      setBusyMap((prev) => {
        const nextMap = { ...prev };
        delete nextMap[busyKey];
        return nextMap;
      });
    }
  };

  return (
    <div className="page-container py-6 sm:py-9 space-y-5">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors">
          {common.home}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/kaam" className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors">
          {navCopy.kaam}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/kaam/employer" className="inline-flex items-center min-h-[48px] -my-2 py-2 hover:text-primary-text transition-colors">
          {employerCopy.breadcrumb}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <span className="font-semibold text-primary-text">{copy.breadcrumb}</span>
      </nav>

      <div className="max-w-4xl mx-auto space-y-5">
        <KaamHero
          compact
          variant="employer"
          eyebrow={employerCopy.eyebrow}
          titleNe={copy.titleNe}
          subtitle={copy.subtitle}
          action={
            profile ? (
              <Link
                to="/kaam/post"
                className={buttonVariants({
                  variant: 'finish',
                  size: 'lg',
                  className: 'w-full sm:w-auto shrink-0',
                })}
              >
                <Icon icon={Plus} size="md" />
                <span>{copy.postNewJobBtn}</span>
              </Link>
            ) : undefined
          }
        />

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 text-sm font-medium text-rose-900"
          >
            {authError}
          </div>
        )}

        {!session.ready || (Boolean(employerUid) && profileLoading) ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
            <span>{copy.checkingAuth}</span>
          </div>
        ) : !employerUid ? (
          session.isEmployee ? (
            <div className="rounded-2xl border border-primary-line bg-surface p-6 sm:p-8 space-y-4">
              <div className="flex items-start gap-3">
                <ToneIcon look="glass" tone="amber" size="sm" icon={AlertTriangle} />
                <div className="space-y-1.5">
                  <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.45]">
                    {lang === 'ne'
                      ? 'तपाईं कामदार (Employee) खाताबाट साइन इन हुनुहुन्छ'
                      : 'Signed In with a Worker Account'}
                  </h2>
                  <p className="text-sm text-muted leading-[1.6]">
                    {lang === 'ne'
                      ? 'आफ्नो पोस्ट गरिएका जागिर हेर्न साइन आउट गरी रोजगारदाता खाताबाट साइन इन गर्नुहोस्।'
                      : 'Sign out of your worker account and sign in as an Employer to view your posted jobs.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  leadingIcon={<Icon icon={LogOut} size="md" />}
                >
                  <span>{employerCopy.signOutBtn}</span>
                </Button>
                <Link
                  to="/kaam/profile"
                  className={buttonVariants({ variant: 'primary', size: 'lg' })}
                >
                  <span>{lang === 'ne' ? 'मेरो कामदार प्रोफाइल' : 'Worker Profile'}</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-primary-line bg-surface p-5 sm:p-8 space-y-5">
              <div className="text-center space-y-2 max-w-md mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-primary-soft border border-primary-line text-primary flex items-center justify-center mx-auto">
                  <Icon icon={Building2} size="lg" />
                </div>
                <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.45]">
                  {copy.gateSignedOutTitleNe}
                </h2>
                <p className="text-sm text-muted leading-[1.6]">{copy.gateSignedOutBody}</p>
              </div>

              <div className="max-w-md mx-auto">
                <KaamAuthPanel
                  initialTab="signin"
                  defaultRole="employer"
                  lockedRole="employer"
                  compact
                />
                <p className="mt-3 pt-3 border-t border-primary-line text-xs text-muted leading-[1.55]">
                  {lang === 'ne'
                    ? 'यदि तपाईंको SIM हराएमा वा नम्बर बदलिएमा उही ६ अंकको PIN बाट साइन इन गर्न वा सम्पर्क पृष्ठ मार्फत सहयोग लिन सक्नुहुन्छ।'
                    : 'If you lose your SIM or change numbers, you can still sign in with your 6-digit PIN or contact JobsGhar support.'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <Link
                  to="/kaam/employer"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'lg',
                    className: 'w-full sm:w-auto',
                  })}
                >
                  <span>{employerCopy.breadcrumb}</span>
                </Link>
                <Link
                  to="/kaam/post"
                  className={buttonVariants({
                    variant: 'secondary',
                    size: 'lg',
                    className: 'w-full sm:w-auto',
                  })}
                >
                  <span>जागिर पोस्ट गर्नुहोस्</span>
                </Link>
              </div>
            </div>
          )
        ) : !profile ? (
          <div className="rounded-2xl border border-primary-line bg-surface p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF7E8] border border-[#F5A623]/40 text-[#9A5B00] flex items-center justify-center mx-auto">
              <Icon icon={ShieldCheck} size="lg" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-heading text-lg font-bold text-primary-text leading-[1.45]">
                {copy.gateMissingTitle}
              </h2>
              <p className="text-sm text-muted leading-[1.6]">{copy.gateMissingBody}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/kaam/post"
                className={buttonVariants({
                  variant: 'primary',
                  size: 'lg',
                  className: 'w-full sm:w-auto',
                })}
              >
                <span>जागिर पोस्ट गर्नुहोस्</span>
              </Link>
              <Button
                variant="secondary"
                size="lg"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                className="w-full sm:w-auto"
              >
                <Icon icon={LogOut} size="md" />
                <span>{employerCopy.signOutBtn}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* 1. Business header + 3 small stat tiles */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-heading text-base sm:text-lg font-bold text-ink truncate">
                  {profile.businessName}
                </span>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to="/kaam/employer"
                    className={buttonVariants({ variant: 'secondary', size: 'lg' })}
                  >
                    {copy.businessProfileBtn}
                  </Link>
                  <Button
                    variant="secondary"
                    size="lg"
                    disabled={authBusy}
                    onClick={() => void handleSignOut()}
                  >
                    <Icon icon={LogOut} size="md" />
                    <span>{employerCopy.signOutBtn}</span>
                  </Button>
                </div>
              </div>
              <p className="text-[11px] sm:text-xs text-muted leading-[1.45]">
                {lang === 'ne'
                  ? 'नोट: SIM हराएमा उही ६ अंकको PIN बाट लगइन गर्न सकिन्छ।'
                  : 'Note: If you lose your SIM, you can still sign in using your 6-digit PIN.'}
              </p>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl border border-primary-line bg-surface tone-card-blue p-2.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0">
                  <ToneIcon look="glass" tone="blue" icon={Briefcase} />
                  <div className="min-w-0 w-full sm:w-auto">
                    <p className="text-lg sm:text-xl font-extrabold text-navy tabular-nums leading-[1.2]">
                      {toNepaliDigits(jobs.length)}
                    </p>
                    <p className="font-nepali text-xs sm:text-sm font-semibold text-muted leading-[1.4]">
                      जागिर
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-primary-line bg-surface tone-card-amber p-2.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0">
                  <ToneIcon look="glass" tone="amber" icon={Users} />
                  <div className="min-w-0 w-full sm:w-auto">
                    <p className="text-lg sm:text-xl font-extrabold text-navy tabular-nums leading-[1.2]">
                      {toNepaliDigits(newInterestsCount)}
                    </p>
                    <p className="font-nepali text-xs sm:text-sm font-semibold text-muted leading-[1.4]">
                      नयाँ इच्छुक
                    </p>
                  </div>
                </div>

                <div
                  className={`rounded-2xl border border-primary-line bg-surface ${
                    profile.verified ? 'tone-card-green' : 'tone-card-amber'
                  } p-2.5 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 min-w-0`}
                >
                  <ToneIcon
                    look="glass"
                    tone={profile.verified ? 'green' : 'amber'}
                    icon={profile.verified ? ShieldCheck : Clock}
                  />
                  <div className="min-w-0 w-full sm:w-auto">
                    <p className="font-nepali text-xs sm:text-base font-extrabold text-navy leading-[1.35] break-words">
                      {profile.verified ? 'PAN प्रमाणित' : 'PAN जाँचमा'}
                    </p>
                    <p className="font-nepali text-xs sm:text-sm font-semibold text-muted leading-[1.4]">
                      प्रमाणित स्थिति
                    </p>
                  </div>
                </div>
              </div>

              {!profile.verified && (
                <p className="rounded-xl border border-[var(--tone-amber-fg)]/25 bg-[var(--tone-amber-bg)]/55 px-3.5 py-2.5 text-xs sm:text-sm text-ink leading-[1.5]">
                  PAN प्रमाणित भएपछि तपाईंको जागिर तुरुन्तै प्रकाशित हुन्छ।
                </p>
              )}
            </section>

            {jobsError && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-4 text-sm font-medium text-rose-900"
              >
                {jobsError}
              </div>
            )}

            {jobsLoading ? (
              <div className="rounded-2xl border border-primary-line bg-surface p-8 flex items-center justify-center gap-3 text-sm text-muted">
                <Icon icon={Loader2} size="md" className="animate-spin text-primary" />
                <span>{copy.loadingJobs}</span>
              </div>
            ) : jobs.length === 0 ? (
              <div className="rounded-2xl border border-primary-line bg-surface p-7 sm:p-10 text-center space-y-4">
                <ToneIcon tone="blue" look="glass" size="lg" icon={Briefcase} className="mx-auto" />
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="font-heading text-lg font-bold text-primary-text">{copy.emptyTitle}</h2>
                  <p className="text-sm text-muted leading-[1.6]">{copy.emptyBody}</p>
                </div>
                <div>
                  <Link
                    to="/kaam/post"
                    className={buttonVariants({
                      variant: 'primary',
                      size: 'lg',
                      className: 'w-full sm:w-auto',
                    })}
                  >
                    <Icon icon={Plus} size="md" />
                    <span>{copy.postNewJobBtn}</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => {
                  const expired = job.status === 'published' && isJobExpired(job.deadline, todayAd);
                  const isClosed = job.status === 'closed';
                  const isOpen = job.status === 'published' && !expired;
                  const daysLeft = daysBetweenAd(todayAd, job.deadline);
                  const canExtend = !isClosed && daysLeft < 89;

                  const jobInterests = interests.filter((item) => item.jobId === job.id);
                  const newJobInterestsCount = jobInterests.filter((i) => i.status === 'new').length;
                  const jobMetrics = metrics[job.id] ?? { reveals: null, taps: null };
                  const callEnabled = job.contactCall !== false;
                  const whatsappEnabled = job.contactWhatsapp !== false;
                  const activeMode = flagsToContactMode({
                    contactCall: callEnabled,
                    contactWhatsapp: whatsappEnabled,
                    acceptInterest: job.acceptInterest !== false,
                  });
                  const showChannelSwitches =
                    activeMode === 'direct_only' ||
                    (activeMode === 'all' && (!callEnabled || !whatsappEnabled));
                  const isPhoneEditing = editingPhoneId === job.id;
                  const isConfirmingClose = confirmCloseId === job.id;
                  const settingsOpen = Boolean(openSettingsMap[job.id]);
                  const moreOpen = Boolean(openMoreMap[job.id]);
                  const feedback = feedbackMap[job.id];

                  const statusChipProps = isClosed
                    ? { tone: 'closed' as const, label: 'बन्द' }
                    : expired || job.status === 'expired'
                      ? { tone: 'pending' as const, label: copy.statusExpired }
                      : job.status === 'pending'
                        ? { tone: 'pending' as const, label: 'जाँचमा' }
                        : { tone: 'verified' as const, label: 'प्रकाशित' };

                  const daysText = isClosed
                    ? copy.closedLabel
                    : daysLeft < 0
                      ? copy.expiredLabel
                      : copy.daysLeftLabel(daysLeft);

                  const postedAgo = job.publishedAt
                    ? formatPostedAgoLabel(job.publishedAt, todayAd, lang)
                    : '';

                  const stripeClass = isClosed
                    ? 'kaam-stripe-neutral'
                    : isOpen
                      ? 'kaam-stripe-green'
                      : 'kaam-stripe-amber';

                  return (
                    <article
                      key={job.id}
                      className={`rounded-2xl border border-primary-line ${stripeClass} bg-surface p-4 sm:p-5 space-y-4`}
                    >
                      {/* (a) Title + Status Badge + Meta Line */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-heading text-base sm:text-lg font-bold text-ink leading-[1.4] break-words">
                            {job.title}
                          </h3>
                          <StatusChip tone={statusChipProps.tone} label={statusChipProps.label} />
                        </div>

                        <p className="text-xs sm:text-sm text-muted tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>{translateLocation(job.location, lang)}</span>
                          {job.salary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{job.salary}</span>
                            </>
                          )}
                          {postedAgo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{postedAgo}</span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* (b) Stat Row: Interested Count (amber Users) + Days Left (blue Clock) */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-primary-line text-sm">
                        <div className="flex items-center gap-2 font-semibold text-ink tabular-nums">
                          <ToneIcon tone="amber" size="xs" icon={Users} />
                          <span>
                            इच्छुक: {toNepaliDigits(jobInterests.length)}
                            {newJobInterestsCount > 0
                              ? ` (${toNepaliDigits(newJobInterestsCount)} नयाँ)`
                              : ''}
                          </span>
                          {(jobMetrics.reveals !== null || jobMetrics.taps !== null) && (
                            <span className="text-xs font-normal text-muted">
                              · {copy.revealsLabel(jobMetrics.reveals)}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-muted tabular-nums">
                          <ToneIcon tone="blue" size="xs" icon={Clock} />
                          <span>{daysText}</span>
                        </span>
                      </div>

                      {feedback && (
                        <div
                          role={feedback.tone === 'err' ? 'alert' : 'status'}
                          className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                            feedback.tone === 'ok'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                              : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 text-rose-900'
                          }`}
                        >
                          {feedback.tone === 'ok' ? (
                            <Icon icon={CheckCircle2} size="sm" tone="green" />
                          ) : (
                            <Icon icon={XCircle} size="sm" tone="rose" />
                          )}
                          <span>{feedback.text}</span>
                        </div>
                      )}

                      {/* (c) Interested List directly visible, expanded by default when new interests exist */}
                      {profile.verified && (
                        <div id={`job-interests-${job.id}`}>
                          <Suspense fallback={null}>
                            <LazyEmployerInterestsSection
                              interests={jobInterests}
                              busyId={interestBusyId}
                              lang={lang === 'en' ? 'en' : 'np'}
                              defaultExpanded={newJobInterestsCount > 0}
                              onUpdateStatus={(id, st) => void handleUpdateInterestStatus(id, st)}
                            />
                          </Suspense>
                        </div>
                      )}

                      {/* (d) Actions Row */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-primary-line">
                        {profile.verified && jobInterests.length > 0 ? (
                          <Button
                            variant="primary"
                            size="lg"
                            onClick={() => {
                              document
                                .getElementById(`job-interests-${job.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                            }}
                          >
                            <span>इच्छुक हेर्नुहोस्</span>
                          </Button>
                        ) : (
                          !isClosed &&
                          !isConfirmingClose && (
                            <Button
                              variant="primary"
                              size="lg"
                              onClick={() => setConfirmCloseId(job.id)}
                            >
                              <span>बन्द गर्नुहोस्</span>
                            </Button>
                          )
                        )}

                        {profile.verified && jobInterests.length > 0 && !isClosed && !isConfirmingClose && (
                          <Button
                            variant="danger"
                            size="lg"
                            onClick={() => setConfirmCloseId(job.id)}
                          >
                            <span>जागिर पाइयो / बन्द गर्नुहोस्</span>
                          </Button>
                        )}

                        <div className="relative ml-auto">
                          <Button
                            variant="secondary"
                            size="lg"
                            aria-expanded={moreOpen}
                            onClick={() =>
                              setOpenMoreMap((prev) => ({ ...prev, [job.id]: !prev[job.id] }))
                            }
                          >
                            <Icon icon={MoreHorizontal} size="md" />
                            <span>थप</span>
                          </Button>
                        </div>
                      </div>

                      {/* Overflow Actions Strip ("थप") */}
                      {moreOpen && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-primary-line">
                          {!isClosed && (
                            <Button
                              variant="secondary"
                              size="lg"
                              loading={Boolean(busyMap[`${job.id}:extend`])}
                              leadingIcon={<Icon icon={CalendarPlus} size="md" />}
                              disabled={!canExtend}
                              onClick={() => void handleExtendDeadline(job)}
                            >
                              <span>{canExtend ? copy.extendBtn : copy.atMaxDeadlineLabel}</span>
                            </Button>
                          )}

                          {!isClosed && (
                            <Button
                              variant="secondary"
                              size="lg"
                              onClick={() => {
                                openTextEditor(job);
                                setOpenSettingsMap((prev) => ({ ...prev, [job.id]: true }));
                              }}
                            >
                              <Icon icon={Edit3} size="md" />
                              <span>सम्पादन गर्नुहोस्</span>
                            </Button>
                          )}

                          <Link
                            to={`/jobs/${job.slug}`}
                            className={buttonVariants({ variant: 'secondary', size: 'lg' })}
                          >
                            <Icon icon={ExternalLink} size="md" />
                            <span>{copy.viewLiveJob}</span>
                          </Link>
                        </div>
                      )}

                      {/* Accessible Inline Close Confirmation */}
                      {isConfirmingClose && !isClosed && (
                        <div
                          role="alertdialog"
                          aria-label={copy.markFilledBtn}
                          className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-rose-900 leading-[1.45]">
                            {copy.confirmClosePrompt}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              variant="dangerSolid"
                              size="lg"
                              loading={Boolean(busyMap[`${job.id}:close`])}
                              onClick={() => void handleConfirmClose(job)}
                            >
                              <span>
                                {busyMap[`${job.id}:close`] ? copy.closingBtn : copy.confirmCloseYes}
                              </span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="lg"
                              onClick={() => setConfirmCloseId(null)}
                            >
                              <span>{copy.confirmCloseCancel}</span>
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* 3. ONE Collapsed "सेटिङ" Section (closed by default) */}
                      <div className="pt-2 border-t border-primary-line">
                        <button
                          type="button"
                          aria-expanded={settingsOpen}
                          onClick={() =>
                            setOpenSettingsMap((prev) => ({ ...prev, [job.id]: !prev[job.id] }))
                          }
                          className="w-full min-h-[48px] flex items-center justify-between gap-2 text-sm font-semibold text-primary-text hover:text-primary cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <ToneIcon tone="blue" size="xs" icon={Settings} />
                            <span>सेटिङ</span>
                          </span>
                          <Icon icon={settingsOpen ? ChevronUp : ChevronDown} size="md" className="text-muted" />
                        </button>

                        {settingsOpen && (
                          <div className="pt-3 space-y-4">
                            {!isClosed && (
                              <ContactModePicker
                                contactCall={callEnabled}
                                contactWhatsapp={whatsappEnabled}
                                acceptInterest={job.acceptInterest !== false}
                                lang={lang === 'en' ? 'en' : 'np'}
                                disabled={Boolean(busyMap[`${job.id}:contactMode`])}
                                onChange={(nextFlags) => void handleContactModeChange(job, nextFlags)}
                              />
                            )}

                            {(showChannelSwitches || isClosed) && (
                              <div className="pt-3 border-t border-primary-line divide-y divide-primary-line">
                                <BigSwitchRow
                                  id={`switch-call-${job.id}`}
                                  label={copy.acceptCallLabel}
                                  checked={callEnabled}
                                  disabled={isClosed}
                                  busy={Boolean(busyMap[`${job.id}:contactCall`])}
                                  icon={<Icon icon={Phone} size="sm" tone={callEnabled && !isClosed ? 'blue' : undefined} />}
                                  onToggle={() => void handleToggleChannel(job, 'contactCall')}
                                />
                                <BigSwitchRow
                                  id={`switch-whatsapp-${job.id}`}
                                  label={copy.acceptWhatsappLabel}
                                  checked={whatsappEnabled}
                                  disabled={isClosed}
                                  busy={Boolean(busyMap[`${job.id}:contactWhatsapp`])}
                                  icon={<Icon icon={MessageCircle} size="sm" tone={whatsappEnabled && !isClosed ? 'green' : undefined} />}
                                  onToggle={() => void handleToggleChannel(job, 'contactWhatsapp')}
                                />
                              </div>
                            )}

                            {!isClosed && callEnabled && (
                              <div className="pt-3 border-t border-primary-line">
                                <CallHoursPicker
                                  idPrefix={`mgr-call-hours-${job.id}`}
                                  fromMin={job.callFromMin ?? 480}
                                  toMin={job.callToMin ?? 1200}
                                  lang={lang === 'ne' ? 'ne' : 'en'}
                                  disabled={Boolean(busyMap[`${job.id}:callHours`])}
                                  onChange={(nextFrom, nextTo) =>
                                    void handleCallHoursChange(job, nextFrom, nextTo)
                                  }
                                />
                              </div>
                            )}

                            {/* Phone Change */}
                            <div className="pt-3 border-t border-primary-line space-y-3">
                              {!isPhoneEditing ? (
                                <Button
                                  variant="secondary"
                                  size="lg"
                                  onClick={() => void openPhoneEditor(job)}
                                >
                                  <Icon icon={Phone} size="md" />
                                  <span>{copy.editPhoneBtn}</span>
                                </Button>
                              ) : (
                                <form
                                  onSubmit={(e) => void handleSavePhone(e, job)}
                                  noValidate
                                  className="space-y-3"
                                >
                                  <label
                                    htmlFor={`edit-phone-${job.id}`}
                                    className="block text-sm font-semibold text-primary-text"
                                  >
                                    {copy.phoneInputLabel}
                                  </label>

                                  {phoneLoadingId === job.id ? (
                                    <div className="flex items-center gap-2 text-xs text-muted min-h-[48px]">
                                      <Icon icon={Loader2} size="sm" className="animate-spin text-primary" />
                                      <span>{copy.phoneLoading}</span>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                      <Input
                                        id={`edit-phone-${job.id}`}
                                        type="tel"
                                        inputMode="tel"
                                        maxLength={20}
                                        value={phoneInput}
                                        onChange={(e) => {
                                          setPhoneInput(e.target.value);
                                          setPhoneError('');
                                        }}
                                        placeholder={copy.phoneInputPlaceholder}
                                      />
                                      <div className="flex items-center gap-2 shrink-0">
                                        <Button
                                          type="submit"
                                          variant="primary"
                                          size="lg"
                                          loading={Boolean(busyMap[`${job.id}:phone`])}
                                        >
                                          <span>
                                            {busyMap[`${job.id}:phone`] ? copy.savingPhoneBtn : copy.savePhoneBtn}
                                          </span>
                                        </Button>
                                        <Button
                                          variant="secondary"
                                          size="lg"
                                          onClick={() => {
                                            setEditingPhoneId(null);
                                            setPhoneError('');
                                          }}
                                        >
                                          <span>{copy.cancelBtn}</span>
                                        </Button>
                                      </div>
                                    </div>
                                  )}

                                  {phoneError && (
                                    <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                                      {phoneError}
                                    </p>
                                  )}
                                </form>
                              )}
                            </div>

                            {/* Text Edit */}
                            {!isClosed && (
                              <div className="pt-3 border-t border-primary-line space-y-3">
                                {editingTextId !== job.id ? (
                                  <Button
                                    variant="secondary"
                                    size="lg"
                                    onClick={() => openTextEditor(job)}
                                  >
                                    <Icon icon={Edit3} size="md" />
                                    <span>शीर्षक / विवरण बदल्नुहोस्</span>
                                  </Button>
                                ) : (
                                  <form
                                    onSubmit={(e) => void handleSaveTextEdit(e, job)}
                                    noValidate
                                    className="space-y-3"
                                  >
                                    <p className="text-xs sm:text-sm font-medium text-primary-text">
                                      परिवर्तन पछि जागिर फेरि जाँचमा जान्छ।
                                    </p>

                                    <div className="space-y-1.5">
                                      <label
                                        htmlFor={`edit-title-${job.id}`}
                                        className="block text-xs sm:text-sm font-semibold text-primary-text"
                                      >
                                        जागिरको शीर्षक
                                      </label>
                                      <Input
                                        id={`edit-title-${job.id}`}
                                        type="text"
                                        maxLength={140}
                                        value={editTitle}
                                        onChange={(e) => {
                                          setEditTitle(e.target.value);
                                          setEditTextError('');
                                        }}
                                      />
                                    </div>

                                    <div className="space-y-1.5">
                                      <label
                                        htmlFor={`edit-desc-${job.id}`}
                                        className="block text-xs sm:text-sm font-semibold text-primary-text"
                                      >
                                        विवरण
                                      </label>
                                      <textarea
                                        id={`edit-desc-${job.id}`}
                                        rows={4}
                                        maxLength={5000}
                                        value={editDescription}
                                        onChange={(e) => {
                                          setEditDescription(e.target.value);
                                          setEditTextError('');
                                        }}
                                        className="w-full px-3.5 py-2 rounded-xl bg-surface border border-primary-line focus:border-primary focus:outline-none text-sm text-ink"
                                      />
                                    </div>

                                    {editTextError && (
                                      <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                                        {editTextError}
                                      </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2">
                                      <Button
                                        type="submit"
                                        variant="primary"
                                        size="lg"
                                        loading={Boolean(busyMap[`${job.id}:editText`])}
                                      >
                                        <span>सेभ गर्नुहोस्</span>
                                      </Button>
                                      <Button
                                        variant="secondary"
                                        size="lg"
                                        onClick={() => setEditingTextId(null)}
                                      >
                                        <span>{copy.confirmCloseCancel}</span>
                                      </Button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {!isOpen && !isClosed && expired && (
                        <p className="text-xs text-[#9A5B00] leading-[1.45]">
                          {copy.statusExpired}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
