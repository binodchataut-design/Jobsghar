/**
 * UTF-8 safe base64 helpers for browser and SSR environments.
 * Handles Nepali Devanagari, punctuation (en-dash, em-dash), and emojis without
 * throwing InvalidCharacterError ("string contains characters outside of the Latin1 range").
 */
export function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode(...slice);
    }
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export function base64ToUint8Array(b64: string): Uint8Array {
  if (typeof atob === 'function') {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

export function fromBase64Utf8(b64: string): string {
  return new TextDecoder().decode(base64ToUint8Array(b64));
}
