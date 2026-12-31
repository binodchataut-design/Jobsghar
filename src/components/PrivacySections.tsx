import {
  Briefcase,
  ChevronDown,
  Cookie,
  Database,
  Flag,
  Mail,
  Search,
  ShieldCheck,
  Trash2,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '../lib/router';
import { useSiteLanguage } from '../lib/i18n';
import { Icon } from './ui/icon';
import { IconPod } from './ui/icon-pod';
import { buttonVariants } from './ui/button';

type Text = { ne: string; en: string };

// Keep this in step with what the site really stores (see firestore.rules)
const SECTIONS: { icon: LucideIcon; title: Text; points: Text[] }[] = [
  {
    icon: Search,
    title: { en: 'Browsing and your CV', ne: 'हेर्दा र CV बनाउँदा' },
    points: [
      {
        en: 'You can read jobs and make a CV without an account.',
        ne: 'खाता नखोली जागिर हेर्न र CV बनाउन सकिन्छ।',
      },
      {
        en: 'Your CV details and photo stay in your browser. We do not upload them.',
        ne: 'CV को विवरण र फोटो तपाईंको ब्राउजरमै रहन्छ। हामी अपलोड गर्दैनौं।',
      },
      {
        en: 'Saved jobs, language and cookie choice are also kept in your browser.',
        ne: 'सेभ गरेका जागिर, भाषा र कुकीको रोजाइ पनि ब्राउजरमै रहन्छ।',
      },
    ],
  },
  {
    icon: Wrench,
    title: { en: 'Kaam accounts for workers', ne: 'कामदारको काम खाता' },
    points: [
      {
        en: 'We keep your mobile number and your profile: first name, work types, district, area, experience, expected pay and availability.',
        ne: 'तपाईंको मोबाइल नम्बर र प्रोफाइल राखिन्छ: नाम, कामको प्रकार, जिल्ला, ठाउँ, अनुभव, अपेक्षित तलब र उपलब्धता।',
      },
      {
        en: 'Employers we have verified can see your active profile and can ask to see your number. We record who did.',
        ne: 'हामीले प्रमाणित गरेका रोजगारदाताले तपाईंको सक्रिय प्रोफाइल देख्न र नम्बर माग्न सक्छन्। कसले हेर्‍यो भन्ने रेकर्ड रहन्छ।',
      },
      {
        en: 'If you say you are interested in a job, that employer gets your name, number, district and best time to call.',
        ne: 'कुनै काममा इच्छा देखाउनुभयो भने सो रोजगारदाताले तपाईंको नाम, नम्बर, जिल्ला र फोन गर्ने समय पाउँछन्।',
      },
    ],
  },
  {
    icon: Briefcase,
    title: { en: 'Employers', ne: 'रोजगारदाता' },
    points: [
      {
        en: 'For Kaam we keep your business name, contact name, phone, PAN and district, to verify you.',
        ne: 'काममा प्रमाणीकरणका लागि व्यवसायको नाम, सम्पर्क व्यक्ति, फोन, PAN र जिल्ला राखिन्छ।',
      },
      {
        en: 'The job details you post are public.',
        ne: 'तपाईंले राखेको जागिरको विवरण सार्वजनिक हुन्छ।',
      },
      {
        en: 'Phone and email given only for checking a job post stay private. A private Kaam job number is shown to signed-in visitors who tap to contact you.',
        ne: 'जागिर जाँचका लागि मात्र दिएको फोन र इमेल गोप्य रहन्छ। कामको निजी नम्बर सम्पर्क बटन थिच्ने साइन इन भएका प्रयोगकर्ताले देख्छन्।',
      },
    ],
  },
  {
    icon: Flag,
    title: { en: 'Reports and messages', ne: 'रिपोर्ट र सन्देश' },
    points: [
      {
        en: 'A scam report saves the reason, your note and your phone number if you give one.',
        ne: 'ठगी रिपोर्टमा कारण, तपाईंको टिप्पणी र दिनुभएमा फोन नम्बर सेभ हुन्छ।',
      },
      {
        en: 'When you email us, we receive what you send.',
        ne: 'इमेल गर्नुभयो भने तपाईंले पठाएको कुरा हामीले पाउँछौं।',
      },
      {
        en: 'When you tap call or WhatsApp on a job, we count it with a random ID.',
        ne: 'जागिरमा कल वा WhatsApp थिच्दा अनियमित ID सहित गन्ती हुन्छ।',
      },
    ],
  },
  {
    icon: Cookie,
    title: { en: 'Cookies, analytics and ads', ne: 'कुकी, विश्लेषण र विज्ञापन' },
    points: [
      {
        en: 'Google Analytics runs only after you tap Accept, with IP anonymisation. We never send it your name, phone, email or CV.',
        ne: 'Accept थिचेपछि मात्र Google Analytics चल्छ, IP लुकाएर। नाम, फोन, इमेल वा CV पठाइँदैन।',
      },
      {
        en: 'Google AdSense may show ads. If you Accept, ads can be personalised using cookies. If not, we ask for non-personalised ads.',
        ne: 'Google AdSense ले विज्ञापन देखाउन सक्छ। Accept गरे कुकीअनुसार विज्ञापन आउन सक्छ, नगरे सामान्य विज्ञापन मागिन्छ।',
      },
      {
        en: 'To change your choice, clear this site’s data in your browser.',
        ne: 'रोजाइ बदल्न ब्राउजरमा यो साइटको डाटा मेटाउनुहोस्।',
      },
    ],
  },
  {
    icon: Database,
    title: { en: 'Where data is kept and shared', ne: 'डाटा कहाँ रहन्छ' },
    points: [
      {
        en: 'Account and listing data is stored with Google Firebase. Our hosting provider runs the website.',
        ne: 'खाता र जागिरको डाटा Google Firebase मा रहन्छ। वेबसाइट हाम्रो होस्टिङ कम्पनीले चलाउँछ।',
      },
      {
        en: 'Links to other websites follow their own privacy rules.',
        ne: 'अन्य वेबसाइटमा त्यहाँकै गोपनीयता नियम लागू हुन्छ।',
      },
    ],
  },
  {
    icon: Trash2,
    title: { en: 'See, fix or delete your data', ne: 'आफ्नो डाटा हेर्ने, सच्याउने वा मेटाउने' },
    points: [
      {
        en: 'Email us and tell us what you want seen, corrected or deleted.',
        ne: 'के हेर्ने, सच्याउने वा मेटाउने हो, हामीलाई इमेल गर्नुहोस्।',
      },
    ],
  },
];

export function PrivacySections() {
  const { lang } = useSiteLanguage();
  const t = (text: Text) => text[lang === 'ne' ? 'ne' : 'en'];
  const textLang = lang === 'ne' ? 'ne' : undefined;

  return (
    <div lang={textLang} className="space-y-8">
      <div className="rounded-2xl glass-card p-4 sm:p-5 flex items-center gap-3">
        <IconPod size="md" look="soft" tone="blue" icon={ShieldCheck} />
        <p className="min-w-0 text-sm sm:text-base font-medium text-ink leading-relaxed">
          {t({
            en: 'We do not sell your personal data. Tap a topic to see what we keep.',
            ne: 'हामी तपाईंको व्यक्तिगत डाटा बेच्दैनौं। के राखिन्छ हेर्न शीर्षक थिच्नुहोस्।',
          })}
        </p>
      </div>

      <div className="space-y-2.5">
        {SECTIONS.map((section, index) => (
          <details
            key={section.title.en}
            open={index === 0}
            className="group rounded-2xl glass-card open:border-primary/50"
          >
            <summary className="flex items-center gap-3 min-h-[68px] p-3 sm:p-4 cursor-pointer list-none rounded-2xl [&::-webkit-details-marker]:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <IconPod size="md" look="soft" tone="blue" icon={section.icon} />
              <h2 className="flex-1 min-w-0 font-heading text-base font-semibold leading-snug text-navy dark:text-[#F1F5FF]">
                {t(section.title)}
              </h2>
              <Icon
                icon={ChevronDown}
                size="sm"
                className="shrink-0 text-primary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <ul className="list-disc space-y-2 pl-9 pr-4 pb-4 text-sm text-muted leading-relaxed">
              {section.points.map((point) => (
                <li key={point.en}>{t(point)}</li>
              ))}
            </ul>
          </details>
        ))}
      </div>

      <div className="flex flex-col items-center gap-3">
        <Link to="/contact" className={buttonVariants({ variant: 'primary', className: 'w-full sm:w-auto' })}>
          <Icon icon={Mail} size="sm" />
          <span>{t({ en: 'Contact us', ne: 'सम्पर्क गर्नुहोस्' })}</span>
        </Link>
        <p className="text-xs text-muted">
          {t({ en: 'Last updated: 31 December 2026', ne: 'अन्तिम परिमार्जन: ३१ डिसेम्बर २०२६' })}
        </p>
      </div>
    </div>
  );
}
