import {
  BedDouble,
  Bike,
  Briefcase,
  Building2,
  Car,
  ChefHat,
  Coffee,
  ConciergeBell,
  CreditCard,
  Flame,
  Hammer,
  HardHat,
  Home,
  Paintbrush,
  Ruler,
  Scissors,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Sprout,
  Store,
  UtensilsCrossed,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const POST_FIELD_WORK_TYPES = [
  { key: 'cook', en: 'Cook / Chef', ne: 'कुक', icon: ChefHat },
  { key: 'kitchenHelper', en: 'Kitchen helper', ne: 'भान्सा सहयोगी', icon: UtensilsCrossed },
  { key: 'waiter', en: 'Waiter / Waitress', ne: 'वेटर', icon: ConciergeBell },
  { key: 'housekeeping', en: 'Housekeeping / Room attendant', ne: 'हाउसकिपिङ', icon: BedDouble },
  { key: 'shopHelper', en: 'Shop helper', ne: 'पसल सहयोगी', icon: ShoppingBag },
  { key: 'martHelper', en: 'Mart / supermarket helper', ne: 'मार्ट सहयोगी', icon: Store },
  { key: 'cashier', en: 'Cashier / Billing', ne: 'क्यासियर', icon: CreditCard },
  { key: 'driver', en: 'Driver', ne: 'ड्राइभर', icon: Car },
  { key: 'dishwasher', en: 'Dishwasher', ne: 'भाँडा माझ्ने', icon: Sparkles },
  { key: 'barista', en: 'Barista / Tea & coffee maker', ne: 'चिया बनाउने', icon: Coffee },
  { key: 'receptionist', en: 'Hotel receptionist / Front desk', ne: 'रिसेप्सनिस्ट', icon: Building2 },
  { key: 'bakeryStaff', en: 'Bakery / Sweets helper', ne: 'बेकरी सहयोगी', icon: UtensilsCrossed },
  { key: 'helper', en: 'Helper / Labourer', ne: 'हेल्पर / मजदुर', icon: HardHat },
  { key: 'electrician', en: 'Electrician', ne: 'इलेक्ट्रिसियन', icon: Zap },
  { key: 'plumber', en: 'Plumber', ne: 'प्लम्बर', icon: Wrench },
  { key: 'mason', en: 'Mason', ne: 'डकर्मी / मिस्त्री', icon: Hammer },
  { key: 'carpenter', en: 'Carpenter', ne: 'सिकर्मी', icon: Ruler },
  { key: 'painter', en: 'Painter', ne: 'पेन्टर / रंगरोगन', icon: Paintbrush },
  { key: 'welder', en: 'Welder', ne: 'वेल्डर', icon: Flame },
  { key: 'securityGuard', en: 'Security guard', ne: 'सेक्युरिटी गार्ड', icon: Shield },
  { key: 'deliveryRider', en: 'Delivery rider', ne: 'डेलिभरी राइडर', icon: Bike },
  { key: 'cleaner', en: 'Cleaner', ne: 'सरसफाइ कामदार', icon: Sparkles },
  { key: 'tailor', en: 'Tailor', ne: 'सिलाइ / दर्जी', icon: Scissors },
  { key: 'mechanic', en: 'Mechanic', ne: 'मेकानिक', icon: Settings },
  { key: 'farmWorker', en: 'Farm worker', ne: 'कृषि कामदार', icon: Sprout },
  { key: 'domesticHelper', en: 'Domestic helper', ne: 'घरेलु कामदार', icon: Home },
  { key: 'other', en: 'Other', ne: 'अन्य', icon: Briefcase },
] as const;

export type WorkTypeKey = (typeof POST_FIELD_WORK_TYPES)[number]['key'];
export type PayUnitKey = 'daily' | 'monthly';
export type ShiftKey = 'day' | 'night' | 'fullTime' | 'partTime';
export type BenefitKey = 'food' | 'accommodation' | 'uniform' | 'overtime' | 'tips' | 'insurance';
export type ExperienceKey = 'notNeeded' | 'oneYear' | 'threeYears';
export type PhoneMode = 'business' | 'other';

export const TOP_WORK_TYPE_KEYS: WorkTypeKey[] = [
  'cook',
  'kitchenHelper',
  'waiter',
  'housekeeping',
  'shopHelper',
  'martHelper',
  'cashier',
  'driver',
];

export const MORE_WORK_TYPE_KEYS: WorkTypeKey[] = POST_FIELD_WORK_TYPES
  .map((item) => item.key)
  .filter((key) => !TOP_WORK_TYPE_KEYS.includes(key));

export const WORK_TYPE_META: Record<
  WorkTypeKey,
  { en: string; ne: string; icon: LucideIcon }
> = Object.fromEntries(
  POST_FIELD_WORK_TYPES.map((item) => [item.key, { en: item.en, ne: item.ne, icon: item.icon }])
) as Record<WorkTypeKey, { en: string; ne: string; icon: LucideIcon }>;

export function isPostFieldWorkTypeKey(value: unknown): value is WorkTypeKey {
  return typeof value === 'string' && value in WORK_TYPE_META;
}

export const PAY_UNIT_KEYS: PayUnitKey[] = ['daily', 'monthly'];
export const SHIFT_KEYS: ShiftKey[] = ['day', 'night', 'fullTime', 'partTime'];
export const BENEFIT_KEYS: BenefitKey[] = [
  'food',
  'accommodation',
  'uniform',
  'overtime',
  'tips',
  'insurance',
];
export const EXPERIENCE_KEYS: ExperienceKey[] = ['notNeeded', 'oneYear', 'threeYears'];

export type FieldErrorKey =
  | 'workType'
  | 'otherWorkType'
  | 'workersCount'
  | 'district'
  | 'area'
  | 'payAmount'
  | 'startDate'
  | 'otherPhone'
  | 'note';

export const FIELD_ELEMENT_IDS: Record<FieldErrorKey, string> = {
  workType: 'field-work-type',
  otherWorkType: 'field-other-work-type',
  workersCount: 'field-workers-count',
  district: 'field-district',
  area: 'field-area',
  payAmount: 'field-pay-amount',
  startDate: 'field-start-date',
  otherPhone: 'field-other-phone',
  note: 'field-note',
};
