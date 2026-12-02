import { useState, useEffect } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInAdminWithGoogle,
  signOutAdmin,
  fetchAllJobsAdmin,
  fetchAllTendersAdmin,
  seedSampleCatalogToFirestore,
  updateRecordStatusAdmin,
} from '../lib/firebase';
import type { Job, Tender, RecordStatus } from '../types/portal';

export function AdminPage({ onDataChanged }: { onDataChanged: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoadingAuth(false);
    });
    return () => unsub();
  }, []);

  const loadAdminRecords = async () => {
    setBusy(true);
    setError('');
    try {
      const [j, t] = await Promise.all([fetchAllJobsAdmin(), fetchAllTendersAdmin()]);
      setJobs(j);
      setTenders(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load records from Firestore.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadAdminRecords();
    }
  }, [user]);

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

  const handleStatusChange = async (
    col: 'jobs' | 'tenders',
    id: string,
    status: RecordStatus
  ) => {
    setBusy(true);
    setError('');
    try {
      await updateRecordStatusAdmin(col, id, status);
      await loadAdminRecords();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-3xl border border-[#E2ECF7] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E2ECF7] pb-5">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#1E4E8C]">
              JobsGhar Firestore Admin
            </h1>
            <p className="text-sm text-[#6B7A8C]">
              Manage jobs and tenders in Cloud Firestore (status: pending / published / closed).
            </p>
          </div>
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#6B7A8C]">{user.email}</span>
              <button
                type="button"
                onClick={() => signOutAdmin()}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1F2A37] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : null}
        </div>

        {loadingAuth ? (
          <p className="text-sm text-[#6B7A8C]">Checking authentication...</p>
        ) : !user ? (
          <div className="py-8 text-center space-y-4">
            <p className="text-sm text-[#6B7A8C]">
              Sign in with the verified administrator Google account to manage or seed Firestore records.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="px-6 py-3 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {feedback && (
              <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                {feedback}
              </p>
            )}
            {error && (
              <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl p-3 break-all">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={handleSeed}
                className="px-5 py-2.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                Seed 8 Sample Jobs &amp; 5 Tenders to Firestore
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={loadAdminRecords}
                className="px-5 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#D7E9FA] text-[#1E4E8C] text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                Refresh Firestore Records
              </button>
            </div>

            <div className="space-y-3">
              <h2 className="font-heading text-lg font-semibold text-[#1F2A37]">
                Firestore Jobs ({jobs.length})
              </h2>
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#E2ECF7] bg-[#F8FBFF]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1F2A37]">{job.title}</p>
                    <p className="text-xs text-[#6B7A8C]">
                      {job.company} · {job.location} · Featured: {job.featured ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <select
                    value={job.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleStatusChange('jobs', job.id, e.target.value as RecordStatus)
                    }
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE8F6] text-xs font-medium"
                  >
                    <option value="pending">pending</option>
                    <option value="published">published</option>
                    <option value="closed">closed</option>
                  </select>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="font-heading text-lg font-semibold text-[#1F2A37]">
                Firestore Tenders ({tenders.length})
              </h2>
              {tenders.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-[#E2ECF7] bg-[#F8FBFF]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1F2A37]">{t.title}</p>
                    <p className="text-xs text-[#6B7A8C]">
                      {t.organization} · {t.location} · Featured: {t.featured ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <select
                    value={t.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleStatusChange('tenders', t.id, e.target.value as RecordStatus)
                    }
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE8F6] text-xs font-medium"
                  >
                    <option value="pending">pending</option>
                    <option value="published">published</option>
                    <option value="closed">closed</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
