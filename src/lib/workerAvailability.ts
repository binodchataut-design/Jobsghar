import type {
  KaamWorkTypeKey,
  WorkerExperienceKey,
  WorkerProfile,
} from '../types/portal';
import { fromNepaliDigits, getTodayNepalAd } from './bsDate';

export const KAAM_WORK_TYPE_KEYS: KaamWorkTypeKey[] = [
  'driver',
  'helper',
  'electrician',
  'plumber',
  'cook',
  'securityGuard',
  'deliveryRider',
  'mason',
  'carpenter',
  'welder',
  'cleaner',
  'other',
];

export const WORKER_EXPERIENCE_KEYS: WorkerExperienceKey[] = [
  'notNeeded',
  'oneYear',
  'threeYears',
];

/**
 * Availability expires automatically each night in Nepal time:
 * treats availableToday as true only when status is active, profile is not paused,
 * availableToday is true, and availableDate equals today (YYYY-MM-DD in Asia/Kathmandu).
 */
export function isWorkerAvailableToday(
  worker: Pick<WorkerProfile, 'status' | 'paused' | 'availableToday' | 'availableDate'>,
  todayAd: string = getTodayNepalAd()
): boolean {
  return (
    worker.status === 'active' &&
    worker.paused !== true &&
    worker.availableToday === true &&
    worker.availableDate === todayAd
  );
}

/**
 * Validates and normalizes Nepal mobile numbers starting with 97 or 98 (10 digits, optional +977)
 * into a compact string satisfying ^[0-9+\-\s]{7,20}$.
 */
export function normalizeNepalMobileForWorker(raw: string): {
  valid: boolean;
  formatted: string;
} {
  const ascii = fromNepaliDigits(raw.trim());
  const compact = ascii.replace(/[\s\-()]/g, '');
  const match = /^(?:\+?977)?(9[78]\d{8})$/.exec(compact);
  if (!match) {
    return { valid: false, formatted: '' };
  }
  const tenDigits = match[1];
  const formatted =
    compact.startsWith('+977') || compact.startsWith('977')
      ? `+977 ${tenDigits}`
      : tenDigits;
  return { valid: true, formatted };
}

/**
 * Editing an active worker profile resets status back to 'pending' ONLY if
 * workTypes, district, or skills note changed.
 */
export function didWorkerReviewFieldsChange(
  prev: Pick<WorkerProfile, 'workTypes' | 'district' | 'note'>,
  next: Pick<WorkerProfile, 'workTypes' | 'district' | 'note'>
): boolean {
  if (prev.district.trim() !== next.district.trim()) return true;
  if (prev.note.trim() !== next.note.trim()) return true;
  const prevTypes = [...prev.workTypes].sort();
  const nextTypes = [...next.workTypes].sort();
  if (prevTypes.length !== nextTypes.length) return true;
  for (let i = 0; i < prevTypes.length; i += 1) {
    if (prevTypes[i] !== nextTypes[i]) return true;
  }
  return false;
}
