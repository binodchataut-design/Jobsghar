import type { CvDocumentData, CvTemplateId } from '../types/cv';
import { createDefaultAttachments, createEmptyGovernmentDetails } from './cvGuide';

export type CvSectorId =
  | 'fresher'
  | 'accounting'
  | 'banking'
  | 'it'
  | 'healthcare'
  | 'teaching'
  | 'ngo'
  | 'engineering'
  | 'sales'
  | 'admin'
  | 'government';

export type CvExperienceLevelId = 'fresher' | '1-3' | '3-7' | '7+';

export interface CvSectorMeta {
  id: CvSectorId;
  labelEn: string;
  labelNe: string;
}

export const CV_SECTORS: CvSectorMeta[] = [
  { id: 'fresher', labelEn: 'Fresher / Entry level', labelNe: 'फ्रेशर / प्रारम्भिक तह' },
  { id: 'accounting', labelEn: 'Accountant', labelNe: 'लेखापाल' },
  { id: 'banking', labelEn: 'Banking & Finance', labelNe: 'बैंकिङ तथा वित्त' },
  { id: 'it', labelEn: 'IT & Software', labelNe: 'आईटी तथा सफ्टवेयर' },
  { id: 'healthcare', labelEn: 'Health Care', labelNe: 'स्वास्थ्य सेवा' },
  { id: 'teaching', labelEn: 'Teaching & Education', labelNe: 'शिक्षण तथा शिक्षा' },
  { id: 'ngo', labelEn: 'NGO / INGO', labelNe: 'एनजीओ / आईएनजीओ' },
  { id: 'engineering', labelEn: 'Engineering', labelNe: 'इन्जिनियरिङ' },
  { id: 'sales', labelEn: 'Sales & Marketing', labelNe: 'बिक्री तथा मार्केटिङ' },
  { id: 'admin', labelEn: 'Office & Admin', labelNe: 'कार्यालय तथा प्रशासन' },
  { id: 'government', labelEn: 'Government / Lok Sewa', labelNe: 'सरकारी / लोकसेवा' },
];

export interface CvSectorSample {
  id: string;
  sector: CvSectorId;
  jobTitle: { en: string; ne: string };
  experienceLevel: CvExperienceLevelId;
  recommendedTemplate: CvTemplateId;
  suggestsPhoto: boolean;
  data: {
    en: CvDocumentData;
    ne: CvDocumentData;
  };
}

/**
 * Neutral SVG silhouette avatar in JobsGhar brand tints for sample gallery previews.
 * Real users upload their own photo inside the editor.
 */
export const SAMPLE_AVATAR_SVG_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
  <rect width="160" height="160" fill="#EAF3FC"/>
  <circle cx="80" cy="80" r="76" fill="#DCEBFA"/>
  <circle cx="80" cy="58" r="27" fill="#2F73BF"/>
  <path d="M32 146c5-29 24-46 48-46s43 17 48 46z" fill="#1E4E8C"/>
</svg>`
)}`;

function buildSampleDoc(
  input: Omit<
    CvDocumentData,
    | 'trainings'
    | 'projects'
    | 'volunteering'
    | 'references'
    | 'referencesAvailableOnRequest'
    | 'government'
    | 'accentColor'
    | 'fontSize'
  > & {
    government?: CvDocumentData['government'];
    trainings?: CvDocumentData['trainings'];
    accentColor?: CvDocumentData['accentColor'];
    fontSize?: CvDocumentData['fontSize'];
  }
): CvDocumentData {
  return {
    personal: input.personal,
    summary: input.summary,
    experiences: input.experiences,
    education: input.education,
    skills: input.skills,
    languages: input.languages,
    trainings: input.trainings ?? [],
    projects: [],
    volunteering: [],
    references: [],
    referencesAvailableOnRequest: false,
    government: input.government ?? createEmptyGovernmentDetails(),
    template: input.template,
    accentColor: input.accentColor ?? 'deep-blue',
    fontSize: input.fontSize ?? 'small',
  };
}

