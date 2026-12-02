import type { CvAttachmentItem, CvDocumentData, CvGovernmentDetails } from '../types/cv';

export interface CvFaqItem {
  question: string;
  answer: string;
}

export interface CvTipItem {
  title: string;
  body: string;
}

export function createDefaultAttachments(): CvAttachmentItem[] {
  return [
    {
      id: 'att-citizenship',
      label: 'Nepali Citizenship Certificate copy (self-attested)',
      labelNe: 'नेपाली नागरिकताको प्रमाणपत्रको प्रतिलिपि',
      checked: true,
    },
    {
      id: 'att-education',
      label: 'Educational qualification certificates & equivalence (if foreign degree)',
      labelNe: 'शैक्षिक योग्यताका प्रमाणपत्रहरू र समकक्षता (आवश्यक भएमा)',
      checked: true,
    },
    {
      id: 'att-training',
      label: 'Training & skill certificates',
      labelNe: 'तालिम तथा सीप विकास प्रमाणपत्रहरू',
      checked: false,
    },
    {
      id: 'att-experience',
      label: 'Work experience certificates',
      labelNe: 'कार्य अनुभवका प्रमाणपत्रहरू',
      checked: false,
    },
    {
      id: 'att-character',
      label: 'Character certificate (if requested in notice)',
      labelNe: 'चरित्र प्रमाणपत्र (आवश्यक भएमा)',
      checked: false,
    },
    {
      id: 'att-photo',
      label: 'Recent passport-size photographs',
      labelNe: 'हालसालै खिचिएको पासपोर्ट साइजको फोटो',
      checked: true,
    },
    {
      id: 'att-signature',
      label: 'Signed declaration page / self-attestation',
      labelNe: 'दस्तखत सहितको स्व-घोषणा',
      checked: true,
    },
  ];
}

export function createEmptyGovernmentDetails(): CvGovernmentDetails {
  return {
    fullNameNepali: '',
    gender: '',
    dobBs: '',
    citizenshipNumber: '',
    citizenshipDistrict: 'Kathmandu',
    citizenshipIssueDateBs: '',
    citizenshipIssueDateAd: '',
    maritalStatus: '',
    fatherName: '',
    motherName: '',
    grandfatherName: '',
    spouseName: '',
    permanentAddress: {
      province: 'Bagmati Province',
      district: 'Kathmandu',
      localLevel: '',
      wardNo: '',
      tole: '',
    },
    temporaryAddress: {
      province: '',
      district: '',
      localLevel: '',
      wardNo: '',
      tole: '',
    },
    showInclusionFields: false,
    inclusionGroup: '',
    disabilityStatus: '',
    trainingsDelivered: [],
    keyExperienceStatement: '',
    declarationDate: '',
    attachments: createDefaultAttachments(),
  };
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
    title: '5. Keep layout clean for banks, INGOs, and IT firms',
    body: 'Many large Nepali commercial banks, INGOs, and tech companies screen CVs carefully or ask for Word and PDF copies. Clear headings, justified paragraphs, and consistent dates keep your CV readable everywhere.',
  },
  {
    title: '6. Tailor skills and languages to the vacancy',
    body: 'Include relevant tools (Tally, Excel, React, SPSS, KoBoToolbox) and list Nepali, English, or regional languages honestly with your speaking, reading, and writing level.',
  },
];

export const GOVERNMENT_JOB_TIPS: CvTipItem[] = [
  {
    title: '1. Keep Nepali and English details matching your citizenship',
    body: 'Write your full name in Devanagari and English, father’s and mother’s names, grandfather’s name, citizenship number, and date of birth (BS & AD) exactly as printed on your Nepali citizenship certificate and SLC/SEE mark sheet.',
  },
  {
    title: '2. Arrange equivalence certificates early if you studied abroad',
    body: 'Degrees completed outside Nepal require an official equivalence certificate (समकक्षता) from Tribhuvan University or CDC/NEB before the application deadline. Keep a scanned copy ready.',
  },
  {
    title: '3. Verify inclusion group documents only when claiming quota seats',
    body: 'If applying under an inclusion group (महिला, आदिवासी जनजाति, मधेसी, दलित, अपाङ्गता, वा पिछडिएको क्षेत्र), obtain the certified recommendation letter from the designated authority as stated in the notice.',
  },
  {
    title: '4. Separate government and non-government work experience',
    body: 'List your most recent position first with exact start and end dates in BS or AD, duty station, organization type, and concise duties matching the experience criteria in the vacancy.',
  },
  {
    title: '5. Prepare clear self-attested copies and passport photos',
    body: 'Government offices, local levels (स्थानीय तह), public corporations (संस्थान), and contract boards usually ask for recent passport-size photos and self-attested photocopies of every transcript and experience letter.',
  },
  {
    title: '6. Keep your key experience statement focused on one page',
    body: 'When a vacancy asks for a statement of key experience and qualifications, highlight relevant service rules, project delivery, and administrative skills in clear justified paragraphs.',
  },
  {
    title: '7. Check notice rules before submitting',
    body: 'Always verify the official advertisement number, post code, required fee receipt, and signature format required by the recruiting ministry, municipality, or public body.',
  },
];

