/**
 * Helpers for employer direct contact phone numbers (one-tap Call, WhatsApp, Viber).
 * Never exposes phone numbers in listing cards, JSON-LD, or sitemaps.
 */

const PHONE_CHAR_RE = /^[0-9+\-\s]{7,20}$/;

export function sanitizeContactPhone(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed || !PHONE_CHAR_RE.test(trimmed)) return undefined;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return undefined;
  return trimmed;
}

export function isLikelyNepalMobile(raw?: string): boolean {
  const cleaned = (raw || '').replace(/[\s-]/g, '');
  if (!cleaned) return false;
  let digits = cleaned;
  if (digits.startsWith('+977')) {
    digits = digits.slice(4);
  } else if (digits.startsWith('977')) {
    digits = digits.slice(3);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return /^(96|97|98)\d{8}$/.test(digits);
}

export function normalizeNepalDigitsForChat(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('977')) return digits;
  if (digits.startsWith('0') && digits.length === 11 && /^0(96|97|98)/.test(digits)) {
    return `977${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^(96|97|98)/.test(digits)) {
    return `977${digits}`;
  }
  return digits;
}

export function buildTelHref(raw?: string): string {
  const clean = (raw || '').replace(/[^0-9+]/g, '');
  return clean ? `tel:${clean}` : '';
}

export function buildWhatsAppChatHref(raw?: string): string {
  const digits = normalizeNepalDigitsForChat(raw);
  return digits ? `https://wa.me/${digits}` : '';
}

export function buildViberChatHref(raw?: string): string {
  const digits = normalizeNepalDigitsForChat(raw);
  return digits ? `viber://chat?number=%2B${digits}` : '';
}
