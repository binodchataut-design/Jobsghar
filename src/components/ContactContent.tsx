import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  Flag,
  HelpCircle,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  type LucideIcon,
} from 'lucide-react';
import { useRouter } from '../lib/router';
import { useSiteLanguage } from '../lib/i18n';
import type { SiteSettings } from '../types/portal';
import { Icon } from './ui/icon';
import { IconPod } from './ui/icon-pod';
import { Button } from './ui/button';

type Text = { ne: string; en: string };

const REPORT_SUBJECT = 'Report scam job';

const TOPICS: { icon: LucideIcon; label: Text; subject: string }[] = [
  {
    icon: Flag,
    label: { ne: 'शंकास्पद जागिर', en: 'Report a scam' },
    subject: REPORT_SUBJECT,
  },
  {
    icon: Briefcase,
    label: { ne: 'मेरो जागिर पोस्ट', en: 'My job post' },
    subject: 'My job post',
  },
  {
    icon: HelpCircle,
    label: { ne: 'अन्य प्रश्न', en: 'Other question' },
    subject: 'Question',
  },
];

const readSubject = (search: string) =>
  new URLSearchParams(search.replace(/^\?/, '')).get('subject') || '';

const FIELD =
  'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-surface';

export function ContactContent({ settings }: { settings: SiteSettings }) {
  const { lang } = useSiteLanguage();
  const { search } = useRouter();
  const t = (text: Text) => text[lang === 'ne' ? 'ne' : 'en'];
  const textLang = lang === 'ne' ? 'ne' : undefined;

  const [name, setName] = useState('');
  const [subject, setSubject] = useState(() => readSubject(search));
  const [message, setMessage] = useState('');
  const [hasError, setHasError] = useState(false);
  const [opened, setOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fromLink = readSubject(search);
    if (fromLink) setSubject(fromLink);
  }, [search]);

  const email = settings.contactEmail;
  const body = [message.trim(), name.trim()].filter(Boolean).join('\n\n');

  // The message goes from the visitor's own email app, so nothing is stored by the site
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 10) {
      setHasError(true);
      return;
    }
    setHasError(false);
    setCopied(false);
    setOpened(true);
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(
      subject.trim() || 'Message from JobsGhar'
    )}&body=${encodeURIComponent(body)}`;
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(`${email}\n${subject.trim()}\n\n${body}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const details: { icon: LucideIcon; text: string; href?: string }[] = [
    { icon: Mail, text: email, href: `mailto:${email}` },
    ...(settings.contactPhone
      ? [{ icon: Phone, text: settings.contactPhone, href: `tel:${settings.contactPhone}` }]
      : []),
    { icon: MapPin, text: settings.contactAddress },
  ];

  return (
    <div className="space-y-8">
      <ul className="space-y-2.5">
        {details.map((item) => {
          const row = (
            <>
              <IconPod size="sm" look="soft" tone="blue" icon={item.icon} />
              <span className="min-w-0 text-sm font-medium text-ink break-words">{item.text}</span>
            </>
          );
          const box = 'flex items-center gap-3 min-h-[60px] rounded-2xl glass-card p-3';
          return (
            <li key={item.text}>
              {item.href ? (
                <a href={item.href} className={`no-underline! ${box}`}>
                  {row}
                </a>
              ) : (
                <div className={box}>{row}</div>
              )}
            </li>
          );
        })}
      </ul>

      <section lang={textLang} className="rounded-3xl glass-card p-4 sm:p-7 space-y-4">
        <h2 className="flex items-center gap-2.5 section-title text-navy dark:text-[#F1F5FF]">
          <IconPod size="md" look="soft" tone="blue" icon={MessageSquare} />
          <span>{t({ ne: 'हामीलाई लेख्नुहोस्', en: 'Write to us' })}</span>
        </h2>

        <div className="grid grid-cols-3 gap-2">
          {TOPICS.map((topic) => {
            const active = subject === topic.subject;
            return (
              <button
                key={topic.subject}
                type="button"
                aria-pressed={active}
                onClick={() => setSubject(topic.subject)}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-2.5 text-xs font-semibold text-ink text-center leading-snug cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active ? 'border-primary bg-primary-soft' : 'border-primary-line bg-surface'
                }`}
              >
                <IconPod size="sm" look="soft" tone="blue" icon={topic.icon} />
                <span>{t(topic.label)}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5" htmlFor="contact-name">
              {t({ ne: 'तपाईंको नाम', en: 'Your name' })}
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5" htmlFor="contact-subject">
              {t({ ne: 'विषय', en: 'Subject' })}
            </label>
            <input
              id="contact-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={FIELD}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-ink mb-1.5" htmlFor="contact-msg">
              {t({ ne: 'सन्देश', en: 'Message' })}
            </label>
            <textarea
              id="contact-msg"
              rows={4}
              value={message}
              aria-invalid={hasError}
              onChange={(e) => setMessage(e.target.value)}
              className={FIELD}
            />
          </div>
          {hasError && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {t({ ne: 'कृपया सन्देश लेख्नुहोस्।', en: 'Please write your message.' })}
            </p>
          )}
          <Button type="submit" variant="finish" size="full">
            <Icon icon={Send} size="sm" />
            <span>{t({ ne: 'इमेलबाट पठाउनुहोस्', en: 'Send by email' })}</span>
          </Button>
        </form>

        {opened && (
          <div role="status" className="rounded-2xl border border-primary-line bg-primary-soft p-4 space-y-3">
            <div className="flex items-start gap-3">
              <IconPod size="sm" look="soft" tone="blue" icon={CheckCircle2} />
              <p className="min-w-0 text-sm text-ink leading-relaxed break-words">
                {t({
                  ne: `इमेल एप खुलेपछि त्यहाँ "Send" थिच्नुहोस्। नखुलेमा सन्देश कपी गरेर ${email} मा पठाउनुहोस्।`,
                  en: `Press Send in your email app to finish. If it did not open, copy the message and email it to ${email}.`,
                })}
              </p>
            </div>
            <Button type="button" variant="secondary" size="full" onClick={copyMessage}>
              <Icon icon={copied ? CheckCircle2 : Copy} size="sm" />
              <span>
                {copied
                  ? t({ ne: 'कपी भयो', en: 'Copied' })
                  : t({ ne: 'सन्देश कपी गर्नुहोस्', en: 'Copy message' })}
              </span>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
