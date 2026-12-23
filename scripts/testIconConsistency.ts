import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

/**
 * Files outside the public `<Icon>` migration scope:
 * - Icon primitives & tone registry
 * - Kaam, CV Builder, and Admin modules (tracked separately)
 */
const ALLOWLIST = new Set<string>([
  // Shared icon primitives & tone registry
  'src/components/ui/icon.tsx',
  'src/components/ui/icon-pod.tsx',
  'src/lib/iconTones.ts',

  // Untouched Kaam pages & components (later steps)
  'src/pages/KaamPage.tsx',
  'src/pages/KaamEmployerPage.tsx',
  'src/pages/KaamEmployerJobsPage.tsx',
  'src/pages/KaamProfilePage.tsx',
  'src/pages/KaamWorkersPage.tsx',
  'src/pages/KaamCategoryPage.tsx',
  'src/pages/KaamDistrictPage.tsx',
  'src/components/kaam/KaamJobsListSection.tsx',
  'src/components/kaam/post/PostStepContact.tsx',
  'src/components/kaam/post/PostStepWork.tsx',
  'src/components/kaam/post/postFieldTypes.ts',
  'src/components/kaam/ContactModePicker.tsx',
  'src/components/kaam/EmployerInterestsSection.tsx',
  'src/components/kaam/CallHoursPicker.tsx',
  'src/components/kaam/StatusChip.tsx',
  'src/components/kaam/KaamInterestButton.tsx',
  'src/components/kaam/InterestBottomSheet.tsx',
  'src/components/kaam/ToneIcon.tsx',
  'src/components/kaam/KaamRoleChooser.tsx',
  'src/components/kaam/KaamAccountStrip.tsx',
  'src/components/kaam/KaamPhotoCategoryRow.tsx',
  'src/components/kaam/KaamWorkerAuthSheet.tsx',
  'src/dev/KaamDemoPage.tsx',

  // CV Builder files (CV color & A4 output firewall + later steps)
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

  // Admin panels & pages (later steps)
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

function getLucideValueImports(code: string): string[] {
  const names: string[] = [];
  const importRegex = /import\s*\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(code)) !== null) {
    const specifiers = match[1].split(',');
    for (const rawSpec of specifiers) {
      const spec = rawSpec.trim();
      if (!spec || spec.startsWith('type ')) continue;
      const asParts = spec.split(/\s+as\s+/);
      const localName = (asParts[1] || asParts[0]).trim();
      if (localName) names.push(localName);
    }
  }
  return names;
}

function importsSharedUiIcon(code: string): boolean {
  return /import\s*\{[^}]*\bIcon\b[^}]*\}\s*from\s*['"][^'"]*\/ui\/icon(?:\.tsx?)?['"]/.test(code);
}

interface Violation {
  file: string;
  line: number;
  message: string;
}

const violations: Violation[] = [];
const sizeCounts: Record<string, number> = { xs: 0, sm: 0, md: 0, lg: 0, dynamic: 0 };
let publicIconTagCount = 0;
let tonedPublicIconCount = 0;
let untonedPublicIconCount = 0;

function getLineNumber(code: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (code.charCodeAt(i) === 10) line++;
  }
  return line;
}

