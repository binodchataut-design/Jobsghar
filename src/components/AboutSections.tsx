import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarDays,
  FileText,
  HandCoins,
  LogIn,
  PlusCircle,
  Search,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '../lib/router';
import { useSiteLanguage } from '../lib/i18n';
import { Icon } from './ui/icon';
import { IconPod } from './ui/icon-pod';
import { buttonVariants } from './ui/button';

type Text = { ne: string; en: string };
type Item = { icon: LucideIcon; title: Text; body: Text };

const OFFERS: (Item & { to: string })[] = [
  {
    icon: Briefcase,
    to: '/jobs',
    title: { ne: 'रोजगारी', en: 'Jobs' },
    body: {
      ne: 'नेपालभरिका जागिर र परामर्श सेवाका सूचना।',
      en: 'Job vacancies and consultancy services across Nepal.',
    },
  },
  {
    icon: Wrench,
    to: '/kaam',
    title: { ne: 'काम', en: 'Kaam' },
    body: {
      ne: 'होटल, रेस्टुरेन्ट र पसलका काम।',
      en: 'Work in hotels, restaurants and shops.',
    },
  },
  {
    icon: FileText,
    to: '/resume-builder',
    title: { ne: 'निःशुल्क CV', en: 'Free CV' },
    body: {
      ne: 'आधुनिक वा सरकारी ढाँचामा CV बनाउनुहोस्।',
      en: 'Make a CV in a modern or government format.',
    },
  },
  {
    icon: BookOpen,
    to: '/blog',
    title: { ne: 'गाइड', en: 'Guides' },
    body: {
      ne: 'आवेदन, अन्तर्वार्ता र करियर सम्बन्धी सरल जानकारी।',
      en: 'Simple help with applications, interviews and careers.',
    },
  },
];

const PROMISES: Item[] = [
  {
    icon: HandCoins,
    title: { ne: 'कामदारले पैसा तिर्नु पर्दैन', en: 'Workers never pay' },
    body: {
      ne: 'जागिर खोज्न र आवेदन दिन निःशुल्क छ।',
      en: 'Searching and applying for jobs is free.',
    },
  },
  {
    icon: LogIn,
    title: { ne: 'लगइन चाहिँदैन', en: 'No login needed' },
    body: {
      ne: 'खाता नखोली जागिर हेर्नुहोस् र CV बनाउनुहोस्।',
      en: 'Browse jobs and make your CV without an account.',
    },
  },
  {
    icon: BadgeCheck,
    title: { ne: 'जाँच गरिएका जागिर', en: 'Checked listings' },
    body: {
      ne: 'जागिर देखिनुअघि हामी जाँच गर्छौं।',
      en: 'We check jobs before they appear.',
    },
  },
  {
    icon: CalendarDays,
    title: { ne: 'स्पष्ट मिति', en: 'Clear dates' },
    body: {
      ne: 'अन्तिम मिति AD र BS दुवैमा।',
      en: 'Deadlines in both AD and BS.',
    },
  },
];

export function AboutSections() {
  const { lang } = useSiteLanguage();
  const t = (text: Text) => text[lang === 'ne' ? 'ne' : 'en'];
  const textLang = lang === 'ne' ? 'ne' : undefined;

  const heading = (icon: LucideIcon, text: Text) => (
    <h2
      lang={textLang}
      className="flex items-center gap-2.5 section-title text-navy dark:text-[#F1F5FF]"
    >
      <IconPod size="md" look="soft" tone="blue" icon={icon} />
      <span>{t(text)}</span>
    </h2>
  );

  return (
    <div className="space-y-8">
      <div className="rounded-2xl glass-card p-4 sm:p-6">
        <p lang={textLang} className="text-base sm:text-lg text-ink leading-relaxed text-center">
          {t({
            ne: 'JobsGhar नेपालका लागि बनेको सरल रोजगारी पोर्टल हो। काम खोज्ने र काम दिने दुवैलाई सजिलो होस् भन्ने हाम्रो लक्ष्य हो।',
            en: 'JobsGhar is a simple job portal made for Nepal. Our aim is to make it easy to find work and easy to hire.',
          })}
        </p>
      </div>

      <section className="space-y-4">
        {heading(Search, { ne: 'यहाँ के पाइन्छ', en: 'What you find here' })}
        <ul lang={textLang} className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {OFFERS.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="no-underline! flex h-full flex-col gap-2.5 rounded-2xl glass-card p-3.5 sm:p-5 hover:border-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <IconPod size="md" look="soft" tone="blue" icon={item.icon} />
                <span className="font-heading text-base font-bold text-navy dark:text-[#F1F5FF]">
                  {t(item.title)}
                </span>
                <span className="text-sm text-muted leading-relaxed">{t(item.body)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-3xl border border-primary-line bg-primary-soft p-3.5 sm:p-6 space-y-4">
        {heading(ShieldCheck, { ne: 'हाम्रो वाचा', en: 'Our promise' })}
        <ul lang={textLang} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PROMISES.map((item) => (
            <li
              key={item.title.en}
              className="flex items-center gap-3 rounded-2xl bg-surface border border-primary-line p-3"
            >
              <IconPod size="sm" look="soft" tone="blue" icon={item.icon} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{t(item.title)}</span>
                <span className="block text-sm text-muted leading-relaxed">{t(item.body)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section lang={textLang} className="rounded-3xl glass-card p-5 sm:p-7 space-y-3">
        {heading(PlusCircle, { ne: 'कामदार खोज्दै हुनुहुन्छ?', en: 'Hiring someone?' })}
        <p className="text-sm text-muted leading-relaxed">
          {t({ ne: 'आफ्नो जागिर निःशुल्क राख्नुहोस्।', en: 'Post your job for free.' })}
        </p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Link to="/post-job" className={buttonVariants({ variant: 'primary' })}>
            <Icon icon={PlusCircle} size="sm" />
            <span>{t({ ne: 'जागिर राख्नुहोस्', en: 'Post a job' })}</span>
          </Link>
          <Link to="/contact" className={buttonVariants({ variant: 'secondary' })}>
            {t({ ne: 'सम्पर्क गर्नुहोस्', en: 'Contact us' })}
          </Link>
        </div>
      </section>
    </div>
  );
}
