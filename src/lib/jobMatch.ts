import type { CvDocumentData } from '../types/cv';
import { getJobRequirementsText, type Job, type JobCategory } from '../types/portal';
import { isJobExpired } from './bsDate';
import {
  KATHMANDU_VALLEY_IDS,
  LANGUAGE_SKILL_IDS,
  NEPAL_LOCATIONS,
  SKILL_BY_ID,
  SKILL_DICTIONARY,
} from './skillDictionary';

export type JobDetailLevel = 'rich' | 'limited';
export type MatchBand = 'strong' | 'good' | 'partial' | 'low';

export interface EducationInfo {
  rank: number; // 0 none, 1 SEE/SLC, 2 +2, 3 Diploma/CTEVT/PCL, 4 Bachelor, 5 Master, 6 PhD
  label: string;
}

export interface JobSignals {
  titleTokens: string[];
  category: JobCategory | string;
  requiredSkills: string[]; // canonical skill IDs (excluding languages)
  keywords: string[]; // non-stopword domain tokens from title + requirements
  minYears: number | null;
  education: EducationInfo;
  languages: string[]; // canonical language IDs
  location: string | null;
  detailLevel: JobDetailLevel;
}

export interface CvSignals {
  headlineTokens: string[];
  roleTokens: string[]; // headline + experience job titles
  skills: string[]; // canonical skill IDs (excluding languages)
  keywords: string[]; // normalized content tokens from full CV
  experienceYears: number | null;
  education: EducationInfo;
  languages: string[]; // canonical language IDs
  location: string | null;
  isReadyForMatch: boolean;
}

export interface MatchReasons {
  role: string;
  skills: string;
  experience: string;
  education: string;
  location: string;
}

export interface MatchBreakdown {
  role: number; // 0-100
  skills: number; // 0-100
  experience: number; // 0-100
  education: number; // 0-100
  languages: number; // 0-100
  location: number; // 0-100
}

export interface MatchResult {
  score: number; // 0-100
  band: MatchBand;
  limited: boolean;
  matched: string[]; // human-readable matched skill/keyword labels
  missing: string[]; // human-readable missing skill labels
  extras: string[]; // human-readable CV skills not required by job
  reasons: MatchReasons;
  breakdown: MatchBreakdown;
}

export interface RankedJobMatch {
  job: Job;
  match: MatchResult;
}

const ENGLISH_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'should', 'could', 'can', 'may', 'might', 'must',
  'this', 'that', 'these', 'those', 'it', 'its', 'we', 'our', 'you', 'your', 'they', 'their',
  'not', 'no', 'yes', 'all', 'any', 'both', 'each', 'more', 'most', 'other', 'some', 'such',
  'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'into', 'over', 'after', 'before',
  'between', 'under', 'above', 'about', 'through', 'during', 'within', 'without', 'per', 'etc',
  'job', 'jobs', 'work', 'working', 'role', 'position', 'vacancy', 'apply', 'application',
  'candidate', 'candidates', 'applicant', 'applicants', 'required', 'requirement', 'requirements',
  'responsibilities', 'responsibility', 'experience', 'experiences', 'years', 'year', 'minimum',
  'preferred', 'strong', 'good', 'excellent', 'ability', 'skills', 'skill', 'knowledge',
  'nepal', 'company', 'organization', 'team', 'member', 'staff', 'office', 'level', 'full',
  'time', 'part', 'contract', 'based', 'looking', 'seeking', 'hiring', 'urgent', 'needed',
  'please', 'send', 'email', 'cv', 'resume', 'submit', 'deadline', 'salary', 'negotiable',
]);

