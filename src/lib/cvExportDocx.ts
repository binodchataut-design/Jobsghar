import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  convertMillimetersToTwip,
} from 'docx';
import type { CvDocumentData, CvGovernmentAddress, CvLanguageItem } from '../types/cv';
import { CV_ACCENT_OPTIONS } from '../types/cv';
import { adToBs } from './bsDate';
import { buildCvFilename } from './cvPrint';

const DOCX_FONT = {
  name: 'Noto Sans Devanagari',
  ascii: 'Calibri',
  hAnsi: 'Calibri',
  cs: 'Noto Sans Devanagari',
  eastAsia: 'Noto Sans Devanagari',
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const SOLID_BLACK_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: '111827' },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: '111827' },
  left: { style: BorderStyle.SINGLE, size: 6, color: '111827' },
  right: { style: BorderStyle.SINGLE, size: 6, color: '111827' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: '374151' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: '374151' },
};

interface PreparedDocxPhoto {
  bytes: Uint8Array;
  type: 'png' | 'jpg';
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function convertDataUrlToPngBytes(dataUrl: string): Promise<Uint8Array | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 240;
        const h = img.naturalHeight || img.height || 240;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const pngUrl = canvas.toDataURL('image/png');
        const match = /^data:image\/png;base64,(.+)$/i.exec(pngUrl);
        resolve(match ? decodeBase64ToBytes(match[1]) : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function prepareDocxPhoto(dataUrl: string): Promise<PreparedDocxPhoto | null> {
  try {
    const trimmed = dataUrl.trim();
    if (!trimmed.startsWith('data:image/')) return null;
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(trimmed);
    if (!match) {
      const pngBytes = await convertDataUrlToPngBytes(trimmed);
      return pngBytes ? { bytes: pngBytes, type: 'png' } : null;
    }
    const rawType = match[1].toLowerCase();
    if (rawType === 'webp') {
      const pngBytes = await convertDataUrlToPngBytes(trimmed);
      return pngBytes ? { bytes: pngBytes, type: 'png' } : null;
    }
    return {
      bytes: decodeBase64ToBytes(match[2]),
      type: rawType === 'png' ? 'png' : 'jpg',
    };
  } catch {
    return null;
  }
}

function makeTextRun(
  text: string,
  options?: { bold?: boolean; italics?: boolean; sizeHalfPt?: number; colorHex?: string }
): TextRun {
  return new TextRun({
    text,
    bold: options?.bold,
    italics: options?.italics,
    size: options?.sizeHalfPt ?? 21,
    color: options?.colorHex ?? '1F2A37',
    font: DOCX_FONT,
  });
}

function buildDescriptionParagraphs(
  text: string,
  options?: { sizeHalfPt?: number; spacingAfter?: number }
): Paragraph[] {
  const size = options?.sizeHalfPt ?? 20;
  const lines = text.split(/\r?\n/);
  const out: Paragraph[] = [];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const bulletMatch = trimmed.match(/^(?:[-•*]|\u2022|\d+\))\s+(.*)$/);
    if (bulletMatch) {
      out.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment: AlignmentType.LEFT,
          spacing: { after: 50, line: 276 },
          children: [makeTextRun(bulletMatch[1], { sizeHalfPt: size })],
        })
      );
    } else {
      out.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: options?.spacingAfter ?? 80, line: 276 },
          children: [makeTextRun(trimmed, { sizeHalfPt: size })],
        })
      );
    }
  }
  return out;
}

