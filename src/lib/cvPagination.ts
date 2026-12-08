import type { CvDocumentData } from '../types/cv';
import { hasExcessiveAllCaps } from './cvTextCleanup';
import { toLocalizedDigits } from './i18n';

export const A4_WIDTH_MM = 210;
export const A4_HEIGHT_MM = 297;
export const PAGE_MARGIN_MM = 12;
export const PRINTABLE_WIDTH_MM = A4_WIDTH_MM - PAGE_MARGIN_MM * 2; // 186mm
export const PRINTABLE_HEIGHT_MM = A4_HEIGHT_MM - PAGE_MARGIN_MM * 2; // 273mm

// 96 DPI pixel equivalents
export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1123;
export const A4_MARGIN_PX = 45; // ~12mm
export const EXPORT_RENDER_WIDTH_PX = 703; // 186mm @ 96dpi
export const PAGE_CONTENT_HEIGHT_PX = Math.floor(
  EXPORT_RENDER_WIDTH_PX * (PRINTABLE_HEIGHT_MM / PRINTABLE_WIDTH_MM)
); // ~1032px
export const PAGE_SAFETY_GAP_PX = 18; // bottom breathing room so glyphs/descenders never graze edge

export interface BreakRange {
  top: number;
  bottom: number;
}

/**
 * Collects atomic blocks and individual line boxes inside `container` so page
 * breaks only happen cleanly between blocks/lines (never slicing through text).
 */
export function collectAtomicBreakBlocks(container: HTMLElement): BreakRange[] {
  const containerTop = container.getBoundingClientRect().top;
  const blocks: BreakRange[] = [];

  const pushRect = (top: number, bottom: number) => {
    if (bottom > top + 2) {
      blocks.push({ top: Math.floor(top), bottom: Math.ceil(bottom) });
    }
  };

  // Atomic containers that should stay intact across page breaks
  const atomicNodes = container.querySelectorAll(
    'header, footer, tr, li, .break-inside-avoid'
  );
  atomicNodes.forEach((node) => {
    const rect = node.getBoundingClientRect();
    pushRect(rect.top - containerTop, rect.bottom - containerTop);
  });

  // Keep section headings attached to at least 48px of content below them
  const headings = container.querySelectorAll('h1, h2, h3');
  headings.forEach((h) => {
    const rect = h.getBoundingClientRect();
    const hTop = rect.top - containerTop;
    const hBottom = rect.bottom - containerTop;
    pushRect(hTop, hBottom + 48);
  });

  // Line-level boxes inside paragraphs and table cells so no line ever slices mid-glyph
  const textBlocks = container.querySelectorAll('p, td, th, li, span');
  textBlocks.forEach((el) => {
    // Only inspect leaf-ish elements or elements with direct text nodes
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let textNode: Node | null;
    while ((textNode = walker.nextNode())) {
      if (!textNode.textContent || !textNode.textContent.trim()) continue;
      // Only walk direct text nodes of this element to avoid redundant duplicate ranges
      if (textNode.parentElement !== el) continue;
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const rects = range.getClientRects();
      for (const r of Array.from(rects)) {
        // Add 2px descender safety padding bottom/top around every line box
        pushRect(r.top - containerTop - 1, r.bottom - containerTop + 2);
      }
    }
  });

  return blocks;
}

/**
 * Computes exact `[startPx, endPx]` vertical slices for `container` rendered at `703px` width.
 * Guarantees cuts never slice through lines/rows/headings and leaves a safety margin at bottom.
 */
export function computePageSlices(container: HTMLElement): Array<[number, number]> {
  const totalHeight = Math.ceil(container.scrollHeight);
  const maxPagePx = PAGE_CONTENT_HEIGHT_PX - PAGE_SAFETY_GAP_PX;
  const blocks = collectAtomicBreakBlocks(container);

  const slices: Array<[number, number]> = [];
  let cursor = 0;

  while (cursor < totalHeight - 2) {
    const idealEnd = cursor + maxPagePx;
    if (idealEnd >= totalHeight) {
      slices.push([cursor, totalHeight]);
      break;
    }

    let safeEnd = idealEnd;
    const minPageFill = Math.round(maxPagePx * 0.35);
    // Iterate to converge cleanly in case moving safeEnd up hits an earlier straddling line/block
    for (let pass = 0; pass < 6; pass++) {
      let adjusted = false;
      for (const blk of blocks) {
        if (blk.top < safeEnd && blk.bottom > safeEnd) {
          const blkHeight = blk.bottom - blk.top;
          const isSmallLine = blkHeight <= 80;
          const canMoveAbove = isSmallLine
            ? blk.top > cursor + 48
            : blkHeight <= maxPagePx * 0.55 && blk.top > cursor + minPageFill;
          if (canMoveAbove) {
            const candidate = Math.max(cursor + 48, blk.top - 4);
            if (candidate < safeEnd) {
              safeEnd = candidate;
              adjusted = true;
            }
          }
        }
      }
      if (!adjusted) break;
    }

    if (safeEnd <= cursor + minPageFill) {
      safeEnd = Math.min(totalHeight, idealEnd);
    }

    slices.push([cursor, safeEnd]);
    cursor = safeEnd;
  }

  return slices.length > 0 ? slices : [[0, Math.max(1, totalHeight)]];
}