export const CV_SECTOR_SAMPLES: CvSectorSample[] = [
  {
    id: 'sample-banking',
    sector: 'banking',
    jobTitle: {
      en: 'Relationship Officer (Retail Banking)',
      ne: 'रिलेसनसिप अधिकृत (रिटेल बैंकिङ)',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'modern-photo',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'Prakash Adhikari',
          headline: 'Relationship Officer — Retail Banking',
          phone: '+977 9841000112',
          email: 'prakash.adhikari@samplemail.np',
          district: 'Kathmandu',
          addressText: 'Chabahil-7',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Customer-focused banking officer with 4 years of experience in retail deposits, SME loan appraisal, and NRB KYC compliance. Consistently achieves branch deposit and cross-selling targets while maintaining clean credit files.',
        experiences: [
          {
            id: 'bk-e1',
            jobTitle: 'Relationship Officer',
            organization: 'Sample Commercial Bank Ltd.',
            location: 'Kathmandu',
            startMonth: 'May',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Managed a retail and SME loan portfolio of 110+ clients with 99% timely repayment.\n• Prepared credit appraisal memos, collateral valuations, and NRB compliance checks.\n• Grew branch fixed deposit book by NPR 85 million through local merchant outreach.',
          },
          {
            id: 'bk-e2',
            jobTitle: 'Customer Service Assistant',
            organization: 'Sample Development Bank Ltd.',
            location: 'Lalitpur',
            startMonth: 'Mar',
            startYear: '2021',
            endMonth: 'Apr',
            endYear: '2023',
            isCurrent: false,
            description:
              '• Opened savings, remittance, and corporate accounts with full AML/KYC verification.\n• Assisted 60+ daily walk-in customers with mobile banking, IPS, and card services.',
          },
        ],
        education: [
          {
            id: 'bk-ed1',
            degree: 'Master of Business Studies (MBS)',
            institution: 'Sample University, Kathmandu',
            faculty: 'Finance',
            startYear: '2021',
            endYear: '2023',
            grade: 'GPA 3.62',
          },
          {
            id: 'bk-ed2',
            degree: 'Bachelor of Business Administration (BBA)',
            institution: 'Sample Management College',
            faculty: 'Banking & Finance',
            startYear: '2017',
            endYear: '2021',
            grade: 'GPA 3.55',
          },
        ],
        skills: [
          'Credit Appraisal',
          'AML / KYC Compliance',
          'Core Banking (Pumori)',
          'SME Lending',
          'Financial Statement Analysis',
          'Deposit Mobilization',
          'MS Excel',
        ],
        languages: [
          { id: 'bk-l1', name: 'Nepali', level: 'Native' },
          { id: 'bk-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'प्रकाश अधिकारी',
          headline: 'रिलेसनसिप अधिकृत — रिटेल बैंकिङ',
          phone: '+९७७ ९८४१०००११२',
          email: 'prakash.adhikari@samplemail.np',
          district: 'Kathmandu',
          addressText: 'चाबहिल-७',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'रिटेल निक्षेप, साना तथा मझौला कर्जा मूल्याङ्कन र नेपाल राष्ट्र बैंकको केवाईसी मापदण्डमा ४ वर्षको अनुभव भएको बैंकिङ अधिकृत। शाखाको निक्षेप र कर्जा लक्ष्य पूरा गर्दै गुणस्तरीय कर्जा फाइल व्यवस्थापनमा दक्ष।',
        experiences: [
          {
            id: 'bk-ne-e1',
            jobTitle: 'रिलेसनसिप अधिकृत',
            organization: 'नमुना वाणिज्य बैंक लि.',
            location: 'काठमाडौं',
            startMonth: 'May',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०८० जेठ – हालसम्म',
            description:
              '• ११० भन्दा बढी रिटेल तथा एसएमई कर्जा ग्राहकको पोर्टफोलियो व्यवस्थापन र ९९% समयमै असुली कायम।\n• कर्जा मूल्याङ्कन प्रतिवेदन, धितो परीक्षण र राष्ट्र बैंकको निर्देशनअनुसार फाइल जाँच।\n• स्थानीय व्यवसायीहरूसँग समन्वय गरी शाखामा रु. ८.५ करोड मुद्दती निक्षेप वृद्धि।',
          },
          {
            id: 'bk-ne-e2',
            jobTitle: 'ग्राहक सेवा सहायक',
            organization: 'नमुना विकास बैंक लि.',
            location: 'ललितपुर',
            startMonth: 'Mar',
            startYear: '2021',
            endMonth: 'Apr',
            endYear: '2023',
            isCurrent: false,
            dateRangeOverride: '२०७७ चैत – २०८० वैशाख',
            description:
              '• पूर्ण केवाईसी र एएमएल प्रमाणीकरण सहित बचत, रेमिट्यान्स र संस्थागत खाता खोल्ने कार्य।\n• दैनिक ६०+ ग्राहकलाई मोबाइल बैंकिङ, कनेक्ट आईपीएस र एटिएम सेवामा सहयोग।',
          },
        ],
        education: [
          {
            id: 'bk-ne-ed1',
            degree: 'स्नातकोत्तर (एमबीएस)',
            institution: 'नमुना विश्वविद्यालय, काठमाडौं',
            faculty: 'वित्त शास्त्र',
            startYear: '२०७८',
            endYear: '२०८०',
            grade: 'जीपीए ३.६२',
          },
          {
            id: 'bk-ne-ed2',
            degree: 'स्नातक (बीबीए)',
            institution: 'नमुना व्यवस्थापन कलेज',
            faculty: 'बैंकिङ तथा वित्त',
            startYear: '२०७४',
            endYear: '२०७८',
            grade: 'जीपीए ३.५५',
          },
        ],
        skills: [
          'कर्जा मूल्याङ्कन',
          'एएमएल / केवाईसी',
          'कोर बैंकिङ सफ्टवेयर',
          'एसएमई कर्जा',
          'वित्तीय विवरण विश्लेषण',
          'निक्षेप परिचालन',
          'एमएस एक्सेल',
        ],
        languages: [
          { id: 'bk-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'bk-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-accounting',
    sector: 'accounting',
    jobTitle: {
      en: 'Senior Accountant',
      ne: 'वरिष्ठ लेखापाल',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'classic',
    suggestsPhoto: false,
    data: {
      en: buildSampleDoc({
        template: 'classic',
        personal: {
          fullName: 'Sarita Koirala',
          headline: 'Senior Accountant',
          phone: '+977 9851000234',
          email: 'sarita.koirala@samplemail.np',
          district: 'Lalitpur',
          addressText: 'Jawalakhel-4',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Accurate accounting professional with 5 years of experience in Nepal VAT/e-TDS compliance, monthly financial closing, and external audit coordination. Proficient in TallyPrime, payroll administration, and multi-bank reconciliation.',
        experiences: [
          {
            id: 'ac-e1',
            jobTitle: 'Senior Accountant',
            organization: 'Sample Trading House Pvt. Ltd.',
            location: 'Lalitpur',
            startMonth: 'Jul',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Prepared monthly P&L statements, balance sheets, and cash-flow reports for management review.\n• Filed monthly VAT returns, e-TDS deposits, and annual IRD tax clearances with zero penalties.\n• Led annual statutory audit preparation and cut month-end closing time by 3 days.',
          },
          {
            id: 'ac-e2',
            jobTitle: 'Accounts Officer',
            organization: 'Sample Manufacturing Pvt. Ltd.',
            location: 'Kathmandu',
            startMonth: 'Jun',
            startYear: '2020',
            endMonth: 'Jun',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Managed daily vouchers, inventory ledgers, and supplier reconciliations in TallyPrime.\n• Processed monthly payroll, SSF contributions, and tax deductions for 65 staff.',
          },
        ],
        education: [
          {
            id: 'ac-ed1',
            degree: 'Master of Business Studies (MBS)',
            institution: 'Sample Commerce Campus, Kathmandu',
            faculty: 'Accounting',
            startYear: '2019',
            endYear: '2021',
            grade: 'First Division',
          },
          {
            id: 'ac-ed2',
            degree: 'Bachelor of Business Studies (BBS)',
            institution: 'Sample Public Campus',
            faculty: 'Management',
            startYear: '2015',
            endYear: '2019',
            grade: 'First Division',
          },
        ],
        skills: [
          'TallyPrime',
          'VAT & e-TDS Filing',
          'IRD Tax Compliance',
          'Financial Reporting',
          'Bank Reconciliation',
          'Payroll & SSF',
          'Advanced MS Excel',
        ],
        languages: [
          { id: 'ac-l1', name: 'Nepali', level: 'Native' },
          { id: 'ac-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'classic',
        personal: {
          fullName: 'सरिता कोइराला',
          headline: 'वरिष्ठ लेखापाल',
          phone: '+९७७ ९८५१०००२३४',
          email: 'sarita.koirala@samplemail.np',
          district: 'Lalitpur',
          addressText: 'जावलाखेल-४',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'नेपालको भ्याट, ई-टीडीएस दाखिला, मासिक वित्तीय प्रतिवेदन र बाह्य लेखापरीक्षण समन्वयमा ५ वर्षको अनुभव भएकी लेखापाल। ट्याली प्राइम, तलब व्यवस्थापन र बहु-बैंक मिलानमा निपुण।',
        experiences: [
          {
            id: 'ac-ne-e1',
            jobTitle: 'वरिष्ठ लेखापाल',
            organization: 'नमुना ट्रेडिङ हाउस प्रा. लि.',
            location: 'ललितपुर',
            startMonth: 'Jul',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ असार – हालसम्म',
            description:
              '• व्यवस्थापनका लागि मासिक नाफा-नोक्सान, वासलात र नगद प्रवाह विवरण तयार।\n• मासिक भ्याट विवरण, ई-टीडीएस दाखिला र आन्तरिक राजस्व कर चुक्ता समयमै सम्पन्न।\n• वार्षिक लेखापरीक्षण तयारी नेतृत्व गर्दै मासिक हिसाब बन्द गर्ने समय ३ दिनले घटाइयो।',
          },
          {
            id: 'ac-ne-e2',
            jobTitle: 'लेखा अधिकृत',
            organization: 'नमुना उद्योग प्रा. लि.',
            location: 'काठमाडौं',
            startMonth: 'Jun',
            startYear: '2020',
            endMonth: 'Jun',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७ जेठ – २०७९ असार',
            description:
              '• ट्याली प्राइममा दैनिक भौचर, मौज्दात खाता र आपूर्तिकर्ता हिसाब मिलान व्यवस्थापन।\n• ६५ कर्मचारीको मासिक तलब, सामाजिक सुरक्षा कोष र कर कट्टी प्रक्रिया सञ्चालन।',
          },
        ],
        education: [
          {
            id: 'ac-ne-ed1',
            degree: 'स्नातकोत्तर (एमबीएस)',
            institution: 'नमुना वाणिज्य क्याम्पस, काठमाडौं',
            faculty: 'लेखाशास्त्र',
            startYear: '२०७६',
            endYear: '२०७८',
            grade: 'प्रथम श्रेणी',
          },
          {
            id: 'ac-ne-ed2',
            degree: 'स्नातक (बीबीएस)',
            institution: 'नमुना पब्लिक क्याम्पस',
            faculty: 'व्यवस्थापन',
            startYear: '२०७२',
            endYear: '२०७६',
            grade: 'प्रथम श्रेणी',
          },
        ],
        skills: [
          'ट्याली प्राइम',
          'भ्याट र ई-टीडीएस',
          'कर चुक्ता प्रक्रिया',
          'वित्तीय प्रतिवेदन',
          'बैंक मिलान',
          'तलब र एसएसएफ',
          'एडभान्स एक्सेल',
        ],
        languages: [
          { id: 'ac-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'ac-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-it',
    sector: 'it',
    jobTitle: {
      en: 'Full-Stack Software Engineer',
      ne: 'फुल-स्ट्याक सफ्टवेयर इन्जिनियर',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'compact',
    suggestsPhoto: false,
    data: {
      en: buildSampleDoc({
        template: 'compact',
        personal: {
          fullName: 'Bikram Gurung',
          headline: 'Full-Stack Software Engineer',
          phone: '+977 9801000345',
          email: 'bikram.gurung@samplemail.np',
          district: 'Kaski',
          addressText: 'Lakeside-6, Pokhara',
          portfolioUrl: 'https://github.com/sample-bikram',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Full-stack web engineer with 4 years of experience building React, TypeScript, and Node.js applications for fintech and logistics teams. Focused on clean API design, fast web performance, and reliable automated testing.',
        experiences: [
          {
            id: 'it-e1',
            jobTitle: 'Software Engineer',
            organization: 'Sample Tech Labs Pvt. Ltd.',
            location: 'Kathmandu',
            startMonth: 'Jan',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Built customer onboarding and payment dashboards in React, TypeScript, and PostgreSQL.\n• Reduced API response latency by 38% through query indexing and Redis caching.\n• Mentored 2 junior developers and led weekly code reviews across a 6-person team.',
          },
          {
            id: 'it-e2',
            jobTitle: 'Junior Web Developer',
            organization: 'Sample Digital Studio',
            location: 'Pokhara',
            startMonth: 'Feb',
            startYear: '2021',
            endMonth: 'Dec',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Developed responsive booking portals and REST APIs using Node.js and Tailwind CSS.\n• Integrated Nepali payment gateways and automated daily database backups.',
          },
        ],
        education: [
          {
            id: 'it-ed1',
            degree: 'B.Sc. Computer Science & IT (BSc CSIT)',
            institution: 'Sample Science Campus, Pokhara',
            faculty: 'Computer Science',
            startYear: '2016',
            endYear: '2020',
            grade: 'Distinction (81%)',
          },
        ],
        skills: [
          'TypeScript',
          'React & Next.js',
          'Node.js & Express',
          'PostgreSQL',
          'REST APIs',
          'Tailwind CSS',
          'Git & Docker',
          'Automated Testing',
        ],
        languages: [
          { id: 'it-l1', name: 'Nepali', level: 'Native' },
          { id: 'it-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'compact',
        personal: {
          fullName: 'विक्रम गुरुङ',
          headline: 'फुल-स्ट्याक सफ्टवेयर इन्जिनियर',
          phone: '+९७७ ९८०१०००३४५',
          email: 'bikram.gurung@samplemail.np',
          district: 'Kaski',
          addressText: 'लेकसाइड-६, पोखरा',
          portfolioUrl: 'https://github.com/sample-bikram',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'रियाक्ट, टाइपस्क्रिप्ट र नोड.जेएस प्रयोग गरी वेब एप्लिकेसन निर्माणमा ४ वर्षको अनुभव भएको सफ्टवेयर इन्जिनियर। छिटो चल्ने एपीआई, सफा कोड र स्वचालित परीक्षणमा दक्ष।',
        experiences: [
          {
            id: 'it-ne-e1',
            jobTitle: 'सफ्टवेयर इन्जिनियर',
            organization: 'नमुना टेक ल्याब्स प्रा. लि.',
            location: 'काठमाडौं',
            startMonth: 'Jan',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ पुस – हालसम्म',
            description:
              '• रियाक्ट, टाइपस्क्रिप्ट र पोस्टग्रेस प्रयोग गरी ग्राहक र भुक्तानी ड्यासबोर्ड विकास।\n• डाटाबेस इन्डेक्सिङ र क्यासिङमार्फत एपीआई गतिमा ३८% सुधार।\n• ६ जनाको टोलीमा साप्ताहिक कोड समीक्षा र २ जुनियर विकासकर्तालाई मार्गदर्शन।',
          },
          {
            id: 'it-ne-e2',
            jobTitle: 'जुनियर वेब डेभलपर',
            organization: 'नमुना डिजिटल स्टुडियो',
            location: 'पोखरा',
            startMonth: 'Feb',
            startYear: '2021',
            endMonth: 'Dec',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७ माघ – २०७९ पुस',
            description:
              '• नोड.जेएस र टेलविन्ड सीएसएसबाट मोबाइल-अनुकूल बुकिङ पोर्टल र एपीआई निर्माण।\n• नेपाली भुक्तानी गेटवे एकीकरण र दैनिक स्वचालित डाटा ब्याकअप व्यवस्था।',
          },
        ],
        education: [
          {
            id: 'it-ne-ed1',
            degree: 'बी.एस्सी. सीएसआईटी (BSc CSIT)',
            institution: 'नमुना विज्ञान क्याम्पस, पोखरा',
            faculty: 'कम्प्युटर विज्ञान',
            startYear: '२०७३',
            endYear: '२०७७',
            grade: 'विशिष्ट श्रेणी (८१%)',
          },
        ],
        skills: [
          'टाइपस्क्रिप्ट',
          'रियाक्ट र नेक्स्ट.जेएस',
          'नोड.जेएस',
          'पोस्टग्रेस (SQL)',
          'रेस्ट एपीआई',
          'टेलविन्ड सीएसएस',
          'गिट र डकर',
        ],
        languages: [
          { id: 'it-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'it-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-ngo',
    sector: 'ngo',
    jobTitle: {
      en: 'Monitoring & Evaluation (M&E) Officer',
      ne: 'अनुगमन तथा मूल्याङ्कन (M&E) अधिकृत',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'modern-blue',
    suggestsPhoto: false,
    data: {
      en: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'Anju Shrestha',
          headline: 'Monitoring & Evaluation (M&E) Officer',
          phone: '+977 9841000456',
          email: 'anju.shrestha@samplemail.np',
          district: 'Lalitpur',
          addressText: 'Sanepa-2',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Development sector M&E officer with 5 years of field experience in rural WASH and livelihood programs across Gandaki and Lumbini provinces. Skilled in KoBoToolbox survey design, donor reporting, and community data verification.',
        experiences: [
          {
            id: 'ngo-e1',
            jobTitle: 'Monitoring & Evaluation Officer',
            organization: 'Sample Development Initiative Nepal',
            location: 'Lalitpur',
            startMonth: 'Apr',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Designed digital baseline and endline questionnaires in KoBoToolbox covering 2,400 households.\n• Compiled quarterly progress reports and logframe indicator dashboards for international donors.\n• Trained 18 local partner field enumerators on data quality and safeguarding standards.',
          },
          {
            id: 'ngo-e2',
            jobTitle: 'Field Program Assistant',
            organization: 'Sample Community Relief Network',
            location: 'Rupandehi',
            startMonth: 'Mar',
            startYear: '2020',
            endMonth: 'Mar',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Coordinated municipal ward meetings, beneficiary verification, and training logistics.\n• Documented case studies and monthly activity updates for provincial program leads.',
          },
        ],
        education: [
          {
            id: 'ngo-ed1',
            degree: 'Master of Arts in Rural Development',
            institution: 'Sample Central Department, Kathmandu',
            faculty: 'Humanities & Social Sciences',
            startYear: '2018',
            endYear: '2020',
            grade: 'GPA 3.74',
          },
        ],
        skills: [
          'M&E Frameworks & Logframes',
          'KoBoToolbox & ODK',
          'SPSS & Excel Analysis',
          'Donor Reporting',
          'Field Coordination',
          'Safeguarding & GESI',
          'Workshop Facilitation',
        ],
        languages: [
          { id: 'ngo-l1', name: 'Nepali', level: 'Native' },
          { id: 'ngo-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'अन्जु श्रेष्ठ',
          headline: 'अनुगमन तथा मूल्याङ्कन (M&E) अधिकृत',
          phone: '+९७७ ९८४१०००४५६',
          email: 'anju.shrestha@samplemail.np',
          district: 'Lalitpur',
          addressText: 'सानेपा-२',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'गण्डकी र लुम्बिनी प्रदेशका खानेपानी र जीविकोपार्जन परियोजनामा ५ वर्षको फिल्ड अनुभव भएकी अनुगमन तथा मूल्याङ्कन अधिकृत। कोबोटुलबक्स सर्वेक्षण, दातृ प्रतिवेदन र समुदायस्तरीय तथ्याङ्क प्रमाणीकरणमा दक्ष।',
        experiences: [
          {
            id: 'ngo-ne-e1',
            jobTitle: 'अनुगमन तथा मूल्याङ्कन अधिकृत',
            organization: 'नमुना विकास पहल नेपाल',
            location: 'ललितपुर',
            startMonth: 'Apr',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ वैशाख – हालसम्म',
            description:
              '• २,४०० घरधुरी समेट्ने गरी कोबोटुलबक्समा आधारभूत तथा अन्तिम सर्वेक्षण फारम निर्माण।\n• दातृ निकायका लागि त्रैमासिक प्रगति प्रतिवेदन र सूचक ड्यासबोर्ड तयारी।\n• साझेदार संस्थाका १८ फिल्ड गणकहरूलाई तथ्याङ्क गुणस्तर तालिम प्रदान।',
          },
          {
            id: 'ngo-ne-e2',
            jobTitle: 'फिल्ड कार्यक्रम सहायक',
            organization: 'नमुना सामुदायिक सहयोग सञ्जाल',
            location: 'रुपन्देही',
            startMonth: 'Mar',
            startYear: '2020',
            endMonth: 'Mar',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७६ चैत – २०७८ चैत',
            description:
              '• स्थानीय तहका वडा बैठक, लाभग्राही प्रमाणीकरण र तालिम व्यवस्थापन समन्वय।\n• प्रादेशिक कार्यक्रम प्रमुखका लागि मासिक गतिविधि र सफलता कथा सङ्कलन।',
          },
        ],
        education: [
          {
            id: 'ngo-ne-ed1',
            degree: 'ग्रामीण विकासमा स्नातकोत्तर (MA)',
            institution: 'नमुना केन्द्रीय विभाग, काठमाडौं',
            faculty: 'मानविकी तथा सामाजिक शास्त्र',
            startYear: '२०७५',
            endYear: '२०७७',
            grade: 'जीपीए ३.७४',
          },
        ],
        skills: [
          'अनुगमन र लगफ्रेम',
          'कोबोटुलबक्स (KoBo)',
          'एसपीएसएस र एक्सेल',
          'दातृ प्रतिवेदन लेखन',
          'फिल्ड समन्वय',
          'लैङ्गिक समावेशीकरण',
        ],
        languages: [
          { id: 'ngo-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'ngo-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-healthcare',
    sector: 'healthcare',
    jobTitle: {
      en: 'Registered Staff Nurse',
      ne: 'स्टाफ नर्स (पञ्जीकृत)',
    },
    experienceLevel: '1-3',
    recommendedTemplate: 'modern-photo',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'Sunita Tamang',
          headline: 'Registered Staff Nurse (NNC Licensed)',
          phone: '+977 9841000567',
          email: 'sunita.tamang@samplemail.np',
          district: 'Chitwan',
          addressText: 'Bharatpur-10',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Compassionate NNC-registered staff nurse with 3 years of hospital experience in inpatient medical wards and emergency triage. Committed to patient safety, infection control protocols, and clear family communication.',
        experiences: [
          {
            id: 'hc-e1',
            jobTitle: 'Staff Nurse (Medical Ward)',
            organization: 'Sample Hospital & Research Center',
            location: 'Chitwan',
            startMonth: 'Jun',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Monitored vital signs, administered IV medications, and maintained accurate shift charts for 20+ patients.\n• Assisted physicians during emergency procedures and coordinated diagnostic handovers.\n• Maintained strict sterilization and hospital infection-prevention standards.',
          },
          {
            id: 'hc-e2',
            jobTitle: 'Junior Staff Nurse',
            organization: 'Sample Community Health Clinic',
            location: 'Makwanpur',
            startMonth: 'Aug',
            startYear: '2021',
            endMonth: 'May',
            endYear: '2023',
            isCurrent: false,
            description:
              '• Supported outpatient triage, immunization drives, and maternal health counseling.\n• Managed ward medicine stock logs and patient discharge instructions.',
          },
        ],
        education: [
          {
            id: 'hc-ed1',
            degree: 'Bachelor of Science in Nursing (BSc Nursing)',
            institution: 'Sample Nursing College, Bharatpur',
            faculty: 'Health Sciences',
            startYear: '2017',
            endYear: '2021',
            grade: 'First Division (76%)',
          },
        ],
        skills: [
          'Patient Care & Triage',
          'IV Medication Administration',
          'Infection Control',
          'Emergency Support (BLS)',
          'Clinical Charting',
          'Maternal & Child Care',
          'Patient Counseling',
        ],
        languages: [
          { id: 'hc-l1', name: 'Nepali', level: 'Native' },
          { id: 'hc-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'सुनिता तामाङ',
          headline: 'स्टाफ नर्स (नेपाल नर्सिङ परिषद् दर्ता)',
          phone: '+९७७ ९८४१०००५६७',
          email: 'sunita.tamang@samplemail.np',
          district: 'Chitwan',
          addressText: 'भरतपुर-१०',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'अस्पतालको मेडिकल वार्ड र आकस्मिक सेवामा ३ वर्षको अनुभव भएकी पञ्जीकृत स्टाफ नर्स। बिरामीको सुरक्षा, सङ्क्रमण नियन्त्रण र परिवारसँग स्पष्ट परामर्शमा समर्पित।',
        experiences: [
          {
            id: 'hc-ne-e1',
            jobTitle: 'स्टाफ नर्स (मेडिकल वार्ड)',
            organization: 'नमुना अस्पताल तथा अनुसन्धान केन्द्र',
            location: 'चितवन',
            startMonth: 'Jun',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०८० जेठ – हालसम्म',
            description:
              '• २०+ बिरामीको नियमित स्वास्थ्य जाँच, औषधि वितरण र सिफ्ट रेकर्ड अद्यावधिक।\n• आकस्मिक उपचारमा चिकित्सकलाई सहयोग र प्रयोगशाला रिपोर्ट समन्वय।\n• अस्पतालको सङ्क्रमण नियन्त्रण र सरसफाइ मापदण्ड पूर्ण पालना।',
          },
          {
            id: 'hc-ne-e2',
            jobTitle: 'जुनियर स्टाफ नर्स',
            organization: 'नमुना सामुदायिक स्वास्थ्य क्लिनिक',
            location: 'मकवानपुर',
            startMonth: 'Aug',
            startYear: '2021',
            endMonth: 'May',
            endYear: '2023',
            isCurrent: false,
            dateRangeOverride: '२०७८ साउन – २०८० जेठ',
            description:
              '• बहिरङ्ग सेवा, खोप अभियान र मातृ स्वास्थ्य परामर्शमा सक्रिय सहयोग।\n• वार्डको औषधि मौज्दात अभिलेख र डिस्चार्ज निर्देशन व्यवस्थापन।',
          },
        ],
        education: [
          {
            id: 'hc-ne-ed1',
            degree: 'बी.एस्सी. नर्सिङ',
            institution: 'नमुना नर्सिङ कलेज, भरतपुर',
            faculty: 'स्वास्थ्य विज्ञान',
            startYear: '२०७४',
            endYear: '२०७८',
            grade: 'प्रथम श्रेणी (७६%)',
          },
        ],
        skills: [
          'बिरामी हेरचाह र ट्रायज',
          'औषधि तथा आईभी सेवा',
          'सङ्क्रमण नियन्त्रण',
          'आधारभूत जीवन रक्षा (BLS)',
          'क्लिनिकल अभिलेख',
          'मातृ तथा शिशु सेवा',
        ],
        languages: [
          { id: 'hc-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'hc-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-engineering',
    sector: 'engineering',
    jobTitle: {
      en: 'Civil Site Engineer',
      ne: 'सिभिल साइट इन्जिनियर',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'modern-blue',
    suggestsPhoto: false,
    data: {
      en: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'Dipendra Basnet',
          headline: 'Civil Site Engineer (NEC Registered)',
          phone: '+977 9851000678',
          email: 'dipendra.basnet@samplemail.np',
          district: 'Morang',
          addressText: 'Biratnagar-5',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'NEC-registered civil engineer with 4 years of site supervision, quantity estimation, and quality assurance experience in building and road projects across Nepal. Skilled in AutoCAD, BOQ verification, and contractor billing.',
        experiences: [
          {
            id: 'eng-e1',
            jobTitle: 'Site Engineer',
            organization: 'Sample Infrastructure Builders Pvt. Ltd.',
            location: 'Morang',
            startMonth: 'May',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Supervised RCC structural works, bar bending checks, and concrete cube testing on 3 municipal buildings.\n• Prepared running bills, BOQ variation sheets, and weekly physical progress reports.\n• Enforced site safety protocols and coordinated material delivery schedules.',
          },
          {
            id: 'eng-e2',
            jobTitle: 'Assistant Civil Engineer',
            organization: 'Sample Engineering Consultancy',
            location: 'Kathmandu',
            startMonth: 'Apr',
            startYear: '2020',
            endMonth: 'Apr',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Drafted architectural and structural drawings in AutoCAD for residential projects.\n• Assisted senior engineers with topographic surveys and cost estimation.',
          },
        ],
        education: [
          {
            id: 'eng-ed1',
            degree: 'Bachelor of Civil Engineering (BE Civil)',
            institution: 'Sample Engineering Campus, Dharan',
            faculty: 'Engineering',
            startYear: '2015',
            endYear: '2019',
            grade: 'First Division (74%)',
          },
        ],
        skills: [
          'Site Supervision & QA/QC',
          'AutoCAD 2D/3D',
          'BOQ & Cost Estimation',
          'Running Bill Verification',
          'Total Station Survey',
          'Structural Inspection',
          'MS Project & Excel',
        ],
        languages: [
          { id: 'eng-l1', name: 'Nepali', level: 'Native' },
          { id: 'eng-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'दिपेन्द्र बस्नेत',
          headline: 'सिभिल साइट इन्जिनियर (NEC दर्ता)',
          phone: '+९७७ ९८५१०००६७८',
          email: 'dipendra.basnet@samplemail.np',
          district: 'Morang',
          addressText: 'विराटनगर-५',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'भवन र सडक निर्माण परियोजनामा साइट सुपरिवेक्षण, लागत अनुमान र गुणस्तर नियन्त्रणमा ४ वर्षको अनुभव भएको सिभिल इन्जिनियर। अटोक्याड, बीओक्यू प्रमाणीकरण र बिलिङमा दक्ष।',
        experiences: [
          {
            id: 'eng-ne-e1',
            jobTitle: 'साइट इन्जिनियर',
            organization: 'नमुना पूर्वाधार निर्माण प्रा. लि.',
            location: 'मोरङ',
            startMonth: 'May',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ जेठ – हालसम्म',
            description:
              '• ३ वटा नगरपालिका भवनको आरसीसी संरचना, डण्डी जाँच र कङ्क्रिट गुणस्तर परीक्षण सुपरिवेक्षण।\n• रनिङ बिल, बीओक्यू भेरिएसन र साप्ताहिक भौतिक प्रगति प्रतिवेदन तयारी।\n• कार्यस्थल सुरक्षा मापदण्ड र निर्माण सामग्री आपूर्ति तालिका समन्वय।',
          },
          {
            id: 'eng-ne-e2',
            jobTitle: 'सहायक सिभिल इन्जिनियर',
            organization: 'नमुना इन्जिनियरिङ कन्सल्टेन्सी',
            location: 'काठमाडौं',
            startMonth: 'Apr',
            startYear: '2020',
            endMonth: 'Apr',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७ वैशाख – २०७९ वैशाख',
            description:
              '• आवासीय परियोजनाका लागि अटोक्याडमा नक्सा तथा संरचनात्मक डिजाइन तयारी।\n• टोपोग्राफिक सर्वेक्षण र लागत इस्टिमेटमा वरिष्ठ इन्जिनियरलाई सहयोग।',
          },
        ],
        education: [
          {
            id: 'eng-ne-ed1',
            degree: 'बी.ई. सिभिल इन्जिनियरिङ',
            institution: 'नमुना इन्जिनियरिङ क्याम्पस, धरान',
            faculty: 'इन्जिनियरिङ',
            startYear: '२०७२',
            endYear: '२०७६',
            grade: 'प्रथम श्रेणी (७४%)',
          },
        ],
        skills: [
          'साइट सुपरिवेक्षण',
          'अटोक्याड (AutoCAD)',
          'बीओक्यू र लागत अनुमान',
          'रनिङ बिल जाँच',
          'टोटल स्टेसन सर्वेक्षण',
          'एमएस एक्सेल र प्रोजेक्ट',
        ],
        languages: [
          { id: 'eng-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'eng-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-teaching',
    sector: 'teaching',
    jobTitle: {
      en: 'Secondary Mathematics Teacher',
      ne: 'माध्यमिक तह गणित शिक्षक',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'classic',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'classic',
        personal: {
          fullName: 'Kiran Poudel',
          headline: 'Secondary Level Mathematics Teacher',
          phone: '+977 9841000789',
          email: 'kiran.poudel@samplemail.np',
          district: 'Kaski',
          addressText: 'Mahendrapool-9, Pokhara',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Dedicated secondary mathematics teacher with 5 years of classroom experience preparing Grades 9–12 students for SEE and NEB examinations. Known for structured lesson plans, remedial coaching, and strong student outcomes.',
        experiences: [
          {
            id: 'tc-e1',
            jobTitle: 'Secondary Mathematics Teacher',
            organization: 'Sample Secondary School',
            location: 'Pokhara',
            startMonth: 'Apr',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Taught Compulsory and Optional Mathematics to 140+ students across Grades 9 and 10.\n• Designed term question banks and remedial workshops that lifted SEE pass rates to 98%.\n• Coordinated parent-teacher progress reviews and student math club activities.',
          },
          {
            id: 'tc-e2',
            jobTitle: 'Lower Secondary Teacher',
            organization: 'Sample Academy',
            location: 'Syangja',
            startMonth: 'May',
            startYear: '2020',
            endMonth: 'Mar',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Delivered daily Mathematics and Science lessons for Grades 6–8 using visual aids.\n• Maintained continuous student assessment records and terminal exam scripts.',
          },
        ],
        education: [
          {
            id: 'tc-ed1',
            degree: 'Master of Education (M.Ed. Mathematics)',
            institution: 'Sample Education Campus, Pokhara',
            faculty: 'Education',
            startYear: '2018',
            endYear: '2020',
            grade: 'First Division',
          },
          {
            id: 'tc-ed2',
            degree: 'Bachelor of Education (B.Ed.)',
            institution: 'Sample Public Campus',
            faculty: 'Mathematics Education',
            startYear: '2014',
            endYear: '2018',
            grade: 'First Division',
          },
        ],
        skills: [
          'Lesson Planning',
          'SEE & NEB Curriculum',
          'Classroom Management',
          'Student Assessment',
          'Remedial Coaching',
          'GeoGebra & MS Office',
          'Parent Communication',
        ],
        languages: [
          { id: 'tc-l1', name: 'Nepali', level: 'Native' },
          { id: 'tc-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'classic',
        personal: {
          fullName: 'किरण पौडेल',
          headline: 'माध्यमिक तह गणित शिक्षक',
          phone: '+९७७ ९८४१०००७८९',
          email: 'kiran.poudel@samplemail.np',
          district: 'Kaski',
          addressText: 'महेन्द्रपुल-९, पोखरा',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'कक्षा ९ देखि १२ का विद्यार्थीलाई एसईई र एनईबी परीक्षाका लागि तयार पार्ने ५ वर्षको अनुभव भएको गणित शिक्षक। योजनाबद्ध पाठ शिक्षण, अतिरिक्त अभ्यास र विद्यार्थी नतिजा सुधारमा दक्ष।',
        experiences: [
          {
            id: 'tc-ne-e1',
            jobTitle: 'माध्यमिक तह गणित शिक्षक',
            organization: 'नमुना माध्यमिक विद्यालय',
            location: 'पोखरा',
            startMonth: 'Apr',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ वैशाख – हालसम्म',
            description:
              '• कक्षा ९ र १० का १४०+ विद्यार्थीलाई अनिवार्य तथा ऐच्छिक गणित अध्यापन।\n• अभ्यास प्रश्नपत्र र अतिरिक्त कक्षामार्फत एसईई उत्तीर्ण दर ९८% पुर्‍याउन योगदान।\n• अभिभावक-शिक्षक समीक्षा बैठक र विद्यालय गणित क्लब समन्वय।',
          },
          {
            id: 'tc-ne-e2',
            jobTitle: 'निम्न माध्यमिक शिक्षक',
            organization: 'नमुना एकेडेमी',
            location: 'स्याङ्जा',
            startMonth: 'May',
            startYear: '2020',
            endMonth: 'Mar',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७ जेठ – २०७८ चैत',
            description:
              '• कक्षा ६ देखि ८ सम्म शैक्षिक सामग्री सहित गणित र विज्ञान अध्यापन।\n• निरन्तर विद्यार्थी मूल्याङ्कन अभिलेख र त्रैमासिक परीक्षा व्यवस्थापन।',
          },
        ],
        education: [
          {
            id: 'tc-ne-ed1',
            degree: 'शिक्षाशास्त्र स्नातकोत्तर (M.Ed. गणित)',
            institution: 'नमुना शिक्षा क्याम्पस, पोखरा',
            faculty: 'शिक्षाशास्त्र',
            startYear: '२०७५',
            endYear: '२०७७',
            grade: 'प्रथम श्रेणी',
          },
          {
            id: 'tc-ne-ed2',
            degree: 'शिक्षाशास्त्र स्नातक (B.Ed.)',
            institution: 'नमुना पब्लिक क्याम्पस',
            faculty: 'गणित शिक्षा',
            startYear: '२०७१',
            endYear: '२०७५',
            grade: 'प्रथम श्रेणी',
          },
        ],
        skills: [
          'पाठ योजना निर्माण',
          'एसईई र एनईबी पाठ्यक्रम',
          'कक्षा व्यवस्थापन',
          'विद्यार्थी मूल्याङ्कन',
          'अतिरिक्त शिक्षण',
          'एमएस अफिस',
        ],
        languages: [
          { id: 'tc-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'tc-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-sales',
    sector: 'sales',
    jobTitle: {
      en: 'Regional Sales Executive',
      ne: 'क्षेत्रीय बिक्री अधिकृत',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'modern-photo',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'Rohan Maharjan',
          headline: 'Regional Sales & Marketing Executive',
          phone: '+977 9801000890',
          email: 'rohan.maharjan@samplemail.np',
          district: 'Kathmandu',
          addressText: 'Kalanki-14',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Results-driven FMCG and B2B sales executive with 4 years of distributor management and territory expansion across Bagmati and Madhesh provinces. Proven record of exceeding quarterly targets and improving payment recovery.',
        experiences: [
          {
            id: 'sl-e1',
            jobTitle: 'Regional Sales Executive',
            organization: 'Sample Consumer Goods Pvt. Ltd.',
            location: 'Kathmandu',
            startMonth: 'Aug',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Managed 28 regional distributors and expanded retail outlet coverage by 32% in 12 months.\n• Achieved 108% of annual revenue quota while keeping overdue receivables below 4%.\n• Planned festive trade promotions and trained 9 field merchandisers.',
          },
          {
            id: 'sl-e2',
            jobTitle: 'Sales Officer',
            organization: 'Sample Beverages Distributors',
            location: 'Parsa (Birgunj)',
            startMonth: 'Jun',
            startYear: '2020',
            endMonth: 'Jul',
            endYear: '2022',
            isCurrent: false,
            description:
              '• Conducted daily market visits, order booking, and stock visibility audits across 150 shops.\n• Monitored competitor pricing and submitted weekly territory sales reports.',
          },
        ],
        education: [
          {
            id: 'sl-ed1',
            degree: 'Bachelor of Business Studies (BBS)',
            institution: 'Sample Business Campus, Kathmandu',
            faculty: 'Marketing',
            startYear: '2016',
            endYear: '2020',
            grade: 'First Division',
          },
        ],
        skills: [
          'Distributor Management',
          'B2B & Retail Sales',
          'Territory Planning',
          'Key Account Negotiation',
          'Trade Marketing',
          'Payment Collection',
          'MS Excel & CRM',
        ],
        languages: [
          { id: 'sl-l1', name: 'Nepali', level: 'Native' },
          { id: 'sl-l2', name: 'English', level: 'Professional Working' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-photo',
        personal: {
          fullName: 'रोहन महर्जन',
          headline: 'क्षेत्रीय बिक्री तथा मार्केटिङ अधिकृत',
          phone: '+९७७ ९८०१०००८९०',
          email: 'rohan.maharjan@samplemail.np',
          district: 'Kathmandu',
          addressText: 'कलंकी-१४',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'बागमती र मधेश प्रदेशमा वितरक व्यवस्थापन तथा बजार विस्तारमा ४ वर्षको अनुभव भएको बिक्री अधिकृत। त्रैमासिक बिक्री लक्ष्य हासिल गर्न र समयमै भुक्तानी असुलीमा सफल।',
        experiences: [
          {
            id: 'sl-ne-e1',
            jobTitle: 'क्षेत्रीय बिक्री अधिकृत',
            organization: 'नमुना उपभोग्य वस्तु प्रा. लि.',
            location: 'काठमाडौं',
            startMonth: 'Aug',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९ साउन – हालसम्म',
            description:
              '• २८ क्षेत्रीय वितरक व्यवस्थापन गर्दै १ वर्षमा खुद्रा पसल पहुँच ३२% ले विस्तार।\n• वार्षिक बिक्री लक्ष्यको १०८% हासिल र बक्यौता रकम ४% भन्दा कम राख्न सफल।\n• चाडपर्व लक्षित प्रवर्द्धन योजना र ९ फिल्ड प्रतिनिधिहरूलाई तालिम।',
          },
          {
            id: 'sl-ne-e2',
            jobTitle: 'बिक्री अधिकृत',
            organization: 'नमुना बेभरेज डिस्ट्रिब्युटर्स',
            location: 'पर्सा (वीरगन्ज)',
            startMonth: 'Jun',
            startYear: '2020',
            endMonth: 'Jul',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७ जेठ – २०७९ साउन',
            description:
              '• १५० पसलमा नियमित बजार भ्रमण, अर्डर सङ्कलन र सामग्री प्रदर्शनी जाँच।\n• प्रतिस्पर्धी मूल्य विश्लेषण र साप्ताहिक बिक्री प्रतिवेदन पेस।',
          },
        ],
        education: [
          {
            id: 'sl-ne-ed1',
            degree: 'स्नातक (बीबीएस)',
            institution: 'नमुना बिजनेस क्याम्पस, काठमाडौं',
            faculty: 'मार्केटिङ',
            startYear: '२०७३',
            endYear: '२०७७',
            grade: 'प्रथम श्रेणी',
          },
        ],
        skills: [
          'वितरक व्यवस्थापन',
          'बजार विस्तार',
          'ग्राहक संवाद र सम्झौता',
          'ट्रेड मार्केटिङ',
          'बक्यौता असुली',
          'एमएस एक्सेल र सीआरएम',
        ],
        languages: [
          { id: 'sl-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'sl-ne-l2', name: 'अंग्रेजी', level: 'Professional Working' },
        ],
      }),
    },
  },
  {
    id: 'sample-admin',
    sector: 'admin',
    jobTitle: {
      en: 'Office Administration Coordinator',
      ne: 'कार्यालय प्रशासन संयोजक',
    },
    experienceLevel: '1-3',
    recommendedTemplate: 'modern-blue',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'Maya Thapa',
          headline: 'Office Administration Coordinator',
          phone: '+977 9841000901',
          email: 'maya.thapa@samplemail.np',
          district: 'Bhaktapur',
          addressText: 'Suryabinayak-6',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Organized office administrator with 3 years of experience coordinating procurement, HR records, travel logistics, and front-desk operations. Bilingual in Nepali and English correspondence with strong MS Office fluency.',
        experiences: [
          {
            id: 'ad-e1',
            jobTitle: 'Administration Coordinator',
            organization: 'Sample Logistics & Services Pvt. Ltd.',
            location: 'Kathmandu',
            startMonth: 'Sep',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            description:
              '• Managed office supplies procurement, vendor quotations, and monthly utility budgets for 45 staff.\n• Maintained employee attendance logs, leave registers, and official Nepali/English letters.\n• Coordinated domestic flight bookings, vehicle schedules, and board meeting minutes.',
          },
          {
            id: 'ad-e2',
            jobTitle: 'Front Desk & Admin Assistant',
            organization: 'Sample Consulting Group',
            location: 'Lalitpur',
            startMonth: 'Jul',
            startYear: '2021',
            endMonth: 'Aug',
            endYear: '2023',
            isCurrent: false,
            description:
              '• Handled visitor reception, incoming calls, and courier dispatch records cleanly.\n• Organized digital filing archives and supported quarterly inventory audits.',
          },
        ],
        education: [
          {
            id: 'ad-ed1',
            degree: 'Bachelor of Business Studies (BBS)',
            institution: 'Sample Multiple Campus, Bhaktapur',
            faculty: 'Management',
            startYear: '2017',
            endYear: '2021',
            grade: 'First Division',
          },
        ],
        skills: [
          'Office Operations',
          'Procurement & Vendors',
          'Nepali & English Typing',
          'HR & Attendance Records',
          'Travel & Event Logistics',
          'MS Word & Excel',
          'Record Archiving',
        ],
        languages: [
          { id: 'ad-l1', name: 'Nepali', level: 'Native' },
          { id: 'ad-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'modern-blue',
        personal: {
          fullName: 'माया थापा',
          headline: 'कार्यालय प्रशासन संयोजक',
          phone: '+९७७ ९८४१०००९०१',
          email: 'maya.thapa@samplemail.np',
          district: 'Bhaktapur',
          addressText: 'सूर्यविनायक-६',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'खरिद व्यवस्थापन, कर्मचारी अभिलेख, यात्रा समन्वय र कार्यालय सञ्चालनमा ३ वर्षको अनुभव भएकी प्रशासन संयोजक। नेपाली र अंग्रेजी पत्राचार तथा एमएस अफिसमा दक्ष।',
        experiences: [
          {
            id: 'ad-ne-e1',
            jobTitle: 'प्रशासन संयोजक',
            organization: 'नमुना लजिस्टिक्स तथा सेवा प्रा. लि.',
            location: 'काठमाडौं',
            startMonth: 'Sep',
            startYear: '2023',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०८० भदौ – हालसम्म',
            description:
              '• ४५ कर्मचारीका लागि कार्यालय सामग्री खरिद, कोटेसन तुलना र मासिक खर्च व्यवस्थापन।\n• हाजिरी अभिलेख, बिदा विवरण र औपचारिक नेपाली/अंग्रेजी पत्राचार तयारी।\n• आन्तरिक उडान बुकिङ, सवारी तालिका र बैठकको माइन्युट व्यवस्थापन।',
          },
          {
            id: 'ad-ne-e2',
            jobTitle: 'फ्रन्ट डेस्क तथा प्रशासन सहायक',
            organization: 'नमुना कन्सल्टिङ ग्रुप',
            location: 'ललितपुर',
            startMonth: 'Jul',
            startYear: '2021',
            endMonth: 'Aug',
            endYear: '2023',
            isCurrent: false,
            dateRangeOverride: '२०७८ असार – २०८० भदौ',
            description:
              '• आगन्तुक स्वागत, टेलिफोन समन्वय र चिठीपत्र दर्ता-चलानी व्यवस्थापन।\n• डिजिटल फाइल अभिलेख र त्रैमासिक जिन्सी निरीक्षणमा सहयोग।',
          },
        ],
        education: [
          {
            id: 'ad-ne-ed1',
            degree: 'स्नातक (बीबीएस)',
            institution: 'नमुना बहुमुखी क्याम्पस, भक्तपुर',
            faculty: 'व्यवस्थापन',
            startYear: '२०७४',
            endYear: '२०७८',
            grade: 'प्रथम श्रेणी',
          },
        ],
        skills: [
          'कार्यालय व्यवस्थापन',
          'खरिद र कोटेसन',
          'नेपाली र अंग्रेजी टाइपिङ',
          'हाजिरी तथा अभिलेख',
          'बैठक र यात्रा समन्वय',
          'एमएस वर्ड र एक्सेल',
        ],
        languages: [
          { id: 'ad-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'ad-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-fresher',
    sector: 'fresher',
    jobTitle: {
      en: 'Management Graduate Trainee',
      ne: 'व्यवस्थापन प्रशिक्षार्थी (फ्रेशर)',
    },
    experienceLevel: 'fresher',
    recommendedTemplate: 'compact',
    suggestsPhoto: false,
    data: {
      en: buildSampleDoc({
        template: 'compact',
        personal: {
          fullName: 'Aarav Paudel',
          headline: 'BBA Graduate — Operations & Finance Trainee',
          phone: '+977 9861000123',
          email: 'aarav.paudel@samplemail.np',
          district: 'Rupandehi',
          addressText: 'Butwal-8',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'Nepali',
          showPersonalExtras: false,
        },
        summary:
          'Motivated BBA graduate with hands-on banking internship and campus project experience in data analysis, customer service, and financial reporting. Ready to contribute quickly to entry-level banking, corporate, or operations teams.',
        experiences: [
          {
            id: 'fr-e1',
            jobTitle: 'Banking Operations Intern',
            organization: 'Sample Commercial Bank Ltd. (Butwal Branch)',
            location: 'Rupandehi',
            startMonth: 'Nov',
            startYear: '2025',
            endMonth: 'Feb',
            endYear: '2026',
            isCurrent: false,
            description:
              '• Assisted customer service officers with account opening forms and KYC document checks.\n• Reconciled daily cheque clearing logs and supported mobile banking onboarding.',
          },
          {
            id: 'fr-e2',
            jobTitle: 'Event Finance Volunteer',
            organization: 'Sample College Business Club',
            location: 'Rupandehi',
            startMonth: 'Apr',
            startYear: '2024',
            endMonth: 'Oct',
            endYear: '2025',
            isCurrent: false,
            description:
              '• Tracked sponsorship budgets and expense vouchers for a 300-student career fair.\n• Prepared clear post-event financial summaries in MS Excel.',
          },
        ],
        education: [
          {
            id: 'fr-ed1',
            degree: 'Bachelor of Business Administration (BBA)',
            institution: 'Sample College of Management, Butwal',
            faculty: 'Finance & Operations',
            startYear: '2022',
            endYear: '2026',
            grade: 'GPA 3.71',
          },
          {
            id: 'fr-ed2',
            degree: '+2 Management (NEB)',
            institution: 'Sample Higher Secondary School',
            faculty: 'Management',
            startYear: '2020',
            endYear: '2022',
            grade: 'GPA 3.65',
          },
        ],
        skills: [
          'MS Excel & Pivot Tables',
          'Customer Service',
          'Basic Accounting',
          'Data Entry & Reporting',
          'Business Communication',
          'Team Collaboration',
          'PowerPoint Presentations',
        ],
        languages: [
          { id: 'fr-l1', name: 'Nepali', level: 'Native' },
          { id: 'fr-l2', name: 'English', level: 'Fluent' },
        ],
      }),
      ne: buildSampleDoc({
        template: 'compact',
        personal: {
          fullName: 'आरव पौडेल',
          headline: 'बीबीए स्नातक — सञ्चालन तथा वित्त प्रशिक्षार्थी',
          phone: '+९७७ ९८६१०००१२३',
          email: 'aarav.paudel@samplemail.np',
          district: 'Rupandehi',
          addressText: 'बुटवल-८',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: false,
          dateOfBirth: '',
          nationality: 'नेपाली',
          showPersonalExtras: false,
        },
        summary:
          'बैंकिङ इन्टर्नशिप र कलेज परियोजनाको अनुभव भएको उत्साही बीबीए स्नातक। ग्राहक सेवा, तथ्याङ्क विश्लेषण र आधारभूत वित्तीय प्रतिवेदनमा छिटो सिकेर योगदान दिन तयार।',
        experiences: [
          {
            id: 'fr-ne-e1',
            jobTitle: 'बैंकिङ सञ्चालन इन्टर्न',
            organization: 'नमुना वाणिज्य बैंक लि. (बुटवल शाखा)',
            location: 'रुपन्देही',
            startMonth: 'Nov',
            startYear: '2025',
            endMonth: 'Feb',
            endYear: '2026',
            isCurrent: false,
            dateRangeOverride: '२०८२ कात्तिक – २०८२ माघ',
            description:
              '• खाता खोल्ने फारम र केवाईसी कागजात जाँचमा ग्राहक सेवा अधिकृतलाई सहयोग।\n• दैनिक चेक क्लियरिङ अभिलेख र मोबाइल बैंकिङ दर्तामा सहजीकरण।',
          },
          {
            id: 'fr-ne-e2',
            jobTitle: 'कार्यक्रम वित्त स्वयंसेवक',
            organization: 'नमुना कलेज बिजनेस क्लब',
            location: 'रुपन्देही',
            startMonth: 'Apr',
            startYear: '2024',
            endMonth: 'Oct',
            endYear: '2025',
            isCurrent: false,
            dateRangeOverride: '२०८१ वैशाख – २०८२ असोज',
            description:
              '• ३०० विद्यार्थी सहभागी करियर मेलाको बजेट र खर्च भौचर अभिलेख व्यवस्थापन।\n• कार्यक्रमपश्चात् एमएस एक्सेलमा स्पष्ट वित्तीय सारांश तयारी।',
          },
        ],
        education: [
          {
            id: 'fr-ne-ed1',
            degree: 'स्नातक (बीबीए)',
            institution: 'नमुना व्यवस्थापन कलेज, बुटवल',
            faculty: 'वित्त तथा सञ्चालन',
            startYear: '२०७८',
            endYear: '२०८२',
            grade: 'जीपीए ३.७१',
          },
          {
            id: 'fr-ne-ed2',
            degree: '+२ व्यवस्थापन (NEB)',
            institution: 'नमुना माध्यमिक विद्यालय',
            faculty: 'व्यवस्थापन',
            startYear: '२०७६',
            endYear: '२०७८',
            grade: 'जीपीए ३.६५',
          },
        ],
        skills: [
          'एमएस एक्सेल',
          'ग्राहक सेवा',
          'आधारभूत लेखा',
          'तथ्याङ्क प्रविष्टि',
          'व्यावसायिक संवाद',
          'टोली कार्य',
          'पावरपोइन्ट',
        ],
        languages: [
          { id: 'fr-ne-l1', name: 'नेपाली', level: 'Native' },
          { id: 'fr-ne-l2', name: 'अंग्रेजी', level: 'Fluent' },
        ],
      }),
    },
  },
  {
    id: 'sample-government',
    sector: 'government',
    jobTitle: {
      en: 'Section Officer / Nayab Subba Applicant',
      ne: 'शाखा अधिकृत / नायब सुब्बा आवेदक',
    },
    experienceLevel: '3-7',
    recommendedTemplate: 'loksewa',
    suggestsPhoto: true,
    data: {
      en: buildSampleDoc({
        template: 'loksewa',
        personal: {
          fullName: 'Ramesh Prasad Pandey',
          headline: 'Section Officer / Administration (Lok Sewa)',
          phone: '+977 9841000246',
          email: 'ramesh.pandey@samplemail.np',
          district: 'Kathmandu',
          addressText: 'Koteshwor-32',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '1996-05-14',
          nationality: 'Nepali',
          showPersonalExtras: true,
        },
        summary:
          'Public administration graduate with 4 years of local level administrative and public procurement support experience.',
        experiences: [
          {
            id: 'gv-e1',
            jobTitle: 'Administrative Assistant (Contract)',
            organization: 'Sample Municipality Office',
            location: 'Kathmandu',
            startMonth: 'Jul',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '2079-04 to Present',
            employmentSector: 'Government',
            description:
              '• Drafted official notices, committee minutes, and citizen charter documentation.\n• Assisted with public procurement filing and annual ward budget tracking.',
          },
          {
            id: 'gv-e2',
            jobTitle: 'Office Assistant',
            organization: 'Sample Public Corporation',
            location: 'Lalitpur',
            startMonth: 'May',
            startYear: '2020',
            endMonth: 'Jun',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '2077-02 to 2079-03',
            employmentSector: 'Non-Government',
            description:
              '• Managed Darta-Chalani registers, archive indexing, and inter-office correspondence.',
          },
        ],
        education: [
          {
            id: 'gv-ed1',
            degree: 'Master of Public Administration (MPA)',
            institution: 'Sample Public Campus',
            faculty: 'Management',
            startYear: '2019',
            endYear: '2021',
            grade: 'First Division',
          },
          {
            id: 'gv-ed2',
            degree: 'Bachelor of Business Studies (BBS)',
            institution: 'Sample Multiple Campus',
            faculty: 'Management',
            startYear: '2015',
            endYear: '2019',
            grade: 'First Division',
          },
        ],
        skills: [
          'Public Administration',
          'Nepali Unicode Typing',
          'Official Correspondence',
          'Darta-Chalani Filing',
          'Budget & Procurement Support',
          'MS Office Suite',
        ],
        languages: [
          {
            id: 'gv-l1',
            name: 'Nepali',
            level: 'Native',
            speaking: 'Good',
            reading: 'Good',
            writing: 'Good',
          },
          {
            id: 'gv-l2',
            name: 'English',
            level: 'Fluent',
            speaking: 'Good',
            reading: 'Good',
            writing: 'Good',
          },
        ],
        trainings: [
          {
            id: 'gv-t1',
            title: 'Office Management & Nepali Typing',
            provider: 'Sample Training Institute',
            year: '2021',
            duration: '3 Months (2078 BS)',
            notes: 'Certificate completed',
          },
        ],
        government: {
          ...createEmptyGovernmentDetails(),
          fullNameNepali: 'रमेश प्रसाद पाण्डे',
          gender: 'Male',
          dobBs: '2053-02-01',
          citizenshipNumber: '27-01-73-04521',
          citizenshipDistrict: 'Kathmandu',
          citizenshipIssueDateBs: '2071-04-12',
          citizenshipIssueDateAd: '2014-07-28',
          maritalStatus: 'Married',
          fatherName: 'Narayan Prasad Pandey',
          motherName: 'Savitri Devi Pandey',
          grandfatherName: 'Tika Ram Pandey',
          spouseName: '',
          permanentAddress: {
            province: 'Bagmati Province',
            district: 'Kathmandu',
            localLevel: 'Kathmandu Metropolitan City',
            wardNo: '32',
            tole: 'Koteshwor',
          },
          temporaryAddress: {
            province: 'Bagmati Province',
            district: 'Kathmandu',
            localLevel: 'Kathmandu Metropolitan City',
            wardNo: '32',
            tole: 'Koteshwor',
          },
          keyExperienceStatement:
            'Four years of structured administrative and documentation experience in municipal and public-office settings, covering official Nepali/English drafting, Darta-Chalani management, and procurement file coordination.',
          declarationDate: '2083-08-20',
          attachments: createDefaultAttachments(),
        },
      }),
      ne: buildSampleDoc({
        template: 'loksewa',
        personal: {
          fullName: 'Ramesh Prasad Pandey',
          headline: 'शाखा अधिकृत / प्रशासन (लोकसेवा)',
          phone: '+९७७ ९८४१०००२४६',
          email: 'ramesh.pandey@samplemail.np',
          district: 'Kathmandu',
          addressText: 'कोटेश्वर-३२',
          portfolioUrl: '',
          photoDataUrl: '',
          showPhoto: true,
          dateOfBirth: '1996-05-14',
          nationality: 'नेपाली',
          showPersonalExtras: true,
        },
        summary:
          'स्थानीय तह प्रशासन र सार्वजनिक खरिद अभिलेख व्यवस्थापनमा ४ वर्षको अनुभव भएको जनप्रशासन स्नातकोत्तर।',
        experiences: [
          {
            id: 'gv-ne-e1',
            jobTitle: 'प्रशासन सहायक (करार)',
            organization: 'नमुना नगरपालिका कार्यालय',
            location: 'काठमाडौं',
            startMonth: 'Jul',
            startYear: '2022',
            endMonth: '',
            endYear: '',
            isCurrent: true,
            dateRangeOverride: '२०७९-०४ देखि हालसम्म',
            employmentSector: 'Government',
            description:
              '• आधिकारिक सूचना, समितिको माइन्युट र नागरिक बडापत्र अभिलेख मस्यौदा।\n• सार्वजनिक खरिद फाइल र वार्षिक वडा बजेट अनुगमनमा सहयोग।',
          },
          {
            id: 'gv-ne-e2',
            jobTitle: 'कार्यालय सहायक',
            organization: 'नमुना सार्वजनिक संस्थान',
            location: 'ललितपुर',
            startMonth: 'May',
            startYear: '2020',
            endMonth: 'Jun',
            endYear: '2022',
            isCurrent: false,
            dateRangeOverride: '२०७७-०२ देखि २०७९-०३',
            employmentSector: 'Non-Government',
            description:
              '• दर्ता-चलानी अभिलेख, फाइल वर्गीकरण र अन्तर-कार्यालय पत्राचार व्यवस्थापन।',
          },
        ],
        education: [
          {
            id: 'gv-ne-ed1',
            degree: 'जनप्रशासन स्नातकोत्तर (MPA)',
            institution: 'नमुना पब्लिक क्याम्पस',
            faculty: 'व्यवस्थापन',
            startYear: '२०७६',
            endYear: '२०७८',
            grade: 'प्रथम श्रेणी',
          },
          {
            id: 'gv-ne-ed2',
            degree: 'स्नातक (BBS)',
            institution: 'नमुना बहुमुखी क्याम्पस',
            faculty: 'व्यवस्थापन',
            startYear: '२०७२',
            endYear: '२०७६',
            grade: 'प्रथम श्रेणी',
          },
        ],
        skills: [
          'जनप्रशासन',
          'नेपाली युनिकोड टाइपिङ',
          'आधिकारिक पत्राचार',
          'दर्ता-चलानी व्यवस्थापन',
          'बजेट तथा खरिद सहयोग',
          'एमएस अफिस',
        ],
        languages: [
          {
            id: 'gv-ne-l1',
            name: 'नेपाली',
            level: 'Native',
            speaking: 'Good',
            reading: 'Good',
            writing: 'Good',
          },
          {
            id: 'gv-ne-l2',
            name: 'अंग्रेजी',
            level: 'Fluent',
            speaking: 'Good',
            reading: 'Good',
            writing: 'Good',
          },
        ],
        trainings: [
          {
            id: 'gv-ne-t1',
            title: 'कार्यालय व्यवस्थापन तथा नेपाली टाइपिङ',
            provider: 'नमुना तालिम केन्द्र',
            year: '२०७८',
            duration: '३ महिना (२०७८ वि.सं.)',
            notes: 'प्रमाणपत्र प्राप्त',
          },
        ],
        government: {
          ...createEmptyGovernmentDetails(),
          fullNameNepali: 'रमेश प्रसाद पाण्डे',
          gender: 'Male',
          dobBs: '२०५३-०२-०१',
          citizenshipNumber: '२७-०१-७३-०४५२१',
          citizenshipDistrict: 'काठमाडौं',
          citizenshipIssueDateBs: '२०७१-०४-१२',
          citizenshipIssueDateAd: '2014-07-28',
          maritalStatus: 'Married',
          fatherName: 'नारायण प्रसाद पाण्डे',
          motherName: 'सावित्री देवी पाण्डे',
          grandfatherName: 'टिकाराम पाण्डे',
          spouseName: '',
          permanentAddress: {
            province: 'बागमती प्रदेश',
            district: 'काठमाडौं',
            localLevel: 'काठमाडौं महानगरपालिका',
            wardNo: '३२',
            tole: 'कोटेश्वर',
          },
          temporaryAddress: {
            province: 'बागमती प्रदेश',
            district: 'काठमाडौं',
            localLevel: 'काठमाडौं महानगरपालिका',
            wardNo: '३२',
            tole: 'कोटेश्वर',
          },
          keyExperienceStatement:
            'स्थानीय तह तथा सार्वजनिक कार्यालयमा आधिकारिक पत्राचार, दर्ता-चलानी व्यवस्थापन र सार्वजनिक खरिद अभिलेख समन्वयमा ४ वर्षको अनुभव।',
          declarationDate: '२०८३-०८-२०',
          attachments: createDefaultAttachments(),
        },
      }),
    },
  },
];

/**
 * Returns true if the user has not yet typed any personal, work, education, skill,
 * or government information into the CV editor.
 */
export function isCvEditorEmpty(cv: CvDocumentData): boolean {
  const p = cv.personal;
  const g = cv.government;

  if (
    p.fullName.trim() ||
    p.headline.trim() ||
    p.phone.trim() ||
    p.email.trim() ||
    p.addressText.trim() ||
    p.portfolioUrl.trim() ||
    p.photoDataUrl.trim() ||
    p.dateOfBirth.trim()
  ) {
    return false;
  }

  if (cv.summary.trim()) return false;

  if (
    cv.experiences.some(
      (e) => e.jobTitle.trim() || e.organization.trim() || e.description.trim()
    )
  ) {
    return false;
  }

  if (cv.education.some((e) => e.degree.trim() || e.institution.trim())) {
    return false;
  }

  if (cv.skills.some((s) => s.trim())) {
    return false;
  }

  if (cv.trainings.some((t) => t.title.trim() || t.provider.trim())) {
    return false;
  }

  if (cv.projects.some((pr) => pr.name.trim() || pr.description.trim())) {
    return false;
  }

  if (
    cv.volunteering.some(
      (v) => v.title.trim() || v.organization.trim() || v.description.trim()
    )
  ) {
    return false;
  }

  if (cv.references.some((r) => r.name.trim() || r.organization.trim())) {
    return false;
  }

  if (
    g.fullNameNepali.trim() ||
    g.citizenshipNumber.trim() ||
    g.fatherName.trim() ||
    g.motherName.trim() ||
    g.grandfatherName.trim() ||
    g.keyExperienceStatement.trim() ||
    g.trainingsDelivered.length > 0
  ) {
    return false;
  }

  return true;
}

/**
 * Creates a cloned sample CvDocumentData configured for previewing in a specific template
 * and photo mode. Never mutates the original sample constant.
 */
export function buildSamplePreviewCv(
  sample: CvSectorSample,
  lang: 'en' | 'ne',
  template: CvTemplateId,
  withPhoto: boolean,
  forEditorLoad = false
): CvDocumentData {
  const source = sample.data[lang];
  return {
    ...source,
    personal: {
      ...source.personal,
      showPhoto: withPhoto,
      photoDataUrl: forEditorLoad ? '' : withPhoto ? SAMPLE_AVATAR_SVG_DATA_URL : '',
    },
    experiences: source.experiences.map((e) => ({ ...e })),
    education: source.education.map((e) => ({ ...e })),
    skills: [...source.skills],
    languages: source.languages.map((l) => ({ ...l })),
    trainings: source.trainings.map((t) => ({ ...t })),
    projects: source.projects.map((p) => ({ ...p })),
    volunteering: source.volunteering.map((v) => ({ ...v })),
    references: source.references.map((r) => ({ ...r })),
    government: {
      ...source.government,
      permanentAddress: { ...source.government.permanentAddress },
      temporaryAddress: { ...source.government.temporaryAddress },
      trainingsDelivered: source.government.trainingsDelivered.map((t) => ({ ...t })),
      attachments: source.government.attachments.map((a) => ({ ...a })),
    },
    template,
  };
}
