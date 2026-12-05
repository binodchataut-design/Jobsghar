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

export const JOB_CATEGORY_INTROS: Record<JobCategory, string> = {
  IT:
    'Nepal’s technology ecosystem spans Kathmandu Valley product studios, fintech pioneers, telecom integrators, and fast-growing outsourcing teams serving global clients. Software engineers, QA analysts, UI/UX designers, cloud administrators, and data specialists will find both on-site and hybrid roles listed here. Many IT employers evaluate GitHub repositories, live project portfolios, and practical problem-solving alongside formal degrees, making clean CVs and verified project links especially valuable when applying.',
  'Banking & Finance':
    'Commercial banks, development banks, microfinance institutions, insurance providers, and capital market firms recruit steadily across provincial branches and head offices in Nepal. Openings regularly cover teller operations, credit appraisal, branch management, internal audit, chartered accountancy, and compliance. Applicants who highlight knowledge of Nepal Rastra Bank guidelines, KYC procedures, customer service accuracy, and analytical spreadsheet fluency stand out strongly during shortlist screening.',
  Education:
    'Schools, Plus Two colleges, university departments, Montessori centers, and ed-tech academies across Nepal regularly hire dedicated subject teachers, academic coordinators, lab instructors, and administrative counselors. Whether you specialize in STEM subjects, English, management, or early childhood education, institutions look closely at teaching licenses, classroom communication clarity, and lesson planning experience. Check application instructions carefully, as many schools still accept in-person or direct form submissions.',
  Health:
    'Hospitals, community clinics, diagnostic laboratories, and public health facilities nationwide depend on skilled medical officers, staff nurses, pharmacists, lab technicians, physiotherapists, and hospital administrators. Because clinical roles carry strict licensing standards, verify that your Nepal Medical Council, Nepal Nursing Council, or allied health registration is up to date and clearly visible on your CV before submitting applications to hiring institutions.',
  'NGO/INGO':
    'Development agencies, humanitarian partners, and local civil society organizations run vital programs across health, education, livelihoods, governance, and disaster resilience throughout Nepal’s seven provinces. Vacancies often seek program coordinators, monitoring and evaluation officers, social mobilizers, logistics leads, and grant accountants. Employers value field reporting discipline, coordination with local municipalities, fluency in Nepali and English, and structured experience documented clearly in your resume.',
  Engineering:
    'Infrastructure expansion in hydropower, highways, municipal water supply, commercial buildings, and industrial plants drives steady demand for civil, electrical, mechanical, and geomatics engineers in Nepal. Consulting firms and contractors seek NEC-registered engineers, quantity surveyors, AutoCAD drafters, and site supervisors comfortable with field deployment outside major cities. Highlighting BOQ preparation, quality testing familiarity, and completed project scale helps technical recruiters assess fit quickly.',
  'Sales & Marketing':
    'Fast-moving consumer goods distributors, digital brands, SaaS teams, banks, and retail networks compete actively across Nepal’s urban markets and highway corridors. Roles span territory sales executives, key account managers, brand strategists, digital performance marketers, and B2B business development leads. Strong candidates demonstrate regional market knowledge, distributor relationship experience, clear numeric targets achieved in prior territories, and confident bilingual negotiation skills.',
  Hospitality:
    'From boutique Kathmandu heritage hotels and Pokhara lakeside resorts to Chitwan safari lodges, trekking operators, and fine-dining kitchens, hospitality remains one of Nepal’s signature service industries. Employers hire front-office executives, guest relations specialists, culinary staff, housekeeping supervisors, F&B service managers, and travel coordinators. Warm professionalism, multilingual communication, shift flexibility, and reservation software familiarity go a long way in this sector.',
  Government:
    'Public institutions, autonomous boards, local municipalities, provincial ministries, and state-owned enterprises publish contract, technical, and project-based openings alongside formal civil service calls. Positions frequently include municipal engineers, IT officers, legal advisors, agriculture technicians, and administrative assistants. Pay close attention to submission deadlines in Bikram Sambat and AD, required notarized academic documents, citizenship copies, and official portal application formats.',
  Other:
    'Employers across Nepal regularly hire for specialized, multi-disciplinary, administrative, logistics, operations, creative, and emerging roles that sit outside traditional industry tracks. Browse open vacancies listed under Other categories nationwide, review any role details provided by the hiring organization, and prepare a clean CV to apply quickly.',
};

