export const MAX_CV_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type CvFileReadErrorCode =
  | 'too-large'
  | 'unsupported-type'
  | 'empty-file'
  | 'password-pdf'
  | 'scanned-pdf'
  | 'unreadable';

export type CvFileReadResult =
  | { ok: true; text: string }
  | { ok: false; code: CvFileReadErrorCode };

function detectFileKind(file: File): 'pdf' | 'docx' | 'txt' | null {
  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();

  if (name.endsWith('.pdf') || type === 'application/pdf') return 'pdf';
  if (
    name.endsWith('.docx') ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (name.endsWith('.txt') || type === 'text/plain') return 'txt';
  return null;
}

/**
 * Extracts plain text from a PDF, DOCX, or TXT file strictly inside the browser.
 * Lazily imports pdfjs-dist or mammoth only when needed so the job page bundle stays small.
 */
export async function extractTextFromCvFile(
  file: File,
  maxBytes: number = MAX_CV_FILE_BYTES
): Promise<CvFileReadResult> {
  if (!file || file.size === 0) {
    return { ok: false, code: 'empty-file' };
  }
  if (file.size > maxBytes) {
    return { ok: false, code: 'too-large' };
  }

  const kind = detectFileKind(file);
  if (!kind) {
    return { ok: false, code: 'unsupported-type' };
  }

  if (kind === 'txt') {
    try {
      const raw = await file.text();
      const trimmed = raw.trim();
      if (trimmed.length < 5) {
        return { ok: false, code: 'empty-file' };
      }
      return { ok: true, text: trimmed };
    } catch {
      return { ok: false, code: 'unreadable' };
    }
  }

  if (kind === 'docx') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const mammothMod = await import('mammoth');
      const mammoth = mammothMod.default || mammothMod;
      const input =
        typeof window === 'undefined' && typeof Buffer !== 'undefined'
          ? { buffer: Buffer.from(arrayBuffer) }
          : { arrayBuffer };
      const result = await mammoth.extractRawText(input);
      const trimmed = (result?.value || '').trim();
      if (trimmed.length < 5) {
        return { ok: false, code: 'empty-file' };
      }
      return { ok: true, text: trimmed };
    } catch {
      return { ok: false, code: 'unreadable' };
    }
  }

  // PDF via pdfjs-dist legacy build (broad Android/mobile compatibility) with bundled worker
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
    }

    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(arrayBuffer),
      useSystemFonts: true,
    });
    const doc = await loadingTask.promise;
    const maxPages = Math.min(doc.numPages || 0, 15);
    if (maxPages === 0) {
      return { ok: false, code: 'empty-file' };
    }

    const pageTexts: string[] = [];
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      const parts: string[] = [];
      for (const item of content.items) {
        if ('str' in item && typeof item.str === 'string') {
          parts.push(item.str);
        }
      }
      pageTexts.push(parts.join(' '));
    }

    await loadingTask.destroy();

    const combined = pageTexts.join('\n').replace(/\s+/g, ' ').trim();
    const meaningfulChars = combined.replace(/[^\p{L}\p{N}]/gu, '').length;
    if (meaningfulChars < 20) {
      return { ok: false, code: 'scanned-pdf' };
    }
    return { ok: true, text: pageTexts.join('\n').trim() };
  } catch (err) {
    const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
    const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : '';
    if (name === 'PasswordException' || /password/i.test(msg)) {
      return { ok: false, code: 'password-pdf' };
    }
    return { ok: false, code: 'unreadable' };
  }
}