export interface CvCheckWarning {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  tip: string;
}

/**
 * Inspects CV data and (optionally) the rendered A4 DOM container for quality issues:
 * missing name/phone, long summary, empty sections, long prose paragraphs, small fonts,
 * or horizontal/vertical cutoff risks.
 */
export function runCvQualityChecks(
  cv: CvDocumentData,
  measuredSheet?: HTMLElement | null,
  lang: 'en' | 'ne' = 'en'
): CvCheckWarning[] {
  const ne = lang === 'ne';
  const issues: CvCheckWarning[] = [];
  const p = cv.personal;
  const gov = cv.government;
  const isLoksewa = cv.template === 'loksewa';

  // 1. Missing name or phone
  const hasName = Boolean(
    p.fullName.trim() || (isLoksewa && gov.fullNameNepali.trim())
  );
  if (!hasName) {
    issues.push({
      id: 'missing-name',
      severity: 'error',
      title: ne ? 'पूरा नाम खाली छ' : 'Full name is missing',
      tip: isLoksewa
        ? ne
          ? 'व्यक्तिगत तथा नागरिकता विवरण अन्तर्गत अंग्रेजी र नेपाली (देवनागरी) मा पूरा नाम लेख्नुहोस्।'
          : 'Add your full name in English and Nepali (Devanagari) under Personal & Citizenship Details.'
        : ne
          ? 'व्यक्तिगत विवरणमा आफ्नो पूरा नाम लेख्नुहोस् ताकि रोजगारदाताले सीभी कसको हो तुरुन्तै चिनून्।'
          : 'Add your full name under Personal Details so employers immediately know whose CV this is.',
    });
  }

  if (!p.phone.trim()) {
    issues.push({
      id: 'missing-phone',
      severity: 'error',
      title: ne ? 'फोन नम्बर खाली छ' : 'Phone number is missing',
      tip: ne
        ? 'सक्रिय नेपाली मोबाइल नम्बर (जस्तै +977 98...) राख्नुहोस् ताकि रोजगारदाताले सम्पर्क गर्न सकून्।'
        : 'Add an active Nepal mobile number (e.g., +977 98...) so HR teams can reach you.',
    });
  }

  if (!p.email.trim()) {
    issues.push({
      id: 'missing-email',
      severity: 'warning',
      title: ne ? 'इमेल ठेगाना खाली छ' : 'Email address is empty',
      tip: ne
        ? 'नेपालका धेरै रोजगारदाताले अन्तर्वार्ताको सूचना इमेलबाट पठाउँछन्। सफा इमेल ठेगाना थप्नुहोस्।'
        : 'Most Nepal employers send interview invitations by email. Add a clean email address.',
    });
  }

  // 2. Empty sections
  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  const validEdu = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);

  if (validExp.length === 0 && validEdu.length === 0) {
    issues.push({
      id: 'empty-core-sections',
      severity: 'warning',
      title: ne
        ? 'कार्य अनुभव र शिक्षा दुवै खाली छन्'
        : 'Work Experience and Education are both empty',
      tip: ne
        ? 'आफ्नो पछिल्लो शिक्षा (SEE, +2, स्नातक, स्नातकोत्तर) वा कार्य अनुभव/इन्टर्नशिप थप्नुहोस्।'
        : 'Add your latest education (SEE, +2, Bachelor, Master) or work experience/internship so your CV is complete.',
    });
  } else {
    if (validEdu.length === 0) {
      issues.push({
        id: 'empty-education',
        severity: 'warning',
        title: ne ? 'शैक्षिक विवरण खाली छ' : 'Education section is empty',
        tip: ne
          ? 'कम्तीमा आफ्नो उच्चतम शैक्षिक योग्यता र बोर्ड/विश्वविद्यालय उल्लेख गर्नुहोस्।'
          : 'Include at least your highest completed or ongoing qualification and board/university.',
      });
    }
    if (!isLoksewa && validSkills.length === 0) {
      issues.push({
        id: 'empty-skills',
        severity: 'info',
        title: ne ? 'सीप खण्डमा कुनै बुँदा छैन' : 'Skills section has no items',
        tip: ne
          ? 'पदसँग मिल्ने ५ देखि १० वटा सीप थप्नुहोस् (जस्तै Tally, MS Excel, React, Field Survey)।'
          : 'Add 5 to 10 job-relevant skills (for example Tally, MS Excel, React, Field Survey).',
      });
    }
  }

  // Blank placeholder rows check
  const blankExpRows = cv.experiences.filter(
    (e) => !e.jobTitle.trim() && !e.organization.trim() && !e.description.trim()
  );
  const blankEduRows = cv.education.filter((e) => !e.degree.trim() && !e.institution.trim());
  if (blankExpRows.length > 0 || blankEduRows.length > 0) {
    issues.push({
      id: 'blank-rows',
      severity: 'warning',
      title: ne ? 'अधुरो खाली पंक्ति बाँकी छ' : 'You have an unfinished empty row',
      tip: ne
        ? 'खाली रहेको कार्य अनुभव वा शिक्षा पंक्ति भर्नुहोस् वा हटाउनुहोस्।'
        : 'Fill in or delete blank Work Experience / Education entries so your form stays tidy.',
    });
  }

  // 3. Summary too long (standard templates) or key statement too long (Loksewa)
  if (!isLoksewa) {
    const sumLen = cv.summary.trim().length;
    if (sumLen > 600) {
      issues.push({
        id: 'summary-too-long',
        severity: 'warning',
        title: ne
          ? `व्यावसायिक सारांश अलि लामो छ (${toLocalizedDigits(sumLen, lang)} अक्षर)`
          : `Professional summary is long (${sumLen} characters)`,
        tip: ne
          ? 'सारांशलाई ३०० देखि ६०० अक्षरभित्र (३–४ वाक्य) राख्नुहोस् ताकि रोजगारदाताले छिटो पढ्न सकून्।'
          : 'Keep your summary between 300 and 600 characters (3 to 4 crisp sentences) so recruiters can scan it quickly.',
      });
    }
    if (hasExcessiveAllCaps(cv.summary)) {
      issues.push({
        id: 'summary-allcaps',
        severity: 'warning',
        title: ne ? 'सारांशमा धेरैजसो ठूलो अक्षर (ALL CAPS) प्रयोग भएको छ' : 'Summary uses mostly ALL CAPS letters',
        tip: ne
          ? 'पढ्न सहज बनाउन सामान्य वाक्य शैली प्रयोग गर्नुहोस्।'
          : 'Use normal sentence case instead of ALL CAPS so your CV looks natural and easy to read.',
      });
    }
  } else {
    const keyLen = gov.keyExperienceStatement.trim().length;
    if (keyLen > 2200) {
      issues.push({
        id: 'loksewa-statement-long',
        severity: 'warning',
        title: ne ? 'मुख्य अनुभव विवरण १ पृष्ठभन्दा लामो हुन सक्छ' : 'Key experience statement may exceed 1 page',
        tip: ne
          ? 'कागजात सजिलै हेर्न मिल्ने बनाउन मुख्य अनुभव तथा योग्यता विवरण संक्षिप्त राख्नुहोस्।'
          : 'Keep your Key Experience & Qualifications statement concise so the document remains easy to review.',
      });
    }
    if (!gov.citizenshipNumber.trim() || !gov.fatherName.trim() || !gov.motherName.trim()) {
      issues.push({
        id: 'loksewa-incomplete-ids',
        severity: 'info',
        title: ne ? 'सरकारी विवरणका केही फिल्ड खाली छन्' : 'Government details have blank fields',
        tip: ne
          ? 'सूचनामा आवश्यक भए नागरिकता नम्बर, बुबाको नाम, आमाको नाम र बाजेको नाम भर्नुहोस्।'
          : 'Fill in Citizenship Number, Father’s Name, Mother’s Name, and Grandfather’s Name if required by the notice.',
      });
    }
  }

  // 4. Very long prose paragraphs (> 420 chars without breaks/bullets)
  const checkLongParagraphs = (text: string) => {
    if (!text.trim()) return false;
    const chunks = text.split(/\n+/);
    return chunks.some((chunk) => {
      const trimmed = chunk.trim();
      return trimmed.length > 420 && !/^(?:[-•*]|\d+\))\s/.test(trimmed);
    });
  };

  if (!isLoksewa && checkLongParagraphs(cv.summary)) {
    issues.push({
      id: 'long-para-summary',
      severity: 'info',
      title: ne ? 'सारांश एउटै लामो अनुच्छेदमा छ' : 'Summary is one dense block of text',
      tip: ne
        ? 'छिटो पढ्न मिल्ने बनाउन लामो सारांशलाई दुई छोटा अनुच्छेदमा बाँड्नुहोस् वा अनावश्यक शब्द घटाउनुहोस्।'
        : 'Split long summary text into two short paragraphs or trim filler words for faster reading.',
    });
  }

  const hasLongExpPara = validExp.some((e) => checkLongParagraphs(e.description));
  if (hasLongExpPara) {
    issues.push({
      id: 'long-para-exp',
      severity: 'warning',
      title: ne
        ? 'कार्य अनुभवको विवरणमा धेरै लामो अनुच्छेद छ'
        : 'A work experience description has a very long paragraph',
      tip: ne
        ? '४०० अक्षरभन्दा लामा अनुच्छेदलाई "- " बाट सुरु हुने ३ देखि ५ बुँदामा बाँड्नुहोस्।'
        : 'Break paragraphs over 400 characters into 3 to 5 bullet points starting with "- " so key duties stand out.',
    });
  }

  // 5 & 6. Live DOM checks (small fonts, overflow / cut-off risk)
  if (measuredSheet && typeof window !== 'undefined') {
    const sheetRect = measuredSheet.getBoundingClientRect();
    let smallestFontPx = Infinity;
    let clippedElementFound = false;
    let oversizedBlockFound = false;

    if (measuredSheet.scrollWidth > measuredSheet.clientWidth + 2) {
      clippedElementFound = true;
    }

    const nodes = measuredSheet.querySelectorAll('p, li, td, th, span, h1, h2, h3, div');
    for (const el of Array.from(nodes)) {
      const htmlEl = el as HTMLElement;
      const hasDirectText = Array.from(htmlEl.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && Boolean(n.textContent?.trim())
      );
      const style = window.getComputedStyle(htmlEl);

      if (hasDirectText) {
        const px = parseFloat(style.fontSize);
        if (!Number.isNaN(px) && px < smallestFontPx) {
          smallestFontPx = px;
        }
      }

      if (
        htmlEl.tagName !== 'IMG' &&
        (style.overflowY === 'hidden' || style.overflowX === 'hidden') &&
        (htmlEl.scrollWidth > htmlEl.clientWidth + 2 || htmlEl.scrollHeight > htmlEl.clientHeight + 2)
      ) {
        clippedElementFound = true;
      }

      if (
        (htmlEl.matches('.break-inside-avoid, tr, section')) &&
        !htmlEl.matches('section:has(table)')
      ) {
        const rect = htmlEl.getBoundingClientRect();
        if (rect.height > PAGE_CONTENT_HEIGHT_PX - PAGE_SAFETY_GAP_PX - 20 && rect.width > 100 && sheetRect.width > 100) {
          oversizedBlockFound = true;
        }
      }
    }

    if (smallestFontPx < 13.0) {
      issues.push({
        id: 'font-too-small',
        severity: 'warning',
        title: ne
          ? `केही अक्षर १० pt भन्दा सानो छन् (${toLocalizedDigits(smallestFontPx.toFixed(1), lang)} px)`
          : `Some text is smaller than 10 pt (${smallestFontPx.toFixed(1)} px)`,
        tip: ne
          ? 'अक्षर आकार "सामान्य" छान्नुहोस् वा स्पष्ट पढाइका लागि "प्रिन्ट / PDF सेभ (सबैभन्दा स्पष्ट)" प्रयोग गर्नुहोस्।'
          : 'Switch Font size to "Normal" or use "Print / Save as PDF (sharpest)" for maximum readability.',
      });
    }

    if (clippedElementFound) {
      issues.push({
        id: 'cutoff-detected',
        severity: 'error',
        title: ne
          ? 'लामो शब्द वा तालिकाको स्तम्भ काटिन सक्छ'
          : 'Long word or table column may clip horizontally',
        tip: ne
          ? 'धेरै लामो लिङ्क वा शब्द छोट्याउनुहोस्, वा तालिका चौडा भए क्लासिक / मोडर्न ब्लू टेम्प्लेट प्रयोग गर्नुहोस्।'
          : 'Shorten very long unspaced URLs/words or switch to Classic / Modern Blue template if a table is too wide.',
      });
    }

    if (oversizedBlockFound) {
      issues.push({
        id: 'tall-block',
        severity: 'info',
        title: ne
          ? 'एउटा विवरण पूरै A4 पृष्ठभन्दा लामो छ'
          : 'One entry is taller than a full A4 page',
        tip: ne
          ? 'पृष्ठ विभाजन मिलाउन धेरै लामो कार्य विवरणलाई छोटा बुँदाहरूमा बाँड्नुहोस्।'
          : 'Break a very long single role description into smaller bullet lines so pages paginate evenly.',
      });
    }
  }

  return issues;
}
