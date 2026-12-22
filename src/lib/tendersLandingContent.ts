import type { TenderSector } from '../types/portal.ts';
import { TENDER_SECTORS } from '../types/portal.ts';

export const TENDERS_PAGE_INTRO = {
  en: 'Track active public procurement notices, NCB bids, EOIs, and institutional tenders across Nepal with side-by-side AD and Bikram Sambat closing dates and direct links to official notices.',
  ne: 'नेपालभरका सार्वजनिक निकाय, नगरपालिका र संस्थाहरूका नयाँ टेन्डर तथा बोलपत्र सूचनाहरू विक्रम संवत् र ईस्वी दुवै मितिसहित यहाँ हेर्न र आधिकारिक सूचनामा पुग्न सकिन्छ।',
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
  'Construction & Infrastructure':
    'सडक, पुल, भवन, ढल र सिँचाइसम्बन्धी निर्माण क्षेत्रका ताजा टेन्डर तथा बोलपत्र सूचनाहरू यहाँ विक्रम संवत् र ईस्वी मितिसहित हेर्नुहोस्।',
  'IT & Telecom':
    'सफ्टवेयर, नेटवर्क, डिजिटल पोर्टल तथा दूरसञ्चार उपकरण खरिदसम्बन्धी आईटी टेन्डर र बोलपत्र सूचनाहरू यहाँ उपलब्ध छन्।',
  'Health & Medical':
    'अस्पताल उपकरण, औषधि र स्वास्थ्य सामग्री आपूर्तिका लागि प्रकाशित स्वास्थ्य क्षेत्रका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ खोज्नुहोस्।',
  'Consulting & Services':
    'डीपीआर, अध्ययन, अनुगमन, लेखापरीक्षण र परामर्श सेवाका लागि खुलेका टेन्डर, बोलपत्र र ईओआई सूचनाहरू यहाँ हेर्नुहोस्।',
  'Supply & Procurement':
    'सरकारी तथा सार्वजनिक निकायका सवारी, कार्यालय सामग्री र विविध वस्तु आपूर्तिका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ उपलब्ध छन्।',
  'Energy & Hydropower':
    'जलविद्युत, प्रसारण लाइन, ट्रान्सफर्मर र सौर्य ऊर्जा परियोजनाका टेन्डर तथा बोलपत्र सूचनाहरू यहाँ मितिसहित हेर्नुहोस्।',
  Education:
    'विश्वविद्यालय, क्याम्पस र विद्यालयका प्रयोगशाला, फर्निचर, छपाइ तथा शैक्षिक सामग्रीका टेन्डर र बोलपत्र सूचनाहरू यहाँ खोज्नुहोस्।',
};

export function getRelatedTenderSectors(sector: TenderSector): TenderSector[] {
  return TENDER_SECTORS.filter((s) => s !== sector).slice(0, 5);
}