const NEPALI_STOPWORDS = new Set([
  'र', 'वा', 'तर', 'पनि', 'मा', 'को', 'का', 'की', 'ले', 'लाई', 'बाट', 'द्वारा', 'सम्म',
  'अनुसार', 'लागि', 'गर्न', 'गर्ने', 'गरेको', 'हुने', 'भएको', 'छ', 'छन्', 'हो', 'हुन्',
  'तथा', 'एवं', 'वा', 'आदि', 'सम्बन्धी', 'बारे', 'यहाँ', 'त्यहाँ', 'यो', 'त्यो', 'यी', 'ती',
  'उम्मेदवार', 'आवेदन', 'पद', 'जागिर', 'काम', 'अनुभव', 'वर्ष', 'नेपाल', 'कार्यालय', 'आवश्यक',
  'योग्यता', 'न्यूनतम', 'कम्तीमा', 'पठाउनुहोस्', 'सम्पर्क', 'तलब', 'सुविधा',
]);

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeDigits(text: string): string {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/** Light English stemming for plurals, -ing, -ed without distorting short/technical words */
export function stemEnglishToken(token: string): string {
  if (!/^[a-z]+$/.test(token) || token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith('ing') && token.length > 5) {
    const base = token.slice(0, -3);
    if (base.endsWith('t') || base.endsWith('n') || base.endsWith('r') || base.endsWith('d')) {
      return base;
    }
    return base;
  }
  if (token.endsWith('ed') && token.length > 4) {
    return token.slice(0, -2);
  }
  if (token.endsWith('es') && token.length > 4 && !token.endsWith('ses')) {
    return token.slice(0, -2);
  }
  if (token.endsWith('s') && token.length > 3 && !token.endsWith('ss') && !token.endsWith('us') && !token.endsWith('is')) {
    return token.slice(0, -1);
  }
  return token;
}

/** Unicode-aware tokenizer supporting English (Latin) and Nepali (Devanagari) */
export function tokenizeText(raw: string): string[] {
  if (!raw) return [];
  const normalized = normalizeDigits(raw).toLowerCase();
  const matches = normalized.match(/[a-z0-9+#.]+|[\u0900-\u097F]+/g);
  if (!matches) return [];

  const out: string[] = [];
  for (const tok of matches) {
    const cleaned = tok.replace(/^\.+|\.+$/g, '');
    if (cleaned.length < 2) continue;
    if (/^\d+$/.test(cleaned)) continue;
    if (ENGLISH_STOPWORDS.has(cleaned) || NEPALI_STOPWORDS.has(cleaned)) continue;
    const stemmed = stemEnglishToken(cleaned);
    if (ENGLISH_STOPWORDS.has(stemmed) || NEPALI_STOPWORDS.has(stemmed)) continue;
    out.push(stemmed);
  }
  return out;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface CompiledSkillPattern {
  id: string;
  isLanguage: boolean;
  regexes: RegExp[];
}

function compileSkillPattern(
  id: string,
  label: string,
  aliases: string[]
): CompiledSkillPattern {
  const allAliases = Array.from(new Set([label, ...aliases].filter((a) => a && a.trim().length > 0)));
  const regexes = allAliases.map((alias) => {
    const lower = alias.trim().toLowerCase();
    const isDeva = /[\u0900-\u097F]/.test(lower);
    const escaped = escapeRegExp(lower);
    if (isDeva) {
      // Devanagari word boundary allowing attached Nepali postpositions (मा, को, ले, लाई, बाट, हरू)
      return new RegExp(
        `(?<![\\u0900-\\u097F])${escaped}(?=(?:मा|को|का|की|ले|लाई|बाट|द्वारा|हरू)?(?![\\u0900-\\u097F]))`,
        'i'
      );
    }
    // Latin word boundary aware of C#, .NET, Node.js, etc.
    const leftBound = /^[a-z0-9]/.test(lower) ? '(?<![a-z0-9])' : '';
    const rightBound = /[a-z0-9]$/.test(lower) ? '(?![a-z0-9])' : '';
    return new RegExp(`${leftBound}${escaped}${rightBound}`, 'i');
  });
  return {
    id,
    isLanguage: LANGUAGE_SKILL_IDS.has(id),
    regexes,
  };
}

const COMPILED_SKILL_PATTERNS: CompiledSkillPattern[] = SKILL_DICTIONARY.map((entry) =>
  compileSkillPattern(entry.id, entry.label, entry.aliases)
);

let extraCompiledSkillPatterns: CompiledSkillPattern[] = [];
const extraSkillLabels = new Map<string, string>();

/**
 * Registers optional admin-defined extra skill terms & aliases (from cvSettings/main)
 * without mutating the built-in dictionary. Safe to call repeatedly.
 */
export function setExtraSkillTerms(
  terms: Array<{ term: string; aliases: string[] }> | undefined | null
): void {
  extraCompiledSkillPatterns = [];
  extraSkillLabels.clear();
  if (!Array.isArray(terms) || terms.length === 0) return;

  const seenIds = new Set<string>(SKILL_DICTIONARY.map((e) => e.id));
  for (const item of terms.slice(0, 300)) {
    const cleanTerm = typeof item?.term === 'string' ? item.term.trim() : '';
    if (!cleanTerm) continue;
    const id = `extra-${cleanTerm
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097F]+/g, '-')
      .replace(/^-+|-+$/g, '')}`;
    if (!id || id === 'extra-' || seenIds.has(id)) continue;
    seenIds.add(id);
    const aliases = Array.isArray(item.aliases)
      ? item.aliases.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
      : [];
    extraSkillLabels.set(id, cleanTerm);
    extraCompiledSkillPatterns.push(compileSkillPattern(id, cleanTerm, aliases));
  }
}

function detectDictionaryMatches(text: string): { skills: string[]; languages: string[] } {
  if (!text || !text.trim()) return { skills: [], languages: [] };
  const normalized = normalizeDigits(text).toLowerCase();
  const skills: string[] = [];
  const languages: string[] = [];

  const scan = (patterns: CompiledSkillPattern[]) => {
    for (const item of patterns) {
      for (const re of item.regexes) {
        if (re.test(normalized)) {
          if (item.isLanguage) {
            languages.push(item.id);
          } else {
            skills.push(item.id);
          }
          break;
        }
      }
    }
  };

  scan(COMPILED_SKILL_PATTERNS);
  if (extraCompiledSkillPatterns.length > 0) {
    scan(extraCompiledSkillPatterns);
  }
  return { skills, languages };
}

function detectEducation(text: string): EducationInfo {
  const norm = normalizeDigits(text).toLowerCase();
  if (/(?:\bph\.?d\b|\bdoctorate\b|विद्यावारिधि)/i.test(norm)) {
    return { rank: 6, label: 'PhD' };
  }
  if (
    /(?:\bmaster(?:'?s)?\b|\bmba\b|\bmbs\b|\bmsc\b|\bm\.?sc\b|\bm\.?a\b|\bmph\b|\bm\.?ed\b|\bm\.?e\b|\bmit\b|\bmca\b|स्नातकोत्तर)/i.test(
      norm
    )
  ) {
    return { rank: 5, label: 'Master' };
  }
  if (
    /(?:\bbachelor(?:'?s)?\b|\bbbs\b|\bbba\b|\bbim\b|\bbit\b|\bbca\b|\bbsc\b|\bb\.?sc\b|\bb\.?e\b|\bb\.?tech\b|\bb\.?a\b|\bb\.?ed\b|\bbph\b|\bb\.?pharm\b|\bbb?m\b|\bbhm\b|\bmbbs\b|\bllb\b|\bgraduate\b|स्नातक)/i.test(
      norm
    )
  ) {
    return { rank: 4, label: 'Bachelor' };
  }
  if (/(?:\bdiploma\b|\bctevt\b|\bpcl\b|\btslc\b|\bcmlt\b|\boverseer\b|डिप्लोमा|प्रमाणपत्र तह)/i.test(norm)) {
    return { rank: 3, label: 'Diploma / CTEVT' };
  }
  if (/(?:\+2\b|\b10\+2\b|\bintermediate\b|\bhigher secondary\b|\bhseb\b|\bneb\b|प्लस टु)/i.test(norm)) {
    return { rank: 2, label: '+2 / Intermediate' };
  }
  if (/(?:\bslc\b|\bsee\b|एसईई|एसएलसी)/i.test(norm)) {
    return { rank: 1, label: 'SEE / SLC' };
  }
  return { rank: 0, label: '' };
}

function detectExperienceYearsFromText(text: string): number | null {
  if (!text) return null;
  const norm = normalizeDigits(text).toLowerCase();
  const matches: number[] = [];

  // English patterns: "2 years", "2+ years", "at least 3 yrs", "2-4 years"
  const enRe = /(\d+(?:\.\d+)?)\s*(?:\+|to|-|–)?\s*(?:\d+(?:\.\d+)?)?\s*(?:years?|yrs?)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = enRe.exec(norm)) !== null) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) {
      matches.push(val);
    }
  }

  // Nepali patterns: "२ वर्ष", "3+ वर्ष", "कम्तीमा 2 वर्ष"
  const neRe = /(\d+(?:\.\d+)?)\s*(?:\+|-|–)?\s*वर्ष/g;
  while ((m = neRe.exec(norm)) !== null) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) {
      matches.push(val);
    }
  }

  if (matches.length === 0) return null;
  return Math.min(...matches);
}

