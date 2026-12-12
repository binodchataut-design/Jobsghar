import type {
  BlogCategory,
  BlogPost,
  FacetCounts,
  Job,
  JobCategory,
  Tender,
  TenderSector,
} from '../types/portal.ts';
import {
  BLOG_CATEGORIES,
  JOB_CATEGORIES,
  NEPAL_DISTRICTS,
  TENDER_SECTORS,
} from '../types/portal.ts';
import { isJobExpired, isTenderClosed } from './bsDate.ts';

export function toUrlSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\//g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const JOB_CATEGORY_SLUG_MAP: Record<string, JobCategory> = Object.fromEntries(
  JOB_CATEGORIES.map((cat) => [toUrlSlug(cat), cat])
) as Record<string, JobCategory>;

const DISTRICT_SLUG_MAP: Record<string, string> = Object.fromEntries(
  NEPAL_DISTRICTS.map((dist) => [toUrlSlug(dist), dist])
);

const TENDER_SECTOR_SLUG_MAP: Record<string, TenderSector> = Object.fromEntries(
  TENDER_SECTORS.map((sec) => [toUrlSlug(sec), sec])
) as Record<string, TenderSector>;

const BLOG_CATEGORY_SLUG_MAP: Record<string, BlogCategory> = Object.fromEntries(
  BLOG_CATEGORIES.map((cat) => [toUrlSlug(cat), cat])
) as Record<string, BlogCategory>;

export function jobCategoryToSlug(cat: JobCategory): string {
  return toUrlSlug(cat);
}

