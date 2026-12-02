import type { CvDocumentData } from '../types/cv';

export interface CvFaqItem {
  question: string;
  answer: string;
}

export interface CvTipItem {
  title: string;
  body: string;
}

export const CV_WRITING_TIPS: CvTipItem[] = [
  {
    title: '1. Keep contact details clear and Nepal-ready',
    body: 'Use an active Nepali mobile number (+977 98...), a clean professional email address, and your current district/municipality so HR teams in Kathmandu, Pokhara, or outside the valley can reach you right away.',
  },
  {
    title: '2. Lead with a focused 3 to 4 line summary',
    body: 'Instead of generic phrases like "seeking a challenging career", mention your years of experience, core domain (for example Banking Operations, Full-Stack Development, or INGO Finance), and your key measurable strength.',
  },
  {
    title: '3. Show results under each work experience',
    body: 'Write short action-oriented bullet points mentioning what you handled or improved, such as reconciliation volume, audit compliance, software modules shipped, or field coordination across districts.',
  },
  {
    title: '4. List Nepali boards and universities clearly',
    body: 'Write out your degree level and board/university clearly (such as Tribhuvan University (TU), Kathmandu University (KU), Pokhara University (PU), Purbanchal University, or +2 / NEB). Mention GPA or percentage if it strengthens your profile.',
  },
  {
    title: '5. Keep layout ATS-friendly for banks and IT firms',
    body: 'Many large Nepali commercial banks, INGOs, and tech companies scan CVs with automated tracking tools. Clean headings, clear dates, and selectable PDF text ensure your skills are never skipped.',
  },
  {
    title: '6. Tailor skills and languages to the vacancy',
    body: 'Include relevant tools (Tally, Excel, React, SPSS, KoBoToolbox) and list Nepali, English, or regional languages honestly with your working proficiency level.',
  },
];

export const CV_FAQS: CvFaqItem[] = [
  {
    question: 'Should I add a photo to my CV in Nepal?',
    answer:
      'In Nepal, many banks, hospitality companies, and local private offices still welcome a neat passport-style headshot, while international IT firms and global NGOs often prefer photo-free CVs. You can upload a photo and turn the photo toggle on or off anytime depending on the job you are applying for.',
  },
  {
    question: 'How long should my CV be?',
    answer:
      'For fresh graduates or applicants with under 3 years of experience, a focused 1-page CV works best (try our Compact template). Mid-level and senior professionals can comfortably use 2 A4 pages rather than squeezing text too small.',
  },
  {
    question: 'Is this Resume Builder completely free?',
    answer:
      'Yes. The JobsGhar CV Builder is 100% free with no account sign-up, no watermarks, and unlimited edits and PDF downloads.',
  },
  {
    question: 'Does JobsGhar save or upload my personal CV data?',
    answer:
      'No. Your CV data never leaves your device. Everything is saved automatically inside your own browser localStorage and can be erased anytime using the Clear all data button.',
  },
  {
    question: 'Can I write my CV in Nepali (Devanagari)?',
    answer:
      'Yes. Every text field, preview template, and PDF export uses Noto Sans Devanagari alongside Poppins and Inter so Nepali Unicode text renders and prints cleanly.',
  },
  {
    question: 'Why does Download PDF use the browser print dialog?',
    answer:
      'Printing directly to PDF keeps every word as real selectable text rather than a flattened screenshot image, which helps Applicant Tracking Systems (ATS) read your CV accurately and ensures crisp Devanagari fonts.',
  },
];

export function createEmptyCvData(): CvDocumentData {
  return {
    personal: {
      fullName: '',
      headline: '',
      phone: '',
      email: '',
      district: 'Kathmandu',
      addressText: '',
      portfolioUrl: '',
      photoDataUrl: '',
      showPhoto: true,
      dateOfBirth: '',
      nationality: 'Nepali',
      showPersonalExtras: false,
    },
    summary: '',
    experiences: [],
    education: [],
    skills: [],
    languages: [
      { id: 'lang-1', name: 'Nepali', level: 'Native' },
      { id: 'lang-2', name: 'English', level: 'Fluent' },
    ],
    trainings: [],
    projects: [],
    volunteering: [],
    references: [],
    referencesAvailableOnRequest: true,
    template: 'modern-blue',
    accentColor: 'deep-blue',
    fontSize: 'normal',
  };
}

