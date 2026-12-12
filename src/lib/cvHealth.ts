import { normalizeDigits } from './jobMatch';

export type WordCountVerdict = 'too_short' | 'good' | 'too_long';

export interface CvHealthSections {
  contact: boolean;
  summary: boolean;
  experience: boolean;
  education: boolean;
  skills: boolean;
}

export interface CvHealthChecklistItem {
  id:
    | 'email'
    | 'phone'
    | 'summary'
    | 'experience'
    | 'education'
    | 'skills'
    | 'word_count'
    | 'dates'
    | 'bullets';
  status: 'pass' | 'warn';
  label: string;
  detail: string;
}

export interface CvHealthResult {
  score: number; // 0-100
  sections: CvHealthSections;
  hasEmail: boolean;
  hasPhone: boolean;
  wordCount: number;
  wordCountVerdict: WordCountVerdict;
  experienceYears: number | null;
  hasDates: boolean;
  hasBullets: boolean;
  bulletCount: number;
  checklist: CvHealthChecklistItem[];
}

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

const NEPAL_PHONE_RE =
  /(?:\+?977[\s\-]?)?(?:0?9[678]\d[\s\-]?\d{3}[\s\-]?\d{4}|0?\d{1,2}[\s\-]?\d{6,7})(?!\d)/;
const GENERIC_PHONE_RE = /(?:\+?\d[\d\s\-()]{6,15}\d)/g;

