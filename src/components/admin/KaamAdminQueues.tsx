import { useState } from 'react';
import {
  Check,
  CheckCircle,
  Copy,
  Eye,
  ExternalLink,
  EyeOff,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  EmployerProfile,
  WorkerReveal,
  WorkerStatus,
} from '../../types/portal';
import type { WorkerWithContact } from '../../lib/kaamAdmin';
import {
  getKaamWorkTypeLabel,
  normalizeKaamWorkTypeList,
} from '../../lib/kaamWorkTypes';
import { isWorkerAvailableToday } from '../../lib/workerAvailability';
import { IRD_PAN_SEARCH_URL } from './PanVerificationPanel';

function formatWorkTypesSummary(workTypes: unknown): string {
  return normalizeKaamWorkTypeList(workTypes)
    .map((wt) => getKaamWorkTypeLabel(wt, 'en'))
    .join(', ');
}

function formatDateLabel(iso?: string): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatWorkerPay(w: WorkerWithContact): string {
  if (w.payNegotiable) return 'Negotiable';
  if (typeof w.payAmount === 'number') {
    return `NPR ${w.payAmount.toLocaleString()}/${w.payType === 'daily' ? 'day' : 'month'}`;
  }
  return 'Not specified';
}

export function EmployersQueuePanel({
  employers,
  busyId,
  applyingBusinessUid = null,
  loadError,
  onRetry,
  onSetVerified,
  onApplyBusinessNameToJobs,
}: {
  employers: EmployerProfile[];
  busyId: string | null;
  applyingBusinessUid?: string | null;
  loadError: { reason: string; technicalLine: string } | null;
  onRetry: () => void;
  onSetVerified: (uid: string, verified: boolean) => Promise<void>;
  onApplyBusinessNameToJobs: (emp: EmployerProfile) => Promise<void>;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pendingEmployers = employers.filter((e) => !e.verified);
  const verifiedEmployers = employers.filter((e) => e.verified);

  const handleCopyPan = async (uid: string, pan: string) => {
    try {
      await navigator.clipboard.writeText(pan);
      setCopiedId(uid);
      window.setTimeout(() => setCopiedId((prev) => (prev === uid ? null : prev)), 2000);
    } catch {
      // Fallback
      try {
        const el = document.createElement('textarea');
        el.value = pan;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setCopiedId(uid);
        window.setTimeout(() => setCopiedId((prev) => (prev === uid ? null : prev)), 2000);
      } catch {
        // Ignore clipboard unavailability
      }
    }
  };

  if (loadError) {
    return (
      <div
        role="alert"
        className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900"
      >
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-bold">Failed to load employers</p>
          <p className="text-xs sm:text-sm text-rose-800">{loadError.reason}</p>
          <p className="text-xs font-mono text-rose-700 break-words">{loadError.technicalLine}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            Pending Employers ({pendingEmployers.length})
          </h2>
          <p className="text-xs sm:text-sm text-[#5B6B7E]">
            Check each business PAN manually on IRD before marking it PAN verified.
          </p>
        </div>

        {pendingEmployers.length === 0 ? (
          <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#1F2A37]">
              No pending employer verifications right now
            </p>
            <p className="text-xs text-[#5B6B7E]">
              Employers submitting /kaam/employer will appear here for PAN verification.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingEmployers.map((emp) => {
              const isBusy = busyId === emp.id;
              return (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#1E4E8C]">
                          {emp.businessName}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/40">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Waiting for PAN verification</span>
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5B6B7E]">
                        Contact: <strong className="text-[#1F2A37]">{emp.contactName}</strong> ·{' '}
                        Phone:{' '}
                        <strong className="text-[#1F2A37] tabular-nums">{emp.phone}</strong> ·{' '}
                        District: <strong className="text-[#1F2A37]">{emp.district}</strong>
                      </p>
                      <p className="text-xs text-[#5B6B7E] tabular-nums">
                        Updated: {formatDateLabel(emp.updatedAt || emp.createdAt)} · UID:{' '}
                        <span className="font-mono">{emp.id.slice(-8)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#CBEAD7] bg-[#F4FBF7] p-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-semibold text-[#5B6B7E]">PAN:</span>
                      <code className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE8F6] font-mono text-sm font-bold text-[#1E4E8C] tracking-wider select-all">
                        {emp.panNumber}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyPan(emp.id, emp.panNumber)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-lg bg-white hover:bg-[#EAF3FC] border border-[#DCE8F6] text-xs font-semibold text-[#1E4E8C] cursor-pointer"
                      >
                        {copiedId === emp.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <a
                        href={IRD_PAN_SEARCH_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1 rounded-lg bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#D4E6FA] text-xs font-semibold text-[#1E4E8C]"
                      >
                        <span>Check PAN on IRD</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onSetVerified(emp.id, true)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{isBusy ? 'Saving...' : 'PAN verified'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Verified Employers List */}
      <div className="space-y-3 pt-2 border-t border-[#E2ECF7]">
        <h3 className="font-heading text-base font-bold text-[#1F2A37]">
          Verified Employers ({verifiedEmployers.length})
        </h3>
        {verifiedEmployers.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#5B6B7E]">No verified employers yet.</p>
        ) : (
          <div className="space-y-2.5">
            {verifiedEmployers.map((emp) => {
              const isBusy = busyId === emp.id;
              const isApplyingName = applyingBusinessUid === emp.id;
              const rowDisabled = isBusy || isApplyingName;
              return (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-[#E2ECF7] bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#1F2A37]">
                        {emp.businessName}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F8EE] text-[#146C3B] border border-[#CBEAD7]">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#5B6B7E]">
                      {emp.contactName} · {emp.phone} · {emp.district} · PAN:{' '}
                      <span className="font-mono font-semibold text-[#1E4E8C]">
                        {emp.panNumber}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-center">
                    <button
                      type="button"
                      disabled={rowDisabled}
                      onClick={() => void onApplyBusinessNameToJobs(emp)}
                      className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#EAF3FC] hover:bg-[#DCEBFA] border border-[#D4E6FA] text-xs font-semibold text-[#1E4E8C] cursor-pointer disabled:opacity-60"
                    >
                      {isApplyingName
                        ? 'Applying to open jobs...'
                        : "Apply verified business name to this employer's jobs"}
                    </button>
                    <button
                      type="button"
                      disabled={rowDisabled}
                      onClick={() => void onSetVerified(emp.id, false)}
                      className="inline-flex items-center justify-center min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1F2A37] cursor-pointer disabled:opacity-60"
                    >
                      {isBusy ? 'Saving...' : 'Unverify'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function WorkersQueuePanel({
  workers,
  employers = [],
  reveals = [],
  todayAd,
  busyId,
  loadError,
  onRetry,
  onSetStatus,
}: {
  workers: WorkerWithContact[];
  employers?: EmployerProfile[];
  reveals?: WorkerReveal[];
  todayAd: string;
  busyId: string | null;
  loadError: { reason: string; technicalLine: string } | null;
  onRetry: () => void;
  onSetStatus: (uid: string, status: WorkerStatus) => Promise<void>;
}) {
  const [showHidden, setShowHidden] = useState(false);

  const pendingWorkers = workers.filter((w) => w.status === 'pending');
  const activeWorkers = workers.filter((w) => w.status === 'active');
  const hiddenWorkers = workers.filter((w) => w.status === 'hidden');

  const revealCountByWorker = new Map<string, number>();
  for (const rev of reveals) {
    revealCountByWorker.set(rev.workerId, (revealCountByWorker.get(rev.workerId) || 0) + 1);
  }
  const employerByUid = new Map(employers.map((emp) => [emp.id, emp]));
  const workerById = new Map(workers.map((w) => [w.id, w]));

  if (loadError) {
    return (
      <div
        role="alert"
        className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-900"
      >
        <div className="space-y-1 min-w-0">
          <p className="text-sm font-bold">Failed to load worker profiles</p>
          <p className="text-xs sm:text-sm text-rose-800">{loadError.reason}</p>
          <p className="text-xs font-mono text-rose-700 break-words">{loadError.technicalLine}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0 self-start sm:self-center"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pending Workers Queue */}
      <div className="space-y-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-[#1E4E8C]">
            Pending Worker Profiles ({pendingWorkers.length})
          </h2>
          <p className="text-xs sm:text-sm text-[#5B6B7E]">
            Review worker skills, location, and private phone before approving to the Kaam Workers
            Board.
          </p>
        </div>

        {pendingWorkers.length === 0 ? (
          <div className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-8 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#1F2A37]">
              No pending worker profiles right now
            </p>
            <p className="text-xs text-[#5B6B7E]">
              Workers who submit /kaam/profile will appear here for approval.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingWorkers.map((w) => {
              const isBusy = busyId === w.id;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#1E4E8C]">
                          {w.firstName}
                        </h3>
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF3DC] text-[#9A5B00] border border-[#F5A623]/40">
                          Pending
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-[#DCE8F6] text-xs font-semibold text-[#1F2A37] tabular-nums">
                          <PhoneCall className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                          <span>{w.phone || 'No phone in workerContacts'}</span>
                          {w.whatsappViber ? ' (WhatsApp/Viber)' : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] tabular-nums">
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>Reveals: {revealCountByWorker.get(w.id) || 0}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {normalizeKaamWorkTypeList(w.workTypes).map((wt) => (
                          <span
                            key={wt}
                            className="inline-block px-2.5 py-0.5 rounded-md bg-[#F0FDF9] border border-[#0F766E]/25 text-xs font-semibold text-[#0F766E]"
                          >
                            {getKaamWorkTypeLabel(wt, 'en')}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs sm:text-sm text-[#5B6B7E]">
                        District: <strong className="text-[#1F2A37]">{w.district}</strong>
                        {w.area ? ` (${w.area})` : ''} · Pay:{' '}
                        <strong className="text-[#1F2A37]">{formatWorkerPay(w)}</strong>
                      </p>

                      {w.note && (
                        <p className="text-xs sm:text-sm text-[#1F2A37] bg-white border border-[#E2ECF7] rounded-xl px-3 py-2">
                          {w.note}
                        </p>
                      )}

                      <p className="text-xs text-[#5B6B7E] tabular-nums">
                        Updated: {formatDateLabel(w.updatedAt || w.createdAt)} · UID:{' '}
                        <span className="font-mono">{w.id.slice(-8)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2ECF7]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onSetStatus(w.id, 'active')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onSetStatus(w.id, 'hidden')}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hide</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Workers List */}
      <div className="space-y-3 pt-2 border-t border-[#E2ECF7]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-bold text-[#1F2A37]">
            Active Workers ({activeWorkers.length})
          </h3>
        </div>

        {activeWorkers.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#5B6B7E]">No active workers yet.</p>
        ) : (
          <div className="space-y-2.5">
            {activeWorkers.map((w) => {
              const isBusy = busyId === w.id;
              const availToday = isWorkerAvailableToday(w, todayAd);
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-[#E2ECF7] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#1F2A37]">{w.firstName}</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[#E8F8EE] text-[#146C3B]">
                        <UserCheck className="w-3 h-3" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                      {availToday && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-[#F0FDF9] border border-[#0F766E]/30 text-[#0F766E]">
                          Available today
                        </span>
                      )}
                      {w.paused && (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                          Paused by worker
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] tabular-nums">
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>Reveals: {revealCountByWorker.get(w.id) || 0}</span>
                      </span>
                    </div>
                    <p className="text-xs text-[#5B6B7E]">
                      {formatWorkTypesSummary(w.workTypes)} ·{' '}
                      {w.district}
                      {w.area ? ` (${w.area})` : ''} · Phone:{' '}
                      <strong className="text-[#1F2A37] tabular-nums">
                        {w.phone || '—'}
                      </strong>
                    </p>
                    {w.note && <p className="text-xs text-[#5B6B7E] truncate">{w.note}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onSetStatus(w.id, 'hidden')}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-center"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isBusy ? 'Saving...' : 'Hide'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hidden Workers (collapsible) */}
      {hiddenWorkers.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-[#E2ECF7]">
          <button
            type="button"
            onClick={() => setShowHidden((prev) => !prev)}
            className="text-xs font-semibold text-[#5B6B7E] hover:text-[#1E4E8C] cursor-pointer"
          >
            {showHidden ? 'Hide' : 'Show'} hidden workers ({hiddenWorkers.length})
          </button>

          {showHidden && (
            <div className="space-y-2.5">
              {hiddenWorkers.map((w) => {
                const isBusy = busyId === w.id;
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[#E2ECF7] bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#1F2A37]">{w.firstName}</span>
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">
                          Hidden
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[#EAF3FC] text-[#1E4E8C] tabular-nums">
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>Reveals: {revealCountByWorker.get(w.id) || 0}</span>
                        </span>
                      </div>
                      <p className="text-xs text-[#5B6B7E]">
                        {formatWorkTypesSummary(w.workTypes)} ·{' '}
                        {w.district} · Phone: <span className="tabular-nums">{w.phone || '—'}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onSetStatus(w.id, 'active')}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-center"
                    >
                      <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isBusy ? 'Saving...' : 'Approve'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Recent Contact Reveals Audit Log */}
      <div className="space-y-3 pt-2 border-t border-[#E2ECF7]">
        <div>
          <h3 className="font-heading text-base font-bold text-[#1F2A37]">
            Recent Contact Reveals ({reveals.length})
          </h3>
          <p className="text-xs text-[#5B6B7E]">
            Immutable audit log recorded whenever a PAN-verified employer reveals a worker phone
            number.
          </p>
        </div>

        {reveals.length === 0 ? (
          <p className="text-xs sm:text-sm text-[#5B6B7E]">No contact reveals logged yet.</p>
        ) : (
          <div className="rounded-2xl border border-[#E2ECF7] bg-white overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#F8FBFF] border-b border-[#E2ECF7] text-xs font-semibold text-[#5B6B7E]">
                  <th className="py-2.5 px-3.5">Employer</th>
                  <th className="py-2.5 px-3.5">Worker</th>
                  <th className="py-2.5 px-3.5">Revealed at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2ECF7]">
                {reveals.slice(0, 50).map((rev) => {
                  const emp = employerByUid.get(rev.employerUid);
                  const worker = workerById.get(rev.workerId);
                  return (
                    <tr key={rev.id} className="hover:bg-[#F8FBFF]/60">
                      <td className="py-2.5 px-3.5 text-[#1F2A37]">
                        <span className="font-semibold">
                          {emp?.businessName || 'Employer'}
                        </span>
                        <span className="block text-[11px] font-mono text-[#5B6B7E]">
                          {emp?.panNumber ? `PAN ${emp.panNumber} · ` : ''}
                          {rev.employerUid.slice(-8)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#1F2A37]">
                        <span className="font-semibold">
                          {worker?.firstName || 'Worker'}
                        </span>
                        <span className="block text-[11px] text-[#5B6B7E]">
                          {worker?.district ? `${worker.district} · ` : ''}
                          <span className="font-mono">{rev.workerId.slice(-8)}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-xs text-[#5B6B7E] tabular-nums whitespace-nowrap">
                        {formatDateLabel(rev.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
