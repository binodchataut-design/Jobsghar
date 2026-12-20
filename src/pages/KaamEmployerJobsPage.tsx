import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Briefcase,
  Building2,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  LogOut,
  MessageCircle,
  Phone,
  Plus,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Link } from '../lib/router';
import { useSiteLanguage, SITE_COPY, translateLocation } from '../lib/i18n';
import { daysBetweenAd, isJobExpired } from '../lib/bsDate';
import type { EmployerProfile, Job, JobInterest, JobInterestStatus } from '../types/portal';
import {
  fetchOwnEmployerProfile,
  normalizeEmployerPhone,
  signOutEmployer,
  subscribeEmployerAuth,
} from '../lib/employerProfile';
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
import { canSaveContactFlags, toNepaliDigits, type ContactChannelFlags } from '../lib/interestHelpers';
import { CallHoursPicker } from '../components/kaam/CallHoursPicker';
import { ContactModePicker } from '../components/kaam/ContactModePicker';
import { PageHeader } from '../components/PageHeader';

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
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] px-3.5 py-2.5 min-h-[54px]">
      <label
        htmlFor={id}
        className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer select-none"
      >
        <span
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            checked && !disabled
              ? 'bg-[#0F766E]/12 text-[#0F766E]'
              : 'bg-slate-200/70 text-muted'
          }`}
        >
          {icon}
        </span>
        <span className="text-sm font-semibold text-[#1F2A37] leading-[1.4] break-words">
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
        } ${checked ? 'bg-[#0F766E]' : 'bg-slate-300'}`}
      >
        <span className="sr-only">{label}</span>
        <span
          aria-hidden="true"
          className={`inline-flex items-center justify-center w-6 h-6 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
            checked ? 'translate-x-7' : 'translate-x-1'
          }`}
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0F766E]" />}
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

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const unsub = subscribeEmployerAuth((u) => {
      if (u && !u.isAnonymous) {
        setUser(u);
      } else {
        setUser(null);
        setProfile(null);
        setJobs([]);
        setMetrics({});
        setInterests([]);
      }
      setAuthReady(true);
    });
    return unsub;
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
    if (!user) return;
    void loadEmployerAndJobs(user.uid);
  }, [user, loadEmployerAndJobs]);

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
      await signOutEmployer();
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
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="hover:text-[#0F766E] transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam" className="hover:text-[#0F766E] transition-colors">
          {navCopy.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam/employer" className="hover:text-[#0F766E] transition-colors">
          {employerCopy.breadcrumb}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-[#0F766E]">{copy.breadcrumb}</span>
      </nav>

      <div className="max-w-4xl mx-auto space-y-6">
        <PageHeader
          icon={<Briefcase className="w-6 h-6 text-[#0F766E]" strokeWidth={1.85} aria-hidden="true" />}
          tagline={copy.eyebrow}
          title={copy.titleNe}
          subtitle={copy.subtitle}
          actions={
            profile ? (
              <Link
                to="/kaam/post"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.postNewJobBtn}</span>
              </Link>
            ) : undefined
          }
        />

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-900"
          >
            {authError}
          </div>
        )}

        {!authReady || (user && profileLoading) ? (
          <div className="ui-card p-8 flex items-center justify-center gap-3 text-sm text-muted">
            <Loader2 className="w-5 h-5 animate-spin text-[#0F766E] shrink-0" aria-hidden="true" />
            <span>{copy.checkingAuth}</span>
          </div>
        ) : !user ? (
          <div className="ui-card p-6 sm:p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF3FC] border border-[#DCEBFA] text-primary-dark flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark leading-[1.45] tracking-normal">
                {copy.gateSignedOutTitleNe}
              </h2>
              <p className="text-sm text-muted leading-[1.6]">{copy.gateSignedOutBody}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm font-bold transition-colors"
              >
                <span>मेरो जागिर व्यवस्थापन / Manage my job</span>
              </Link>
              <Link
                to="/kaam/post"
                className="btn-secondary min-h-[48px] w-full sm:w-auto justify-center"
              >
                <span>जागिर पोस्ट गर्नुहोस् / Post a job</span>
              </Link>
            </div>
          </div>
        ) : !profile ? (
          <div className="ui-card p-6 sm:p-8 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF7E8] border border-[#F5A623]/40 text-[#9A5B00] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-heading text-lg sm:text-xl font-bold text-primary-dark leading-[1.45]">
                {copy.gateMissingTitle}
              </h2>
              <p className="text-sm text-muted leading-[1.6]">{copy.gateMissingBody}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/kaam/post"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-sm font-bold transition-colors"
              >
                <span>जागिर पोस्ट गर्नुहोस् / Post a job</span>
              </Link>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignOut()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-primary-dark cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{employerCopy.signOutBtn}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Business Strip */}
            <section
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                profile.verified
                  ? 'border-emerald-200 bg-emerald-50/75'
                  : 'border-[#DCEBFA] bg-[#EAF3FC]/75'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] break-words">
                    {profile.businessName}
                  </h2>
                  {profile.verified ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>{copy.panVerifiedBadge}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF7E8] border border-[#F5A623]/40 text-xs font-semibold text-[#9A5B00]">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>PAN जाँचमा · Pending verification</span>
                    </span>
                  )}
                  {profile.verified && newInterestsCount > 0 && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary text-white text-xs font-bold">
                      {lang === 'en'
                        ? `${newInterestsCount} new interested`
                        : `${toNepaliDigits(newInterestsCount)} नयाँ इच्छुक`}
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs sm:text-sm tabular-nums ${
                    profile.verified ? 'text-emerald-900' : 'text-muted'
                  }`}
                >
                  {copy.openSlotsLabel(openJobsCount, MAX_OPEN_KAAM_JOBS)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to="/kaam/employer"
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-semibold text-primary-dark transition-colors whitespace-nowrap"
                >
                  {copy.businessProfileBtn}
                </Link>
                <Link
                  to="/kaam/workers"
                  className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs sm:text-sm font-semibold text-primary-dark transition-colors whitespace-nowrap"
                >
                  {copy.workersBoardBtn}
                </Link>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-muted cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{employerCopy.signOutBtn}</span>
                </button>
              </div>
            </section>

            {jobsError && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-900"
              >
                {jobsError}
              </div>
            )}

            {jobsLoading ? (
              <div className="ui-card p-8 flex items-center justify-center gap-3 text-sm text-muted">
                <Loader2 className="w-5 h-5 animate-spin text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>{copy.loadingJobs}</span>
              </div>
            ) : jobs.length === 0 ? (
              <div className="ui-card p-7 sm:p-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#EAF3FC] border border-[#DCEBFA] text-primary-dark flex items-center justify-center mx-auto">
                  <Briefcase className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="font-heading text-lg font-bold text-primary-dark">{copy.emptyTitle}</h2>
                  <p className="text-sm text-muted leading-[1.6]">{copy.emptyBody}</p>
                </div>
                <div>
                  <Link
                    to="/kaam/post"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-bold transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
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

                  const jobMetrics = metrics[job.id] ?? { reveals: null, taps: null };
                  const callEnabled = job.contactCall !== false;
                  const whatsappEnabled = job.contactWhatsapp !== false;
                  const isPhoneEditing = editingPhoneId === job.id;
                  const isConfirmingClose = confirmCloseId === job.id;
                  const feedback = feedbackMap[job.id];

                  const statusInfo = isClosed
                    ? {
                        label: copy.statusClosed,
                        color: 'text-slate-700',
                        icon: <XCircle className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />,
                      }
                    : expired || job.status === 'expired'
                      ? {
                          label: copy.statusExpired,
                          color: 'text-amber-800',
                          icon: <Clock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
                        }
                      : job.status === 'pending'
                        ? {
                            label: copy.statusPending,
                            color: 'text-amber-800',
                            icon: <Clock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />,
                          }
                        : {
                            label: copy.statusPublished,
                            color: 'text-emerald-800',
                            icon: (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-700 shrink-0"
                                aria-hidden="true"
                              />
                            ),
                          };

                  const daysText = isClosed
                    ? copy.closedLabel
                    : daysLeft < 0
                      ? copy.expiredLabel
                      : copy.daysLeftLabel(daysLeft);

                  return (
                    <article
                      key={job.id}
                      className="ui-card p-4 sm:p-6 space-y-4"
                    >
                      {/* Title + Status + Metrics */}
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-heading text-base sm:text-lg font-bold text-[#1F2A37] leading-[1.4] break-words">
                              {job.title}
                            </h3>
                            <Link
                              to={`/jobs/${job.slug}`}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark hover:underline whitespace-nowrap"
                            >
                              <span>{copy.viewLiveJob}</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-muted tabular-nums">
                            <span className={`inline-flex items-center gap-1 font-semibold ${statusInfo.color}`}>
                              {statusInfo.icon}
                              <span>{statusInfo.label}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{translateLocation(job.location, lang)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{daysText}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-primary-dark">
                              {copy.revealsLabel(jobMetrics.reveals)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#0F766E]">
                              {copy.tapsLabel(jobMetrics.taps)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {feedback && (
                        <div
                          role={feedback.tone === 'err' ? 'alert' : 'status'}
                          className={`rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                            feedback.tone === 'ok'
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                              : 'bg-rose-50 border border-rose-200 text-rose-900'
                          }`}
                        >
                          {feedback.tone === 'ok' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                          )}
                          <span>{feedback.text}</span>
                        </div>
                      )}

                      {/* Contact Mode & Instant On / Off Switches */}
                      <div className="space-y-2.5">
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
                        {(callEnabled || whatsappEnabled || isClosed) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <BigSwitchRow
                              id={`switch-call-${job.id}`}
                              label={copy.acceptCallLabel}
                              checked={callEnabled}
                              disabled={isClosed}
                              busy={Boolean(busyMap[`${job.id}:contactCall`])}
                              icon={<Phone className="w-4 h-4" aria-hidden="true" />}
                              onToggle={() => void handleToggleChannel(job, 'contactCall')}
                            />
                            <BigSwitchRow
                              id={`switch-whatsapp-${job.id}`}
                              label={copy.acceptWhatsappLabel}
                              checked={whatsappEnabled}
                              disabled={isClosed}
                              busy={Boolean(busyMap[`${job.id}:contactWhatsapp`])}
                              icon={<MessageCircle className="w-4 h-4" aria-hidden="true" />}
                              onToggle={() => void handleToggleChannel(job, 'contactWhatsapp')}
                            />
                          </div>
                        )}
                        <p className="text-xs text-muted leading-[1.45]">
                          {isClosed ? copy.closedSwitchesNote : copy.switchesHelper}
                        </p>
                        {!isClosed && callEnabled && (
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
                        )}
                      </div>

                      {profile.verified && (
                        <Suspense fallback={null}>
                          <LazyEmployerInterestsSection
                            interests={interests.filter((item) => item.jobId === job.id)}
                            busyId={interestBusyId}
                            lang={lang === 'en' ? 'en' : 'np'}
                            onUpdateStatus={(id, st) => void handleUpdateInterestStatus(id, st)}
                          />
                        </Suspense>
                      )}

                      {/* Job Management Actions */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-[#E2ECF7]">
                        {!isClosed && (
                          <button
                            type="button"
                            disabled={!canExtend || Boolean(busyMap[`${job.id}:extend`])}
                            onClick={() => void handleExtendDeadline(job)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] text-primary-dark text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed sm:whitespace-nowrap text-center max-w-full"
                          >
                            {busyMap[`${job.id}:extend`] ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                            ) : (
                              <CalendarPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{canExtend ? copy.extendBtn : copy.atMaxDeadlineLabel}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void openPhoneEditor(job)}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-primary-dark text-xs sm:text-sm font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-center max-w-full"
                        >
                          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{copy.editPhoneBtn}</span>
                        </button>

                        {!isClosed && (
                          <button
                            type="button"
                            onClick={() => openTextEditor(job)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-primary-dark text-xs sm:text-sm font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-center max-w-full"
                          >
                            <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>सम्पादन गर्नुहोस् / Edit</span>
                          </button>
                        )}

                        {!isClosed && !isConfirmingClose && (
                          <button
                            type="button"
                            onClick={() => setConfirmCloseId(job.id)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold transition-colors cursor-pointer sm:whitespace-nowrap text-center max-w-full sm:ml-auto"
                          >
                            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>जागिर पाइयो / बन्द गर्नुहोस्</span>
                          </button>
                        )}
                      </div>

                      {/* Inline Edit Title / Description Form */}
                      {editingTextId === job.id && !isClosed && (
                        <form
                          onSubmit={(e) => void handleSaveTextEdit(e, job)}
                          noValidate
                          className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 sm:p-4 space-y-3"
                        >
                          <div className="rounded-xl border border-[#DCEBFA] bg-[#EAF3FC]/80 px-3 py-2 text-xs sm:text-sm font-medium text-primary-dark leading-[1.45]">
                            परिवर्तन पछि जागिर फेरि जाँचमा जान्छ।
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor={`edit-title-${job.id}`}
                              className="block text-xs sm:text-sm font-semibold text-primary-dark"
                            >
                              जागिरको शीर्षक · Job title
                            </label>
                            <input
                              id={`edit-title-${job.id}`}
                              type="text"
                              maxLength={140}
                              value={editTitle}
                              onChange={(e) => {
                                setEditTitle(e.target.value);
                                setEditTextError('');
                              }}
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] focus:border-primary focus:outline-none text-sm text-[#1F2A37]"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor={`edit-desc-${job.id}`}
                              className="block text-xs sm:text-sm font-semibold text-primary-dark"
                            >
                              विवरण · Description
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
                              className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DCE8F6] focus:border-primary focus:outline-none text-sm text-[#1F2A37]"
                            />
                          </div>

                          {editTextError && (
                            <p role="alert" className="text-xs font-semibold text-rose-700">
                              {editTextError}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="submit"
                              disabled={Boolean(busyMap[`${job.id}:editText`])}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-on-primary text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                            >
                              {busyMap[`${job.id}:editText`] && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              )}
                              <span>सेभ गर्नुहोस् / Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTextId(null)}
                              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#DCE8F6] text-xs sm:text-sm font-semibold text-[#1F2A37] cursor-pointer"
                            >
                              {copy.confirmCloseCancel}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Accessible Inline Close Confirmation */}
                      {isConfirmingClose && !isClosed && (
                        <div
                          role="alertdialog"
                          aria-label={copy.markFilledBtn}
                          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-rose-900 leading-[1.45]">
                            {copy.confirmClosePrompt}
                          </p>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={Boolean(busyMap[`${job.id}:close`])}
                              onClick={() => void handleConfirmClose(job)}
                              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                            >
                              {busyMap[`${job.id}:close`] && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              )}
                              <span>
                                {busyMap[`${job.id}:close`] ? copy.closingBtn : copy.confirmCloseYes}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCloseId(null)}
                              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs sm:text-sm font-semibold text-[#1F2A37] cursor-pointer"
                            >
                              {copy.confirmCloseCancel}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Edit Phone Form */}
                      {isPhoneEditing && (
                        <form
                          onSubmit={(e) => void handleSavePhone(e, job)}
                          noValidate
                          className="rounded-xl border border-[#DCE8F6] bg-[#F8FBFF] p-3.5 sm:p-4 space-y-3"
                        >
                          <label
                            htmlFor={`edit-phone-${job.id}`}
                            className="block text-xs sm:text-sm font-semibold text-primary-dark"
                          >
                            {copy.phoneInputLabel}
                          </label>

                          {phoneLoadingId === job.id ? (
                            <div className="flex items-center gap-2 text-xs text-muted min-h-[44px]">
                              <Loader2 className="w-4 h-4 animate-spin text-[#0F766E]" aria-hidden="true" />
                              <span>{copy.phoneLoading}</span>
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                              <input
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
                                className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] focus:border-[#0F766E] focus:outline-none text-sm sm:text-base text-[#1F2A37] tabular-nums"
                              />
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="submit"
                                  disabled={Boolean(busyMap[`${job.id}:phone`])}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                                >
                                  {busyMap[`${job.id}:phone`] && (
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                  )}
                                  <span>
                                    {busyMap[`${job.id}:phone`] ? copy.savingPhoneBtn : copy.savePhoneBtn}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPhoneId(null);
                                    setPhoneError('');
                                  }}
                                  className="inline-flex items-center justify-center min-h-[48px] px-4 py-2.5 rounded-xl bg-white border border-[#DCE8F6] text-xs sm:text-sm font-semibold text-primary-dark cursor-pointer"
                                >
                                  {copy.cancelBtn}
                                </button>
                              </div>
                            </div>
                          )}

                          {phoneError && (
                            <p role="alert" className="text-xs font-semibold text-rose-700">
                              {phoneError}
                            </p>
                          )}
                        </form>
                      )}

                      {!isOpen && !isClosed && expired && (
                        <p className="text-xs text-amber-800 leading-[1.45]">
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
