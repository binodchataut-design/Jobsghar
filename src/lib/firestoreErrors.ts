export function describeFirestoreFailure(
  error: unknown,
  context: 'public' | 'admin' = 'public'
): {
  reason: string;
  technicalLine: string;
} {
  let code = '';
  let message = '';

  if (error && typeof error === 'object') {
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      code = String((error as { code: string }).code);
    }
    if (
      'originalMessage' in error &&
      typeof (error as { originalMessage?: unknown }).originalMessage === 'string'
    ) {
      message = String((error as { originalMessage: string }).originalMessage);
    }
  }

  const rawText = error instanceof Error ? error.message : String(error || '');
  if (!message) {
    try {
      const parsed = JSON.parse(rawText) as { error?: string; errorCode?: string };
      if (parsed && typeof parsed === 'object') {
        if (!code && typeof parsed.errorCode === 'string') code = parsed.errorCode;
        if (typeof parsed.error === 'string') message = parsed.error;
      }
    } catch {
      message = rawText;
    }
  }

  const lowerCode = code.toLowerCase();
  const lowerMsg = (message || rawText).toLowerCase();

  let reason =
    context === 'admin'
      ? 'Could not load records from Firestore. Please click Refresh to try again.'
      : 'Could not save to Firestore. Please try again.';
  if (
    lowerCode.includes('permission-denied') ||
    lowerMsg.includes('missing or insufficient permissions') ||
    lowerMsg.includes('permission_denied')
  ) {
    reason =
      context === 'admin'
        ? 'Permission denied by security rules. Please make sure you are signed in with the verified administrator Google account.'
        : 'Permission denied by security rules. Please make sure all required fields, deadline (tomorrow to 90 days), district, and links are valid.';
  } else if (
    lowerCode.includes('unavailable') ||
    lowerCode.includes('network') ||
    lowerMsg.includes('network') ||
    lowerMsg.includes('offline') ||
    lowerMsg.includes('failed to fetch')
  ) {
    reason = 'Network error — could not reach the server. Please check your internet connection.';
  } else if (
    lowerMsg.includes('logo') ||
    lowerMsg.includes('1048576') ||
    lowerMsg.includes('entity too large') ||
    lowerMsg.includes('too large')
  ) {
    reason = 'Logo or submission data is too large. Please upload a smaller image or shorten text.';
  } else if (lowerCode.includes('resource-exhausted') || lowerMsg.includes('quota')) {
    reason = 'Database quota exceeded. Please try again later.';
  } else if (lowerCode.includes('invalid-argument') || lowerMsg.includes('invalid-argument')) {
    reason = 'Invalid field values rejected by the database. Please review your entries.';
  } else if (lowerCode.includes('deadline-exceeded') || lowerCode.includes('aborted')) {
    reason = 'Request timed out. Please try again.';
  } else if (lowerCode.includes('unauthenticated')) {
    reason = 'Authentication required. Please sign in and try again.';
  }

  const shortCode = code || 'firestore-error';
  const shortDetail = (message || rawText).replace(/\s+/g, ' ').trim().slice(0, 140);
  return {
    reason,
    technicalLine: shortDetail ? `${shortCode}: ${shortDetail}` : shortCode,
  };
}
