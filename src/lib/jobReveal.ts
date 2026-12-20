import type { Job, JobRevealChannel } from '../types/portal';

export interface RevealedJobContact {
  phone: string;
  telHref: string;
  waHref: string;
}

const phoneCache = new Map<string, RevealedJobContact>();
const loggedRevealKeys = new Set<string>();

export function getCachedRevealedJobContact(jobId: string): RevealedJobContact | null {
  return phoneCache.get(jobId) ?? null;
}

/**
 * Triggers a tel: or WhatsApp link via a transient anchor element without window.open/window.alert.
 */
export function openRevealedChannelAction(
  channel: JobRevealChannel,
  contact: RevealedJobContact
): void {
  if (typeof document === 'undefined') return;
  const targetHref = channel === 'whatsapp' ? contact.waHref : contact.telHref;
  if (!targetHref) return;
  try {
    const anchor = document.createElement('a');
    anchor.href = targetHref;
    if (channel === 'whatsapp') {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch {
    // Fallback link remains rendered inline for 1-tap access
  }
}

/**
 * Lazy-loaded logged reveal flow for Kaam jobs:
 * 1. Signs in worker anonymously (via lazy-imported workerProfile auth helper) without overwriting
 *    any existing Google session.
 * 2. Writes immutable jobReveals/{uid}_{jobId}_{channel} audit doc if not yet logged.
 * 3. Reads private phone from jobContacts/{jobId} and builds tel: / WhatsApp URLs.
 */
export async function revealKaamJobContact(
  job: Pick<Job, 'id' | 'slug' | 'category' | 'contactCall' | 'contactWhatsapp' | 'callFromMin' | 'callToMin'>,
  channel: JobRevealChannel
): Promise<RevealedJobContact> {
  const jobId = (job.id || '').trim();
  if (!jobId || !/^[a-zA-Z0-9_\-]{3,160}$/.test(jobId)) {
    throw new Error('Invalid job identifier.');
  }
  if (job.category !== 'Skilled & Field') {
    throw new Error('Reveal is only used for Kaam jobs.');
  }
  if (channel === 'call' && job.contactCall === false) {
    throw new Error('Employer is not taking calls right now.');
  }
  if (channel === 'call') {
    const { isCallWindowOpenNow } = await import('./callHours');
    if (!isCallWindowOpenNow(job)) {
      throw new Error('CALL_OUTSIDE_HOURS');
    }
  }
  if (channel === 'whatsapp' && job.contactWhatsapp === false) {
    throw new Error('WhatsApp contact is currently turned off.');
  }

  const cachedPhone = phoneCache.get(jobId);
  const channelKey = `${jobId}_${channel}`;
  if (cachedPhone && loggedRevealKeys.has(channelKey)) {
    return cachedPhone;
  }

  const [
    { ensureWorkerAuthSession },
    { db, OperationType, handleFirestoreError },
    { doc, getDoc, setDoc, serverTimestamp },
    { buildTelHref, buildWhatsAppChatHref, sanitizeContactPhone },
    { recordContactTap },
  ] = await Promise.all([
    import('./workerProfile'),
    import('./firebase'),
    import('firebase/firestore'),
    import('./phone'),
    import('./contactTaps'),
  ]);

  const user = await ensureWorkerAuthSession();
  const workerUid = user.uid;
  const revealId = `${workerUid}_${jobId}_${channel}`;
  const revealPath = `jobReveals/${revealId}`;
  const revealRef = doc(db, 'jobReveals', revealId);

  if (!loggedRevealKeys.has(channelKey)) {
    let alreadyLogged = false;
    try {
      const existingSnap = await getDoc(revealRef);
      alreadyLogged = existingSnap.exists();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, revealPath);
    }

    if (!alreadyLogged) {
      try {
        await setDoc(revealRef, {
          workerUid,
          jobId,
          channel,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        let racedExists = false;
        try {
          const checkAgain = await getDoc(revealRef);
          racedExists = checkAgain.exists();
        } catch {
          racedExists = false;
        }
        if (!racedExists) {
          handleFirestoreError(err, OperationType.CREATE, revealPath);
        }
      }
    }
    loggedRevealKeys.add(channelKey);
  }

  recordContactTap(job, channel);

  if (cachedPhone) {
    return cachedPhone;
  }

  const contactPath = `jobContacts/${jobId}`;
  let rawPhone = '';
  try {
    const contactSnap = await getDoc(doc(db, 'jobContacts', jobId));
    if (contactSnap.exists()) {
      const d = contactSnap.data() as Record<string, unknown>;
      rawPhone = typeof d.phone === 'string' ? d.phone.trim() : '';
    }
  } catch (err) {
    throw handleFirestoreError(err, OperationType.GET, contactPath);
  }

  const safePhone = sanitizeContactPhone(rawPhone) || rawPhone;
  if (!safePhone) {
    throw new Error('Contact phone number is not available for this job.');
  }

  const result: RevealedJobContact = {
    phone: safePhone,
    telHref: buildTelHref(safePhone),
    waHref: buildWhatsAppChatHref(safePhone),
  };
  phoneCache.set(jobId, result);
  return result;
}
