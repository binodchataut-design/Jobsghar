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
import {
  DEFAULT_CV_SECTION_ORDER,
  type CvDocumentData,
  type CvGovernmentAddress,
  type CvLanguageItem,
} from '../types/cv';
import { CV_ACCENT_OPTIONS } from '../types/cv';
import { deriveCvColorTokens } from './cvColor';
import { getCvTemplateDef, resolveCvAccentHex } from './cvTemplates';
import { getCvFontOption, resolveCvFontFamilyId, resolveCvFontSizePt } from './cvFonts';
import { adToBs } from './bsDate';
import { buildCvFilename } from './cvPrint';

interface DocxFontConfig {
  name: string;
  ascii: string;
  hAnsi: string;
  cs: string;
  eastAsia: string;
}

function makeDocxLatinFont(latinName: string): DocxFontConfig {
  return {
    name: 'Nirmala UI',
    ascii: latinName,
    hAnsi: latinName,
    cs: 'Mangal',
    eastAsia: 'Nirmala UI',
  };
}

let activeDocxBodyFont: DocxFontConfig = makeDocxLatinFont('Calibri');
let activeDocxHeadingFont: DocxFontConfig = makeDocxLatinFont('Calibri');
let activeDocxScaleRatio = 1;

const DOCX_NEPALI_FONT: DocxFontConfig = {
  name: 'Nirmala UI',
  ascii: 'Nirmala UI',
  hAnsi: 'Nirmala UI',
  cs: 'Mangal',
  eastAsia: 'Nirmala UI',
};

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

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
  options?: {
    bold?: boolean;
    italics?: boolean;
    sizeHalfPt?: number;
    colorHex?: string;
    isHeading?: boolean;
  }
): TextRun {
  const rawHalfPt = options?.sizeHalfPt ?? 22;
  const scaledHalfPt = Math.max(16, Math.round(rawHalfPt * activeDocxScaleRatio));
  const useHeading = Boolean(options?.isHeading || (options?.bold && rawHalfPt >= 24));
  return new TextRun({
    text,
    bold: options?.bold,
    italics: options?.italics,
    size: scaledHalfPt,
    color: options?.colorHex ?? '1F2A37',
    font: hasDevanagari(text)
      ? DOCX_NEPALI_FONT
      : useHeading
        ? activeDocxHeadingFont
        : activeDocxBodyFont,
  });
}

function buildDescriptionParagraphs(
  text: string,
  options?: { sizeHalfPt?: number; spacingAfter?: number; compactLine?: boolean }
): Paragraph[] {
  const size = Math.max(16, options?.sizeHalfPt ?? 22);
  const lines = text.split(/\r?\n/);
  const out: Paragraph[] = [];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const isDeva = hasDevanagari(trimmed);
    // 240 = 1.0x single line; 276 = 1.15x; 288 = 1.2x; 300 = 1.25x; 312 = 1.3x
    const lineSpacing = isDeva ? 300 : options?.compactLine ? 276 : 288;

    const bulletMatch = trimmed.match(/^(?:[-•*]|\u2022|\d+\))\s+(.*)$/);
    if (bulletMatch) {
      out.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment: AlignmentType.LEFT,
          spacing: { after: 60, line: lineSpacing },
          children: [makeTextRun(bulletMatch[1], { sizeHalfPt: size })],
        })
      );
    } else {
      out.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: options?.spacingAfter ?? 90, line: lineSpacing },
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

function cellParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    sizeHalfPt?: number;
    justified?: boolean;
  }
) {
  const line = hasDevanagari(text) ? 288 : 276; // 1.2x Nepali, 1.15x English inside tables
  return new Paragraph({
    alignment: opts?.justified ? AlignmentType.JUSTIFIED : (opts?.align ?? AlignmentType.LEFT),
    spacing: { before: 40, after: 40, line },
    children: [
      makeTextRun(text, {
        bold: opts?.bold,
        sizeHalfPt: Math.max(21, opts?.sizeHalfPt ?? 21), // 10.5pt minimum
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
      top: 95,
      bottom: 95,
      left: 120,
      right: 120,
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

  // Two-column Header + Passport Photo Box (No disclaimer notice)
  const photoCellParagraphs: Paragraph[] = parsedPhoto
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: parsedPhoto.bytes,
              type: parsedPhoto.type,
              transformation: { width: 84, height: 98 },
            }),
          ],
        }),
      ]
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 300, after: 300, line: 288 },
          children: [
            makeTextRun('पासपोर्ट साइज फोटो\nPassport Photo', {
              sizeHalfPt: 21,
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
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 76, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 40, bottom: 80, left: 0, right: 120 },
              children: [
                new Paragraph({
                  spacing: { after: 70, line: 288 },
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
                        spacing: { after: 50, line: 288 },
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
                        spacing: { after: 40, line: 288 },
                        children: [
                          makeTextRun(`आवेदित पद / Post Applied: ${p.headline.trim()}`, {
                            sizeHalfPt: 22,
                            colorHex: '111827',
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 24, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                left: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
                right: { style: BorderStyle.SINGLE, size: 6, color: '000000' },
              },
              margins: { top: 60, bottom: 60, left: 60, right: 60 },
              children: photoCellParagraphs,
            }),
          ],
        }),
      ],
    })
  );

  const sectionBanner = (title: string) =>
    new Paragraph({
      spacing: { before: 190, after: 65, line: 288 },
      keepNext: true,
      children: [makeTextRun(title, { bold: true, sizeHalfPt: 22, colorHex: '000000' })],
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
      cantSplit: true,
      children: [
        makeTableCell([cellParagraph('पूरा नाम (नेपाली / English)', { bold: true })], { widthPct: 34, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(headerNameText || '—')], { widthPct: 66, columnSpan: 3 }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        makeTableCell([cellParagraph('लिङ्ग / Gender', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.gender || '—')], { widthPct: 24 }),
        makeTableCell([cellParagraph('वैवाहिक स्थिति / Marital Status', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.maritalStatus || '—')], { widthPct: 24 }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        makeTableCell([cellParagraph('जन्म मिति / Date of Birth (BS & AD)', { bold: true })], { widthPct: 34, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(dobCombined || '—')], { widthPct: 66, columnSpan: 3 }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        makeTableCell([cellParagraph('नागरिकता नं. / Citizenship No.', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.citizenshipNumber.trim() || '—')], { widthPct: 24 }),
        makeTableCell([cellParagraph('जारी जिल्ला / Issuing District', { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
        makeTableCell([cellParagraph(gov.citizenshipDistrict.trim() || '—')], { widthPct: 24 }),
      ],
    }),
    new TableRow({
      cantSplit: true,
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
        cantSplit: true,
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
          cantSplit: true,
          children: [
            makeTableCell([cellParagraph("बुबाको नाम / Father's Name", { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.fatherName.trim() || '—')], { widthPct: 24 }),
            makeTableCell([cellParagraph("आमाको नाम / Mother's Name", { bold: true })], { widthPct: 26, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(gov.motherName.trim() || '—')], { widthPct: 24 }),
          ],
        }),
        new TableRow({
          cantSplit: true,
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
          cantSplit: true,
          children: [
            makeTableCell([cellParagraph('स्थायी ठेगाना / Permanent Address', { bold: true })], { widthPct: 30, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(formatGovAddress(gov.permanentAddress) || fullAddress || '—')], { widthPct: 70, columnSpan: 3 }),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            makeTableCell([cellParagraph('अस्थायी ठेगाना / Temporary Address', { bold: true })], { widthPct: 30, fillHex: 'F3F4F6' }),
            makeTableCell([cellParagraph(formatGovAddress(gov.temporaryAddress) || fullAddress || '—')], { widthPct: 70, columnSpan: 3 }),
          ],
        }),
        new TableRow({
          cantSplit: true,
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
            cantSplit: true,
            tableHeader: true,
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
                cantSplit: true,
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
            cantSplit: true,
            tableHeader: true,
            children: [
              makeTableCell([cellParagraph('संस्था / Provider', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('विषय / Subject', { bold: true })], { fillHex: 'F3F4F6' }),
              makeTableCell([cellParagraph('अवधि/मिति / Duration & Date', { bold: true })], { fillHex: 'F3F4F6' }),
            ],
          }),
          ...validTrainings.map(
            (t) =>
              new TableRow({
                cantSplit: true,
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
            cantSplit: true,
            tableHeader: true,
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
                cantSplit: true,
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
            cantSplit: true,
            tableHeader: true,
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
              ? buildDescriptionParagraphs(exp.description.trim(), {
                  sizeHalfPt: 21,
                  spacingAfter: 50,
                  compactLine: true,
                })
              : [cellParagraph('—')];
            return new TableRow({
              cantSplit: true,
              children: [
                makeTableCell([cellParagraph(dates || '—', { sizeHalfPt: 21 })]),
                makeTableCell([cellParagraph(exp.organization.trim() || '—', { sizeHalfPt: 21 })]),
                makeTableCell([cellParagraph(exp.jobTitle.trim() || '—', { bold: true, sizeHalfPt: 21 })]),
                makeTableCell([cellParagraph(exp.location.trim() || '—', { sizeHalfPt: 21 })]),
                makeTableCell([cellParagraph(exp.employmentSector || 'Non-Government', { sizeHalfPt: 21 })]),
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
            cantSplit: true,
            tableHeader: true,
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
                cantSplit: true,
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
    children.push(
      ...buildDescriptionParagraphs(gov.keyExperienceStatement.trim(), { sizeHalfPt: 22 })
    );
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
            cantSplit: true,
            children: [
              makeTableCell(
                [cellParagraph(att.checked ? '☑' : '☐', { bold: true, align: AlignmentType.CENTER, sizeHalfPt: 21 })],
                { widthPct: 8 }
              ),
              makeTableCell(
                [cellParagraph(`${att.labelNe} / ${att.label}`, { sizeHalfPt: 21 })],
                { widthPct: 92 }
              ),
            ],
          })
      ),
    })
  );

  // 10. Declaration & Signature Table
  children.push(
    new Paragraph({
      spacing: { before: 200, after: 120, line: 288 },
      alignment: AlignmentType.JUSTIFIED,
      keepNext: true,
      children: [
        makeTextRun(
          'I declare that the above information is true and correct. (माथि उल्लेखित सम्पूर्ण विवरण सत्य र तथ्यपरक छन् भनी घोषणा गर्दछु।)',
          { bold: true, sizeHalfPt: 21, colorHex: '000000' }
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
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              margins: { top: 80, bottom: 80, left: 0, right: 80 },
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
              margins: { top: 80, bottom: 80, left: 80, right: 80 },
              children: [
                new Paragraph({
                  spacing: { before: 240, after: 40, line: 276 },
                  alignment: AlignmentType.CENTER,
                  children: [
                    makeTextRun("आवेदकको दस्तखत / Applicant's Signature", {
                      bold: true,
                      sizeHalfPt: 21,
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
  const isClassic = cv.template === 'classic';
  const isCompact = cv.template === 'compact';
  const hasCustomClassic = isClassic && Boolean(cv.accentHex);
  const tokens = deriveCvColorTokens(resolveCvAccentHex(cv));
  const accentHex =
    isClassic && !hasCustomClassic ? '000000' : tokens.readableAccent.replace('#', '');
  const softHex = isClassic && !hasCustomClassic ? 'F3F4F6' : tokens.softTint.replace('#', '');

  const children: Array<Paragraph | Table> = [];
  const fullAddress = [p.addressText.trim(), p.district ? `${p.district}, Nepal` : '']
    .filter(Boolean)
    .join(', ');
  const contactItems = [p.phone.trim(), p.email.trim(), fullAddress, p.portfolioUrl.trim()].filter(
    Boolean
  );

  const leftHeaderParagraphs: Paragraph[] = [
    new Paragraph({
      spacing: { after: 50, line: 288 },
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
            spacing: { after: 60, line: 288 },
            children: [
              makeTextRun(p.headline.trim(), {
                bold: true,
                sizeHalfPt: 23,
                colorHex: '374151',
              }),
            ],
          }),
        ]
      : []),
    ...(p.showPersonalExtras && (p.dateOfBirth.trim() || p.nationality.trim())
      ? [
          new Paragraph({
            spacing: { after: 40, line: 276 },
            children: [
              makeTextRun(
                [
                  p.dateOfBirth.trim() ? `DOB: ${p.dateOfBirth.trim()}` : '',
                  p.nationality.trim() ? `Nationality: ${p.nationality.trim()}` : '',
                ]
                  .filter(Boolean)
                  .join(' | '),
                { sizeHalfPt: 21, colorHex: '4B5563' }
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
        spacing: { after: 70 },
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
        spacing: { after: 35, line: 276 },
        children: [makeTextRun(c, { sizeHalfPt: 21, colorHex: '374151' })],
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
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 60, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading:
                cv.template === 'modern-blue' || cv.template === 'modern-photo'
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: softHex }
                  : undefined,
              margins: { top: 90, bottom: 110, left: 110, right: 110 },
              children: leftHeaderParagraphs,
            }),
            new TableCell({
              width: { size: 40, type: WidthType.PERCENTAGE },
              borders: NO_BORDERS,
              shading:
                cv.template === 'modern-blue' || cv.template === 'modern-photo'
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: softHex }
                  : undefined,
              margins: { top: 90, bottom: 110, left: 110, right: 110 },
              children: rightHeaderParagraphs,
            }),
          ],
        }),
      ],
    })
  );

  const sectionHeading = (label: string) =>
    new Paragraph({
      spacing: { before: isCompact ? 180 : 230, after: 85, line: 288 },
      keepNext: true,
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 6, color: accentHex },
      },
      children: [
        makeTextRun(label.toUpperCase(), {
          bold: true,
          sizeHalfPt: 22, // 11pt
          colorHex: accentHex,
        }),
      ],
    });

  // Base 11pt (22 half-pt); makeTextRun scales proportionally via activeDocxScaleRatio
  const bodySize = 22;
  const tplDef = getCvTemplateDef(cv.template);
  const isSingleColumn = tplDef.docxMode === 'full';
  const baseOrder: string[] = [...(tplDef.defaultSectionOrder || DEFAULT_CV_SECTION_ORDER)];
  const customOrder = isSingleColumn && Array.isArray(cv.sectionOrder) ? cv.sectionOrder : [];
  const orderedKeys = [
    ...customOrder.filter((k) => baseOrder.includes(k)),
    ...baseOrder.filter((k) => !customOrder.includes(k)),
  ];

  const validExp = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  const validEdu = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  const validLangs = cv.languages.filter((l) => l.name.trim());
  const validTrainings = cv.trainings.filter((t) => t.title.trim() || t.provider.trim());
  const validProjects = cv.projects.filter((pr) => pr.name.trim() || pr.description.trim());
  const validVol = cv.volunteering.filter(
    (v) => v.title.trim() || v.organization.trim() || v.description.trim()
  );
  const validRefs = cv.references.filter((r) => r.name.trim() || r.organization.trim());

  for (const key of orderedKeys) {
    if (key === 'summary' && cv.summary.trim()) {
      children.push(sectionHeading('Professional Summary'));
      children.push(
        ...buildDescriptionParagraphs(cv.summary.trim(), {
          sizeHalfPt: bodySize,
          spacingAfter: isCompact ? 70 : 100,
        })
      );
    } else if (key === 'experience' && validExp.length > 0) {
      children.push(sectionHeading('Work Experience'));
      for (const exp of validExp) {
        const dateSpan =
          exp.dateRangeOverride?.trim() ||
          formatDateSpan(exp.startMonth, exp.startYear, exp.endMonth, exp.endYear, exp.isCurrent);
        children.push(
          new Paragraph({
            spacing: { before: 90, after: 30, line: 288 },
            keepNext: true,
            children: [
              makeTextRun(exp.jobTitle.trim() || 'Role', {
                bold: true,
                sizeHalfPt: bodySize + 1,
                colorHex: '111827',
              }),
              ...(dateSpan
                ? [makeTextRun(`   (${dateSpan})`, { sizeHalfPt: 21, colorHex: '4B5563' })]
                : []),
            ],
          })
        );
        if (exp.organization.trim() || exp.location.trim()) {
          children.push(
            new Paragraph({
              spacing: { after: 50, line: 288 },
              keepNext: true,
              children: [
                makeTextRun(
                  [exp.organization.trim(), exp.location.trim()].filter(Boolean).join(' · '),
                  {
                    bold: true,
                    sizeHalfPt: 21,
                    colorHex: accentHex,
                  }
                ),
              ],
            })
          );
        }
        if (exp.description.trim()) {
          children.push(
            ...buildDescriptionParagraphs(exp.description.trim(), {
              sizeHalfPt: bodySize,
              spacingAfter: isCompact ? 60 : 85,
            })
          );
        }
      }
    } else if (key === 'education' && validEdu.length > 0) {
      children.push(sectionHeading('Education'));
      for (const edu of validEdu) {
        const years = [edu.startYear.trim(), edu.endYear.trim()].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            spacing: { before: 70, after: 30, line: 288 },
            keepNext: true,
            children: [
              makeTextRun(edu.degree.trim() || 'Qualification', {
                bold: true,
                sizeHalfPt: bodySize,
                colorHex: '111827',
              }),
              ...(years
                ? [makeTextRun(`   (${years})`, { sizeHalfPt: 21, colorHex: '4B5563' })]
                : []),
            ],
          })
        );
        if (edu.institution.trim() || edu.faculty?.trim() || edu.grade.trim()) {
          children.push(
            new Paragraph({
              spacing: { after: 60, line: 288 },
              children: [
                makeTextRun(
                  [edu.institution.trim(), edu.faculty?.trim() || '', edu.grade.trim()]
                    .filter(Boolean)
                    .join(' · '),
                  { sizeHalfPt: 21, colorHex: '4B5563' }
                ),
              ],
            })
          );
        }
      }
    } else if (key === 'skills' && validSkills.length > 0) {
      children.push(sectionHeading('Skills'));
      children.push(
        new Paragraph({
          spacing: { after: 80, line: 288 },
          children: [makeTextRun(validSkills.join(' · '), { sizeHalfPt: bodySize })],
        })
      );
    } else if (key === 'languages' && validLangs.length > 0) {
      children.push(sectionHeading('Languages'));
      children.push(
        new Paragraph({
          spacing: { after: 80, line: 288 },
          children: [
            makeTextRun(
              validLangs.map((l) => `${l.name.trim()} (${l.level})`).join(' · '),
              { sizeHalfPt: bodySize }
            ),
          ],
        })
      );
    } else if (key === 'trainings' && validTrainings.length > 0) {
      children.push(sectionHeading('Training & Certifications'));
      for (const t of validTrainings) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 60, line: 288 },
            children: [
              makeTextRun(t.title.trim(), { bold: true, sizeHalfPt: bodySize }),
              ...(t.provider.trim() || t.year.trim() || t.notes.trim()
                ? [
                    makeTextRun(
                      ` — ${[t.provider.trim(), t.duration?.trim() || t.year.trim(), t.notes.trim()]
                        .filter(Boolean)
                        .join(' · ')}`,
                      { sizeHalfPt: 21, colorHex: '4B5563' }
                    ),
                  ]
                : []),
            ],
          })
        );
      }
    } else if (key === 'projects' && validProjects.length > 0) {
      children.push(sectionHeading('Projects'));
      for (const pr of validProjects) {
        children.push(
          new Paragraph({
            spacing: { before: 70, after: 30, line: 288 },
            keepNext: true,
            children: [
              makeTextRun(pr.name.trim(), { bold: true, sizeHalfPt: bodySize }),
              ...(pr.roleOrYear.trim()
                ? [makeTextRun(` (${pr.roleOrYear.trim()})`, { sizeHalfPt: 21, colorHex: '4B5563' })]
                : []),
            ],
          })
        );
        if (pr.url.trim()) {
          children.push(
            new Paragraph({
              spacing: { after: 40, line: 276 },
              children: [makeTextRun(pr.url.trim(), { sizeHalfPt: 21, colorHex: '4B5563' })],
            })
          );
        }
        if (pr.description.trim()) {
          children.push(...buildDescriptionParagraphs(pr.description.trim(), { sizeHalfPt: bodySize }));
        }
      }
    } else if (key === 'volunteering' && validVol.length > 0) {
      children.push(sectionHeading('Volunteering & Achievements'));
      for (const v of validVol) {
        children.push(
          new Paragraph({
            spacing: { before: 70, after: 30, line: 288 },
            keepNext: true,
            children: [
              makeTextRun(v.title.trim(), { bold: true, sizeHalfPt: bodySize }),
              ...(v.organization.trim() || v.year.trim()
                ? [
                    makeTextRun(
                      ` — ${[v.organization.trim(), v.year.trim()].filter(Boolean).join(' · ')}`,
                      { sizeHalfPt: 21, colorHex: '4B5563' }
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
    } else if (key === 'references' && (cv.referencesAvailableOnRequest || validRefs.length > 0)) {
      children.push(sectionHeading('References'));
      if (cv.referencesAvailableOnRequest) {
        children.push(
          new Paragraph({
            spacing: { after: 70, line: 288 },
            children: [makeTextRun('References available on request.', { sizeHalfPt: bodySize })],
          })
        );
      } else {
        for (const r of validRefs) {
          children.push(
            new Paragraph({
              spacing: { after: 60, line: 288 },
              children: [
                makeTextRun(r.name.trim(), { bold: true, sizeHalfPt: bodySize }),
                ...(r.title.trim() || r.organization.trim()
                  ? [
                      makeTextRun(
                        ` — ${[r.title.trim(), r.organization.trim()].filter(Boolean).join(', ')}`,
                        { sizeHalfPt: 21, colorHex: '4B5563' }
                      ),
                    ]
                  : []),
                ...(r.phone.trim() || r.email.trim()
                  ? [
                      makeTextRun(
                        ` | ${[r.phone.trim(), r.email.trim()].filter(Boolean).join(' · ')}`,
                        { sizeHalfPt: 21, colorHex: '4B5563' }
                      ),
                    ]
                  : []),
              ],
            })
          );
        }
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
  const resolvedFontId = resolveCvFontFamilyId(cv);
  const fontOpt = getCvFontOption(resolvedFontId);
  const tplDef = getCvTemplateDef(cv.template);
  const defaultBodyLatin = tplDef.style.headingFont === 'serif' ? 'Georgia' : 'Calibri';
  const defaultHeadingLatin = tplDef.style.headingFont === 'serif' ? 'Georgia' : 'Calibri';
  activeDocxBodyFont = makeDocxLatinFont(
    resolvedFontId === 'template-default' ? defaultBodyLatin : fontOpt.docxBodyFont
  );
  activeDocxHeadingFont = makeDocxLatinFont(
    resolvedFontId === 'template-default' ? defaultHeadingLatin : fontOpt.docxHeadingFont
  );
  activeDocxScaleRatio = resolveCvFontSizePt(cv) / 11;

  const parsedPhoto =
    cv.personal.showPhoto && cv.personal.photoDataUrl
      ? await prepareDocxPhoto(cv.personal.photoDataUrl)
      : null;
  const children =
    cv.template === 'loksewa' || cv.template === 'govt-table' || cv.template === 'govt-biodata'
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