function formatDateSpan(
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

function formatGovAddress(addr: CvGovernmentAddress): string {
  const parts: string[] = [];
  if (addr.tole.trim()) parts.push(addr.tole.trim());
  const localWard = [
    addr.localLevel.trim(),
    addr.wardNo.trim() ? `Ward-${addr.wardNo.trim()}` : '',
  ]
    .filter(Boolean)
    .join(', ');
  if (localWard) parts.push(localWard);
  if (addr.district.trim()) parts.push(addr.district.trim());
  if (addr.province.trim()) parts.push(addr.province.trim());
  return parts.join(', ');
}

function getLangRating(
  lang: CvLanguageItem,
  field: 'speaking' | 'reading' | 'writing'
): 'Good' | 'Average' | 'Poor' {
  const explicit = lang[field];
  if (explicit) return explicit;
  if (lang.level === 'Native' || lang.level === 'Fluent') return 'Good';
  if (lang.level === 'Basic') return 'Poor';
  return 'Average';
}

function cellParagraph(text: string, opts?: { bold?: boolean; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; sizeHalfPt?: number; justified?: boolean }) {
  return new Paragraph({
    alignment: opts?.justified ? AlignmentType.JUSTIFIED : (opts?.align ?? AlignmentType.LEFT),
    spacing: { before: 40, after: 40, line: 260 },
    children: [
      makeTextRun(text, {
        bold: opts?.bold,
        sizeHalfPt: opts?.sizeHalfPt ?? 19,
        colorHex: '111827',
      }),
    ],
  });
}

function makeTableCell(
  children: Paragraph[],
  opts?: { widthPct?: number; columnSpan?: number; fillHex?: string }
): TableCell {
  return new TableCell({
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    columnSpan: opts?.columnSpan,
    shading: opts?.fillHex
      ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fillHex }
      : undefined,
    margins: {
      top: 70,
      bottom: 70,
      left: 110,
      right: 110,
    },
    children,
  });
}