export const TENDER_SECTOR_INTROS: Record<TenderSector, string> = {
  'Construction & Infrastructure':
    'Road blacktopping, rural bridge trusses, municipal drainage, school buildings, and irrigation canals form the backbone of public works procurement across Nepal. Provincial infrastructure offices and rural municipalities publish National Competitive Bidding (NCB) and sealed quotation notices requiring valid contractor classification, tax clearance, and bid security guarantees. Review Bikram Sambat and Gregorian closing deadlines here before preparing documents on the official e-GP portal.',
  'IT & Telecom':
    'Digital governance initiatives, municipal tax portals, enterprise networking, data center upgrades, and CCTV or fiber expansions drive IT and telecommunications tenders in Nepal. Procuring entities typically request firm experience in comparable software or hardware deployments, qualified key technical personnel, and OEM authorization certificates. Tracking Expressions of Interest (EOI) and Request for Proposal (RFP) dates early gives your technical team time to craft compliant bids.',
  'Health & Medical':
    'Provincial health logistics centers, referral hospitals, and local health posts regularly procure diagnostic analyzers, radiology machines, surgical consumables, ambulance fleets, and hospital furniture. Because patient safety standards are strict, notices commonly mandate Manufacturer Authorization Forms (MAF), ISO or CE/FDA quality certificates, and verified local biomedical maintenance capacity inside Nepal. Always confirm bid validity and sample submission rules inside the linked official notice.',
  'Consulting & Services':
    'Feasibility studies, Detailed Project Reports (DPR), environmental assessments, third-party monitoring, financial audits, and capacity-building assignments are frequently procured under QCBS or least-cost selection across Nepal. Consulting firms and qualified individual experts should watch EOI shortlisting criteria closely, including firm registration age, relevant assignment turnover, and key expert CVs. Use our dual AD and BS closing date calendar to stay ahead of submission cutoffs.',
  'Supply & Procurement':
    'Government agencies, universities, security offices, and public corporations procure vehicles, office electronics, uniforms, laboratory consumables, printing materials, and agricultural inputs year-round. Successful suppliers keep PAN/VAT registration, annual tax clearance, and warehouse delivery capacity ready to meet strict delivery schedules. Compare notice numbers, estimated budgets, and location details right here before downloading the full bidding documents from the issuing portal.',
  'Energy & Hydropower':
    'Substation equipment, transmission pole lines, distribution transformers, community solar micro-grids, and micro-hydro civil upgrades reflect Nepal’s ongoing investment in reliable clean power. Notices published by energy boards, rural cooperatives, and provincial ministries often allow joint ventures between licensed electrical and civil firms. Carefully verify kWp/kV capacity experience requirements, site visit schedules, and performance bond terms on the official bid notice.',
  Education:
    'Universities, technical institutes, provincial education directorates, and community schools issue tenders for science laboratory kits, ICT computer labs, classroom furniture, textbook printing, and campus construction. Vendors and publishers must often present product samples alongside valid firm registration and tax clearance prior to evaluation. Check both the Bikram Sambat and English closing dates listed on each tender card so no deadline slips past.',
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
    return `Explore verified job opportunities in ${district}, Nepal on JobsGhar. Employers across ${district} recruit in banking, education, healthcare, engineering, NGOs, and local commerce. Every listing includes clear qualification requirements, Bikram Sambat and AD application deadlines, and direct application links so you can review openings and apply with confidence.`;
  }
  const availabilityNote =
    openCount > 0
      ? `Currently ${openCount} open ${openCount === 1 ? 'vacancy is' : 'vacancies are'} active for candidates ready to work in ${district}, complete with Bikram Sambat and AD deadlines.`
      : `New vacancies in ${district} are added after verification; check neighboring districts below or set your CV ready with our free Resume Builder while watching for upcoming openings.`;

  return `Located in ${meta.province} across the ${meta.belt}, ${district} offers diverse employment centered around ${meta.focus}. Employers hiring here prioritize dependable local experience, practical communication in Nepali and English, and clear documentation tailored to each role. ${availabilityNote}`;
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
    Other: ['Sales & Marketing', 'IT', 'NGO/INGO', 'Education'],
  };
  return pairs[category] || JOB_CATEGORIES.filter((c) => c !== category).slice(0, 4);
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
  for (const job of jobs) {
    if (job.status !== 'published' || isJobExpired(job.deadline, todayAd)) continue;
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