export const CV_FAQS: CvFaqItem[] = [
  {
    question: 'Should I add a photo to my CV in Nepal?',
    answer:
      'In Nepal, government offices, banks, and many local companies expect a neat passport-size photo, while international IT firms and global NGOs often prefer photo-free CVs. You can upload a photo once and turn the photo toggle on or off depending on the vacancy.',
  },
  {
    question: 'Should I download PDF, Word (.docx), or use Print CV?',
    answer:
      'Use Download PDF when sending applications by email or uploading to job portals so formatting stays locked on every screen. Use Download Word (.docx) if you want to edit text further in MS Word or Google Docs, and use Print CV for crisp paper copies with selectable text.',
  },
  {
    question: 'Can I use the Nepal Government (Loksewa style) template for PSC applications?',
    answer:
      'Lok Sewa Aayog (Public Service Commission) competitive exam applications are filled in directly on their official online portal. You can use this template as a complete preparation sheet to keep your BS/AD dates, family details, and tables ready, or as a clean CV for government offices, municipalities, and public corporations that accept their own CV format.',
  },
  {
    question: 'Is this Resume Builder completely free?',
    answer:
      'Yes. The JobsGhar CV Builder is 100% free with no sign-up, no watermarks, and unlimited PDF, Word (.docx), and print exports.',
  },
  {
    question: 'Does JobsGhar save or upload my personal CV data?',
    answer:
      'No. Your CV details, citizenship fields, and photo never leave your device. Everything is auto-saved inside your own browser localStorage and can be erased anytime using the Clear all data button.',
  },
  {
    question: 'Can I write my CV in Nepali (Devanagari)?',
    answer:
      'Yes. Every input box, preview template, PDF, Word (.docx) file, and print sheet supports Nepali Unicode (Devanagari) alongside English using Noto Sans Devanagari.',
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
      {
        id: 'lang-1',
        name: 'Nepali',
        level: 'Native',
        speaking: 'Good',
        reading: 'Good',
        writing: 'Good',
      },
      {
        id: 'lang-2',
        name: 'English',
        level: 'Fluent',
        speaking: 'Good',
        reading: 'Good',
        writing: 'Good',
      },
    ],
    trainings: [],
    projects: [],
    volunteering: [],
    references: [],
    referencesAvailableOnRequest: true,
    government: createEmptyGovernmentDetails(),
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
        startMonth: 'Apr',
        startYear: '2022',
        endMonth: '',
        endYear: '',
        isCurrent: true,
        dateRangeOverride: '2079-01 to Present',
        employmentSector: 'Non-Government',
        description:
          '• Manage monthly VAT returns, e-TDS filings, and IRD tax reconciliation with 100% on-time compliance.\n• Prepare monthly profit & loss statements, cash-flow forecasts, and bank reconciliations across 4 commercial bank accounts.\n• Coordinate annual external statutory audit and reduced closing cycle time by 4 days.',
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
        dateRangeOverride: '2077-03 to 2078-12',
        employmentSector: 'Non-Government',
        description:
          '• Recorded daily sales, purchase invoices, and inventory vouchers in TallyPrime.\n• Handled staff payroll, SSF deposits, and vendor payment schedules for 45+ suppliers.',
      },
    ],
    education: [
      {
        id: 'edu-sample-1',
        degree: 'Master of Business Studies (MBS)',
        institution: 'Tribhuvan University (Shanker Dev Campus)',
        faculty: 'Finance & Accounting',
        startYear: '2021',
        endYear: '2023',
        grade: 'GPA 3.68 / 4.0',
      },
      {
        id: 'edu-sample-2',
        degree: 'Bachelor of Business Studies (BBS)',
        institution: 'Tribhuvan University (Prithvi Narayan Campus)',
        faculty: 'Management',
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
      {
        id: 'lang-s-1',
        name: 'Nepali',
        level: 'Native',
        speaking: 'Good',
        reading: 'Good',
        writing: 'Good',
      },
      {
        id: 'lang-s-2',
        name: 'English',
        level: 'Fluent',
        speaking: 'Good',
        reading: 'Good',
        writing: 'Good',
      },
      {
        id: 'lang-s-3',
        name: 'Hindi',
        level: 'Conversational',
        speaking: 'Average',
        reading: 'Average',
        writing: 'Poor',
      },
    ],
    trainings: [
      {
        id: 'trn-sample-1',
        title: 'Practical Nepalese Taxation (VAT, TDS & Income Tax)',
        provider: 'Kathmandu Accounting Training Institute',
        year: '2022',
        duration: '60 hours (2022)',
        notes: 'Hands-on IRD portal & tax compliance certification',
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
    government: {
      fullNameNepali: 'सीता शर्मा',
      gender: 'Female',
      dobBs: '2054-01-05',
      citizenshipNumber: '27-01-74-01234',
      citizenshipDistrict: 'Kathmandu',
      citizenshipIssueDateBs: '2072-03-15',
      citizenshipIssueDateAd: '2015-06-30',
      maritalStatus: 'Single',
      fatherName: 'Hari Prasad Sharma',
      motherName: 'Gita Devi Sharma',
      grandfatherName: 'Bishnu Lal Sharma',
      spouseName: '',
      permanentAddress: {
        province: 'Gandaki Province',
        district: 'Kaski',
        localLevel: 'Pokhara Metropolitan City',
        wardNo: '8',
        tole: 'Srijana Chowk',
      },
      temporaryAddress: {
        province: 'Bagmati Province',
        district: 'Kathmandu',
        localLevel: 'Kathmandu Metropolitan City',
        wardNo: '10',
        tole: 'New Baneshwor',
      },
      showInclusionFields: false,
      inclusionGroup: '',
      disabilityStatus: '',
      trainingsDelivered: [],
      keyExperienceStatement:
        'Over four years of structured accounting, financial compliance, and statutory audit coordination experience in Nepal, backed by a Master of Business Studies (Finance) degree from Tribhuvan University. Experienced in budget tracking, tax filing, payroll verification, and maintaining transparent ledger documentation.',
      declarationDate: '',
      attachments: createDefaultAttachments(),
    },
    template: 'modern-blue',
    accentColor: 'deep-blue',
    fontSize: 'normal',
  };
}