function detectMaxExperienceYearsFromText(text: string): number | null {
  if (!text) return null;
  const norm = normalizeDigits(text).toLowerCase();
  const matches: number[] = [];

  const enRe = /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = enRe.exec(norm)) !== null) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) {
      matches.push(val);
    }
  }
  const neRe = /(\d+(?:\.\d+)?)\s*\+?\s*वर्ष/g;
  while ((m = neRe.exec(norm)) !== null) {
    const val = parseFloat(m[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 40) {
      matches.push(val);
    }
  }
  if (matches.length === 0) return null;
  return Math.max(...matches);
}

function detectLocation(text: string): string | null {
  if (!text) return null;
  const norm = text.toLowerCase();
  for (const loc of NEPAL_LOCATIONS) {
    for (const alias of loc.aliases) {
      if (norm.includes(alias)) return loc.id;
    }
  }
  return null;
}

function uniqueStrings(items: string[]): string[] {
  return Array.from(new Set(items));
}

function parseYearNumber(raw: string): number | null {
  const norm = normalizeDigits(raw || '').trim();
  const m = norm.match(/\b(19\d{2}|20\d{2})\b/);
  if (!m) return null;
  const yr = parseInt(m[1], 10);
  // Convert BS year (e.g. 2075-2090) roughly to AD (-57) if clearly in BS range
  if (yr >= 2040 && yr <= 2120) {
    return yr - 57;
  }
  return yr;
}

function estimateCvExperienceYears(cv: CvDocumentData): number | null {
  const currentYear = new Date().getFullYear();
  let totalYears = 0;
  let parsedAny = false;

  for (const exp of cv.experiences) {
    if (!exp.jobTitle.trim() && !exp.organization.trim() && !exp.description.trim()) continue;
    const startYr = parseYearNumber(exp.startYear);
    if (startYr !== null) {
      const endYr = exp.isCurrent ? currentYear : parseYearNumber(exp.endYear) ?? startYr;
      const span = Math.max(0.5, Math.min(25, endYr - startYr + (endYr === startYr ? 0.5 : 0)));
      totalYears += span;
      parsedAny = true;
    } else if (exp.dateRangeOverride) {
      const years = exp.dateRangeOverride.match(/\b(19\d{2}|20\d{2})\b/g);
      if (years && years.length >= 1) {
        const s = parseYearNumber(years[0]);
        const e = years[1] ? parseYearNumber(years[1]) : currentYear;
        if (s !== null && e !== null) {
          totalYears += Math.max(0.5, Math.min(25, e - s));
          parsedAny = true;
        }
      }
    }
  }

  const phraseYears = detectMaxExperienceYearsFromText(
    [cv.summary, ...cv.experiences.map((e) => e.description)].join(' ')
  );

  if (parsedAny) {
    const rounded = Math.round(totalYears * 10) / 10;
    return phraseYears !== null ? Math.max(rounded, phraseYears) : rounded;
  }
  return phraseYears;
}

