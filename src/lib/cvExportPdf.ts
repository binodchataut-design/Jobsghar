import React from 'react';
import { createRoot } from 'react-dom/client';
import type { CvDocumentData } from '../types/cv';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { buildCvFilename } from './cvPrint';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const PAGE_MARGIN_MM = 12;
const PRINTABLE_WIDTH_MM = A4_WIDTH_MM - PAGE_MARGIN_MM * 2; // 186mm
const PRINTABLE_HEIGHT_MM = A4_HEIGHT_MM - PAGE_MARGIN_MM * 2; // 273mm
const EXPORT_RENDER_WIDTH_PX = 703; // 186mm @ 96dpi

/**
 * Resolves any modern CSS color function (oklch, oklab, color-mix, lab, lch) to
 * standard sRGB/rgba via a 1x1 canvas so html2canvas never throws unsupported-color errors.
 */
function createCssColorNormalizer() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');

  const resolveSingle = (expr: string): string => {
    if (!ctx) return '#1F2A37';
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillStyle = '#123456';
    ctx.fillStyle = expr;
    const out = ctx.fillStyle;
    if (!out || out === '#123456') {
      return expr.includes('oklab') || expr.includes('oklch') ? '#1F2A37' : expr;
    }
    return out;
  };

  return (cssText: string): string => {
    if (!/(oklch|oklab|color-mix)\(/i.test(cssText)) return cssText;

    let result = '';
    let i = 0;
    const lower = cssText.toLowerCase();

    while (i < cssText.length) {
      const idxOklch = lower.indexOf('oklch(', i);
      const idxOklab = lower.indexOf('oklab(', i);
      const idxMix = lower.indexOf('color-mix(', i);

      const candidates = [idxOklch, idxOklab, idxMix].filter((n) => n !== -1);
      if (candidates.length === 0) {
        result += cssText.slice(i);
        break;
      }

      const start = Math.min(...candidates);
      result += cssText.slice(i, start);

      let depth = 0;
      let j = start;
      while (j < cssText.length) {
        if (cssText[j] === '(') depth++;
        else if (cssText[j] === ')') {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
        j++;
      }

      const expr = cssText.slice(start, j);
      result += resolveSingle(expr);
      i = j;
    }

    return result;
  };
}

function sanitizeClonedDocumentColors(clonedDoc: Document, clonedRoot: HTMLElement) {
  const normalize = createCssColorNormalizer();

  // Extract all active rules from main document stylesheets, normalize oklch/oklab/color-mix,
  // and replace clonedDoc stylesheets so html2canvas reads pure sRGB/hex CSS.
  const collectedRules: string[] = [];
  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          collectedRules.push(normalize(rule.cssText));
        }
      } catch {
        // Skip cross-origin font stylesheets cleanly (fonts already rendered from loaded FontFaces)
      }
    }
  } catch {
    // Fallback gracefully
  }

  clonedDoc.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    if (node.tagName === 'LINK') {
      const href = (node as HTMLLinkElement).href || '';
      if (href.startsWith(window.location.origin) || href.startsWith('/')) {
        node.remove();
      }
    } else {
      node.remove();
    }
  });

  if (collectedRules.length > 0) {
    const cleanStyle = clonedDoc.createElement('style');
    cleanStyle.textContent = collectedRules.join('\n');
    clonedDoc.head.appendChild(cleanStyle);
  }

  clonedDoc.documentElement.style.backgroundColor = '#FFFFFF';
  clonedDoc.body.style.backgroundColor = '#FFFFFF';
  clonedDoc.body.style.color = '#1F2A37';
  clonedRoot.style.backgroundColor = '#FFFFFF';
  clonedRoot.style.boxShadow = 'none';
}

interface BreakRange {
  top: number;
  bottom: number;
}

