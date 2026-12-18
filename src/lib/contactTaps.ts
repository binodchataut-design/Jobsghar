import type { Job } from '../types/portal';

export type ContactTapChannel = 'call' | 'whatsapp' | 'viber';

const ANON_UID_KEY = 'jobsghar_tap_uid_v1';

function generateRandomId(len = 24): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let out = '';
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(len);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < len; i += 1) {
        out += chars[bytes[i] % chars.length];
      }
      return out;
    }
  } catch {
    // Fallback below
  }
  for (let i = 0; i < len; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getOrCreateAnonTapId(): string {
  if (typeof window === 'undefined') {
    return `ssr_${generateRandomId(14)}`;
  }
  try {
    const existing = window.localStorage.getItem(ANON_UID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `u_${generateRandomId(18)}`;
    window.localStorage.setItem(ANON_UID_KEY, created);
    return created;
  } catch {
    return `tmp_${generateRandomId(16)}`;
  }
}

/**
 * Fire-and-forget contact tap logging for Skilled & Field (Kaam) jobs.
 * Uses dynamic imports so visitors never download Firestore write machinery upfront,
 * and never delays native tel: / wa.me / viber:// navigation.
 */
export function recordContactTap(
  job: Pick<Job, 'id' | 'slug' | 'category'>,
  channel: ContactTapChannel
): void {
  if (typeof window === 'undefined') return;
  if (job.category !== 'Skilled & Field') return;

  const jobId = (job.id || '').trim();
  const jobSlug = (job.slug || '').trim().toLowerCase();
  if (!/^[a-zA-Z0-9_\-]{3,160}$/.test(jobId)) return;
  if (!/^[a-z0-9\-]{3,160}$/.test(jobSlug)) return;

  const anonId = getOrCreateAnonTapId();
  const tapId = `tap_${generateRandomId(22)}`;

  void (async () => {
    try {
      const [{ db }, { doc, setDoc, serverTimestamp }] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore'),
      ]);
      await setDoc(doc(db, 'contactTaps', tapId), {
        jobId,
        jobSlug,
        channel,
        anonId,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Never surface telemetry write errors or interrupt navigation
    }
  })();
}

/**
 * Admin-only helper: fetch aggregate contact tap counts per field job ID
 * via Firestore getCountFromServer() so no visitor sees tap stats.
 */
export async function fetchFieldJobTapCountsAdmin(
  jobIds: string[]
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(
    new Set(jobIds.map((id) => id.trim()).filter((id) => /^[a-zA-Z0-9_\-]{3,160}$/.test(id)))
  );
  if (uniqueIds.length === 0) return {};

  const [{ db }, { collection, query, where, getCountFromServer }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const counts: Record<string, number> = {};
  const batchSize = 8;
  for (let i = 0; i < uniqueIds.length; i += batchSize) {
    const batch = uniqueIds.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map(async (jobId) => {
        const snap = await getCountFromServer(
          query(collection(db, 'contactTaps'), where('jobId', '==', jobId))
        );
        return { jobId, count: snap.data().count };
      })
    );
    for (const res of results) {
      if (res.status === 'fulfilled') {
        counts[res.value.jobId] = res.value.count;
      }
    }
  }
  return counts;
}

/**
 * Admin-only helper: fetch aggregate jobReveals counts per Kaam job ID
 * via Firestore getCountFromServer().
 */
export async function fetchFieldJobRevealCountsAdmin(
  jobIds: string[]
): Promise<Record<string, number>> {
  const uniqueIds = Array.from(
    new Set(jobIds.map((id) => id.trim()).filter((id) => /^[a-zA-Z0-9_\-]{3,160}$/.test(id)))
  );
  if (uniqueIds.length === 0) return {};

  const [{ db }, { collection, query, where, getCountFromServer }] = await Promise.all([
    import('./firebase'),
    import('firebase/firestore'),
  ]);

  const counts: Record<string, number> = {};
  const batchSize = 8;
  for (let i = 0; i < uniqueIds.length; i += batchSize) {
    const batch = uniqueIds.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map(async (jobId) => {
        const snap = await getCountFromServer(
          query(collection(db, 'jobReveals'), where('jobId', '==', jobId))
        );
        return { jobId, count: snap.data().count };
      })
    );
    for (const res of results) {
      if (res.status === 'fulfilled') {
        counts[res.value.jobId] = res.value.count;
      }
    }
  }
  return counts;
}
