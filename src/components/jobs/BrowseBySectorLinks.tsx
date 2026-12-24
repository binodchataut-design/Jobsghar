import { Building2, Globe, Landmark, LayoutGrid, Wrench } from 'lucide-react';
import { Link } from '../../lib/router';
import { SITE_COPY, getNepaliLangAttr, useSiteLanguage } from '../../lib/i18n';
import { SectionHeading } from '../SectionHeading';
import { IconPod } from '../ui/icon-pod';
import { ICON_TONE_META } from '../../lib/iconTones';

export function BrowseBySectorLinks({
  className = '',
  viewAllTo,
  viewAllLabel,
}: {
  className?: string;
  viewAllTo?: string;
  viewAllLabel?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs.browseBy;
  const neTextClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : 'leading-snug';
  const headingTitle = lang === 'en' ? 'Browse by' : copy.heading;

  const items = [
    {
      key: 'government',
      to: '/jobs?category=Government',
      primary: lang === 'ne' ? copy.governmentNe : copy.governmentEn,
      secondary: lang === 'ne' ? 'लोकसेवा र सार्वजनिक' : 'Public & Lok Sewa',
      meta: ICON_TONE_META.government,
      Icon: Landmark,
    },
    {
      key: 'ngo',
      to: '/jobs?category=NGO%2FINGO',
      primary: lang === 'ne' ? copy.ngoNe : copy.ngoEn,
      secondary: lang === 'ne' ? 'गैरसरकारी र विकास' : 'Development & UN',
      meta: ICON_TONE_META.ngo,
      Icon: Globe,
    },
    {
      key: 'private',
      to: '/jobs',
      primary: lang === 'ne' ? copy.privateNe : copy.privateEn,
      secondary: lang === 'ne' ? 'बैंक, आईटी र कर्पोरेट' : 'Banks, IT & Corporate',
      meta: ICON_TONE_META.private,
      Icon: Building2,
    },
    {
      key: 'kaam',
      to: '/kaam',
      primary: lang === 'ne' ? copy.kaamNe : 'Skilled & Field',
      secondary: lang === 'ne' ? 'सीधै फोन गर्ने काम' : 'Direct call jobs',
      meta: ICON_TONE_META.kaam,
      Icon: Wrench,
    },
  ] as const;

  return (
    <div className={className}>
      <SectionHeading
        title={headingTitle}
        icon={LayoutGrid}
        iconTone={ICON_TONE_META.browse.tone}
        look="glass"
        viewAllTo={viewAllTo}
        viewAllLabel={viewAllLabel}
        className="mb-4"
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {items.map(({ key, to, primary, secondary, meta, Icon }) => (
          <Link
            key={key}
            to={to}
            className="group flex items-center gap-3 min-h-[56px] p-3.5 sm:p-4 rounded-2xl glass-card glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <IconPod
              size="md"
              tone={meta.tone}
              look="soft"
              duotone={meta.duotone}
              interactive
              icon={Icon}
            />
            <span className="min-w-0 flex-1">
              <span
                lang={getNepaliLangAttr(primary, lang)}
                className={`block font-heading text-[14px] font-bold text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] truncate transition-colors ${neTextClass}`}
              >
                {primary}
              </span>
              {secondary && (
                <span
                  lang={getNepaliLangAttr(secondary, lang)}
                  className="block font-sans text-[11.5px] font-medium text-muted truncate"
                >
                  {secondary}
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