const CONTACT_HEADING_RE =
  /(?:^|\n)\s*(?:#{1,3}\s*)?(?:(?:contact(?:\s+details|\s+info(?:rmation)?)?|personal\s+details)\b|सम्पर्क(?:\s*विवरण)?|व्यक्तिगत\s*विवरण|ठेगाना)(?=[\s:|\-–—]|$)/im;

const SUMMARY_HEADING_RE =
  /(?:^|\n)\s*(?:#{1,3}\s*)?(?:(?:summary|profile|professional\s+summary|executive\s+summary|career\s+objective|objective|about\s+me)\b|परिचय|उद्देश्य|सारांश|करियर\s*उद्देश्य)(?=[\s:|\-–—]|$)/im;

const EXPERIENCE_HEADING_RE =
  /(?:^|\n)\s*(?:#{1,3}\s*)?(?:(?:work\s+experience|professional\s+experience|employment(?:\s+history)?|career\s+history|work\s+history|experience)\b|कार्य\s*अनुभव|कार्य\s*विवरण|अनुभव|रोजगारी\s*विवरण)(?=[\s:|\-–—]|$)/im;

const EDUCATION_HEADING_RE =
  /(?:^|\n)\s*(?:#{1,3}\s*)?(?:(?:education|academic(?:\s+qualifications?|\s+background)?|qualifications?)\b|शिक्षा|शैक्षिक\s*योग्यता|शैक्षिक\s*विवरण)(?=[\s:|\-–—]|$)/im;

const EDUCATION_DEGREE_RE =
  /\b(?:ph\.?d|master(?:'?s)?|mba|mbs|msc|bachelor(?:'?s)?|bbs|bba|bit|bca|bsc|b\.?e|b\.?tech|diploma|ctevt|intermediate|\+2|10\+2|slc|see|tribhuvan\s+university|kathmandu\s+university|pokhara\s+university)\b|स्नातकोत्तर|स्नातक|डिप्लोमा|एसईई|एसएलसी|विश्वविद्यालय/i;

const SKILLS_HEADING_RE =
  /(?:^|\n)\s*(?:#{1,3}\s*)?(?:(?:key\s+skills|technical\s+skills|core\s+skills|core\s+competencies|skills)\b|सीपहरू|सीप|दक्षता|मुख्य\s*सीप)(?=[\s:|\-–—]|$)/im;

const BULLET_LINE_RE = /^\s*(?:[-–—*•●▪◦‣]|\d+[.)])\s+\S/gm;

const DATE_PRESENCE_RE =
  /\b(?:19\d{2}|20\d{2})\b|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|baisakh|jestha|ashadh|shrawan|bhadra|ashwin|kartik|mangsir|poush|magh|falgun|chaitra)\s*['’]?\d{2,4}|(?:वैशाख|जेठ|असार|साउन|भदौ|असोज|कात्तिक|मंसिर|पुस|माघ|फागुन|चैत)/i;

const YEAR_RANGE_RE =
  /\b(19\d{2}|20\d{2})\s*(?:-|–|—|to|देखि)\s*(19\d{2}|20\d{2}|(?:present|current|now|till\s+date)\b|हाल(?:सम्म)?)(?=[\s),.;\]\-–—]|$)/gi;

const MONTHS_OR_NE_SPAN_RE =
  /(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:(?:years?|yrs?)\b|वर्ष)(?=[\s,.;:कोमा]|$)/gi;

function detectPhone(normText: string): boolean {
  if (NEPAL_PHONE_RE.test(normText)) return true;
  const matches = normText.match(GENERIC_PHONE_RE) || [];
  for (const raw of matches) {
    // Reject obvious year ranges like "2020 - 2024" or "2078-2081"
    if (/^\s*(?:19|20)\d{2}\s*[-–]\s*(?:19|20)\d{2}\s*$/.test(raw)) continue;
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      return true;
    }
  }
  return false;
}

function toADYear(yr: number, currentAdYear: number): number {
  if (yr >= 2040 && yr <= 2120) {
    return yr - 57;
  }
  return Math.min(currentAdYear, yr);
}

function estimateExperienceYears(normText: string): number | null {
  const currentAdYear = new Date().getFullYear();

  let explicitMax: number | null = null;
  let m: RegExpExecArray | null;
  const phraseRe = new RegExp(MONTHS_OR_NE_SPAN_RE.source, 'gi');
  while ((m = phraseRe.exec(normText)) !== null) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val > 0 && val <= 45) {
      explicitMax = explicitMax === null ? val : Math.max(explicitMax, val);
    }
  }

  // Scan line-by-line so we skip date ranges inside an Education section
  const lines = normText.split(/\r?\n/);
  let currentSection: 'other' | 'experience' | 'education' = 'other';
  let spanTotal = 0;
  let spanFound = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (
      /^(?:#{1,3}\s*)?(?:(?:work\s+experience|professional\s+experience|employment(?:\s+history)?|experience)\b|कार्य\s*अनुभव|कार्य\s*विवरण|अनुभव)(?=[\s:|\-–—]|$)/i.test(
        trimmed
      )
    ) {
      currentSection = 'experience';
      continue;
    }
    if (
      /^(?:#{1,3}\s*)?(?:(?:education|academic(?:\s+qualifications?|\s+background)?|qualifications?)\b|शिक्षा|शैक्षिक\s*योग्यता|शैक्षिक\s*विवरण)(?=[\s:|\-–—]|$)/i.test(
        trimmed
      )
    ) {
      currentSection = 'education';
      continue;
    }
    if (
      /^(?:#{1,3}\s*)?(?:(?:skills|summary|profile|languages|certifications|projects|references)\b|सीपहरू|सीप|परिचय|भाषा|तालिम)(?=[\s:|\-–—]|$)/i.test(
        trimmed
      )
    ) {
      currentSection = 'other';
      continue;
    }

    if (currentSection === 'education') continue;
    if (currentSection === 'other' && EDUCATION_DEGREE_RE.test(trimmed)) continue;

    const rangeRe = new RegExp(YEAR_RANGE_RE.source, 'gi');
    let rm: RegExpExecArray | null;
    while ((rm = rangeRe.exec(trimmed)) !== null) {
      const startRaw = parseInt(rm[1], 10);
      const endToken = rm[2].toLowerCase();
      const startAd = toADYear(startRaw, currentAdYear);
      const endAd = /^(?:19|20)\d{2}$/.test(endToken)
        ? toADYear(parseInt(endToken, 10), currentAdYear)
        : currentAdYear;
      if (endAd >= startAd) {
        const span = Math.max(0.5, Math.min(25, endAd - startAd + (endAd === startAd ? 0.5 : 0)));
        spanTotal += span;
        spanFound = true;
      }
    }
  }

  if (spanFound) {
    const rounded = Math.round(Math.min(45, spanTotal) * 10) / 10;
    return explicitMax !== null ? Math.max(rounded, explicitMax) : rounded;
  }
  return explicitMax;
}

