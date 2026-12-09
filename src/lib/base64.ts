/**
 * UTF-8 safe base64 encoder for browser and SSR environments.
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