export function slugToJobCategory(slug: string): JobCategory | null {
  return JOB_CATEGORY_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function districtToSlug(district: string): string {
  return toUrlSlug(district);
}

export function slugToDistrict(slug: string): string | null {
  return DISTRICT_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function tenderSectorToSlug(sector: TenderSector): string {
  return toUrlSlug(sector);
}

export function slugToTenderSector(slug: string): TenderSector | null {
  return TENDER_SECTOR_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export function blogCategoryToSlug(cat: BlogCategory): string {
  return toUrlSlug(cat);
}

export function slugToBlogCategory(slug: string): BlogCategory | null {
  return BLOG_CATEGORY_SLUG_MAP[slug.toLowerCase()] ?? null;
}

export interface BilingualIntro {
  en: string;
  ne: string;
}

export const JOBS_PAGE_INTRO: BilingualIntro = {
  en: 'Browse reviewed job vacancies across all 77 districts of Nepal in banking, IT, NGOs, engineering, health, education, and public offices, with clear AD and Bikram Sambat deadlines and no login required.',
  ne: 'नेपालका ७७ वटै जिल्लाका समीक्षा गरिएका र नयाँ जागिर तथा रिक्त पदहरू यहाँ सजिलै खोज्नुहोस्। निजी कम्पनी, बैंक, आईटी, एनजीओ तथा सरकारी जागिर र रोजगारका अवसरमा लगइन नगरी सिधै आवेदन दिन सकिन्छ।',
};

export const TENDERS_PAGE_INTRO: BilingualIntro = {
  en: 'Track active public procurement notices, NCB bids, EOIs, and institutional tenders across Nepal with side-by-side AD and Bikram Sambat closing dates and direct links to official notices.',
  ne: 'नेपालभरका सार्वजनिक निकाय, नगरपालिका र संस्थाहरूका नयाँ टेन्डर तथा बोलपत्र सूचनाहरू विक्रम संवत् र ईस्वी दुवै मितिसहित यहाँ हेर्न र आधिकारिक सूचनामा पुग्न सकिन्छ।',
};

export const RESUME_BUILDER_INTRO: BilingualIntro = {
  en: 'Create a clean, employer-ready CV for private jobs, banks, NGOs, and Nepal Loksewa applications completely free in your browser—download as PDF or Word without creating an account.',
  ne: 'जागिर र लोकसेवा तयारीका लागि सफा र पेशेवर सिभी आफ्नै ब्राउजरमा निःशुल्क बनाउनुहोस्। खाता नखोली नै पीडीएफ वा वर्ड फाइलमा सिभी डाउनलोड गर्न सकिन्छ।',
};

export const JOB_CATEGORY_INTROS: Record<JobCategory, string> = {
  IT:
    'Explore software engineering, QA, UI/UX design, cloud, and data vacancies with Kathmandu Valley tech studios, fintech teams, and remote employers across Nepal. Each listing highlights clear role details and direct application steps.',
  'Banking & Finance':
    'Find current openings at commercial banks, development banks, microfinance institutions, insurance companies, and audit firms across Nepal. Compare district branches, eligibility, and application deadlines in AD and BS.',
  Education:
    'Discover teaching, academic coordinator, lecturer, lab instructor, and school counselor vacancies at schools, Plus Two colleges, and academies nationwide. Review licensing notes and apply directly to hiring institutions.',
  Health:
    'Browse reviewed hospital, clinic, pharmacy, laboratory, and public health roles for medical officers, staff nurses, and allied health professionals in Nepal. Check registration requirements and deadlines before applying.',
  'NGO/INGO':
    'View field and office vacancies with development agencies, humanitarian organizations, and civil society projects across Nepal’s seven provinces. Filter program, M&E, finance, and logistics openings with clear timelines.',
  Engineering:
    'Search civil, electrical, mechanical, hydropower, and geomatics engineering openings with contractors, consultancies, and municipal projects across Nepal. Review NEC registration notes, site locations, and closing dates.',
  'Sales & Marketing':
    'Explore territory sales, brand management, digital marketing, distribution, and business development jobs across Nepal’s commercial hubs. Compare role types, districts, and direct employer application links.',
  Hospitality:
    'Find hotel, resort, trekking, culinary, front-office, and travel operations vacancies across Kathmandu, Pokhara, Chitwan, and Nepal’s tourism corridors. Check shift requirements and apply without creating an account.',
  Government:
    'Track contract, technical, municipal, and public-institution vacancies alongside formal civil service calls across Nepal. Verify AD and Bikram Sambat deadlines and required documents before submitting your application.',
  'Skilled & Field':
    'Find local driver, delivery rider, security guard, cook, kitchen helper, cleaner, electrician, plumber, mechanic, carpenter, mason, welder, tailor, factory and warehouse jobs across Nepal. Simple listings with direct one-tap employer contact.',
  Other:
    'Browse administrative, logistics, operations, creative, and specialized job openings across Nepal that sit outside standard industry tracks. Review role details and prepare a clean CV to apply quickly.',
};

export const JOB_CATEGORY_NEPALI_INTROS: Record<JobCategory, string> = {
  IT: 'नेपालका सफ्टवेयर कम्पनी र प्रविधि संस्थाहरूमा खुलेका आईटी जागिर तथा रिक्त पदहरू यहाँ हेर्नुहोस् र योग्य रोजगार अवसरमा आवेदन दिनुहोस्।',
  'Banking & Finance': 'नेपालका वाणिज्य बैंक, विकास बैंक, लघुवित्त र बीमा कम्पनीहरूका ताजा जागिर तथा रिक्त पदहरू यहाँ एकै ठाउँमा उपलब्ध छन्।',
  Education: 'देशभरका विद्यालय, कलेज र शैक्षिक संस्थाहरूमा शिक्षक तथा शैक्षिक रोजगारका लागि खुलेका रिक्त पदहरू यहाँ खोज्नुहोस्।',
  Health: 'नेपालका अस्पताल, क्लिनिक र स्वास्थ्य संस्थाहरूमा चिकित्सक, नर्स तथा स्वास्थ्यकर्मीका लागि खुलेका जागिर र रिक्त पदहरू यहाँ हेर्नुहोस्।',
  'NGO/INGO': 'नेपालका सातै प्रदेशमा कार्यरत राष्ट्रिय तथा अन्तर्राष्ट्रिय गैरसरकारी संस्था (एनजीओ/आईएनजीओ) का रोजगार अवसर र रिक्त पदहरू यहाँ उपलब्ध छन्।',
  Engineering: 'जलविद्युत, सडक, निर्माण र परामर्श परियोजनाहरूमा सिभिल, इलेक्ट्रिकल र अन्य इन्जिनियरिङ जागिर तथा रिक्त पदहरू यहाँ खोज्नुहोस्।',
  'Sales & Marketing': 'नेपालका प्रमुख सहर र बजार क्षेत्रका सेल्स, मार्केटिङ तथा व्यापार विस्तारसम्बन्धी जागिर र रोजगार अवसरहरू यहाँ हेर्नुहोस्।',
  Hospitality: 'काठमाडौं, पोखरा, चितवन र पर्यटन क्षेत्रका होटल, रिसोर्ट तथा हस्पिटालिटी जागिर र रिक्त पदहरू यहाँ उपलब्ध छन्।',
  Government: 'नगरपालिका, प्रदेश, संस्थान र सार्वजनिक निकायका सरकारी जागिर, लोकसेवा तथा करार रिक्त पदसम्बन्धी सूचनाहरू यहाँ हेर्नुहोस्।',
  'Skilled & Field': 'ड्राइभर, डेलिभरी राइडर, सुरक्षा गार्ड, कुक, हेल्पर, सफाइकर्मी, इलेक्ट्रिसियन, प्लम्बर, मेकानिक, कारपेन्टर, वेल्डर, टेलर तथा कारखाना/गोदामका कामहरू यहाँ सजिलै खोज्नुहोस् र सिधै फोन वा ह्वाट्सएपबाट सम्पर्क गर्नुहोस्।',
  Other: 'प्रशासन, लजिस्टिक्स, सञ्चालन र अन्य विविध क्षेत्रका नेपालभरका नयाँ जागिर तथा रोजगार अवसरहरू यहाँ खोज्न सकिन्छ।',
};

export const TENDER_SECTOR_INTROS: Record<TenderSector, string> = {
  'Construction & Infrastructure':
    'Track road blacktopping, rural bridge, drainage, school building, and irrigation public works tenders across Nepal. Review Bikram Sambat and Gregorian closing deadlines before submitting bids on the official e-GP portal.',
  'IT & Telecom':
    'Follow digital governance, municipal portal, enterprise networking, data center, and telecom procurement notices across Nepal. Check EOI and RFP cutoffs early so your technical team can prepare compliant bids.',
  'Health & Medical':
    'Monitor hospital equipment, diagnostic analyzer, pharmaceutical, ambulance, and medical supply tenders from provincial health offices and hospitals. Confirm MAF and quality certificate rules inside the linked official notice.',
  'Consulting & Services':
    'Explore feasibility studies, DPRs, environmental assessments, monitoring, and audit assignments procured under QCBS or EOI across Nepal. Use dual AD and BS closing dates to plan proposal submissions accurately.',
  'Supply & Procurement':
    'Compare vehicle, office equipment, uniform, laboratory, and institutional supply notices issued by public bodies across Nepal. Verify notice numbers, budgets, and locations before downloading official bid documents.',
  'Energy & Hydropower':
    'View substation, transmission line, transformer, solar micro-grid, and hydropower civil procurement notices from energy boards and cooperatives. Confirm technical capacity requirements and closing deadlines before bidding.',
  Education:
    'Find university, technical institute, and school tenders for ICT labs, science kits, furniture, printing, and campus works across Nepal. Check both Bikram Sambat and English deadlines on every tender notice.',
};

export const TENDER_SECTOR_NEPALI_INTROS: Record<TenderSector, string> = {
  'Construction & Infrastructure': 'सडक, पुल, भवन, ढल र सिँचाइसम्बन्धी निर्माण क्षेत्रका ताजा टेन्डर तथा बोलपत्र सूचनाहरू यहाँ विक्रम संवत् र ईस्वी मितिसहित हेर्नुहोस्।',
  'IT & Telecom': 'सफ्टवेयर, नेटवर्क, डिजिटल पोर्टल तथा दूरसञ्चार उपकरण खरिदसम्बन्धी आईटी टेन्डर र बोलपत्र सूचनाहरू यहाँ उपलब्ध छन्।',
  'Health & Medical': 'अस्पताल उपकरण, औषधि र स्वास्थ्य सामग्री आपूर्तिका लागि प्रकाशित स्वास्थ्य क्षेत्रका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ खोज्नुहोस्।',
  'Consulting & Services': 'डीपीआर, अध्ययन, अनुगमन, लेखापरीक्षण र परामर्श सेवाका लागि खुलेका टेन्डर, बोलपत्र र ईओआई सूचनाहरू यहाँ हेर्नुहोस्।',
  'Supply & Procurement': 'सरकारी तथा सार्वजनिक निकायका सवारी, कार्यालय सामग्री र विविध वस्तु आपूर्तिका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ उपलब्ध छन्।',
  'Energy & Hydropower': 'जलविद्युत, प्रसारण लाइन, ट्रान्सफर्मर र सौर्य ऊर्जा परियोजनाका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ मितिसहित हेर्नुहोस्।',
  Education: 'विश्वविद्यालय, क्याम्पस र विद्यालयका प्रयोगशाला, फर्निचर, छपाइ तथा शैक्षिक सामग्रीका टेन्डर र बोलपत्र सूचनाहरू यहाँ खोज्नुहोस्।',
};

interface DistrictMeta {
  province: string;
  belt: string;
  focus: string;
  nearby: string[];
}

const DISTRICT_META: Record<string, DistrictMeta> = {
  Kathmandu: {
    province: 'Bagmati Province',
    belt: 'central Kathmandu Valley',
    focus: 'corporate headquarters, commercial banks, software engineering studios, embassies, INGOs, media houses, and national government ministries',
    nearby: ['Lalitpur', 'Bhaktapur', 'Kavrepalanchok', 'Dhading', 'Nuwakot', 'Makwanpur'],
  },
  Lalitpur: {
    province: 'Bagmati Province',
    belt: 'southern Kathmandu Valley',
    focus: 'Jhamsikhel and Pulchowk tech hubs, international development agencies, engineering consultancies, design agencies, and private hospitals',
    nearby: ['Kathmandu', 'Bhaktapur', 'Kavrepalanchok', 'Makwanpur', 'Dhading', 'Sindhuli'],
  },
  Bhaktapur: {
    province: 'Bagmati Province',
    belt: 'eastern Kathmandu Valley',
    focus: 'secondary schools and colleges, heritage hospitality, industrial estates, community hospitals, and growing residential retail corridors',
    nearby: ['Kathmandu', 'Lalitpur', 'Kavrepalanchok', 'Sindhupalchok', 'Nuwakot', 'Makwanpur'],
  },
  Kaski: {
    province: 'Gandaki Province',
    belt: 'Pokhara metropolitan valley',
    focus: 'lakeside hospitality and adventure tourism, regional banking offices, hydropower engineering, university campuses, and provincial administration',
    nearby: ['Tanahun', 'Syangja', 'Parbat', 'Lamjung', 'Myagdi', 'Manang'],
  },
  Morang: {
    province: 'Koshi Province',
    belt: 'eastern Terai industrial belt around Biratnagar',
    focus: 'manufacturing factories, agro-processing units, customs and trade logistics, regional medical colleges, and provincial banking hubs',
    nearby: ['Sunsari', 'Jhapa', 'Dhankuta', 'Ilam', 'Saptari', 'Udayapur'],
  },
  Sunsari: {
    province: 'Koshi Province',
    belt: 'eastern Terai corridor linking Itahari, Dharan, and Inaruwa',
    focus: 'healthcare institutions, regional distribution hubs, higher secondary schools, microfinance operations, and east-west highway commerce',
    nearby: ['Morang', 'Jhapa', 'Dhankuta', 'Saptari', 'Udayapur', 'Bhojpur'],
  },
  Jhapa: {
    province: 'Koshi Province',
    belt: 'far-eastern plains spanning Birtamode, Damak, and Mechinagar',
    focus: 'tea estates, cross-border commercial trade, cooperative banking, agro-enterprises, private academies, and healthcare clinics',
    nearby: ['Ilam', 'Morang', 'Sunsari', 'Panchthar', 'Taplejung', 'Dhankuta'],
  },
  Chitwan: {
    province: 'Bagmati Province',
    belt: 'central inner Terai valley around Bharatpur and Sauraha',
    focus: 'tertiary medical colleges, poultry and agribusinesses, wildlife tourism resorts, educational institutes, and highway transport logistics',
    nearby: ['Makwanpur', 'Nawalparasi East', 'Tanahun', 'Gorkha', 'Dhading', 'Parsa'],
  },
  Rupandehi: {
    province: 'Lumbini Province',
    belt: 'western Terai hub of Butwal, Bhairahawa, and Siddharthanagar',
    focus: 'airport-linked hospitality, industrial corridors, cross-border trade, commercial banking, medical institutions, and development programs',
    nearby: ['Kapilvastu', 'Nawalparasi West', 'Palpa', 'Arghakhanchi', 'Syangja', 'Gulmi'],
  },
  Banke: {
    province: 'Lumbini Province',
    belt: 'mid-western commercial gateway of Nepalgunj and Kohalpur',
    focus: 'regional NGO/INGO logistics bases, referral hospitals, trading warehouses, financial branches, and public infrastructure coordination',
    nearby: ['Bardiya', 'Dang', 'Surkhet', 'Salyan', 'Kailali', 'Kapilvastu'],
  },
  Kailali: {
    province: 'Sudurpashchim Province',
    belt: 'far-western Terai plains of Dhangadhi, Tikapur, and Godawari',
    focus: 'provincial government directorates, NGO livelihood programs, commercial banks, agro-processing, and regional educational campuses',
    nearby: ['Kanchanpur', 'Bardiya', 'Doti', 'Dadeldhura', 'Surkhet', 'Banke'],
  },
  Makwanpur: {
    province: 'Bagmati Province',
    belt: 'Hetauda industrial and provincial administrative basin',
    focus: 'provincial ministries, cement and manufacturing plants, highway engineering projects, technical colleges, and banking services',
    nearby: ['Kathmandu', 'Lalitpur', 'Chitwan', 'Bara', 'Parsa', 'Rautahat'],
  },
  Parsa: {
    province: 'Madhesh Province',
    belt: 'Birgunj dry port and industrial border zone',
    focus: 'import-export freight forwarding, manufacturing mills, customs brokerage, industrial pharmacy plants, and regional sales territories',
    nearby: ['Bara', 'Makwanpur', 'Chitwan', 'Rautahat', 'Nawalparasi West', 'Sarlahi'],
  },
  Dhanusha: {
    province: 'Madhesh Province',
    belt: 'Janakpurdham cultural and provincial administrative plains',
    focus: 'provincial public offices, teaching hospitals, railway-corridor retail, NGOs, schools, and financial cooperatives',
    nearby: ['Mahottari', 'Siraha', 'Sindhuli', 'Sarlahi', 'Udayapur', 'Saptari'],
  },
  Kavrepalanchok: {
    province: 'Bagmati Province',
    belt: 'Banepa–Dhulikhel–Panauti mid-hill corridor just east of Kathmandu',
    focus: 'university medical facilities, IT and civic training centers, dairy and agro-cooperatives, municipal road works, and hospitality retreats',
    nearby: ['Kathmandu', 'Bhaktapur', 'Lalitpur', 'Sindhupalchok', 'Ramechhap', 'Sindhuli'],
  },
  Dang: {
    province: 'Lumbini Province',
    belt: 'Tulsipur and Ghorahi twin inner-Terai valleys',
    focus: 'provincial capital offices at Deukhuri, cement factories, forestry and agriculture projects, local banks, and private colleges',
    nearby: ['Banke', 'Kapilvastu', 'Pyuthan', 'Salyan', 'Rolpa', 'Arghakhanchi'],
  },
  Surkhet: {
    province: 'Karnali Province',
    belt: 'Birendranagar valley serving as Karnali’s administrative hub',
    focus: 'provincial ministries, UN and NGO field offices, highway civil works, regional hospitals, and commercial banking branches',
    nearby: ['Banke', 'Bardiya', 'Dailekh', 'Salyan', 'Jajarkot', 'Kailali'],
  },
  Kanchanpur: {
    province: 'Sudurpashchim Province',
    belt: 'Mahendranagar and western border plains near Shuklaphanta',
    focus: 'cross-border retail commerce, university administration, irrigation and hydropower works, schools, and microfinance offices',
    nearby: ['Kailali', 'Dadeldhura', 'Baitadi', 'Doti', 'Bardiya', 'Bajhang'],
  },
  Bara: {
    province: 'Madhesh Province',
    belt: 'Pathlaiya–Simara–Kalaiya industrial and aviation corridor',
    focus: 'steel, beverage, and pharmaceutical factories, special economic zone logistics, regional airport operations, and agri-trading',
    nearby: ['Parsa', 'Rautahat', 'Makwanpur', 'Chitwan', 'Sarlahi', 'Lalitpur'],
  },
  Saptari: {
    province: 'Madhesh Province',
    belt: 'Rajbiraj and Koshi barrage eastern Madhesh plains',
    focus: 'irrigation infrastructure, public health clinics, community schools, cooperative finance, and agricultural supply networks',
    nearby: ['Sunsari', 'Siraha', 'Udayapur', 'Morang', 'Dhanusha', 'Khotang'],
  },
  Siraha: {
    province: 'Madhesh Province',
    belt: 'Lahan–Siraha–Mirchaiya commercial Terai belt',
    focus: 'East-West Highway wholesale trade, cement plants, eye hospitals, commercial banking branches, and NGO community development',
    nearby: ['Dhanusha', 'Saptari', 'Udayapur', 'Sindhuli', 'Khotang', 'Mahottari'],
  },
  Sarlahi: {
    province: 'Madhesh Province',
    belt: 'Malangawa and Lalbandi agricultural plains',
    focus: 'commercial horticulture, sugar and grain mills, cooperative banks, health posts, and highway retail distribution',
    nearby: ['Mahottari', 'Rautahat', 'Sindhuli', 'Dhanusha', 'Bara', 'Makwanpur'],
  },
  Rautahat: {
    province: 'Madhesh Province',
    belt: 'Gaur and Chandrapur highway corridor',
    focus: 'agricultural trading, civil construction, local schools, microfinance institutions, and cross-border supply services',
    nearby: ['Bara', 'Sarlahi', 'Makwanpur', 'Parsa', 'Sindhuli', 'Chitwan'],
  },
  Mahottari: {
    province: 'Madhesh Province',
    belt: 'Jaleshwar and Bardibas transit junction',
    focus: 'railway and East-West Highway construction, agro-markets, local banks, educational campuses, and municipal health services',
    nearby: ['Dhanusha', 'Sarlahi', 'Sindhuli', 'Ramechhap', 'Siraha', 'Udayapur'],
  },
  Kapilvastu: {
    province: 'Lumbini Province',
    belt: 'Taulihawa and Chandrauta heritage and border plains',
    focus: 'Lumbini-corridor tourism services, agricultural enterprises, school teaching, customs trade, and public health NGOs',
    nearby: ['Rupandehi', 'Dang', 'Arghakhanchi', 'Nawalparasi West', 'Banke', 'Palpa'],
  },
  'Nawalparasi East': {
    province: 'Gandaki Province',
    belt: 'Kawasoti and Gaindakot Narayani riverbank plains',
    focus: 'paper and food industries, Chitwan-border eco-tourism, highway engineering, banking offices, and community schools',
    nearby: ['Chitwan', 'Nawalparasi West', 'Tanahun', 'Palpa', 'Syangja', 'Makwanpur'],
  },
  'Nawalparasi West': {
    province: 'Lumbini Province',
    belt: 'Sunwal, Bardaghat, and Parasi industrial belt',
    focus: 'manufacturing factories, agro-processing, cross-border trade, microfinance branches, and municipal civil projects',
    nearby: ['Rupandehi', 'Nawalparasi East', 'Palpa', 'Kapilvastu', 'Chitwan', 'Syangja'],
  },
  Bardiya: {
    province: 'Lumbini Province',
    belt: 'Gulariya and Thakurdwara western wildlife and farming plains',
    focus: 'eco-tourism lodges near Bardiya National Park, conservation NGOs, commercial agriculture, and district public services',
    nearby: ['Banke', 'Kailali', 'Surkhet', 'Salyan', 'Dang', 'Doti'],
  },
  Ilam: {
    province: 'Koshi Province',
    belt: 'scenic eastern mid-hills famed for orthodox tea and dairy',
    focus: 'tea estate management, agri-cooperatives, hospitality homestays, secondary schools, and rural development agencies',
    nearby: ['Jhapa', 'Panchthar', 'Morang', 'Dhankuta', 'Sunsari', 'Terhathum'],
  },
  Dhankuta: {
    province: 'Koshi Province',
    belt: 'Koshi hill ridge linking Hile, Dhankuta Bazaar, and Mulghat',
    focus: 'horticulture research, citrus and tea value chains, regional government offices, nursing campuses, and eco-lodges',
    nearby: ['Sunsari', 'Morang', 'Terhathum', 'Bhojpur', 'Sankhuwasabha', 'Panchthar'],
  },
  Udayapur: {
    province: 'Koshi Province',
    belt: 'Gaighat inner valley between Mahabharat and Chure hills',
    focus: 'cement production, rural road engineering, community forestry NGOs, schools, and local financial cooperatives',
    nearby: ['Saptari', 'Siraha', 'Sunsari', 'Khotang', 'Okhaldhunga', 'Sindhuli'],
  },
  Palpa: {
    province: 'Lumbini Province',
    belt: 'historic Tansen hill ridge overlooking the Kali Gandaki basin',
    focus: 'medical college and mission hospital services, heritage hospitality, college teaching, and mid-hill road construction',
    nearby: ['Rupandehi', 'Syangja', 'Gulmi', 'Arghakhanchi', 'Nawalparasi West', 'Tanahun'],
  },
  Tanahun: {
    province: 'Gandaki Province',
    belt: 'Damauli, Dumre, and Bandipur highway hills',
    focus: 'hydropower transmission projects, Prithvi Highway retail, boutique hill tourism, schools, and banking branches',
    nearby: ['Kaski', 'Gorkha', 'Lamjung', 'Syangja', 'Nawalparasi East', 'Chitwan'],
  },
  Gorkha: {
    province: 'Gandaki Province',
    belt: 'historic mid-hills and Manaslu trekking frontier',
    focus: 'hydropower projects on the Budhi Gandaki basin, trekking hospitality, reconstruction NGOs, and municipal administration',
    nearby: ['Tanahun', 'Lamjung', 'Dhading', 'Chitwan', 'Manang', 'Rasuwa'],
  },
  Lamjung: {
    province: 'Gandaki Province',
    belt: 'Besisahar and Marsyangdi hydropower corridor',
    focus: 'run-of-river hydropower engineering, Annapurna Circuit hospitality, district schools, and agricultural development',
    nearby: ['Kaski', 'Tanahun', 'Gorkha', 'Manang', 'Syangja', 'Chitwan'],
  },
  Syangja: {
    province: 'Gandaki Province',
    belt: 'Putalibazar and Waling Siddhartha Highway hills',
    focus: 'coffee and citrus cooperatives, hydropower works, secondary teaching, microfinance, and local municipal engineering',
    nearby: ['Kaski', 'Palpa', 'Parbat', 'Tanahun', 'Gulmi', 'Nawalparasi East'],
  },
  Baglung: {
    province: 'Gandaki Province',
    belt: 'Kali Gandaki gorge and Dhorpatan hill gateway',
    focus: 'suspension bridge and Mid-Hill Highway engineering, regional health clinics, banking branches, and community education',
    nearby: ['Parbat', 'Myagdi', 'Gulmi', 'Eastern Rukum', 'Syangja', 'Kaski'],
  },
  Parbat: {
    province: 'Gandaki Province',
    belt: 'Kushma suspension-bridge canyon and Modi hydropower basin',
    focus: 'adventure tourism, hydropower engineering, municipal offices, secondary schools, and regional commercial services',
    nearby: ['Kaski', 'Baglung', 'Myagdi', 'Syangja', 'Tanahun', 'Gulmi'],
  },
  Myagdi: {
    province: 'Gandaki Province',
    belt: 'Beni and Annapurna/Dhaulagiri mountain trails',
    focus: 'hydropower sites, trekking hospitality, mountain road construction, rural health posts, and NGO field programs',
    nearby: ['Baglung', 'Parbat', 'Mustang', 'Dolpa', 'Kaski', 'Eastern Rukum'],
  },
  Mustang: {
    province: 'Gandaki Province',
    belt: 'Jomsom, Kagbeni, and Upper Mustang trans-Himalayan valley',
    focus: 'high-altitude boutique lodges, apple agribusiness, border trade, heritage conservation, and climate-resilience projects',
    nearby: ['Myagdi', 'Manang', 'Dolpa', 'Kaski', 'Baglung', 'Gorkha'],
  },
  Manang: {
    province: 'Gandaki Province',
    belt: 'Chame and high Annapurna alpine corridor',
    focus: 'mountain trekking hospitality, conservation offices, road safety engineering, and community health services',
    nearby: ['Lamjung', 'Mustang', 'Gorkha', 'Kaski', 'Myagdi', 'Tanahun'],
  },
  Dhading: {
    province: 'Bagmati Province',
    belt: 'Dhading Besi and Prithvi Highway river corridor',
    focus: 'highway infrastructure, hydropower development, dairy and vegetable cooperatives, schools, and banking operations',
    nearby: ['Kathmandu', 'Nuwakot', 'Gorkha', 'Chitwan', 'Makwanpur', 'Rasuwa'],
  },
  Nuwakot: {
    province: 'Bagmati Province',
    belt: 'Bidur and Trishuli river basin north of Kathmandu',
    focus: 'hydropower generation, solar plants, highway logistics, heritage hospitality, and district development offices',
    nearby: ['Kathmandu', 'Dhading', 'Rasuwa', 'Sindhupalchok', 'Kavrepalanchok', 'Bhaktapur'],
  },
  Sindhupalchok: {
    province: 'Bagmati Province',
    belt: 'Chautara, Melamchi, and Tatopani northern border hills',
    focus: 'hydropower tunnels, border trade logistics, rafting and mountain resorts, reconstruction NGOs, and road engineering',
    nearby: ['Kavrepalanchok', 'Kathmandu', 'Nuwakot', 'Dolakha', 'Rasuwa', 'Bhaktapur'],
  },
  Rasuwa: {
    province: 'Bagmati Province',
    belt: 'Dhunche, Langtang National Park, and Rasuwagadhi border corridor',
    focus: 'hydropower projects, cross-border customs trade, Langtang trekking hospitality, and conservation field posts',
    nearby: ['Nuwakot', 'Dhading', 'Sindhupalchok', 'Gorkha', 'Kathmandu', 'Dolakha'],
  },
  Dolakha: {
    province: 'Bagmati Province',
    belt: 'Charikot, Kalinchowk, and Upper Tamakoshi alpine basin',
    focus: 'large-scale hydropower operations, winter hill tourism, road maintenance, community forestry, and teaching roles',
    nearby: ['Sindhupalchok', 'Ramechhap', 'Solukhumbu', 'Kavrepalanchok', 'Sindhuli', 'Okhaldhunga'],
  },
  Ramechhap: {
    province: 'Bagmati Province',
    belt: 'Manthali airfield and Tamakoshi mid-hill valley',
    focus: 'Khumbu flight aviation support, hydropower transmission works, municipal services, schools, and rural NGOs',
    nearby: ['Dolakha', 'Sindhuli', 'Kavrepalanchok', 'Okhaldhunga', 'Solukhumbu', 'Mahottari'],
  },
  Sindhuli: {
    province: 'Bagmati Province',
    belt: 'Sindhulimadhi and BP Highway Mahabharat corridor',
    focus: 'highway commerce, citrus farming cooperatives, civil construction, microfinance branches, and municipal health programs',
    nearby: ['Ramechhap', 'Kavrepalanchok', 'Makwanpur', 'Sarlahi', 'Mahottari', 'Udayapur'],
  },
  Solukhumbu: {
    province: 'Koshi Province',
    belt: 'Salleri, Lukla, and Everest region Himalayan trails',
    focus: 'mountain trekking lodges, Lukla aviation services, Himalayan healthcare, conservation NGOs, and hydropower works',
    nearby: ['Dolakha', 'Okhaldhunga', 'Khotang', 'Sankhuwasabha', 'Ramechhap', 'Bhojpur'],
  },
  Sankhuwasabha: {
    province: 'Koshi Province',
    belt: 'Khandbari, Arun River basin, and Makalu mountain corridor',
    focus: 'major Arun hydropower projects, cardamom agribusiness, road construction, trekking tourism, and district clinics',
    nearby: ['Taplejung', 'Terhathum', 'Bhojpur', 'Dhankuta', 'Solukhumbu', 'Panchthar'],
  },
  Taplejung: {
    province: 'Koshi Province',
    belt: 'Phungling and Kanchenjunga far-northeast Himalayan hills',
    focus: 'cardamom trading, Kabeli/Tamor hydropower, Kanchenjunga trekking tourism, rural schools, and municipal development',
    nearby: ['Panchthar', 'Sankhuwasabha', 'Terhathum', 'Ilam', 'Jhapa', 'Dhankuta'],
  },
  Panchthar: {
    province: 'Koshi Province',
    belt: 'Phidim and Tamor eastern mid-hill corridor',
    focus: 'Mid-Hill Highway engineering, tea and cardamom farming, local banking, community hospitals, and NGO programs',
    nearby: ['Ilam', 'Taplejung', 'Terhathum', 'Jhapa', 'Dhankuta', 'Sankhuwasabha'],
  },
  Terhathum: {
    province: 'Koshi Province',
    belt: 'Myanglung and Tinjure–Milke–Jaljale rhododendron hills',
    focus: 'dhaka textile enterprises, citrus and tea agriculture, secondary education, municipal works, and eco-tourism',
    nearby: ['Dhankuta', 'Panchthar', 'Taplejung', 'Sankhuwasabha', 'Bhojpur', 'Ilam'],
  },
  Bhojpur: {
    province: 'Koshi Province',
    belt: 'Bhojpur Bazaar and eastern hill ridges',
    focus: 'rural road and bridge construction, agro-forestry cooperatives, local financial institutions, and community teaching',
    nearby: ['Dhankuta', 'Khotang', 'Sankhuwasabha', 'Udayapur', 'Sunsari', 'Solukhumbu'],
  },
  Khotang: {
    province: 'Koshi Province',
    belt: 'Diktel, Halesi pilgrimage ridge, and Dudh Koshi hills',
    focus: 'religious tourism hospitality, Mid-Hill Highway projects, public schools, and community development programs',
    nearby: ['Okhaldhunga', 'Bhojpur', 'Udayapur', 'Solukhumbu', 'Siraha', 'Saptari'],
  },
  Okhaldhunga: {
    province: 'Koshi Province',
    belt: 'Siddhicharan ridge above the Sunkoshi and Likhu rivers',
    focus: 'community hospital services, hydropower construction, highway trade, teaching, and rural livelihood NGOs',
    nearby: ['Solukhumbu', 'Khotang', 'Ramechhap', 'Udayapur', 'Sindhuli', 'Dolakha'],
  },
  Gulmi: {
    province: 'Lumbini Province',
    belt: 'Tamghas and Ridi Kali Gandaki mid-hills',
    focus: 'specialty coffee farming, rural infrastructure projects, cooperative finance, district hospitals, and secondary schools',
    nearby: ['Palpa', 'Arghakhanchi', 'Baglung', 'Pyuthan', 'Syangja', 'Parbat'],
  },
  Arghakhanchi: {
    province: 'Lumbini Province',
    belt: 'Sandhikharka and Supa Deurali mid-hill ridges',
    focus: 'limestone and cement logistics, rural engineering, agricultural extension, teaching, and local banking services',
    nearby: ['Gulmi', 'Palpa', 'Kapilvastu', 'Rupandehi', 'Dang', 'Pyuthan'],
  },
  Pyuthan: {
    province: 'Lumbini Province',
    belt: 'Khalanga, Swargadwari, and Jhimruk valley hills',
    focus: 'micro-hydro and water supply projects, pilgrimage hospitality, NGO field programs, and district health clinics',
    nearby: ['Rolpa', 'Dang', 'Gulmi', 'Arghakhanchi', 'Baglung', 'Eastern Rukum'],
  },
  Rolpa: {
    province: 'Lumbini Province',
    belt: 'Liwang and Jaljala western mid-hill ridges',
    focus: 'rural road building, agricultural value-chain NGOs, community schools, hydropower exploration, and health posts',
    nearby: ['Pyuthan', 'Eastern Rukum', 'Salyan', 'Dang', 'Baglung', 'Western Rukum'],
  },
  'Eastern Rukum': {
    province: 'Lumbini Province',
    belt: 'Rukumkot and Dhorpatan mountain foothills',
    focus: 'Mid-Hill Highway engineering, medicinal herb trade, local governance administration, and community health centers',
    nearby: ['Western Rukum', 'Rolpa', 'Baglung', 'Myagdi', 'Dolpa', 'Pyuthan'],
  },
  'Western Rukum': {
    province: 'Karnali Province',
    belt: 'Musikot and Bheri river hill corridor',
    focus: 'chilled seed and spice agribusiness, hospital and NGO health programs, municipal infrastructure, and public schools',
    nearby: ['Eastern Rukum', 'Salyan', 'Jajarkot', 'Dolpa', 'Rolpa', 'Surkhet'],
  },
  Salyan: {
    province: 'Karnali Province',
    belt: 'Khalanga, Kapurkot, and Sharda valley mid-hills',
    focus: 'fresh vegetable and ginger trade corridors, Rapti highway works, community colleges, and NGO livelihood programs',
    nearby: ['Dang', 'Surkhet', 'Rolpa', 'Western Rukum', 'Jajarkot', 'Banke'],
  },
  Jajarkot: {
    province: 'Karnali Province',
    belt: 'Khalanga and Bheri–Nalgad mountain basin',
    focus: 'hydropower and bridge engineering, earthquake-resilient reconstruction NGOs, district health centers, and schools',
    nearby: ['Western Rukum', 'Dolpa', 'Dailekh', 'Surkhet', 'Kalikot', 'Salyan'],
  },
  Dailekh: {
    province: 'Karnali Province',
    belt: 'Narayan, Dullu heritage hills, and Karnali river slopes',
    focus: 'clean energy exploration, rural road engineering, community schools, microfinance offices, and health initiatives',
    nearby: ['Surkhet', 'Kalikot', 'Jajarkot', 'Achham', 'Jumla', 'Banke'],
  },
  Jumla: {
    province: 'Karnali Province',
    belt: 'Chandannath high-mountain valley along the Tila River',
    focus: 'Karnali Academy of Health Sciences medical roles, high-altitude apple and marshi rice agribusiness, solar micro-grids, and NGOs',
    nearby: ['Kalikot', 'Mugu', 'Dolpa', 'Jajarkot', 'Bajura', 'Humla'],
  },
  Kalikot: {
    province: 'Karnali Province',
    belt: 'Manma ridge along the Karnali Highway',
    focus: 'highway stabilization civil works, solar energy installations, community health posts, and humanitarian NGO coordination',
    nearby: ['Jumla', 'Dailekh', 'Achham', 'Bajura', 'Mugu', 'Jajarkot'],
  },
  Dolpa: {
    province: 'Karnali Province',
    belt: 'Dunai, Juphal airstrip, and Shey Phoksundo trans-Himalayan region',
    focus: 'eco-tourism and park conservation, aviation and trail infrastructure, rural health NGOs, and municipal administration',
    nearby: ['Jumla', 'Mugu', 'Mustang', 'Myagdi', 'Western Rukum', 'Eastern Rukum'],
  },
  Mugu: {
    province: 'Karnali Province',
    belt: 'Gamgadhi and Rara Lake high-mountain watershed',
    focus: 'Rara tourism hospitality, national park conservation, solar energy engineering, schools, and community nutrition programs',
    nearby: ['Jumla', 'Humla', 'Dolpa', 'Kalikot', 'Bajura', 'Achham'],
  },
  Humla: {
    province: 'Karnali Province',
    belt: 'Simikot and far-northwest Karnali mountain valley',
    focus: 'remote aviation and trail supply logistics, food-security NGOs, renewable mini-grids, and district hospital services',
    nearby: ['Mugu', 'Bajura', 'Bajhang', 'Jumla', 'Kalikot', 'Darchula'],
  },
  Doti: {
    province: 'Sudurpashchim Province',
    belt: 'Dipayal Silgadhi and Seti river mid-hill hub',
    focus: 'regional educational campuses, public administration, highway engineering, NGO development programs, and banking offices',
    nearby: ['Dadeldhura', 'Achham', 'Kailali', 'Bajhang', 'Baitadi', 'Bajura'],
  },
  Dadeldhura: {
    province: 'Sudurpashchim Province',
    belt: 'Amargadhi hilltop junction connecting Mahakali hills and Terai',
    focus: 'tertiary hill hospital services, highway logistics, forestry cooperatives, NGOs, and higher secondary schools',
    nearby: ['Kailali', 'Kanchanpur', 'Baitadi', 'Doti', 'Bajhang', 'Darchula'],
  },
  Baitadi: {
    province: 'Sudurpashchim Province',
    belt: 'Dasharathchand and Mahakali border hills',
    focus: 'cross-border hill commerce, rural water and road civil works, public health NGOs, and community colleges',
    nearby: ['Darchula', 'Dadeldhura', 'Bajhang', 'Doti', 'Kanchanpur', 'Kailali'],
  },
  Darchula: {
    province: 'Sudurpashchim Province',
    belt: 'Khalanga, Api Nampa mountains, and Mahakali border valley',
    focus: 'Chameliya and Mahakali hydropower operations, border trade, conservation offices, and mountain road engineering',
    nearby: ['Baitadi', 'Bajhang', 'Humla', 'Dadeldhura', 'Kanchanpur', 'Doti'],
  },
  Bajhang: {
    province: 'Sudurpashchim Province',
    belt: 'Chainpur and Seti Himalayan foothill valley',
    focus: 'Seti hydropower exploration, medicinal herb cooperatives, rural infrastructure contracts, health centers, and NGOs',
    nearby: ['Darchula', 'Baitadi', 'Bajura', 'Doti', 'Humla', 'Achham'],
  },
  Bajura: {
    province: 'Sudurpashchim Province',
    belt: 'Martadi and Badimalika alpine ridges',
    focus: 'food security and maternal health NGOs, trail bridge construction, renewable energy systems, and municipal schools',
    nearby: ['Achham', 'Kalikot', 'Mugu', 'Humla', 'Bajhang', 'Doti'],
  },
  Achham: {
    province: 'Sudurpashchim Province',
    belt: 'Mangalsen, Sanphebagar, and Budhiganga valley',
    focus: 'Bayalpata regional hospital services, highway bridge contracts, NGO health programs, and local banking branches',
    nearby: ['Doti', 'Bajura', 'Dailekh', 'Kalikot', 'Kailali', 'Surkhet'],
  },
};

export function getDistrictIntro(district: string, openCount: number): string {
  const meta = DISTRICT_META[district];
  if (!meta) {
    return `Explore reviewed job opportunities in ${district}, Nepal on JobsGhar across banking, education, healthcare, engineering, NGOs, and local commerce. Every listing includes clear Bikram Sambat and AD deadlines so you can apply with confidence.`;
  }
  const availabilityNote =
    openCount > 0
      ? `Currently ${openCount} open ${openCount === 1 ? 'vacancy is' : 'vacancies are'} active in ${district} with clear AD and Bikram Sambat deadlines.`
      : `New vacancies in ${district} are published regularly after review; explore nearby districts below or prepare your CV with our free Resume Builder.`;

  return `Located in ${meta.province} across the ${meta.belt}, ${district} offers employment centered around ${meta.focus}. ${availabilityNote}`;
}

export function getDistrictBilingualIntro(
  district: string,
  openCount: number,
  districtNepaliName?: string
): BilingualIntro {
  const nepaliLabel = districtNepaliName || district;
  const meta = DISTRICT_META[district];
  const en = getDistrictIntro(district, openCount);
  const ne = meta
    ? `${nepaliLabel} जिल्लामा उपलब्ध समीक्षा गरिएका र ताजा जागिर, रिक्त पद र रोजगारका अवसरहरू यहाँ हेर्नुहोस्। स्थानीय संस्था, बैंक, परियोजना तथा सरकारी कार्यालयका सूचनामा विक्रम संवत् र ईस्वी मितिसहित सिधै आवेदन दिन सकिन्छ।`
    : `${nepaliLabel} जिल्लामा खुलेका समीक्षा गरिएका नयाँ जागिर र रिक्त पदहरू यहाँ सजिलै खोज्नुहोस् र आवश्यक योग्यताअनुसार सिधै आवेदन दिनुहोस्।`;
  return { en, ne };
}

export function getMatchingJobCategoryForBlog(
  blogCategory: BlogCategory,
  titleOrSlug = ''
): { jobCategory: JobCategory; to: string; tenderTo?: string } {
  const hay = titleOrSlug.toLowerCase();
  if (/loksewa|government|sarkari|civil service|municipality/.test(hay)) {
    return { jobCategory: 'Government', to: `/jobs/category/${jobCategoryToSlug('Government')}` };
  }
  if (/bank|finance|microfinance|audit|account/.test(hay)) {
    return {
      jobCategory: 'Banking & Finance',
      to: `/jobs/category/${jobCategoryToSlug('Banking & Finance')}`,
    };
  }
  if (/\bit\b|software|developer|tech|engineer/.test(hay)) {
    const cat: JobCategory = /civil|hydro|mechanical|electrical|engineer/.test(hay)
      ? 'Engineering'
      : 'IT';
    return { jobCategory: cat, to: `/jobs/category/${jobCategoryToSlug(cat)}` };
  }
  if (/ngo|ingo|development|humanitarian/.test(hay)) {
    return { jobCategory: 'NGO/INGO', to: `/jobs/category/${jobCategoryToSlug('NGO/INGO')}` };
  }
  if (/hospital|nurse|doctor|health|medical|pharma/.test(hay)) {
    return { jobCategory: 'Health', to: `/jobs/category/${jobCategoryToSlug('Health')}` };
  }
  if (/teacher|school|college|education/.test(hay)) {
    return { jobCategory: 'Education', to: `/jobs/category/${jobCategoryToSlug('Education')}` };
  }
  if (/hotel|tourism|hospitality|trek/.test(hay)) {
    return {
      jobCategory: 'Hospitality',
      to: `/jobs/category/${jobCategoryToSlug('Hospitality')}`,
    };
  }
  if (/sales|marketing|brand/.test(hay)) {
    return {
      jobCategory: 'Sales & Marketing',
      to: `/jobs/category/${jobCategoryToSlug('Sales & Marketing')}`,
    };
  }

  const fallbackMap: Record<BlogCategory, { jobCategory: JobCategory; tenderTo?: string }> = {
    'CV & Cover Letter': { jobCategory: 'IT' },
    'Interview Tips': { jobCategory: 'Banking & Finance' },
    'Job Search Safety': { jobCategory: 'NGO/INGO' },
    'Tenders & e-GP': { jobCategory: 'Engineering', tenderTo: '/tenders' },
    'Career Advice': { jobCategory: 'Government' },
  };
  const chosen = fallbackMap[blogCategory] || { jobCategory: 'IT' as JobCategory };
  return {
    jobCategory: chosen.jobCategory,
    to: `/jobs/category/${jobCategoryToSlug(chosen.jobCategory)}`,
    tenderTo: chosen.tenderTo,
  };
}

export function getNearbyDistricts(district: string): string[] {
  const meta = DISTRICT_META[district];
  if (meta?.nearby?.length) return meta.nearby;
  return ['Kathmandu', 'Lalitpur', 'Kaski', 'Morang', 'Chitwan', 'Rupandehi'].filter(
    (d) => d !== district
  );
}

export function getRelatedJobCategories(category: JobCategory): JobCategory[] {
  const pairs: Record<JobCategory, JobCategory[]> = {
    IT: ['Engineering', 'Banking & Finance', 'Sales & Marketing', 'Education'],
    'Banking & Finance': ['Sales & Marketing', 'IT', 'Government', 'NGO/INGO'],
    Education: ['NGO/INGO', 'IT', 'Government', 'Health'],
    Health: ['NGO/INGO', 'Education', 'Government', 'Hospitality'],
    'NGO/INGO': ['Health', 'Education', 'Government', 'Engineering'],
    Engineering: ['IT', 'Government', 'NGO/INGO', 'Banking & Finance'],
    'Sales & Marketing': ['Banking & Finance', 'Hospitality', 'IT', 'NGO/INGO'],
    Hospitality: ['Sales & Marketing', 'Health', 'Education', 'Banking & Finance'],
    Government: ['Engineering', 'Health', 'Education', 'Banking & Finance'],
    'Skilled & Field': ['Hospitality', 'Engineering', 'Sales & Marketing', 'Other'],
    Other: ['Sales & Marketing', 'Hospitality', 'IT', 'NGO/INGO'],
  };
  return (pairs[category] || JOB_CATEGORIES.filter((c) => c !== category && c !== 'Skilled & Field'))
    .filter((c) => c !== 'Skilled & Field')
    .slice(0, 4);
}

export function getRelatedTenderSectors(sector: TenderSector): TenderSector[] {
  return TENDER_SECTORS.filter((s) => s !== sector).slice(0, 5);
}

export function computeFacetCounts(
  jobs: Job[],
  tenders: Tender[],
  posts: BlogPost[],
  todayAd: string
): FacetCounts {
  const jobCategories: Record<string, number> = {};
  const jobDistricts: Record<string, number> = {};
  const tenderSectors: Record<string, number> = {};
  const blogCategories: Record<string, number> = {};

  let totalOpenJobs = 0;
  let totalOpenKaamJobs = 0;
  for (const job of jobs) {
    if (job.status !== 'published' || isJobExpired(job.deadline, todayAd)) continue;
    if (job.category === 'Skilled & Field') {
      totalOpenKaamJobs++;
      continue;
    }
    totalOpenJobs++;
    jobCategories[job.category] = (jobCategories[job.category] || 0) + 1;
    if (job.location && job.location !== 'Nepal') {
      jobDistricts[job.location] = (jobDistricts[job.location] || 0) + 1;
    }
  }

  let totalOpenTenders = 0;
  for (const tender of tenders) {
    if (tender.status !== 'published' || isTenderClosed(tender.closingDate, todayAd)) continue;
    totalOpenTenders++;
    tenderSectors[tender.sector] = (tenderSectors[tender.sector] || 0) + 1;
  }

  let totalPublishedPosts = 0;
  for (const post of posts) {
    if (post.status !== 'published') continue;
    totalPublishedPosts++;
    blogCategories[post.category] = (blogCategories[post.category] || 0) + 1;
  }

  return {
    jobCategories,
    jobDistricts,
    tenderSectors,
    blogCategories,
    totalOpenJobs,
    totalOpenKaamJobs,
    totalOpenTenders,
    totalPublishedPosts,
  };
}

const FALLBACK_KEY_DISTRICTS = [
  'Kathmandu',
  'Lalitpur',
  'Bhaktapur',
  'Kaski',
  'Morang',
  'Sunsari',
  'Jhapa',
  'Chitwan',
  'Rupandehi',
  'Banke',
  'Kailali',
  'Makwanpur',
];

export function getTopLocationDistricts(
  jobDistrictCounts: Record<string, number>,
  limit = 12,
  includeFallback = true
): Array<{ district: string; count: number }> {
  const withCounts = NEPAL_DISTRICTS.map((district) => ({
    district,
    count: jobDistrictCounts[district] || 0,
  })).filter((d) => d.count > 0);

  withCounts.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.district.localeCompare(b.district);
  });

  if (!includeFallback || withCounts.length >= limit) {
    return withCounts.slice(0, limit);
  }

  const seen = new Set(withCounts.map((d) => d.district));
  for (const fallback of FALLBACK_KEY_DISTRICTS) {
    if (!seen.has(fallback)) {
      withCounts.push({ district: fallback, count: 0 });
      seen.add(fallback);
    }
    if (withCounts.length >= limit) break;
  }
  return withCounts;
}