export function createSampleCvData(): CvDocumentData {
  return {
    personal: {
      fullName: 'Sita Sharma',
      headline: 'Senior Accounts & Finance Officer',
      phone: '+977 9841000000',
      email: 'sita.sharma@example.com',
      district: 'Kathmandu',
      addressText: 'New Baneshwor-10',
      portfolioUrl: 'https://linkedin.com/in/sitasharma-nepal',
      photoDataUrl: '',
      showPhoto: true,
      dateOfBirth: '1997-04-18',
      nationality: 'Nepali',
      showPersonalExtras: false,
    },
    summary:
      'Detail-oriented finance and accounting professional with over 4 years of experience handling VAT/TDS compliance, monthly financial reporting, payroll administration, and statutory audit preparation in Nepal. Proficient in TallyPrime, Swastik Accounting, and advanced Excel modeling for mid-sized enterprises and development organizations.',
    experiences: [
      {
        id: 'exp-sample-1',
        jobTitle: 'Accounts & Finance Officer',
        organization: 'Himalayan Agro Exports Pvt. Ltd.',
        location: 'Kathmandu',
        startMonth: 'Baisakh / Apr',
        startYear: '2022',
        endMonth: '',
        endYear: '',
        isCurrent: true,
        description:
          '- Manage monthly VAT returns, e-TDS filings, and IRD tax reconciliation with 100% on-time compliance.\n- Prepare monthly profit & loss statements, cash-flow forecasts, and bank reconciliations across 4 commercial bank accounts.\n- Coordinate annual external statutory audit and reduced closing cycle time by 4 days.',
      },
      {
        id: 'exp-sample-2',
        jobTitle: 'Junior Accountant',
        organization: 'Pokhara Valley Traders',
        location: 'Kaski (Pokhara)',
        startMonth: 'Jun',
        startYear: '2020',
        endMonth: 'Mar',
        endYear: '2022',
        isCurrent: false,
        description:
          '- Recorded daily sales, purchase invoices, and inventory vouchers in TallyPrime.\n- Handled staff payroll, SSF deposits, and vendor payment schedules for 45+ suppliers.',
      },
    ],
    education: [
      {
        id: 'edu-sample-1',
        degree: 'Master of Business Studies (MBS) – Finance',
        institution: 'Tribhuvan University (Shanker Dev Campus)',
        startYear: '2021',
        endYear: '2023',
        grade: 'GPA 3.68 / 4.0',
      },
      {
        id: 'edu-sample-2',
        degree: 'Bachelor of Business Studies (BBS)',
        institution: 'Tribhuvan University (Prithvi Narayan Campus)',
        startYear: '2016',
        endYear: '2020',
        grade: 'First Division (71%)',
      },
    ],
    skills: [
      'VAT & e-TDS Filing',
      'TallyPrime',
      'Financial Reporting',
      'Advanced Excel',
      'Bank Reconciliation',
      'Payroll & SSF',
      'Audit Coordination',
    ],
    languages: [
      { id: 'lang-s-1', name: 'Nepali', level: 'Native' },
      { id: 'lang-s-2', name: 'English', level: 'Fluent' },
      { id: 'lang-s-3', name: 'Hindi', level: 'Conversational' },
    ],
    trainings: [
      {
        id: 'trn-sample-1',
        title: 'Practical Nepalese Taxation (VAT, TDS & Income Tax)',
        provider: 'Kathmandu Accounting Training Institute',
        year: '2022',
        notes: '60-hour hands-on IRD portal & tax compliance certification',
      },
    ],
    projects: [
      {
        id: 'prj-sample-1',
        name: 'Automated Monthly TDS & Payroll Tracker',
        roleOrYear: 'Excel VBA / 2023',
        url: '',
        description:
          'Designed an Excel-based payroll and tax deduction workbook aligned with Nepal FY 2080/81 income slabs and SSF rules.',
      },
    ],
    volunteering: [
      {
        id: 'vol-sample-1',
        title: 'Financial Literacy Camp Volunteer',
        organization: 'Yuwa Community Initiative, Lalitpur',
        year: '2023',
        description:
          'Facilitated basic budgeting and digital banking workshops for 80+ small business owners.',
      },
    ],
    references: [
      {
        id: 'ref-sample-1',
        name: 'Ramesh Adhikari',
        title: 'Finance Manager',
        organization: 'Himalayan Agro Exports Pvt. Ltd.',
        phone: '+977 9851000000',
        email: 'ramesh.adhikari@example.com',
      },
    ],
    referencesAvailableOnRequest: true,
    template: 'modern-blue',
    accentColor: 'deep-blue',
    fontSize: 'normal',
  };
}
