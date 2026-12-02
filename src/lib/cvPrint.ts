import type { CvDocumentData } from '../types/cv';
import { adToBs } from './bsDate';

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

export function buildCvFilename(fullName: string, ext: 'pdf' | 'docx'): string {
  const cleaned = fullName
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = cleaned ? `${cleaned}-CV` : 'My-CV';
  return `${base}.${ext}`;
}

export function buildCvPlainText(cv: CvDocumentData): string {
  const lines: string[] = [];
  const p = cv.personal;
  const gov = cv.government;

  if (cv.template === 'loksewa') {
    lines.push('CURRICULUM VITAE (NEPAL GOVERNMENT / LOKSEWA FORMAT)');
    const fullNames = [gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ');
    if (fullNames) lines.push(`Full Name: ${fullNames}`);
    if (p.headline.trim()) lines.push(`Applied Post: ${p.headline.trim()}`);
    if (gov.gender) lines.push(`Gender: ${gov.gender}`);
    const dobBs = gov.dobBs.trim() || (p.dateOfBirth ? adToBs(p.dateOfBirth)?.formattedShortEn || '' : '');
    if (dobBs || p.dateOfBirth.trim()) {
      lines.push(
        `Date of Birth: ${[dobBs ? `BS ${dobBs}` : '', p.dateOfBirth.trim() ? `AD ${p.dateOfBirth.trim()}` : ''].filter(Boolean).join(' / ')}`
      );
    }
    if (gov.citizenshipNumber.trim() || gov.citizenshipDistrict.trim()) {
      lines.push(
        `Citizenship: ${[
          gov.citizenshipNumber.trim() ? `No. ${gov.citizenshipNumber.trim()}` : '',
          gov.citizenshipDistrict.trim() ? `District: ${gov.citizenshipDistrict.trim()}` : '',
          gov.citizenshipIssueDateBs.trim() ? `Issued (BS): ${gov.citizenshipIssueDateBs.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' | ')}`
      );
    }
    if (gov.maritalStatus) lines.push(`Marital Status: ${gov.maritalStatus}`);
    if (p.nationality.trim()) lines.push(`Nationality: ${p.nationality.trim()}`);
    if (gov.fatherName.trim()) lines.push(`Father's Name: ${gov.fatherName.trim()}`);
    if (gov.motherName.trim()) lines.push(`Mother's Name: ${gov.motherName.trim()}`);
    if (gov.grandfatherName.trim()) lines.push(`Grandfather's Name: ${gov.grandfatherName.trim()}`);
    if (gov.spouseName.trim()) lines.push(`Spouse's Name: ${gov.spouseName.trim()}`);
    if (p.phone.trim() || p.email.trim()) {
      lines.push(`Contact: ${[p.phone.trim(), p.email.trim()].filter(Boolean).join(' | ')}`);
    }
    if (gov.keyExperienceStatement.trim()) {
      lines.push('', 'KEY EXPERIENCE & QUALIFICATIONS', '-------------------------------', gov.keyExperienceStatement.trim());
    }
  } else {
    if (p.fullName.trim()) {
      lines.push(p.fullName.trim());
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
  }

  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  if (validExp.length > 0) {
    lines.push('', 'WORK EXPERIENCE', '---------------');
    for (const exp of validExp) {
      const titleOrg = [exp.jobTitle.trim(), exp.organization.trim()].filter(Boolean).join(' — ');
      const dateStr =
        exp.dateRangeOverride?.trim() ||
        formatRange(exp.startMonth, exp.startYear, exp.endMonth, exp.endYear, exp.isCurrent);
      const meta = [dateStr, exp.location.trim(), exp.employmentSector || '']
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
      const header = [edu.degree.trim(), edu.institution.trim(), edu.faculty?.trim() || '']
        .filter(Boolean)
        .join(' — ');
      const extra = [years, edu.grade.trim()].filter(Boolean).join(' | ');
      if (header) lines.push(header);
      if (extra) lines.push(extra);
    }
  }

  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  if (cv.template !== 'loksewa' && validSkills.length > 0) {
    lines.push('', 'SKILLS', '------', validSkills.join(', '));
  }

  const validLangs = cv.languages.filter((l) => l.name.trim());
  if (validLangs.length > 0) {
    lines.push(
      '',
      'LANGUAGES',
      '---------',
      validLangs
        .map((l) =>
          cv.template === 'loksewa'
            ? `${l.name.trim()} (Speaking: ${l.speaking || 'Good'}, Reading: ${l.reading || 'Good'}, Writing: ${l.writing || 'Good'})`
            : `${l.name.trim()} (${l.level})`
        )
        .join(' · ')
    );
  }

  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  if (validTrainings.length > 0) {
    lines.push('', 'TRAINING & CERTIFICATIONS', '-------------------------');
    for (const t of validTrainings) {
      const head = [t.title.trim(), t.provider.trim(), t.duration?.trim() || t.year.trim()]
        .filter(Boolean)
        .join(' — ');
      if (head) lines.push(`• ${head}`);
      if (t.notes.trim()) lines.push(`  ${t.notes.trim()}`);
    }
  }

  if (cv.template !== 'loksewa') {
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
  } else {
    lines.push(
      '',
      'I declare that the above information is true and correct.',
      `Date: ${gov.declarationDate.trim() || '________________'}`
    );
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function copyCvPlainText(cv: CvDocumentData): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return false;
  await navigator.clipboard.writeText(buildCvPlainText(cv));
  return true;
}

export function openDedicatedPrintTab(): { opened: boolean } {
  if (typeof window === 'undefined') return { opened: false };
  const printWindow = window.open('/resume-builder/print?autoprint=1', '_blank', 'noopener');
  if (!printWindow || printWindow.closed || typeof printWindow.closed === 'undefined') {
    return { opened: false };
  }
  return { opened: true };
}

export function printViaHiddenIframe(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Print is only available in a browser.'));
      return;
    }
    const existing = document.getElementById('jobsghar-print-iframe');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'jobsghar-print-iframe';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '1px';
    iframe.style.height = '1px';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    iframe.style.border = '0';
    iframe.src = '/resume-builder/print';

    const cleanup = () => {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 2000);
    };

    iframe.onload = async () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          reject(new Error('Unable to access print frame.'));
          cleanup();
          return;
        }
        try {
          const docWithFonts = win.document as Document & { fonts?: FontFaceSet };
          if (docWithFonts?.fonts?.ready) {
            await docWithFonts.fonts.ready;
          }
        } catch {
          // Ignore font readiness check error across frames
        }
        setTimeout(() => {
          win.focus();
          win.print();
          resolve();
          cleanup();
        }, 400);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Print failed inside embedded frame.'));
        cleanup();
      }
    };

    iframe.onerror = () => {
      reject(new Error('Unable to load print sheet.'));
      cleanup();
    };

    document.body.appendChild(iframe);
  });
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
