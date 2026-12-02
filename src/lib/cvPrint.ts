import type { CvDocumentData } from '../types/cv';

function formatRange(
  startMonth: string,
  startYear: string,
  endMonth: string,
  endYear: string,
  isCurrent: boolean
): string {
  const start = [startMonth.trim(), startYear.trim()].filter(Boolean).join(' ');
  const end = isCurrent
    ? 'Present'
    : [endMonth.trim(), endYear.trim()].filter(Boolean).join(' ');
  if (start && end) return `${start} – ${end}`;
  return start || end || '';
}

export function buildCvPlainText(cv: CvDocumentData): string {
  const lines: string[] = [];
  const p = cv.personal;

  if (p.fullName.trim()) {
    lines.push(p.fullName.trim().toUpperCase());
  }
  if (p.headline.trim()) {
    lines.push(p.headline.trim());
  }

  const addressParts = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), addressParts, p.portfolioUrl.trim()].filter(
    Boolean
  );
  if (contactItems.length > 0) {
    lines.push(contactItems.join(' | '));
  }

  if (p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())) {
    const extras = [
      p.dateOfBirth.trim() ? `DOB: ${p.dateOfBirth.trim()}` : '',
      p.nationality.trim() ? `Nationality: ${p.nationality.trim()}` : '',
    ].filter(Boolean);
    if (extras.length > 0) lines.push(extras.join(' | '));
  }

  if (cv.summary.trim()) {
    lines.push('', 'PROFESSIONAL SUMMARY', '--------------------', cv.summary.trim());
  }

  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  if (validExp.length > 0) {
    lines.push('', 'WORK EXPERIENCE', '---------------');
    for (const exp of validExp) {
      const titleOrg = [exp.jobTitle.trim(), exp.organization.trim()].filter(Boolean).join(' — ');
      const meta = [
        formatRange(exp.startMonth, exp.startYear, exp.endMonth, exp.endYear, exp.isCurrent),
        exp.location.trim(),
      ]
        .filter(Boolean)
        .join(' | ');
      if (titleOrg) lines.push(titleOrg);
      if (meta) lines.push(meta);
      if (exp.description.trim()) lines.push(exp.description.trim());
      lines.push('');
    }
  }

  const validEdu = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  if (validEdu.length > 0) {
    lines.push('', 'EDUCATION', '---------');
    for (const edu of validEdu) {
      const years = [edu.startYear.trim(), edu.endYear.trim()].filter(Boolean).join(' – ');
      const header = [edu.degree.trim(), edu.institution.trim()].filter(Boolean).join(' — ');
      const extra = [years, edu.grade.trim()].filter(Boolean).join(' | ');
      if (header) lines.push(header);
      if (extra) lines.push(extra);
    }
  }

  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  if (validSkills.length > 0) {
    lines.push('', 'SKILLS', '------', validSkills.join(', '));
  }

  const validLangs = cv.languages.filter((l) => l.name.trim());
  if (validLangs.length > 0) {
    lines.push(
      '',
      'LANGUAGES',
      '---------',
      validLangs.map((l) => `${l.name.trim()} (${l.level})`).join(' · ')
    );
  }

  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  if (validTrainings.length > 0) {
    lines.push('', 'TRAINING & CERTIFICATIONS', '-------------------------');
    for (const t of validTrainings) {
      const head = [t.title.trim(), t.provider.trim(), t.year.trim()].filter(Boolean).join(' — ');
      if (head) lines.push(`• ${head}`);
      if (t.notes.trim()) lines.push(`  ${t.notes.trim()}`);
    }
  }

  const validProjects = cv.projects.filter((pr) => pr.name.trim() || pr.description.trim());
  if (validProjects.length > 0) {
    lines.push('', 'PROJECTS', '--------');
    for (const pr of validProjects) {
      const head = [pr.name.trim(), pr.roleOrYear.trim()].filter(Boolean).join(' — ');
      if (head) lines.push(head);
      if (pr.url.trim()) lines.push(pr.url.trim());
      if (pr.description.trim()) lines.push(pr.description.trim());
      lines.push('');
    }
  }

  const validVol = cv.volunteering.filter((v) => v.title.trim() || v.organization.trim());
  if (validVol.length > 0) {
    lines.push('', 'VOLUNTEERING & ACHIEVEMENTS', '---------------------------');
    for (const v of validVol) {
      const head = [v.title.trim(), v.organization.trim(), v.year.trim()]
        .filter(Boolean)
        .join(' — ');
      if (head) lines.push(head);
      if (v.description.trim()) lines.push(v.description.trim());
    }
  }

  if (cv.referencesAvailableOnRequest) {
    lines.push('', 'REFERENCES', '----------', 'References available on request.');
  } else {
    const validRefs = cv.references.filter((r) => r.name.trim() || r.organization.trim());
    if (validRefs.length > 0) {
      lines.push('', 'REFERENCES', '----------');
      for (const r of validRefs) {
        const who = [r.name.trim(), r.title.trim(), r.organization.trim()]
          .filter(Boolean)
          .join(', ');
        const contact = [r.phone.trim(), r.email.trim()].filter(Boolean).join(' · ');
        if (who) lines.push(who);
        if (contact) lines.push(contact);
      }
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function printCvDocument(fullName: string): void {
  if (typeof window === 'undefined') return;
  const originalTitle = document.title;
  const cleanName = fullName
    .trim()
    .replace(/[^a-zA-Z0-9\u0900-\u097F]+/g, '_')
    .replace(/^_+|_+$/g, '');
  document.title = cleanName ? `${cleanName}_CV` : 'JobsGhar_CV';

  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    document.title = originalTitle;
    window.removeEventListener('afterprint', restore);
  };

  window.addEventListener('afterprint', restore);
  window.print();
  setTimeout(restore, 1500);
}

export function downloadCvTextFile(cv: CvDocumentData): void {
  if (typeof window === 'undefined') return;
  const text = buildCvPlainText(cv);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug =
    cv.personal.fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'my-cv';
  a.href = url;
  a.download = `${slug}-cv.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyCvPlainText(cv: CvDocumentData): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  await navigator.clipboard.writeText(buildCvPlainText(cv));
  return true;
}

export async function processCvPhotoFile(file: File): Promise<string> {
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please choose a PNG, JPG, or WebP photo.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Please choose a photo smaller than 5 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image file.'));
      image.src = objectUrl;
    });

    const maxDim = 300;
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webpUrl = canvas.toDataURL('image/webp', 0.82);
    if (webpUrl.startsWith('data:image/webp')) {
      return webpUrl;
    }
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
