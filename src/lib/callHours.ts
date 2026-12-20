export const DEFAULT_CALL_FROM_MIN = 480; // 08:00 NPT
export const DEFAULT_CALL_TO_MIN = 1200; // 20:00 NPT
export const NEPAL_UTC_OFFSET_MS = (5 * 60 + 45) * 60 * 1000; // 20,700,000 ms (UTC+05:45)

export const CALL_HOUR_PRESETS = [
  { id: 'recommended', fromMin: 480, toMin: 1200 },
  { id: 'office', fromMin: 540, toMin: 1080 },
] as const;

export function isValidCallMinute(val: unknown): val is number {
  return (
    typeof val === 'number' &&
    Number.isInteger(val) &&
    val >= 0 &&
    val <= 1439 &&
    val % 15 === 0
  );
}

export function isValidCallWindow(fromMin: unknown, toMin: unknown): boolean {
  return isValidCallMinute(fromMin) && isValidCallMinute(toMin) && fromMin < toMin;
}

export function resolveCallWindow(
  job?: { callFromMin?: number; callToMin?: number } | null
): { fromMin: number; toMin: number } {
  if (job && isValidCallWindow(job.callFromMin, job.callToMin)) {
    return {
      fromMin: job.callFromMin as number,
      toMin: job.callToMin as number,
    };
  }
  return {
    fromMin: DEFAULT_CALL_FROM_MIN,
    toMin: DEFAULT_CALL_TO_MIN,
  };
}

/**
 * Returns minutes after midnight in Nepal time (UTC+05:45, no DST) using UTC math only.
 */
export function getNepalMinuteOfDay(nowMs: number = Date.now()): number {
  const npt = new Date(nowMs + NEPAL_UTC_OFFSET_MS);
  return npt.getUTCHours() * 60 + npt.getUTCMinutes();
}

export function isCallWindowOpenNow(
  job?: { callFromMin?: number; callToMin?: number } | null,
  nowMs: number = Date.now()
): boolean {
  const { fromMin, toMin } = resolveCallWindow(job);
  const minute = getNepalMinuteOfDay(nowMs);
  return minute >= fromMin && minute < toMin;
}

export function minutesToTimeString(min: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.trunc(min)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function timeStringToMinutes(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((value || '').trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  const total = hh * 60 + mm;
  return isValidCallMinute(total) ? total : null;
}

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

function toNepaliDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)] ?? d);
}

export function formatNepalMinutesLabel(min: number, lang: 'ne' | 'en' = 'ne'): string {
  const clamped = Math.max(0, Math.min(1439, Math.trunc(min)));
  const h24 = Math.floor(clamped / 60);
  const mm = clamped % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  if (lang === 'en') {
    const suffix = h24 < 12 ? 'AM' : 'PM';
    const mmStr = String(mm).padStart(2, '0');
    return `${h12}:${mmStr} ${suffix}`;
  }

  let period = 'राति';
  if (h24 >= 4 && h24 < 12) period = 'बिहान';
  else if (h24 >= 12 && h24 < 16) period = 'दिउँसो';
  else if (h24 >= 16 && h24 < 19) period = 'साँझ';
  else if (h24 >= 19) period = 'बेलुका';

  const hNe = toNepaliDigits(h12);
  if (mm === 0) return `${period} ${hNe}`;
  return `${period} ${hNe}:${toNepaliDigits(String(mm).padStart(2, '0'))}`;
}

export function formatCallWindowSummary(
  job?: { callFromMin?: number; callToMin?: number } | null,
  lang: 'ne' | 'en' = 'ne'
): string {
  const { fromMin, toMin } = resolveCallWindow(job);
  if (lang === 'en') {
    return `Call hours: ${formatNepalMinutesLabel(fromMin, 'en')} – ${formatNepalMinutesLabel(toMin, 'en')}`;
  }
  return `फोन गर्ने समय: ${formatNepalMinutesLabel(fromMin, 'ne')} – ${formatNepalMinutesLabel(toMin, 'ne')}`;
}

export function formatClosedCallMessage(
  job?: { callFromMin?: number; callToMin?: number } | null,
  lang: 'ne' | 'en' = 'ne'
): string {
  const { fromMin } = resolveCallWindow(job);
  if (lang === 'en') {
    return `Outside call hours. Please call after ${formatNepalMinutesLabel(fromMin, 'en')} or message on WhatsApp.`;
  }
  return `अहिले फोन गर्ने समय होइन। ${formatNepalMinutesLabel(fromMin, 'ne')} बजेपछि फोन गर्नुहोस् वा WhatsApp गर्नुहोस्।`;
}
