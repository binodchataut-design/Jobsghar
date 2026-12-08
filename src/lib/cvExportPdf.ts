import React from 'react';
import { createRoot } from 'react-dom/client';
import type { CvDocumentData } from '../types/cv';
import { CvPreviewSheet } from '../components/cv/CvPreviewSheet';
import { buildCvFilename } from './cvPrint';
import {
  EXPORT_RENDER_WIDTH_PX,
  PAGE_MARGIN_MM,
  PRINTABLE_WIDTH_MM,
  computePageSlices,
} from './cvPagination';
import { ensureCvFontLoaded, resolveCvFontSizePt } from './cvFonts';

/**
 * Resolves any modern CSS color function (oklch, oklab, color-mix) to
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

function sanitizeClonedDocumentColorsAndTypography(
  clonedDoc: Document,
  clonedRoot: HTMLElement,
  minAllowedPx: number
) {
  const normalize = createCssColorNormalizer();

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
        // Cross-origin Google Font stylesheets are already loaded via FontFaceSet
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

  const enforcedSafetyCss = `
    #cv-print-sheet, #cv-print-sheet * {
      overflow: visible !important;
    }
    #cv-print-sheet p, #cv-print-sheet li, #cv-print-sheet td, #cv-print-sheet th {
      line-height: 1.55 !important;
    }
    #cv-print-sheet h1, #cv-print-sheet h2, #cv-print-sheet h3 {
      line-height: 1.4 !important;
    }
    #cv-print-sheet th, #cv-print-sheet td {
      padding-top: 4px !important;
      padding-bottom: 4px !important;
    }
  `;

  const cleanStyle = clonedDoc.createElement('style');
  cleanStyle.textContent = `${collectedRules.join('\n')}\n${enforcedSafetyCss}`;
  clonedDoc.head.appendChild(cleanStyle);

  clonedDoc.documentElement.style.backgroundColor = '#FFFFFF';
  clonedDoc.body.style.backgroundColor = '#FFFFFF';
  clonedDoc.body.style.color = '#1F2A37';
  clonedRoot.style.backgroundColor = '#FFFFFF';
  clonedRoot.style.boxShadow = 'none';

  // Enforce readable minimum font floor (respecting 9pt choice), resolved font families, and bottom breathing padding
  const clonedSheet = clonedDoc.getElementById('cv-print-sheet') || clonedRoot;
  const win = clonedDoc.defaultView;
  if (win) {
    const rootStyle = win.getComputedStyle(clonedSheet);
    const customHeadingFont = clonedSheet.style.getPropertyValue('--cv-font-heading').trim();
    const customBodyFont = clonedSheet.style.getPropertyValue('--cv-font-body').trim();
    if (customBodyFont) {
      clonedSheet.style.fontFamily = customBodyFont;
    }
    const rootPx = parseFloat(rootStyle.fontSize);
    if (!Number.isNaN(rootPx) && rootPx > 0) {
      clonedSheet.style.fontSize = `${rootPx.toFixed(2)}px`;
    }

    clonedSheet.querySelectorAll('*').forEach((node) => {
      const el = node as HTMLElement;
      const style = win.getComputedStyle(el);
      const px = parseFloat(style.fontSize);
      if (!Number.isNaN(px) && px > 0 && px < minAllowedPx) {
        el.style.fontSize = `${minAllowedPx.toFixed(2)}px`;
      }
      if (
        customHeadingFont &&
        !el.classList.contains('cv-nepali-run') &&
        (el.tagName === 'H1' ||
          el.tagName === 'H2' ||
          el.tagName === 'H3' ||
          el.classList.contains('font-heading') ||
          el.classList.contains('font-serif') ||
          el.classList.contains('font-sans'))
      ) {
        el.style.fontFamily = customHeadingFont;
      }
      if (
        (style.display === 'flex' ||
          style.display === 'inline-flex' ||
          style.display === 'inline-block') &&
        el.textContent?.trim()
      ) {
        const pb = parseFloat(style.paddingBottom);
        if (!Number.isNaN(pb) && pb < 2) {
          el.style.paddingBottom = '2px';
        }
      }
    });
  }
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

  // Wait for Noto Sans Devanagari, Poppins & any selected CV web font before mounting
  await ensureCvFontLoaded(cv.fontFamily);

  const basePt = resolveCvFontSizePt(cv);
  const minAllowedPx = Math.min(13.33, Math.max(9.5, basePt * 1.3333 * 0.85));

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

    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );
    await ensureCvFontLoaded(cv.fontFamily);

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

    onProgress?.('Rendering high-resolution CV (3x)...');
    const scale = 3;
    const fullCanvas = await html2canvas(exportSheet, {
      scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#FFFFFF',
      width: EXPORT_RENDER_WIDTH_PX,
      windowWidth: EXPORT_RENDER_WIDTH_PX,
      logging: false,
      onclone: (clonedDoc, clonedEl) => {
        sanitizeClonedDocumentColorsAndTypography(clonedDoc, clonedEl, minAllowedPx);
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
      const imgData = sliceCanvas.toDataURL('image/jpeg', 0.92);
      pdf.addImage(
        imgData,
        'JPEG',
        PAGE_MARGIN_MM,
        PAGE_MARGIN_MM,
        PRINTABLE_WIDTH_MM,
        sliceHeightMm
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