for (const absPath of walkFiles(SRC_DIR)) {
  const relPath = path.relative(ROOT, absPath).split(path.sep).join('/');
  const code = fs.readFileSync(absPath, 'utf8');
  const isAllowlisted = ALLOWLIST.has(relPath);

  if (!isAllowlisted) {
    // 1. Disallow direct Lucide JSX tags in public files
    const lucideNames = getLucideValueImports(code);
    for (const sym of lucideNames) {
      const tagRegex = new RegExp(`<${sym}(?=[\\s/>])`, 'g');
      let tagMatch: RegExpExecArray | null;
      while ((tagMatch = tagRegex.exec(code)) !== null) {
        violations.push({
          file: relPath,
          line: getLineNumber(code, tagMatch.index),
          message: `Direct Lucide tag <${sym}> found; use <Icon icon={${sym}} ... /> instead.`,
        });
      }
    }
  }

  // 2. Validate every shared <Icon ...> usage (excluding ui/icon.tsx itself)
  if (relPath !== 'src/components/ui/icon.tsx' && importsSharedUiIcon(code)) {
    const iconTagRegex = /<Icon\b([\s\S]*?)\/>/g;
    let iconMatch: RegExpExecArray | null;
    while ((iconMatch = iconTagRegex.exec(code)) !== null) {
      const attrs = iconMatch[1];
      const line = getLineNumber(code, iconMatch.index);

      if (!isAllowlisted) {
        publicIconTagCount++;
        const literalSizeMatch = attrs.match(/\bsize=["'](xs|sm|md|lg)["']/);
        const hasAnySize = /\bsize\s*=/.test(attrs);
        if (!hasAnySize) {
          violations.push({
            file: relPath,
            line,
            message: `<Icon> in public scope must specify explicit size="xs|sm|md|lg".`,
          });
        } else if (literalSizeMatch) {
          const sizeKey = literalSizeMatch[1];
          sizeCounts[sizeKey] = (sizeCounts[sizeKey] || 0) + 1;
        } else {
          sizeCounts.dynamic = (sizeCounts.dynamic || 0) + 1;
        }

        if (/\btone\s*=/.test(attrs)) {
          tonedPublicIconCount++;
        } else {
          untonedPublicIconCount++;
        }
      }

      if (/\bstrokeWidth\s*=/.test(attrs)) {
        violations.push({
          file: relPath,
          line,
          message: `<Icon> must not override strokeWidth (locked at 1.75).`,
        });
      }

      if (/\bfill\s*=/.test(attrs)) {
        violations.push({
          file: relPath,
          line,
          message: `<Icon> must not pass raw fill=; use boolean filled prop on Star/Bookmark only.`,
        });
      }

      const filledMatch = /\bfilled\b/.test(attrs);
      if (filledMatch) {
        const iconPropMatch = attrs.match(/\bicon=\{([^}]+)\}/);
        const iconExpr = iconPropMatch?.[1]?.trim() || '';
        if (iconExpr !== 'Star' && iconExpr !== 'Bookmark') {
          violations.push({
            file: relPath,
            line,
            message: `<Icon filled> is restricted to Star and Bookmark (found icon={${iconExpr}}).`,
          });
        }
      }

      const classMatch = attrs.match(/\bclassName=(?:"([^"]*)"|'([^']*)'|\{[`'"]([^`'"]*)[`'"]\})/);
      const cls = classMatch ? (classMatch[1] || classMatch[2] || classMatch[3] || '') : '';
      if (/\b(?:w|h)-\[?\d/.test(cls) || /\bsize-\d/.test(cls)) {
        violations.push({
          file: relPath,
          line,
          message: `<Icon> must use size="xs|sm|md|lg" instead of Tailwind width/height classes ("${cls}").`,
        });
      }
    }
  }
}

console.log('=== JobsGhar Public Icon Consistency Report ===');
console.log(`Total <Icon /> usages in standardized public scope: ${publicIconTagCount}`);
console.log(
  `Sizes: xs(14px)=${sizeCounts.xs}, sm(16px)=${sizeCounts.sm}, md(20px)=${sizeCounts.md}, lg(24px)=${sizeCounts.lg}, dynamic=${sizeCounts.dynamic}`
);
console.log(
  `Tones: toned=${tonedPublicIconCount}, untoned(inherited/utility)=${untonedPublicIconCount}`
);
console.log('Stroke width: locked at 1.75 (0 overrides permitted)');

if (violations.length > 0) {
  console.error(`\nFound ${violations.length} icon consistency violation(s):`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} — ${v.message}`);
  }
  process.exit(1);
}

console.log('\nPASS: All public standalone Lucide icons comply with unified <Icon> scale and 1.75 stroke.');