const EXPERIENCE_LEVEL_MIN_YEARS: Record<string, number> = {
  'Entry Level': 0,
  'Mid Level': 2,
  'Senior Level': 5,
  Executive: 8,
};

const CATEGORY_HINT_SKILLS: Partial<Record<JobCategory, string[]>> = {
  'Banking & Finance': ['banking', 'accounting'],
  IT: ['software-dev'],
  'NGO/INGO': ['project-mgmt', 'meal'],
  Engineering: ['civil-eng', 'autocad'],
  'Sales & Marketing': ['sales', 'marketing'],
  Health: ['nursing', 'patient-care'],
  Education: ['teaching'],
  Hospitality: ['hospitality'],
  Government: ['lok-sewa', 'public-admin'],
  'Skilled & Field': ['driving', 'office-admin'],
  Other: ['office-admin'],
};

/**
 * Extracts structured matching signals from a Job record.
 */
export function extractJobSignals(job: Job): JobSignals {
  const reqText = getJobRequirementsText(job);
  const descText = (job.description || '').trim();
  const applyText = (job.howToApply || '').trim();
  const combinedText = [job.title, job.category, reqText, descText, applyText]
    .filter(Boolean)
    .join('\n');

  const detailLevel: JobDetailLevel = reqText.length < 120 ? 'limited' : 'rich';
  const titleTokens = uniqueStrings(tokenizeText(job.title));
  const { skills, languages } = detectDictionaryMatches(combinedText);

  const keywords = uniqueStrings(
    tokenizeText([job.title, job.category, reqText, descText.slice(0, 600)].join(' '))
  ).slice(0, 35);

  const minYearsFromText = detectExperienceYearsFromText(`${reqText}\n${descText}`);
  const minYears =
    minYearsFromText !== null
      ? minYearsFromText
      : job.experienceLevel && job.experienceLevel in EXPERIENCE_LEVEL_MIN_YEARS
        ? EXPERIENCE_LEVEL_MIN_YEARS[job.experienceLevel]
        : null;

  const education = detectEducation(`${reqText}\n${descText}`);
  const location = detectLocation(job.location || '');

  return {
    titleTokens,
    category: job.category || '',
    requiredSkills: uniqueStrings(skills),
    keywords,
    minYears,
    education,
    languages: uniqueStrings(languages),
    location,
    detailLevel,
  };
}

/**
 * Extracts structured matching signals from either a CvDocumentData object or plain CV text.
 */
