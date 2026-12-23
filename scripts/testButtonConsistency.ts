import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

/**
 * Files outside the BT1 button standardization scope:
 * - Button primitive itself
 * - Intentional choice card in KaamRoleChooser ("the two big choices stay as cards")
 * - BT2 (Jobs, Job Detail, Tenders, Forms, Blog, Safety)
 * - BT3 (CV templates / CV builder, Admin)
 */
const BT2_ALLOWLIST = new Set<string>([
  'src/pages/JobsPage.tsx',
  'src/pages/JobsLandingPage.tsx',
  'src/pages/JobDetailPage.tsx',
  'src/pages/TendersPage.tsx',
  'src/pages/TendersSectorPage.tsx',
  'src/pages/TenderDetailPage.tsx',
  'src/pages/PostJobPage.tsx',
  'src/pages/PostFieldJobPage.tsx',
  'src/pages/BlogListPage.tsx',
  'src/pages/BlogDetailPage.tsx',
  'src/pages/SafetyPage.tsx',
  'src/pages/StaticPages.tsx',
  'src/pages/KaamCategoryPage.tsx',
  'src/pages/KaamDistrictPage.tsx',
  'src/pages/KaamProfilePage.tsx',
  'src/pages/KaamWorkersPage.tsx',
  'src/components/JobCard.tsx',
  'src/components/JobRow.tsx',
  'src/components/HomeJobCard.tsx',
  'src/components/TenderRow.tsx',
  'src/components/jobs/JobsSidebar.tsx',
  'src/components/jobs/BrowseBySectorLinks.tsx',
  'src/components/jobDetail/JobDetailHeader.tsx',
  'src/components/jobDetail/JobRequirementsBlock.tsx',
  'src/components/jobDetail/AboutCompanyCard.tsx',
  'src/components/jobDetail/JobCvCheckerCard.tsx',
  'src/components/jobDetail/JobStickyBars.tsx',
  'src/components/jobDetail/ScamReportModal.tsx',
  'src/components/jobDetail/CvMatchModal.tsx',
  'src/components/blog/BlogArticleActions.tsx',
  'src/components/blog/BlogCoverImage.tsx',
  'src/components/blog/BlogDetailHero.tsx',
  'src/components/blog/BlogSidebar.tsx',
]);

const BT3_ALLOWLIST = new Set<string>([
  'src/pages/ResumeEditorPage.tsx',
  'src/pages/ResumeBuilderPage.tsx',
  'src/pages/ResumePrintPage.tsx',
  'src/components/ModernResumePreviewCard.tsx',
  'src/components/cv/CvLoksewaSections.tsx',
  'src/components/cv/CvMatchingJobsPanel.tsx',
  'src/components/cv/CvFullPreviewModal.tsx',
  'src/components/cv/CvLayouts.tsx',
  'src/components/cv/SmartCvTextarea.tsx',
  'src/components/cv/CvFormEditor.tsx',
  'src/components/cv/CvPreviewSheet.tsx',
  'src/components/cv/CvTemplateGallery.tsx',
  'src/pages/AdminPage.tsx',
  'src/pages/AdminReviewQueuePage.tsx',
  'src/components/AdminReportsTab.tsx',
  'src/components/AdminQuickEdit.tsx',
  'src/components/admin/PagesSettingsPanel.tsx',
  'src/components/admin/ResumeSamplesSubTab.tsx',
  'src/components/admin/ConfirmDialog.tsx',
  'src/components/admin/BlogFormPanel.tsx',
  'src/components/admin/JobFormPanel.tsx',
  'src/components/admin/ResumeAdminPanel.tsx',
  'src/components/admin/PanVerificationPanel.tsx',
  'src/components/admin/DraftPublicPreview.tsx',
  'src/components/admin/ResumeGalleryTextSubTab.tsx',
  'src/components/admin/ResumeSettingsSubTab.tsx',
  'src/components/admin/ResumeTemplatesSubTab.tsx',
  'src/components/admin/KaamAdminQueues.tsx',
  'src/components/admin/TenderFormPanel.tsx',
  'src/components/admin/LinesEditor.tsx',
  'src/components/admin/FormattingTextarea.tsx',
]);

const RAW_ORANGE_ALLOWLIST = new Set<string>([
  'src/components/ui/button.tsx',
  'src/components/kaam/KaamRoleChooser.tsx',
  ...BT2_ALLOWLIST,
  ...BT3_ALLOWLIST,
]);

const MULTI_FINISH_ALLOWLIST = new Set<string>([
  // Dev preview showcases seeker + employer + manager views in a single page
  'src/dev/KaamDemoPage.tsx',
]);

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function getLineNumber(code: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (code.charCodeAt(i) === 10) line++;
  }
  return line;
}

/**
 * Extracts opening JSX tags for <button>, <a>, <Link>, or <Button> so we can inspect
 * className and variant props on a single interactive element without spanning unrelated markup.
 */