function toNepaliDigits(value: number): string {
  const digits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

/**
 * Evaluates structural and formatting health of plain English or Nepali CV text
 * without network or AI calls.
 */
export function evaluateCvHealth(
  cvText: string,
  lang: 'en' | 'ne' = 'en'
): CvHealthResult {
  const raw = (cvText || '').trim();
  const norm = normalizeDigits(raw);
  const ne = lang === 'ne';

  if (!raw) {
    return {
      score: 0,
      sections: {
        contact: false,
        summary: false,
        experience: false,
        education: false,
        skills: false,
      },
      hasEmail: false,
      hasPhone: false,
      wordCount: 0,
      wordCountVerdict: 'too_short',
      experienceYears: null,
      hasDates: false,
      hasBullets: false,
      bulletCount: 0,
      checklist: [
        {
          id: 'email',
          status: 'warn',
          label: ne ? 'इमेल ठेगाना' : 'Email address',
          detail: ne ? 'स्पष्ट इमेल ठेगाना थप्नुहोस्' : 'Add a valid email address',
        },
        {
          id: 'phone',
          status: 'warn',
          label: ne ? 'फोन नम्बर' : 'Phone number',
          detail: ne ? 'सम्पर्क फोन नम्बर थप्नुहोस्' : 'Add a contact phone number',
        },
        {
          id: 'summary',
          status: 'warn',
          label: ne ? 'परिचय / सारांश' : 'Summary section',
          detail: ne ? '२–३ हरफको परिचय लेख्नुहोस्' : 'Add a brief 2-3 line career summary',
        },
        {
          id: 'experience',
          status: 'warn',
          label: ne ? 'कार्य अनुभव' : 'Experience section',
          detail: ne ? 'कार्य अनुभव वा इन्टर्नशिप राख्नुहोस्' : 'Include work experience or internships',
        },
        {
          id: 'education',
          status: 'warn',
          label: ne ? 'शैक्षिक योग्यता' : 'Education section',
          detail: ne ? 'शिक्षा तथा डिग्री उल्लेख गर्नुहोस्' : 'List your degrees and institutions',
        },
        {
          id: 'skills',
          status: 'warn',
          label: ne ? 'सीपहरू' : 'Skills section',
          detail: ne ? 'मुख्य सीपहरूको सूची थप्नुहोस्' : 'Add a dedicated list of key skills',
        },
        {
          id: 'word_count',
          status: 'warn',
          label: ne ? 'शब्द संख्या' : 'Word count',
          detail: ne ? 'धेरै छोटो (० शब्द)' : 'Too short (0 words)',
        },
        {
          id: 'dates',
          status: 'warn',
          label: ne ? 'मितिहरू' : 'Dates present',
          detail: ne ? 'सुरु र अन्त्य वर्ष उल्लेख गर्नुहोस्' : 'Add years for experience and education',
        },
        {
          id: 'bullets',
          status: 'warn',
          label: ne ? 'बुलेट बुँदाहरू' : 'Bullet points',
          detail: ne ? 'मुख्य काम बुलेट (-) मा लेख्नुहोस्' : 'Use bullet points for responsibilities',
        },
      ],
    };
  }

  const hasEmail = EMAIL_RE.test(norm);
  const hasPhone = detectPhone(norm);

  const sections: CvHealthSections = {
    contact: hasEmail || hasPhone || CONTACT_HEADING_RE.test(norm),
    summary: SUMMARY_HEADING_RE.test(norm),
    experience:
      EXPERIENCE_HEADING_RE.test(norm) ||
      /\bworked\s+(?:as|at)\b|कार्यरत/i.test(norm),
    education: EDUCATION_HEADING_RE.test(norm) || EDUCATION_DEGREE_RE.test(norm),
    skills: SKILLS_HEADING_RE.test(norm),
  };

  const words = norm.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const wordCountVerdict: WordCountVerdict =
    wordCount < 120 ? 'too_short' : wordCount > 900 ? 'too_long' : 'good';

  const experienceYears = estimateExperienceYears(norm);
  const hasDates = DATE_PRESENCE_RE.test(norm);

  const bulletMatches = norm.match(BULLET_LINE_RE) || [];
  const bulletCount = bulletMatches.length;
  const hasBullets = bulletCount >= 2;

  let score = 0;
  if (hasEmail) score += 14;
  if (hasPhone) score += 14;
  if (sections.summary) score += 10;
  if (sections.experience) score += 12;
  if (sections.education) score += 10;
  if (sections.skills) score += 10;
  if (wordCountVerdict === 'good') score += 14;
  else if (wordCountVerdict === 'too_long') score += 8;
  else if (wordCount >= 40) score += 4;
  if (hasDates) score += 8;
  if (hasBullets) score += 8;

  score = Math.min(100, Math.max(0, score));

  const wcText = ne ? toNepaliDigits(wordCount) : String(wordCount);
  const bcText = ne ? toNepaliDigits(bulletCount) : String(bulletCount);
  const expYearsText =
    experienceYears !== null
      ? ne
        ? toNepaliDigits(experienceYears)
        : String(experienceYears)
      : '';

  const checklist: CvHealthChecklistItem[] = [
    {
      id: 'email',
      status: hasEmail ? 'pass' : 'warn',
      label: ne ? 'इमेल ठेगाना' : 'Email address',
      detail: hasEmail
        ? ne
          ? 'इमेल भेटियो'
          : 'Email found'
        : ne
          ? 'सम्पर्क इमेल थप्नुहोस्'
          : 'Add a contact email',
    },
    {
      id: 'phone',
      status: hasPhone ? 'pass' : 'warn',
      label: ne ? 'फोन नम्बर' : 'Phone number',
      detail: hasPhone
        ? ne
          ? 'फोन नम्बर भेटियो'
          : 'Phone number found'
        : ne
          ? 'मोबाइल वा फोन नम्बर थप्नुहोस्'
          : 'Add a phone number',
    },
    {
      id: 'summary',
      status: sections.summary ? 'pass' : 'warn',
      label: ne ? 'परिचय / सारांश' : 'Summary section',
      detail: sections.summary
        ? ne
          ? 'परिचय खण्ड समावेश छ'
          : 'Summary section included'
        : ne
          ? 'छोटो करियर परिचय थप्नुहोस्'
          : 'Add a short career summary',
    },
    {
      id: 'experience',
      status: sections.experience ? 'pass' : 'warn',
      label: ne ? 'कार्य अनुभव' : 'Experience section',
      detail: sections.experience
        ? experienceYears !== null
          ? ne
            ? `अनुभव खण्ड छ (करिब ${expYearsText} वर्ष)`
            : `Experience listed (~${expYearsText} yrs)`
          : ne
            ? 'कार्य अनुभव खण्ड समावेश छ'
            : 'Experience section included'
        : ne
          ? 'कार्य अनुभव वा इन्टर्नशिप थप्नुहोस्'
          : 'Add an experience or internship section',
    },
    {
      id: 'education',
      status: sections.education ? 'pass' : 'warn',
      label: ne ? 'शैक्षिक योग्यता' : 'Education section',
      detail: sections.education
        ? ne
          ? 'शैक्षिक विवरण भेटियो'
          : 'Education details included'
        : ne
          ? 'शैक्षिक योग्यता उल्लेख गर्नुहोस्'
          : 'Add your education details',
    },
    {
      id: 'skills',
      status: sections.skills ? 'pass' : 'warn',
      label: ne ? 'सीपहरू' : 'Skills section',
      detail: sections.skills
        ? ne
          ? 'सीप खण्ड समावेश छ'
          : 'Skills section included'
        : ne
          ? 'छुट्टै सीप खण्ड राख्नुहोस्'
          : 'Add a clear skills section',
    },
    {
      id: 'word_count',
      status: wordCountVerdict === 'good' ? 'pass' : 'warn',
      label: ne ? 'शब्द संख्या' : 'Word count',
      detail:
        wordCountVerdict === 'good'
          ? ne
            ? `उचित लम्बाइ (${wcText} शब्द)`
            : `Good length (${wcText} words)`
          : wordCountVerdict === 'too_short'
            ? ne
              ? `धेरै छोटो (${wcText} शब्द — १२०+ शब्द राम्रो)`
              : `Too short (${wcText} words — aim for 120-900)`
            : ne
              ? `धेरै लामो (${wcText} शब्द — ९०० भित्र राख्नुहोस्)`
              : `Too long (${wcText} words — trim under 900)`,
    },
    {
      id: 'dates',
      status: hasDates ? 'pass' : 'warn',
      label: ne ? 'मितिहरू' : 'Dates present',
      detail: hasDates
        ? ne
          ? 'वर्ष र मिति उल्लेख छ'
          : 'Years/dates included'
        : ne
          ? 'काम र शिक्षाको वर्ष उल्लेख गर्नुहोस्'
          : 'Include start/end years for jobs and study',
    },
    {
      id: 'bullets',
      status: hasBullets ? 'pass' : 'warn',
      label: ne ? 'बुलेट बुँदाहरू' : 'Bullet points',
      detail: hasBullets
        ? ne
          ? `${bcText} बुलेट बुँदा प्रयोग गरिएको`
          : `${bcText} bullet points used`
        : ne
          ? 'काम र उपलब्धि बुलेट (-) मा लेख्नुहोस्'
          : 'Use bullet points (-) for key achievements',
    },
  ];

  return {
    score,
    sections,
    hasEmail,
    hasPhone,
    wordCount,
    wordCountVerdict,
    experienceYears,
    hasDates,
    hasBullets,
    bulletCount,
    checklist,
  };
}

/**
 * Formats a structured resume builder draft into clean plain text in memory
 * so evaluateCvHealth() can inspect contact info, sections, dates, and bullets.
 */
export function cvDocumentToPlainText(cv: {
  personal?: {
    fullName?: string;
    headline?: string;
    email?: string;
    phone?: string;
    address?: string;
    district?: string;
  };
  summary?: string;
  experiences?: Array<{
    jobTitle?: string;
    organization?: string;
    location?: string;
    startMonth?: string;
    startYear?: string;
    endMonth?: string;
    endYear?: string;
    isCurrent?: boolean;
    description?: string;
  }>;
  education?: Array<{
    degree?: string;
    institution?: string;
    location?: string;
    startYear?: string;
    endYear?: string;
    gradeOrDivision?: string;
  }>;
  skills?: string[];
  languages?: Array<{ name?: string; level?: string }>;
}): string {
  const lines: string[] = [];
  const p = cv.personal || {};
  if (p.fullName?.trim()) lines.push(p.fullName.trim());
  if (p.headline?.trim()) lines.push(p.headline.trim());

  const contactParts = [p.email, p.phone, p.address, p.district]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
  if (contactParts.length > 0) {
    lines.push('Contact');
    lines.push(contactParts.join(' | '));
  }

  if (cv.summary?.trim()) {
    lines.push('', 'Summary', cv.summary.trim());
  }

  const exps = Array.isArray(cv.experiences)
    ? cv.experiences.filter(
        (e) => Boolean(e?.jobTitle?.trim() || e?.organization?.trim() || e?.description?.trim())
      )
    : [];
  if (exps.length > 0) {
    lines.push('', 'Work Experience');
    for (const exp of exps) {
      const header = [exp.jobTitle, exp.organization, exp.location]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean)
        .join(' — ');
      const start = [exp.startMonth, exp.startYear].filter(Boolean).join(' ').trim();
      const end = exp.isCurrent
        ? 'Present'
        : [exp.endMonth, exp.endYear].filter(Boolean).join(' ').trim();
      const range = start || end ? ` (${start || ''}${start && end ? ' - ' : ''}${end || ''})` : '';
      if (header || range) lines.push(`${header}${range}`.trim());
      if (exp.description?.trim()) {
        for (const row of exp.description.split(/\r?\n/)) {
          const clean = row.trim();
          if (!clean) continue;
          lines.push(/^[-*•]/.test(clean) ? clean : `- ${clean}`);
        }
      }
    }
  }

  const edus = Array.isArray(cv.education)
    ? cv.education.filter((ed) => Boolean(ed?.degree?.trim() || ed?.institution?.trim()))
    : [];
  if (edus.length > 0) {
    lines.push('', 'Education');
    for (const ed of edus) {
      const parts = [ed.degree, ed.institution, ed.location]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean)
        .join(', ');
      const years = [ed.startYear, ed.endYear].filter(Boolean).join(' - ');
      const line = [parts, years ? `(${years})` : '', ed.gradeOrDivision || '']
        .filter(Boolean)
        .join(' ');
      if (line) lines.push(line);
    }
  }

  const skills = Array.isArray(cv.skills)
    ? cv.skills.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
    : [];
  if (skills.length > 0) {
    lines.push('', 'Skills', skills.join(', '));
  }

  const langs = Array.isArray(cv.languages)
    ? cv.languages
        .filter((l) => Boolean(l?.name?.trim()))
        .map((l) => (l.level ? `${l.name} (${l.level})` : String(l.name)))
    : [];
  if (langs.length > 0) {
    lines.push('', 'Languages', langs.join(', '));
  }

  return lines.join('\n').trim();
}