function buildLoksewaDocxChildren(
  cv: CvDocumentData,
  parsedPhoto: PreparedDocxPhoto | null
): Array<Paragraph | Table> {
  const p = cv.personal;
  const gov = cv.government;
  const children: Array<Paragraph | Table> = [];

  // Format disclaimer
  children.push(
    new Paragraph({
      spacing: { after: 80 },
      children: [
        makeTextRun(
          'Common government application format. Always follow the exact format in the vacancy notice.',
          { italics: true, sizeHalfPt: 17, colorHex: '4B5563' }
        ),
      ],
    })
  );

  // Two-column Header + Passport Photo Box
  const photoCellParagraphs: Paragraph[] = parsedPhoto
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: parsedPhoto.bytes,
              type: parsedPhoto.type,
              transformation: { width: 82, height: 96 },
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 320, after: 320 },
          children: [
            makeTextRun('पासपोर्ट साइज फोटो\nPassport Size Photo', {
              sizeHalfPt: 16,
              colorHex: '4B5563',
            }),
          ],
        }),
      ];

  const headerNameText = [gov.fullNameNepali.trim(), p.fullName.trim()].filter(Boolean).join(' / ');
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 78, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    makeTextRun('वैयक्तिक विवरण / Curriculum Vitae', {
                      bold: true,
                      sizeHalfPt: 30,
                      colorHex: '000000',
                    }),
                  ],
                }),
                ...(headerNameText
                  ? [
                      new Paragraph({
                        spacing: { after: 40 },
                        children: [
                          makeTextRun(headerNameText, {
                            bold: true,
                            sizeHalfPt: 24,
                            colorHex: '000000',
                          }),
                        ],
                      }),
                    ]
                  : []),
                ...(p.headline.trim()
                  ? [
                      new Paragraph({
                        spacing: { after: 40 },
                        children: [
                          makeTextRun(`आवेदित पद / Post Applied: ${p.headline.trim()}`, {
                            sizeHalfPt: 20,
                            colorHex: '111827',
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 22, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
              },
              children: photoCellParagraphs,
            }),
          ],
        }),
      ],
    })
  );

  const sectionBanner = (title: string) =>
    new Paragraph({
      spacing: { before: 180, after: 60 },
      keepNext: true,
      children: [makeTextRun(title, { bold: true, sizeHalfPt: 21, colorHex: '000000' })],
    });

  // 1. Personal & Citizenship Table
  const dobBs = gov.dobBs.trim() || (p.dateOfBirth ? adToBs(p.dateOfBirth)?.formattedShortEn || '' : '');
  const dobCombined = [dobBs ? `BS: ${dobBs}` : '', p.dateOfBirth.trim() ? `AD: ${p.dateOfBirth.trim()}` : '']
    .filter(Boolean)
    .join(' / ');
  const citIssueCombined = [
    gov.citizenshipIssueDateBs.trim() ? `BS: ${gov.citizenshipIssueDateBs.trim()}` : '',
    gov.citizenshipIssueDateAd.trim() ? `AD: ${gov.citizenshipIssueDateAd.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' / ');

  children.push(sectionBanner('१. व्यक्तिगत विवरण / Personal Details'));
  const personalRows: TableRow[] = [
    new TableRow({
      children: [
        makeTableCell([cellParagraph('पूरा नाम (नेपाली / English)', { bold: true })], { widthPct: 34, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(headerNameText || '—')], { widthPct: 66, columnSpan: 3 }),
      ],
    }),
    new TableRow({
      children: [
        makeTableCell([cellParagraph('लिङ्ग / Gender', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.gender || '—')], { widthPct: 24 }),
        makeTableCell([cellParagraph('वैवाहिक स्थिति / Marital Status', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.maritalStatus || '—')], { widthPct: 24 }),
      ],
    }),
    new TableRow({
      children: [
        makeTableCell([cellParagraph('जन्म मिति / Date of Birth (BS & AD)', { bold: true })], { widthPct: 34, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(dobCombined || '—')], { widthPct: 66, columnSpan: 3 }),
      ],
    }),
    new TableRow({
      children: [
        makeTableCell([cellParagraph('नागरिकता नं. / Citizenship No.', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.citizenshipNumber.trim() || '—')], { widthPct: 24 }),
        makeTableCell([cellParagraph('जारी जिल्ला / Issuing District', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.citizenshipDistrict.trim() || '—')], { widthPct: 24 }),
      ],
    }),
    new TableRow({
      children: [
        makeTableCell([cellParagraph('जारी मिति / Issue Date', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(citIssueCombined || '—')], { widthPct: 24 }),
        makeTableCell([cellParagraph('राष्ट्रियता / Nationality', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(p.nationality.trim() || 'Nepali')], { widthPct: 24 }),
      ],
    }),
  ];

  if (gov.showInclusionFields) {
    personalRows.push(
      new TableRow({
        children: [
          makeTableCell([cellParagraph('समावेशी समूह / Inclusion Group', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
          makeTableCell([cellParagraph(gov.inclusionGroup.trim() || '—')], { widthPct: 24 }),
          makeTableCell([cellParagraph('अपाङ्गता / Disability Status', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
          makeTableCell([cellParagraph(gov.disabilityStatus.trim() || '—')], { widthPct: 24 }),
        ],
      })
    );
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: SOLID_BLACK_BORDERS,
      rows: personalRows,
    })
  );

  // 2. Family Details
  children.push(sectionBanner('२. पारिवारिक विवरण / Family Details'));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: SOLID_BLACK_BORDERS,
      rows: [
        new TableRow({
          children: [
            makeTableCell([cellParagraph("बुबाको नाम / Father's Name", { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.fatherName.trim() || '—')], { widthPct: 24 }),
            makeTableCell([cellParagraph("आमाको नाम / Mother's Name", { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.motherName.trim() || '—')], { widthPct: 24 }),
          ],
        }),
        new TableRow({
          children: [
            makeTableCell([cellParagraph("बाजेको नाम / Grandfather's Name", { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.grandfatherName.trim() || '—')], { widthPct: 24 }),
            makeTableCell([cellParagraph('पति/पत्नी / Spouse', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.spouseName.trim() || '—')], { widthPct: 24 }),
          ],
        }),
      ],
    })
  );

  // 3. Address & Contact
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : ''].filter(Boolean).join(', ');
  children.push(sectionBanner('३. ठेगाना तथा सम्पर्क / Address & Contact Details'));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: SOLID_BLACK_BORDERS,
      rows: [
        new TableRow({
          children: [
            makeTableCell([cellParagraph('स्थायी ठेगाना / Permanent Address', { bold: true })], { widthPct: 30, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(formatGovAddress(gov.permanentAddress) || fullAddress || '—')], { widthPct: 70, columnSpan: 3 }),
          ],
        }),
        new TableRow({
          children: [
            makeTableCell([cellParagraph('अस्थायी ठेगाना / Temporary Address', { bold: true })], { widthPct: 30, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(formatGovAddress(gov.temporaryAddress) || fullAddress || '—')], { widthPct: 70, columnSpan: 3 }),
          ],
        }),
        new TableRow({
          children: [
            makeTableCell([cellParagraph('मोबाइल नं. / Mobile No.', { bold: true })], { widthPct: 25, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(p.phone.trim() || '—')], { widthPct: 25 }),
            makeTableCell([cellParagraph('इमेल / Email', { bold: true })], { widthPct: 20, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(p.email.trim() || '—')], { widthPct: 30 }),
          ],
        }),
      ],
    })
  );

  // 4. Education Table
  const validEdu = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  if (validEdu.length > 0) {
    children.push(sectionBanner('४. शैक्षिक योग्यता / Educational Qualifications'));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: SOLID_BLACK_BORDERS,
        rows: [
          new TableRow({
            children: [
              makeTableCell([cellParagraph('तह / Level', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('संस्था/बोर्ड / Institution', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('संकाय / Faculty', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('वर्ष / Year', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('श्रेणी / GPA', { bold: true })], { fillHex: 'F3F4F6' }),
            ],
          }),
          ...validEdu.map(
            (edu) =>
              new TableRow({
                children: [
                  makeTableCell([cellParagraph(edu.degree.trim() || '—', { bold: true })]),
                  makeTableCell([cellParagraph(edu.institution.trim() || '—')]),
                  makeTableCell([cellParagraph(edu.faculty?.trim() || '—')]),
                  makeTableCell([cellParagraph(edu.endYear.trim() || edu.startYear.trim() || '—')]),
                  makeTableCell([cellParagraph(edu.grade.trim() || '—')]),
                ],
              })
          ),
        ],
      })
    );
  }

  // 5. Training Received
  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  if (validTrainings.length > 0) {
    children.push(sectionBanner('५. प्राप्त तालिम / Training Received'));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: SOLID_BLACK_BORDERS,
        rows: [
          new TableRow({
            children: [
              makeTableCell([cellParagraph('संस्था / Provider', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('विषय / Subject', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('अवधि/मिति / Duration & Date', { bold: true })], { fillHex: 'F3F4F6' }),
            ],
          }),
          ...validTrainings.map(
            (t) =>
              new TableRow({
                children: [
                  makeTableCell([cellParagraph(t.provider.trim() || '—')]),
                  makeTableCell([cellParagraph(t.title.trim() || '—', { bold: true })]),
                  makeTableCell([cellParagraph(t.duration?.trim() || t.year.trim() || '—')]),
                ],
              })
          ),
        ],
      })
    );
  }

  // Training Delivered (optional)
  const validDelivered = gov.trainingsDelivered.filter(
    (t) => t.subject.trim() || t.organization.trim()
  );
  if (validDelivered.length > 0) {
    children.push(sectionBanner('प्रदान गरिएको तालिम / Training Delivered'));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: SOLID_BLACK_BORDERS,
        rows: [
          new TableRow({
            children: [
              makeTableCell([cellParagraph('विषय / Subject', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('संस्था / Organization', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('अवधि / Duration', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('स्थान / Location', { bold: true })], { fillHex: 'F3F4F6' }),
            ],
          }),
          ...validDelivered.map(
            (t) =>
              new TableRow({
                children: [
                  makeTableCell([cellParagraph(t.subject.trim() || '—')]),
                  makeTableCell([cellParagraph(t.organization.trim() || '—')]),
                  makeTableCell([cellParagraph(t.durationOrDate.trim() || '—')]),
                  makeTableCell([cellParagraph(t.location.trim() || '—')]),
                ],
              })
          ),
        ],
      })
    );
  }

  // 6. Work Experience Table
  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  if (validExp.length > 0) {
    children.push(sectionBanner('६. कार्य अनुभव (पछिल्लो अनुभव सुरुमा) / Work Experience'));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: SOLID_BLACK_BORDERS,
        rows: [
          new TableRow({
            children: [
              makeTableCell([cellParagraph('अवधि / Dates', { bold: true })], { fillHex: 'F3F4F6', widthPct: 16 }),
              makeTableCell([cellParagraph('कार्यालय / Organization', { bold: true })], { fillHex: 'F3F4F6', widthPct: 18 }),
              makeTableCell([cellParagraph('पद / Position', { bold: true })], { fillHex: 'F3F4F6', widthPct: 14 }),
              makeTableCell([cellParagraph('कार्यस्थल / Station', { bold: true })], { fillHex: 'F3F4F6', widthPct: 12 }),
              makeTableCell([cellParagraph('प्रकार / Type', { bold: true })], { fillHex: 'F3F4F6', widthPct: 12 }),
              makeTableCell([cellParagraph('मुख्य जिम्मेवारी / Brief Duties', { bold: true })], { fillHex: 'F3F4F6', widthPct: 28 }),
            ],
          }),
          ...validExp.map((exp) => {
            const dates =
              exp.dateRangeOverride?.trim() ||
              formatDateSpan(
                exp.startMonth,
                exp.startYear,
                exp.endMonth,
                exp.endYear,
                exp.isCurrent
              );
            const dutyParagraphs = exp.description.trim()
              ? buildDescriptionParagraphs(exp.description.trim(), { sizeHalfPt: 18, spacingAfter: 40 })
              : [cellParagraph('—')];
            return new TableRow({
              children: [
                makeTableCell([cellParagraph(dates || '—', { sizeHalfPt: 18 })]),
                makeTableCell([cellParagraph(exp.organization.trim() || '—', { sizeHalfPt: 18 })]),
                makeTableCell([cellParagraph(exp.jobTitle.trim() || '—', { bold: true, sizeHalfPt: 18 })]),
                makeTableCell([cellParagraph(exp.location.trim() || '—', { sizeHalfPt: 18 })]),
                makeTableCell([cellParagraph(exp.employmentSector || 'Non-Government', { sizeHalfPt: 18 })]),
                makeTableCell(dutyParagraphs),
              ],
            });
          }),
        ],
      })
    );
  }

  // 7. Language Skills Table
  const validLangs = cv.languages.filter((l) => l.name.trim());
  if (validLangs.length > 0) {
    children.push(sectionBanner('७. भाषिक ज्ञान / Language Skills'));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: SOLID_BLACK_BORDERS,
        rows: [
          new TableRow({
            children: [
              makeTableCell([cellParagraph('भाषा / Language', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('बोल्न / Speaking', { bold: true, align: AlignmentType.CENTER })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('पढ्न / Reading', { bold: true, align: AlignmentType.CENTER })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('लेख्न / Writing', { bold: true, align: AlignmentType.CENTER })], { fillHex: 'F3F4F6' }),
            ],
          }),
          ...validLangs.map(
            (l) =>
              new TableRow({
                children: [
                  makeTableCell([cellParagraph(l.name.trim(), { bold: true })]),
                  makeTableCell([cellParagraph(getLangRating(l, 'speaking'), { align: AlignmentType.CENTER })]),
                  makeTableCell([cellParagraph(getLangRating(l, 'reading'), { align: AlignmentType.CENTER })]),
                  makeTableCell([cellParagraph(getLangRating(l, 'writing'), { align: AlignmentType.CENTER })]),
                ],
              })
          ),
        ],
      })
    );
  }

  // 8. Key Experience Statement (justified prose)
  if (gov.keyExperienceStatement.trim()) {
    children.push(
      sectionBanner('८. मुख्य अनुभव तथा योग्यता विवरण / Key Experience & Qualifications')
    );
    children.push(...buildDescriptionParagraphs(gov.keyExperienceStatement.trim(), { sizeHalfPt: 20 }));
  }

  // 9. Attachments Checklist
  children.push(sectionBanner('९. संलग्न कागजातहरूको विवरण / Attachments Checklist'));
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: SOLID_BLACK_BORDERS,
      rows: gov.attachments.map(
        (att) =>
          new TableRow({
            children: [
              makeTableCell([cellParagraph(att.checked ? '☑' : '☐', { bold: true, align: AlignmentType.CENTER })], { widthPct: 8 }),
              makeTableCell([cellParagraph(`${att.labelNe} / ${att.label}`, { sizeHalfPt: 18 })], { widthPct: 92 }),
            ],
          })
      ),
    })
  );

  // 10. Declaration & Signature Table
  children.push(
    new Paragraph({
      spacing: { before: 200, after: 120 },
      alignment: AlignmentType.JUSTIFIED,
      children: [
        makeTextRun(
          'I declare that the above information is true and correct. (माथि उल्लेखित सम्पूर्ण विवरण सत्य र तथ्यपरक छन् भनी घोषणा गर्दछु।)',
          { bold: true, sizeHalfPt: 19, colorHex: '000000' }
        ),
      ],
    })
  );
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              children: [
                cellParagraph(`मिति / Date: ${gov.declarationDate.trim() || '_____________________'}`),
              ],
            }),
            new TableCell({
              width: { size: 45, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
              },
              children: [
                new Paragraph({
                  spacing: { before: 240, after: 40 },
                  alignment: AlignmentType.CENTER,
                  children: [
                    makeTextRun("आवेदकको दस्तखत / Applicant's Signature", {
                      bold: true,
                      sizeHalfPt: 18,
                      colorHex: '000000',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  return children;
}

function buildStandardDocxChildren(
  cv: CvDocumentData,
  parsedPhoto: PreparedDocxPhoto | null
): Array<Paragraph | Table> {
  const p = cv.personal;
  const accentObj = CV_ACCENT_OPTIONS.find((a) => a.id === cv.accentColor) || CV_ACCENT_OPTIONS[0];
  const isClassic = cv.template === 'classic';
  const isCompact = cv.template === 'compact';
  const accentHex = isClassic ? '000000' : accentObj.hex.replace('#', '');
  const softHex = isClassic ? 'F3F4F6' : accentObj.softHex.replace('#', '');

  const children: Array<Paragraph | Table> = [];
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );

  // Two-column Header Table (Left: Name/Headline/Contact, Right: Contact summary or Photo)
  const leftHeaderParagraphs: Paragraph[] = [
    new Paragraph({
      spacing: { after: 40 },
      children: [
        makeTextRun(p.fullName.trim() || 'Your Full Name', {
          bold: true,
          sizeHalfPt: isCompact ? 32 : 36,
          colorHex: accentHex,
        }),
      ],
    }),
    ...(p.headline.trim()
      ? [
          new Paragraph({
            spacing: { after: 60 },
            children: [
              makeTextRun(p.headline.trim(), {
                bold: true,
                sizeHalfPt: 22,
                colorHex: '374151',
              }),
            ],
          }),
        ]
      : []),
    ...(p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())
      ? [
          new Paragraph({
            spacing: { after: 40 },
            children: [
              makeTextRun(
                [
                  p.dateOfBirth.trim() ? `DOB: ${p.dateOfBirth.trim()}` : '',
                  p.nationality.trim() ? `Nationality: ${p.nationality.trim()}` : '',
                ]
                  .filter(Boolean)
                  .join(' | '),
                { sizeHalfPt: 18, colorHex: '4B5563' }
              ),
            ],
          }),
        ]
      : []),
  ];

  const rightHeaderParagraphs: Paragraph[] = [];
  if (parsedPhoto) {
    rightHeaderParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 60 },
        children: [
          new ImageRun({
            data: parsedPhoto.bytes,
            type: parsedPhoto.type,
            transformation: { width: 72, height: 72 },
          }),
        ],
      })
    );
  }
  for (const c of contactItems) {
    rightHeaderParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 30 },
        children: [makeTextRun(c, { sizeHalfPt: 18, colorHex: '374151' })],
      })
    );
  }
  if (rightHeaderParagraphs.length === 0) {
    rightHeaderParagraphs.push(new Paragraph({ children: [] }));
  }

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        ...NO_BORDERS,
        bottom: { style: BorderStyle.SINGLE, size: 10, color: accentHex },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 62, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading:
                cv.template === 'modern-blue'
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: softHex }
                  : undefined,
              margins: { top: 80, bottom: 100, left: 100, right: 100 },
              children: leftHeaderParagraphs,
            }),
            new TableCell({
              width: { size: 38, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading:
                cv.template === 'modern-blue'
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: softHex }
                  : undefined,
              margins: { top: 80, bottom: 100, left: 100, right: 100 },
              children: rightHeaderParagraphs,
            }),
          ],
        }),
      ],
    })
  );

  const sectionHeading = (label: string) =>
    new Paragraph({
      spacing: { before: isCompact ? 160 : 220, after: 80 },
      keepNext: true,
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: accentHex },
      },
      children: [
        makeTextRun(label.toUpperCase(), {
          bold: true,
          sizeHalfPt: isCompact ? 20 : 22,
          colorHex: accentHex,
        }),
      ],
    });

  const bodySize = cv.fontSize === 'small' ? 19 : 21;

  if (cv.summary.trim()) {
    children.push(sectionHeading('Professional Summary'));
    children.push(
      ...buildDescriptionParagraphs(cv.summary.trim(), {
        sizeHalfPt: bodySize,
        spacingAfter: isCompact ? 60 : 90,
      })
    );
  }

  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  if (validExp.length > 0) {
    children.push(sectionHeading('Work Experience'));
    for (const exp of validExp) {
      const dateSpan =
        exp.dateRangeOverride?.trim() ||
        formatDateSpan(exp.startMonth, exp.startYear, exp.endMonth, exp.endYear, exp.isCurrent);
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          keepNext: true,
          children: [
            makeTextRun(exp.jobTitle.trim() || 'Role', {
              bold: true,
              sizeHalfPt: bodySize + 1,
              colorHex: '111827',
            }),
            ...(dateSpan
              ? [makeTextRun(`   (${dateSpan})`, { sizeHalfPt: bodySize - 2, colorHex: '4B5563' })]
              : []),
          ],
        })
      );
      if (exp.organization.trim() || exp.location.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            keepNext: true,
            children: [
              makeTextRun([exp.organization.trim(), exp.location.trim()].filter(Boolean).join(' · '), {
                bold: true,
                sizeHalfPt: bodySize - 1,
                colorHex: accentHex,
              }),
            ],
          })
        );
      }
      if (exp.description.trim()) {
        children.push(
          ...buildDescriptionParagraphs(exp.description.trim(), {
            sizeHalfPt: bodySize,
            spacingAfter: isCompact ? 50 : 70,
          })
        );
      }
    }
  }

  const validEdu = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  if (validEdu.length > 0) {
    children.push(sectionHeading('Education'));
    for (const edu of validEdu) {
      const years = [edu.startYear.trim(), edu.endYear.trim()].filter(Boolean).join(' – ');
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 20 },
          children: [
            makeTextRun(edu.degree.trim() || 'Qualification', {
              bold: true,
              sizeHalfPt: bodySize,
              colorHex: '111827',
            }),
            ...(years
              ? [makeTextRun(`   (${years})`, { sizeHalfPt: bodySize - 2, colorHex: '4B5563' })]
              : []),
          ],
        })
      );
      if (edu.institution.trim() || edu.faculty?.trim() || edu.grade.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 50 },
            children: [
              makeTextRun(
                [edu.institution.trim(), edu.faculty?.trim() || '', edu.grade.trim()]
                  .filter(Boolean)
                  .join(' · '),
                { sizeHalfPt: bodySize - 1, colorHex: '4B5563' }
              ),
            ],
          })
        );
      }
    }
  }

  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  if (validSkills.length > 0) {
    children.push(sectionHeading('Skills'));
    children.push(
      new Paragraph({
        spacing: { after: 70 },
        children: [makeTextRun(validSkills.join(' · '), { sizeHalfPt: bodySize })],
      })
    );
  }

  const validLangs = cv.languages.filter((l) => l.name.trim());
  if (validLangs.length > 0) {
    children.push(sectionHeading('Languages'));
    children.push(
      new Paragraph({
        spacing: { after: 70 },
        children: [
          makeTextRun(
            validLangs.map((l) => `${l.name.trim()} (${l.level})`).join(' · '),
            { sizeHalfPt: bodySize }
          ),
        ],
      })
    );
  }

  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  if (validTrainings.length > 0) {
    children.push(sectionHeading('Training & Certifications'));
    for (const t of validTrainings) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 50 },
          children: [
            makeTextRun(t.title.trim(), { bold: true, sizeHalfPt: bodySize }),
            ...(t.provider.trim() || t.year.trim() || t.notes.trim()
              ? [
                  makeTextRun(
                    ` — ${[t.provider.trim(), t.duration?.trim() || t.year.trim(), t.notes.trim()]
                      .filter(Boolean)
                      .join(' · ')}`,
                    { sizeHalfPt: bodySize - 1, colorHex: '4B5563' }
                  ),
                ]
              : []),
          ],
        })
      );
    }
  }

  const validProjects = cv.projects.filter((pr) => pr.name.trim() || pr.description.trim());
  if (validProjects.length > 0) {
    children.push(sectionHeading('Projects'));
    for (const pr of validProjects) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 20 },
          keepNext: true,
          children: [
            makeTextRun(pr.name.trim(), { bold: true, sizeHalfPt: bodySize }),
            ...(pr.roleOrYear.trim()
              ? [makeTextRun(` (${pr.roleOrYear.trim()})`, { sizeHalfPt: bodySize - 2, colorHex: '4B5563' })]
              : []),
          ],
        })
      );
      if (pr.url.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [makeTextRun(pr.url.trim(), { sizeHalfPt: bodySize - 2, colorHex: '4B5563' })],
          })
        );
      }
      if (pr.description.trim()) {
        children.push(...buildDescriptionParagraphs(pr.description.trim(), { sizeHalfPt: bodySize }));
      }
    }
  }

  const validVol = cv.volunteering.filter(
    (v) => v.title.trim() || v.organization.trim() || v.description.trim()
  );
  if (validVol.length > 0) {
    children.push(sectionHeading('Volunteering & Achievements'));
    for (const v of validVol) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 20 },
          keepNext: true,
          children: [
            makeTextRun(v.title.trim(), { bold: true, sizeHalfPt: bodySize }),
            ...(v.organization.trim() || v.year.trim()
              ? [
                  makeTextRun(
                    ` — ${[v.organization.trim(), v.year.trim()].filter(Boolean).join(' · ')}`,
                    { sizeHalfPt: bodySize - 1, colorHex: '4B5563' }
                  ),
                ]
              : []),
          ],
        })
      );
      if (v.description.trim()) {
        children.push(...buildDescriptionParagraphs(v.description.trim(), { sizeHalfPt: bodySize }));
      }
    }
  }

  const validRefs = cv.references.filter((r) => r.name.trim() || r.organization.trim());
  if (cv.referencesAvailableOnRequest || validRefs.length > 0) {
    children.push(sectionHeading('References'));
    if (cv.referencesAvailableOnRequest) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [makeTextRun('References available on request.', { sizeHalfPt: bodySize })],
        })
      );
    } else {
      for (const r of validRefs) {
        children.push(
          new Paragraph({
            spacing: { after: 50 },
            children: [
              makeTextRun(r.name.trim(), { bold: true, sizeHalfPt: bodySize }),
              ...(r.title.trim() || r.organization.trim()
                ? [
                    makeTextRun(
                      ` — ${[r.title.trim(), r.organization.trim()].filter(Boolean).join(', ')}`,
                      { sizeHalfPt: bodySize - 1, colorHex: '4B5563' }
                    ),
                  ]
                : []),
              ...(r.phone.trim() || r.email.trim()
                ? [
                    makeTextRun(
                      ` | ${[r.phone.trim(), r.email.trim()].filter(Boolean).join(' · ')}`,
                      { sizeHalfPt: bodySize - 2, colorHex: '4B5563' }
                    ),
                  ]
                : []),
            ],
          })
        );
      }
    }
  }

  return children;
}

export async function downloadCvDocx(cv: CvDocumentData): Promise<void> {
  if (typeof window === 'undefined') {
    throw new Error('Word export is only available in the browser.');
  }

  const marginTwip = convertMillimetersToTwip(12);
  const parsedPhoto =
    cv.personal.showPhoto && cv.personal.photoDataUrl
      ? await prepareDocxPhoto(cv.personal.photoDataUrl)
      : null;
  const children =
    cv.template === 'loksewa'
      ? buildLoksewaDocxChildren(cv, parsedPhoto)
      : buildStandardDocxChildren(cv, parsedPhoto);

  const doc = new Document({
    creator: 'JobsGhar Resume Builder',
    title: cv.personal.fullName.trim() ? `${cv.personal.fullName.trim()} - CV` : 'JobsGhar CV',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: convertMillimetersToTwip(210),
              height: convertMillimetersToTwip(297),
            },
            margin: {
              top: marginTwip,
              right: marginTwip,
              bottom: marginTwip,
              left: marginTwip,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildCvFilename(cv.personal.fullName, 'docx');
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