export function extractCvSignals(cvOrText: CvDocumentData | string): CvSignals {
  if (typeof cvOrText === 'string') {
    const text = cvOrText.trim();
    const { skills, languages } = detectDictionaryMatches(text);
    const keywords = uniqueStrings(tokenizeText(text)).slice(0, 80);
    const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
    const headlineTokens = uniqueStrings(tokenizeText(firstLine)).slice(0, 12);
    return {
      headlineTokens,
      roleTokens: headlineTokens,
      skills: uniqueStrings(skills),
      keywords,
      experienceYears: detectMaxExperienceYearsFromText(text),
      education: detectEducation(text),
      languages: uniqueStrings(languages),
      location: detectLocation(text),
      isReadyForMatch: keywords.length >= 4 || skills.length >= 2,
    };
  }

  const cv = cvOrText;
  const p = cv.personal;
  const validSkills = cv.skills.map((s) => s.trim()).filter(Boolean);
  const validExps = cv.experiences.filter(
    (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
  );
  const validEdus = cv.education.filter((e) => e.degree.trim() || e.institution.trim());
  const validLangs = cv.languages.map((l) => l.name.trim()).filter(Boolean);

  const headlineTokens = uniqueStrings(tokenizeText(p.headline || ''));
  const roleTokens = uniqueStrings([
    ...headlineTokens,
    ...validExps.flatMap((e) => tokenizeText(e.jobTitle)),
  ]);

  const fullText = [
    p.headline,
    cv.summary,
    ...validSkills,
    ...validExps.map((e) => `${e.jobTitle} ${e.organization} ${e.description}`),
    ...validEdus.map((e) => `${e.degree} ${e.faculty || ''} ${e.institution}`),
    ...cv.trainings.map((t) => `${t.title} ${t.notes}`),
    ...cv.projects.map((pr) => `${pr.name} ${pr.description}`),
    ...validLangs,
  ]
    .filter(Boolean)
    .join('\n');

  const { skills, languages } = detectDictionaryMatches(fullText);
  const keywords = uniqueStrings(tokenizeText(fullText)).slice(0, 120);
  const education = detectEducation(
    [...validEdus.map((e) => `${e.degree} ${e.faculty || ''}`), cv.summary].join(' ')
  );
  const location =
    detectLocation(p.district || '') ||
    detectLocation(p.addressText || '') ||
    detectLocation(cv.government?.temporaryAddress?.district || '') ||
    detectLocation(cv.government?.permanentAddress?.district || '');

  const hasHeadline = Boolean(p.headline.trim());
  const isReadyForMatch = hasHeadline && (validSkills.length >= 3 || validExps.length >= 1);

  return {
    headlineTokens,
    roleTokens,
    skills: uniqueStrings(skills),
    keywords,
    experienceYears: estimateCvExperienceYears(cv),
    education,
    languages: uniqueStrings(languages),
    location,
    isReadyForMatch,
  };
}

function getSkillLabel(id: string): string {
  return SKILL_BY_ID[id]?.label || extraSkillLabels.get(id) || id;
}

/**
 * Scores keyword/skill overlap between CV signals and Job signals.
 * Weights: Role/Title 30, Skills & Keywords 45, Experience 10, Education 10, Location/Language 5.
 */
export function scoreMatch(cvSignals: CvSignals, jobSignals: JobSignals): MatchResult {
  const cvSkillSet = new Set(cvSignals.skills);
  const cvKeywordSet = new Set(cvSignals.keywords);
  const cvRoleSet = new Set(cvSignals.roleTokens);
  const cvLangSet = new Set(cvSignals.languages);

  const isEmptyCv =
    cvSignals.skills.length === 0 &&
    cvSignals.roleTokens.length === 0 &&
    cvSignals.education.rank === 0 &&
    cvSignals.experienceYears === null &&
    cvSignals.keywords.filter((k) => k !== 'nepali' && k !== 'english').length === 0;

  if (isEmptyCv) {
    return {
      score: 0,
      band: 'low',
      limited: jobSignals.detailLevel === 'limited',
      matched: [],
      missing: jobSignals.requiredSkills.map(getSkillLabel),
      extras: [],
      reasons: {
        role: 'No resume title yet',
        skills: 'No resume skills yet',
        experience: 'No experience listed',
        education: 'No education listed',
        location: 'No location listed',
      },
      breakdown: {
        role: 0,
        skills: 0,
        experience: 0,
        education: 0,
        languages: 0,
        location: 0,
      },
    };
  }

  // 1. Role / Title overlap (30 pts)
  let roleScore = 0;
  let roleFullyMet = false;
  let roleReason = 'Different role focus';

  if (jobSignals.titleTokens.length > 0) {
    const titleHitsInRole = jobSignals.titleTokens.filter((t) => cvRoleSet.has(t));
    const titleHitsInAll = jobSignals.titleTokens.filter((t) => cvKeywordSet.has(t));
    const roleRatio = titleHitsInRole.length / jobSignals.titleTokens.length;
    const allRatio = titleHitsInAll.length / jobSignals.titleTokens.length;

    // Also credit bilingual/synonym canonical skill match in the title (e.g. लेखापाल <-> Accountant)
    const titleSkills = detectDictionaryMatches(jobSignals.titleTokens.join(' ')).skills;
    const titleSkillRatio =
      titleSkills.length > 0
        ? titleSkills.filter((id) => cvSkillSet.has(id)).length / titleSkills.length
        : 0;

    const bestRatio = Math.max(roleRatio, allRatio * 0.72, titleSkillRatio * 0.9);
    roleScore = Math.round(bestRatio * 30);

    // Small category alignment boost if CV has core category skills
    const catHints = CATEGORY_HINT_SKILLS[jobSignals.category as JobCategory] || [];
    if (roleScore < 12 && catHints.some((id) => cvSkillSet.has(id))) {
      roleScore = Math.min(30, roleScore + 10);
    }

    if (bestRatio >= 0.75) {
      roleFullyMet = true;
      roleReason = 'Strong title alignment';
    } else if (roleScore >= 14) {
      roleReason = 'Related role title';
    }
  } else {
    roleScore = 15;
    roleReason = 'General role title';
  }

  // 2. Skills & Keywords overlap (45 pts)
  const matchedSkillIds: string[] = [];
  const missingSkillIds: string[] = [];
  const jobSkillSet = new Set(jobSignals.requiredSkills);

  for (const skillId of jobSignals.requiredSkills) {
    if (cvSkillSet.has(skillId)) {
      matchedSkillIds.push(skillId);
    } else {
      missingSkillIds.push(skillId);
    }
  }

  const extraSkillIds = cvSignals.skills.filter((id) => !jobSkillSet.has(id));
  const matchedKeywords = jobSignals.keywords.filter((kw) => cvKeywordSet.has(kw));

  let skillsScore = 0;
  let skillsFullyMet = false;
  let skillsReason = 'Few overlapping skills';

  if (jobSignals.requiredSkills.length > 0) {
    const dictRatio = matchedSkillIds.length / jobSignals.requiredSkills.length;
    const kwRatio =
      jobSignals.keywords.length > 0
        ? Math.min(1, matchedKeywords.length / Math.min(10, jobSignals.keywords.length))
        : 0;
    skillsScore = Math.round((dictRatio * 0.78 + kwRatio * 0.22) * 45);
    skillsFullyMet = missingSkillIds.length === 0 && matchedSkillIds.length > 0;
    skillsReason =
      matchedSkillIds.length > 0
        ? `Matched ${matchedSkillIds.length} of ${jobSignals.requiredSkills.length} key skills`
        : 'Missing listed skills';
  } else if (jobSignals.keywords.length > 0) {
    const kwRatio = Math.min(1, matchedKeywords.length / Math.min(8, jobSignals.keywords.length));
    skillsScore = Math.round(kwRatio * 40);
    skillsFullyMet = kwRatio >= 0.85;
    skillsReason =
      matchedKeywords.length > 0
        ? `Matched ${matchedKeywords.length} job keywords`
        : 'Limited keyword overlap';
  }

  // 3. Experience (10 pts)
  let expScore = 0;
  let expFullyMet = false;
  let expReason = 'Experience not specified';

  if (jobSignals.minYears === null || jobSignals.minYears === 0) {
    expScore = 10;
    expFullyMet = true;
    expReason = 'Open to entry-level / freshers';
  } else if (cvSignals.experienceYears === null) {
    expScore = 4;
    expReason = `Job asks for ${jobSignals.minYears}+ yrs`;
  } else if (cvSignals.experienceYears >= jobSignals.minYears) {
    expScore = 10;
    expFullyMet = true;
    expReason = `Meets ${jobSignals.minYears}+ yrs requirement`;
  } else {
    const ratio = Math.max(0, cvSignals.experienceYears / jobSignals.minYears);
    expScore = Math.round(ratio * 8);
    expReason = `~${cvSignals.experienceYears} yrs vs ${jobSignals.minYears}+ yrs`;
  }

  // 4. Education (10 pts)
  let eduScore = 0;
  let eduFullyMet = false;
  let eduReason = 'Education not specified';

  if (jobSignals.education.rank === 0) {
    eduScore = 10;
    eduFullyMet = true;
    eduReason = 'No specific degree listed';
  } else if (cvSignals.education.rank === 0) {
    eduScore = 3;
    eduReason = `Job mentions ${jobSignals.education.label}`;
  } else if (cvSignals.education.rank >= jobSignals.education.rank) {
    eduScore = 10;
    eduFullyMet = true;
    eduReason = `Meets ${jobSignals.education.label} level`;
  } else {
    const diff = jobSignals.education.rank - cvSignals.education.rank;
    eduScore = diff === 1 ? 6 : 2;
    eduReason = `${cvSignals.education.label} vs ${jobSignals.education.label}`;
  }

  // 5. Location & Language (5 pts)
  let locScore = 0;
  let locFullyMet = false;
  let locReason = 'Location flexible';

  const jobLoc = jobSignals.location;
  const cvLoc = cvSignals.location;
  let locPoints = 0;
  if (!jobLoc || jobLoc === 'nationwide' || jobLoc === 'remote') {
    locPoints = 3;
    locReason = jobLoc === 'remote' ? 'Remote / flexible' : 'Nationwide / flexible';
  } else if (cvLoc && cvLoc === jobLoc) {
    locPoints = 3;
    locReason = 'Same city / district';
  } else if (
    cvLoc &&
    KATHMANDU_VALLEY_IDS.has(cvLoc) &&
    KATHMANDU_VALLEY_IDS.has(jobLoc)
  ) {
    locPoints = 3;
    locReason = 'Kathmandu Valley match';
  } else if (!cvLoc) {
    locPoints = 1;
    locReason = 'Add location to compare';
  } else {
    locPoints = 0;
    locReason = 'Different city';
  }

  let langPoints = 2;
  if (jobSignals.languages.length > 0) {
    const langHits = jobSignals.languages.filter((l) => cvLangSet.has(l)).length;
    langPoints = Math.round((langHits / jobSignals.languages.length) * 2);
  }
  locScore = Math.min(5, locPoints + langPoints);
  locFullyMet = locScore === 5;

  let totalScore = Math.min(100, Math.max(0, roleScore + skillsScore + expScore + eduScore + locScore));

  // Never return 100 unless every dimension is fully met
  const allMet = roleFullyMet && skillsFullyMet && expFullyMet && eduFullyMet && locFullyMet;
  if (totalScore >= 100 && !allMet) {
    totalScore = 98;
  }

  const limited = jobSignals.detailLevel === 'limited';
  let band: MatchBand;
  if (totalScore >= 75) band = 'strong';
  else if (totalScore >= 55) band = 'good';
  else if (totalScore >= 35) band = 'partial';
  else band = 'low';

  // Cap band at 'good' when job requirements are limited
  if (limited && band === 'strong') {
    band = 'good';
  }

  const matchedLabels = uniqueStrings([
    ...matchedSkillIds.map(getSkillLabel),
    ...matchedKeywords.filter(
      (kw) => !matchedSkillIds.some((id) => getSkillLabel(id).toLowerCase().includes(kw))
    ),
  ]).slice(0, 12);

  const maxSkillsPts = jobSignals.requiredSkills.length > 0 ? 45 : 40;
  const breakdown: MatchBreakdown = {
    role: Math.min(100, Math.max(0, Math.round((roleScore / 30) * 100))),
    skills: Math.min(100, Math.max(0, Math.round((skillsScore / maxSkillsPts) * 100))),
    experience: Math.min(100, Math.max(0, Math.round((expScore / 10) * 100))),
    education: Math.min(100, Math.max(0, Math.round((eduScore / 10) * 100))),
    languages: Math.min(100, Math.max(0, Math.round((langPoints / 2) * 100))),
    location: Math.min(100, Math.max(0, Math.round((locPoints / 3) * 100))),
  };

  return {
    score: totalScore,
    band,
    limited,
    matched: matchedLabels,
    missing: missingSkillIds.map(getSkillLabel),
    extras: extraSkillIds.map(getSkillLabel).slice(0, 12),
    reasons: {
      role: roleReason,
      skills: skillsReason,
      experience: expReason,
      education: eduReason,
      location: locReason,
    },
    breakdown,
  };
}

/**
 * Matches a CV against all open, non-expired published jobs and returns ranked results.
 */
export function matchJobsForCv(
  cvSignals: CvSignals,
  jobs: Job[],
  todayAd: string
): RankedJobMatch[] {
  if (!cvSignals.isReadyForMatch || !Array.isArray(jobs) || jobs.length === 0) {
    return [];
  }

  const openJobs = jobs.filter(
    (job) =>
      job.status === 'published' &&
      job.category !== 'Skilled & Field' &&
      !isJobExpired(job.deadline, todayAd)
  );

  const ranked: RankedJobMatch[] = openJobs.map((job) => {
    const jobSignals = extractJobSignals(job);
    const match = scoreMatch(cvSignals, jobSignals);
    return { job, match };
  });

  ranked.sort((a, b) => {
    if (b.match.score !== a.match.score) return b.match.score - a.match.score;
    if (a.match.limited !== b.match.limited) return a.match.limited ? 1 : -1;
    return a.job.deadline.localeCompare(b.job.deadline);
  });

  return ranked;
}

export interface GroupedMatchSection {
  found: string[];
  missing: string[];
}

export interface MissingSkillGainEstimate {
  skillId: string;
  skill: string;
  estimatedGain: number;
  newScore: number;
  estimateLabel: string;
}

export interface CvImprovementReport {
  skills: GroupedMatchSection;
  experience: GroupedMatchSection;
  education: GroupedMatchSection;
  languages: GroupedMatchSection;
  location: GroupedMatchSection;
  missingSkillGains: MissingSkillGainEstimate[];
  suggestions: string[];
}

function toNepaliNumeral(n: number): string {
  const digits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return String(n).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

/**
 * Re-runs scoreMatch() with each missing required skill temporarily added
 * and returns the estimated point gain ("about +N% (estimate)").
 */
export function estimateMissingSkillGains(
  cvSignals: CvSignals,
  jobSignals: JobSignals,
  baselineMatch: MatchResult,
  lang: 'en' | 'ne' = 'en'
): MissingSkillGainEstimate[] {
  const cvSkillSet = new Set(cvSignals.skills);
  const missingIds = jobSignals.requiredSkills.filter((id) => !cvSkillSet.has(id));
  if (missingIds.length === 0) return [];

  const jobKeywordSet = new Set(jobSignals.keywords);

  return missingIds.map((skillId) => {
    const label = getSkillLabel(skillId);
    const dictEntry = SKILL_BY_ID[skillId];
    const extraTokens = uniqueStrings([
      ...tokenizeText(label),
      ...(dictEntry?.aliases.flatMap((alias) => tokenizeText(alias)) || []),
    ]).filter((tok) => jobKeywordSet.has(tok));

    const augmentedCv: CvSignals = {
      ...cvSignals,
      skills: uniqueStrings([...cvSignals.skills, skillId]),
      keywords: uniqueStrings([...cvSignals.keywords, ...tokenizeText(label), ...extraTokens]),
    };

    const nextMatch = scoreMatch(augmentedCv, jobSignals);
    const estimatedGain = Math.max(0, nextMatch.score - baselineMatch.score);
    const ne = lang === 'ne';

    return {
      skillId,
      skill: label,
      estimatedGain,
      newScore: nextMatch.score,
      estimateLabel: ne
        ? `अनुमानित करिब +${toNepaliNumeral(estimatedGain)}%`
        : `about +${estimatedGain}% (estimate)`,
    };
  });
}

/**
 * Generates grouped found/missing chips, per-skill gain estimates, and 3-6 rule-based
 * improvement suggestions (strictly from missing signals, no AI/LLM calls).
 */
export function buildCvImprovementReport(
  cvSignals: CvSignals,
  jobSignals: JobSignals,
  match: MatchResult,
  jobTitle: string,
  lang: 'en' | 'ne' = 'en'
): CvImprovementReport {
  const ne = lang === 'ne';
  const cvSkillSet = new Set(cvSignals.skills);
  const cvLangSet = new Set(cvSignals.languages);
  const cvRoleSet = new Set(cvSignals.roleTokens);

  // 1. Skills & estimated gains per missing skill
  const foundSkills = jobSignals.requiredSkills
    .filter((id) => cvSkillSet.has(id))
    .map(getSkillLabel);
  const missingSkillGains = estimateMissingSkillGains(cvSignals, jobSignals, match, lang);
  const missingSkills = missingSkillGains.map((item) => item.skill);

  // 2. Experience
  const expFound: string[] = [];
  const expMissing: string[] = [];
  if (jobSignals.minYears !== null && jobSignals.minYears > 0) {
    if (cvSignals.experienceYears !== null) {
      const yrsLabel = ne
        ? `विज्ञापनले ${jobSignals.minYears}+ वर्ष माग्छ; तपाईंको सीभीमा करिब ${cvSignals.experienceYears} वर्ष देखिन्छ`
        : `Job asks ${jobSignals.minYears}+ years; your CV shows about ${cvSignals.experienceYears}`;
      if (cvSignals.experienceYears >= jobSignals.minYears) {
        expFound.push(yrsLabel);
      } else {
        expMissing.push(yrsLabel);
      }
    } else {
      expMissing.push(
        ne
          ? `${jobSignals.minYears}+ वर्षको अनुभव उल्लेख छैन`
          : `${jobSignals.minYears}+ years experience not listed`
      );
    }
  } else if (cvSignals.experienceYears !== null) {
    expFound.push(
      ne
        ? `करिब ${cvSignals.experienceYears} वर्षको अनुभव`
        : `About ${cvSignals.experienceYears} years experience`
    );
  }

  // 3. Education
  const eduFound: string[] = [];
  const eduMissing: string[] = [];
  if (jobSignals.education.rank > 0) {
    if (cvSignals.education.rank >= jobSignals.education.rank) {
      eduFound.push(cvSignals.education.label || jobSignals.education.label);
    } else {
      eduMissing.push(jobSignals.education.label);
    }
  } else if (cvSignals.education.rank > 0) {
    eduFound.push(cvSignals.education.label);
  }

  // 4. Languages
  const langFound = jobSignals.languages
    .filter((id) => cvLangSet.has(id))
    .map(getSkillLabel);
  const langMissing = jobSignals.languages
    .filter((id) => !cvLangSet.has(id))
    .map(getSkillLabel);

  // 5. Location / Role keywords
  const locFound: string[] = [];
  const locMissing: string[] = [];
  if (jobSignals.location && jobSignals.location !== 'nationwide' && jobSignals.location !== 'remote') {
    const locTitle = jobSignals.location.charAt(0).toUpperCase() + jobSignals.location.slice(1);
    const sameValley =
      cvSignals.location !== null &&
      KATHMANDU_VALLEY_IDS.has(cvSignals.location) &&
      KATHMANDU_VALLEY_IDS.has(jobSignals.location);
    if (cvSignals.location === jobSignals.location || sameValley) {
      locFound.push(locTitle);
    } else {
      locMissing.push(locTitle);
    }
  }

  // Rule-based suggestions (3 to 6 short, actionable items)
  const suggestions: string[] = [];

  for (const item of missingSkillGains.slice(0, 3)) {
    const gainNote = item.estimatedGain > 0 ? ` — ${item.estimateLabel}` : '';
    suggestions.push(
      ne
        ? `तपाईंले ${item.skill} प्रयोग गर्नुभएको छ भने सीप खण्डमा थप्नुहोस्${gainNote}।`
        : `Add ${item.skill} if you have used it${gainNote}.`
    );
  }

  const missingTitleWords = jobSignals.titleTokens.filter((t) => !cvRoleSet.has(t));
  if (missingTitleWords.length > 0 && jobTitle.trim()) {
    const cleanTitle = jobTitle.trim().slice(0, 48);
    suggestions.push(
      ne
        ? `यदि यो पद तपाईंको अनुभवसँग मिल्छ भने शीर्षकमा '${cleanTitle}' जस्ता शब्द प्रयोग गर्नुहोस्।`
        : `Use the job title words '${cleanTitle}' in your headline if they match your role.`
    );
  }

  if (jobSignals.minYears !== null && jobSignals.minYears > 0 && cvSignals.experienceYears === null) {
    suggestions.push(
      ne
        ? 'सारांश वा कार्य अनुभवमा आफ्नो कुल अनुभवका वर्षहरू स्पष्ट लेख्नुहोस्।'
        : 'Mention your years of experience clearly in the summary.'
    );
  }

  if (eduMissing.length > 0) {
    suggestions.push(
      ne
        ? `तपाईंले पूरा गर्नुभएको भए ${eduMissing[0]} वा सम्बन्धित शैक्षिक योग्यता उल्लेख गर्नुहोस्।`
        : `Include your ${eduMissing[0]} or equivalent qualification if you hold it.`
    );
  }

  if (langMissing.length > 0) {
    const langs = langMissing.slice(0, 2).join(', ');
    suggestions.push(
      ne
        ? `भाषा खण्डमा ${langs} को दक्षता थप्नुहोस्।`
        : `List ${langs} proficiency in your languages section.`
    );
  }

  if (locMissing.length > 0) {
    suggestions.push(
      ne
        ? `${locMissing[0]} मा काम गर्न सकिने भए आफ्नो ठेगाना वा जिल्ला उल्लेख गर्नुहोस्।`
        : `Add your city or district if you are available to work in ${locMissing[0]}.`
    );
  }

  // Ensure at least 3 helpful suggestions even for strong matches
  if (suggestions.length < 3) {
    if (match.matched.length > 0) {
      suggestions.push(
        ne
          ? 'आफ्नो मुख्य कार्य उपलब्धिहरूमा संख्या वा परिणाम (जस्तै प्रतिशत, बजेट, वा लक्ष्य) जोड्नुहोस्।'
          : 'Back up matched skills with concrete numbers or outcomes in your experience bullets.'
      );
    }
    if (suggestions.length < 3) {
      suggestions.push(
        ne
          ? 'प्रमुख कीवर्डहरू सीप खण्ड र कार्य अनुभव दुवैमा स्वाभाविक रूपमा राख्नुहोस्।'
          : 'Keep key skills visible in both your Skills list and your recent work bullets.'
      );
    }
    if (suggestions.length < 3) {
      suggestions.push(
        ne
          ? 'सफा, एक-कलम वा ATS-मैत्री ढाँचामा बायोडाटा डाउनलोड गर्नुहोस्।'
          : 'Export in a clean, readable A4 layout before applying.'
      );
    }
  }

  return {
    skills: { found: foundSkills, missing: missingSkills },
    experience: { found: expFound, missing: expMissing },
    education: { found: eduFound, missing: eduMissing },
    languages: { found: langFound, missing: langMissing },
    location: { found: locFound, missing: locMissing },
    missingSkillGains,
    suggestions: suggestions.slice(0, 6),
  };
}