function collectAtomicBreakBlocks(container: HTMLElement): BreakRange[] {
  const containerTop = container.getBoundingClientRect().top;
  const blocks: BreakRange[] = [];

  const pushRect = (top: number, bottom: number) => {
    if (bottom > top + 2) {
      blocks.push({ top: Math.floor(top), bottom: Math.ceil(bottom) });
    }
  };

  // Atomic elements that must not be sliced across page boundaries
  const atomicNodes = container.querySelectorAll(
    'header, footer, tr, li, .break-inside-avoid'
  );
  atomicNodes.forEach((node) => {
    const rect = node.getBoundingClientRect();
    pushRect(rect.top - containerTop, rect.bottom - containerTop);
  });

  // Keep section headings attached to at least 44px of following content
  const headings = container.querySelectorAll('h1, h2, h3');
  headings.forEach((h) => {
    const rect = h.getBoundingClientRect();
    const hTop = rect.top - containerTop;
    const hBottom = rect.bottom - containerTop;
    pushRect(hTop, hBottom + 44);
  });

  // Line-level boxes inside paragraphs so multi-line prose never cuts mid-glyph
  const paragraphs = container.querySelectorAll('p');
  paragraphs.forEach((p) => {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let textNode: Node | null;
    while ((textNode = walker.nextNode())) {
      if (!textNode.textContent || !textNode.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const rects = range.getClientRects();
      for (const r of Array.from(rects)) {
        pushRect(r.top - containerTop, r.bottom - containerTop);
      }
    }
  });

  return blocks;
}

function computePageSlices(container: HTMLElement): Array<[number, number]> {
  const totalHeight = Math.ceil(container.scrollHeight);
  const pageContentPx = Math.floor(
    EXPORT_RENDER_WIDTH_PX * (PRINTABLE_HEIGHT_MM / PRINTABLE_WIDTH_MM)
  );
  const blocks = collectAtomicBreakBlocks(container);

  const slices: Array<[number, number]> = [];
  let cursor = 0;

  while (cursor < totalHeight - 2) {
    const idealEnd = cursor + pageContentPx;
    if (idealEnd >= totalHeight) {
      slices.push([cursor, totalHeight]);
      break;
    }

    let safeEnd = idealEnd;
    for (const blk of blocks) {
      // Only push block to next page if it straddles idealEnd and fits on one page
      if (blk.top < safeEnd && blk.bottom > safeEnd) {
        const blkHeight = blk.bottom - blk.top;
        if (blkHeight <= pageContentPx * 0.85 && blk.top > cursor + 80) {
          safeEnd = Math.min(safeEnd, Math.max(cursor + 80, blk.top - 3));
        }
      }
    }

    if (safeEnd <= cursor + 60) {
      safeEnd = Math.min(totalHeight, idealEnd);
    }

    slices.push([cursor, safeEnd]);
    cursor = safeEnd;
  }

  return slices.length > 0 ? slices : [[0, Math.max(1, totalHeight)]];
}

export async function downloadCvPdf(
  cv: CvDocumentData,
  onProgress?: (stage: string) => void
): Promise<void> {
  if (typeof document === 'undefined') {
    throw new Error('PDF download is only available in the browser.');
  }

  onProgress?.('Loading PDF tools...');
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '0';
  host.style.width = `${EXPORT_RENDER_WIDTH_PX}px`;
  host.style.backgroundColor = '#FFFFFF';
  host.style.color = '#1F2A37';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);

  try {
    onProgress?.('Preparing A4 layout...');
    root.render(React.createElement(CvPreviewSheet, { cv, forExport: true }));

    // Let React commit, load Google Fonts (including Noto Sans Devanagari), and decode images
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    if ('fonts' in document) {
      await document.fonts.ready;
    }

    const imgs = Array.from(host.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((res) => {
              img.onload = () => res();
              img.onerror = () => res();
            })
      )
    );

    const exportSheet = (host.querySelector('#cv-print-sheet') as HTMLElement | null) || host;
    const slices = computePageSlices(exportSheet);

    onProgress?.('Rendering high-resolution CV...');
    const scale = 2;
    const fullCanvas = await html2canvas(exportSheet, {
      scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#FFFFFF',
      width: EXPORT_RENDER_WIDTH_PX,
      windowWidth: EXPORT_RENDER_WIDTH_PX,
      logging: false,
      onclone: (clonedDoc, clonedEl) => {
        sanitizeClonedDocumentColors(clonedDoc, clonedEl);
      },
    });

    onProgress?.(`Building ${slices.length}-page A4 PDF...`);
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    slices.forEach(([startPx, endPx], idx) => {
      const sliceHeightPx = Math.max(1, endPx - startPx);
      const srcY = Math.round(startPx * scale);
      const srcH = Math.min(fullCanvas.height - srcY, Math.round(sliceHeightPx * scale));
      if (srcH <= 0) return;

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = fullCanvas.width;
      sliceCanvas.height = srcH;
      const sliceCtx = sliceCanvas.getContext('2d');
      if (!sliceCtx) return;

      sliceCtx.fillStyle = '#FFFFFF';
      sliceCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      sliceCtx.drawImage(
        fullCanvas,
        0,
        srcY,
        fullCanvas.width,
        srcH,
        0,
        0,
        fullCanvas.width,
        srcH
      );

      const sliceHeightMm = (sliceHeightPx / EXPORT_RENDER_WIDTH_PX) * PRINTABLE_WIDTH_MM;
      if (idx > 0) {
        pdf.addPage('a4', 'portrait');
      }
      const imgData = sliceCanvas.toDataURL('image/png');
      pdf.addImage(
        imgData,
        'PNG',
        PAGE_MARGIN_MM,
        PAGE_MARGIN_MM,
        PRINTABLE_WIDTH_MM,
        sliceHeightMm,
        undefined,
        'FAST'
      );
    });

    const filename = buildCvFilename(cv.personal.fullName, 'pdf');
    pdf.save(filename);
  } finally {
    root.unmount();
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
