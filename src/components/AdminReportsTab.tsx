import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Flag, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import type { Job } from '../types/portal';
import {
  deleteScamReportAdmin,
  fetchScamReportsAdmin,
  updateScamReportStatusAdmin,
  type ScamReportReason,
  type ScamReportRecord,
  type ScamReportStatus,
} from '../lib/scamReports';
import { Link } from '../lib/router';

const REASON_LABELS: Record<ScamReportReason, string> = {
  asked_money: 'Asked for money',
  advance_fee: 'Advance / registration / training fee',
  fake_company: 'Fake company / suspicious contact',
  foreign_job_fee: 'Foreign job fee / ID demanded',
  wrong_details: 'Wrong details',
  other: 'Other',
};

const STATUS_BADGE_STYLES: Record<ScamReportStatus, string> = {
  new: 'bg-rose-50 text-rose-800 border-rose-200',
  checked: 'bg-primary-soft text-primary-dark border-primary-line',
  action_taken: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function AdminReportsTab({ jobs }: { jobs: Job[] }) {
  const [reports, setReports] = useState<ScamReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setError('');
    try {
      const items = await fetchScamReportsAdmin();
      setReports(items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load scam reports (check Firestore rules).'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const jobById = useMemo(() => {
    const map = new Map<string, Job>();
    for (const j of jobs) {
      if (j.id) map.set(j.id, j);
    }
    return map;
  }, [jobs]);

  const countsByJobId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of reports) {
      if (r.jobId) {
        counts.set(r.jobId, (counts.get(r.jobId) ?? 0) + 1);
      }
    }
    return counts;
  }, [reports]);

  const handleStatusChange = async (reportId: string, status: ScamReportStatus) => {
    setBusyId(reportId);
    setError('');
    try {
      await updateScamReportStatusAdmin(reportId, status);
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status } : r))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update report status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reportId: string) => {
    setBusyId(reportId);
    setError('');
    try {
      await deleteScamReportAdmin(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete report.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-primary-dark flex items-center gap-2">
            <Flag className="w-5 h-5 text-primary" strokeWidth={1.75} aria-hidden="true" />
            <span>Scam Reports ({reports.length})</span>
          </h2>
          <p className="text-sm text-muted">
            Newest reports first. Review flagged jobs and update status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadReports()}
          disabled={loading}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#D4E6FA] bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-primary-dark disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh Reports</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-primary-line bg-white p-8 flex items-center justify-center gap-2 text-sm text-muted">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>Loading reports...</span>
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-primary-line bg-white p-8 text-center text-sm text-muted">
          No scam reports found.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const matchedJob = r.jobId ? jobById.get(r.jobId) : undefined;
            const jobLink = matchedJob
              ? `/jobs/${matchedJob.slug}`
              : `/jobs?q=${encodeURIComponent(r.jobTitle)}`;
            const jobCount = r.jobId ? countsByJobId.get(r.jobId) ?? 1 : null;
            const createdLabel =
              r.createdAt && !r.createdAt.startsWith('1970-')
                ? new Date(r.createdAt).toLocaleString()
                : 'Just now';

            return (
              <div
                key={r.id}
                className="rounded-2xl border border-primary-line bg-white p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE_STYLES[r.status]}`}
                      >
                        {r.status}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-soft text-primary-dark">
                        {REASON_LABELS[r.reason]}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary-soft text-slate-700">
                        {r.section}
                      </span>
                      {jobCount !== null && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          {jobCount} {jobCount === 1 ? 'report' : 'reports'} for job
                        </span>
                      )}
                    </div>
                    <h3 className="font-heading text-base font-bold text-[#1F2A37] break-words">
                      {r.jobTitle || '(No title)'}
                    </h3>
                    <p className="text-sm text-muted">
                      Company: <span className="font-medium text-[#1F2A37]">{r.company || '—'}</span>
                      {' · '}
                      <span>{createdLabel}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Status for ${r.jobTitle}`}
                      value={r.status}
                      disabled={busyId === r.id}
                      onChange={(e) =>
                        void handleStatusChange(r.id, e.target.value as ScamReportStatus)
                      }
                      className="min-h-[40px] rounded-xl border border-primary-line bg-white px-3 py-1.5 text-xs font-semibold text-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <option value="new">new</option>
                      <option value="checked">checked</option>
                      <option value="action_taken">action_taken</option>
                    </select>
                    <Link
                      to={jobLink}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-primary-line bg-primary-soft hover:bg-primary-tint text-xs font-semibold text-primary-dark"
                    >
                      <span>View job</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleDelete(r.id)}
                      aria-label="Delete report"
                      className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {(r.details || r.reporterPhone) && (
                  <div className="rounded-xl bg-primary-soft border border-primary-line px-3.5 py-2.5 text-xs sm:text-sm space-y-1">
                    {r.details && <p className="text-[#1F2A37] whitespace-pre-wrap break-words">{r.details}</p>}
                    {r.reporterPhone && (
                      <p className="text-muted">
                        Reporter phone: <span className="font-mono text-[#1F2A37]">{r.reporterPhone}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