function extractOpeningTags(code: string): Array<{ tagName: string; attrs: string; index: number }> {
  const results: Array<{ tagName: string; attrs: string; index: number }> = [];
  const tagStartRe = /<(button|Button|Link|a)(?=[\s/>])/g;
  let match: RegExpExecArray | null;

  while ((match = tagStartRe.exec(code)) !== null) {
    const startIdx = match.index;
    let i = startIdx + match[0].length;
    let braceDepth = 0;
    let quote: '"' | "'" | '`' | null = null;

    while (i < code.length) {
      const ch = code[i];
      if (quote) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === quote) quote = null;
      } else {
        if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch;
        } else if (ch === '{') {
          braceDepth++;
        } else if (ch === '}') {
          if (braceDepth > 0) braceDepth--;
        } else if (ch === '>' && braceDepth === 0) {
          results.push({
            tagName: match[1],
            attrs: code.slice(startIdx, i + 1),
            index: startIdx,
          });
          break;
        }
      }
      i++;
    }
  }
  return results;
}

interface Violation {
  file: string;
  line: number;
  message: string;
}

const violations: Violation[] = [];
const finishCountsByPage: Array<{ file: string; count: number }> = [];

const ORANGE_BG_RE = /(?:btn-accent\b|btn-energy\b|bg-accent\b|bg-orange-\d+|bg-\[#FE8F17|bg-\[linear-gradient\([^\]]*#FE8F17)/i;
const WHITE_TEXT_RE = /(?:text-white\b|text-on-primary\b|text-\[#fff(?:fff)?\])/i;
const FINISH_PROP_RE = /\bvariant\s*=\s*["'](?:finish|accent|energy)["']|\bvariant\s*:\s*["'](?:finish|accent|energy)["']/g;

for (const absPath of walkFiles(SRC_DIR)) {
  const relPath = path.relative(ROOT, absPath).split(path.sep).join('/');
  const code = fs.readFileSync(absPath, 'utf8');
  const tags = extractOpeningTags(code);

  // Rule (a): No raw orange button classes outside allowlist
  if (!RAW_ORANGE_ALLOWLIST.has(relPath)) {
    for (const tag of tags) {
      if (ORANGE_BG_RE.test(tag.attrs)) {
        violations.push({
          file: relPath,
          line: getLineNumber(code, tag.index),
          message: `Raw orange button styling on <${tag.tagName}>; use <Button variant="finish"> or buttonVariants({ variant: 'finish' }).`,
        });
      }
    }
  }

  // Rule (b): Never pair white text with an orange button/background anywhere
  for (const tag of tags) {
    const hasOrange =
      ORANGE_BG_RE.test(tag.attrs) ||
      /\bvariant\s*=\s*["'](?:finish|accent|energy)["']|\bvariant\s*:\s*["'](?:finish|accent|energy)["']/.test(
        tag.attrs
      );
    if (hasOrange && WHITE_TEXT_RE.test(tag.attrs)) {
      violations.push({
        file: relPath,
        line: getLineNumber(code, tag.index),
        message: `White text paired with orange button styling on <${tag.tagName}>; orange CTAs must use navy ink (#00015E).`,
      });
    }
  }

  // Also check button.tsx variant definitions explicitly for white text inside finish/accent/energy
  if (relPath === 'src/components/ui/button.tsx') {
    for (const key of ['finish', 'accent', 'energy']) {
      const keyMatch = new RegExp(`\\b${key}:\\s*['"\`]([^'"\`]+)['"\`]`).exec(code);
      if (keyMatch && WHITE_TEXT_RE.test(keyMatch[1])) {
        violations.push({
          file: relPath,
          line: getLineNumber(code, keyMatch.index),
          message: `buttonVariants.${key} must use navy ink (#00015E), never white text.`,
        });
      }
    }
  }

  // Rule (c): At most ONE finish/accent/energy button per BT1 page, and 0 in Navbar/Footer
  const isBt1Page =
    relPath.startsWith('src/pages/') &&
    !BT2_ALLOWLIST.has(relPath) &&
    !BT3_ALLOWLIST.has(relPath) &&
    !MULTI_FINISH_ALLOWLIST.has(relPath);
  const isChromeZeroFinish =
    relPath === 'src/components/Navbar.tsx' || relPath === 'src/components/Footer.tsx';

  if (isBt1Page || isChromeZeroFinish) {
    const finishMatches = [...code.matchAll(FINISH_PROP_RE)];
    const rawOrangeButtonCount = tags.filter((t) => ORANGE_BG_RE.test(t.attrs)).length;
    const totalFinish = finishMatches.length + (RAW_ORANGE_ALLOWLIST.has(relPath) ? 0 : rawOrangeButtonCount);

    if (isChromeZeroFinish && totalFinish > 0) {
      violations.push({
        file: relPath,
        line: getLineNumber(code, finishMatches[0]?.index ?? 0),
        message: `${relPath} must have 0 finish/orange buttons (found ${totalFinish}).`,
      });
    }

    if (isBt1Page) {
      finishCountsByPage.push({ file: relPath, count: totalFinish });
      if (totalFinish > 1) {
        violations.push({
          file: relPath,
          line: getLineNumber(code, finishMatches[1]?.index ?? 0),
          message: `Found ${totalFinish} finish/orange buttons in ${relPath}; maximum 1 per page body is allowed.`,
        });
      }
    }
  }
}

console.log('=== JobsGhar Button Consistency Report (BT1) ===');
for (const entry of finishCountsByPage) {
  console.log(`  ${entry.file}: ${entry.count} finish button(s)`);
}

if (violations.length > 0) {
  console.error(`\nFound ${violations.length} button consistency violation(s):`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} — ${v.message}`);
  }
  process.exit(1);
}

console.log('\nPASS: All BT1 pages, Navbar, Footer, and Kaam hub components comply with the 6-level button rules.');
