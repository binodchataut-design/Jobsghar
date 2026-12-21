import { ArrowRight, Building2, Globe, Landmark, Wrench } from 'lucide-react';
import { Link } from '../../lib/router';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { IconPod } from '../ui/icon-pod';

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

  const items = [
    {
      key: 'government',
      to: '/jobs?category=Government',
      primary: lang === 'ne' ? copy.governmentNe : copy.governmentEn,
      secondary: lang === 'ne' ? 'लोकसेवा र सार्वजनिक' : 'Public & Lok Sewa',
      tone: 'energy' as const,
      Icon: Landmark,
    },
    {
      key: 'ngo',
      to: '/jobs?category=NGO%2FINGO',
      primary: lang === 'ne' ? copy.ngoNe : copy.ngoEn,
      secondary: lang === 'ne' ? 'गैरसरकारी र विकास' : 'Development & UN',
      tone: 'energy' as const,
      Icon: Globe,
    },
    {
      key: 'private',
      to: '/jobs',
      primary: lang === 'ne' ? copy.privateNe : copy.privateEn,
      secondary: lang === 'ne' ? 'बैंक, आईटी र कर्पोरेट' : 'Banks, IT & Corporate',
      tone: 'cool' as const,
      Icon: Building2,
    },
    {
      key: 'kaam',
      to: '/kaam',
      primary: lang === 'ne' ? copy.kaamNe : 'Skilled & Field',
      secondary: lang === 'ne' ? 'सीधै फोन गर्ने काम' : 'Direct call jobs',
      tone: 'warm' as const,
      Icon: Wrench,
    },
  ] as const;

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p
          className={`text-xs font-semibold uppercase tracking-wide text-muted ${
            lang === 'ne' ? 'normal-case tracking-normal leading-[1.4]' : ''
          }`}
        >
          {copy.heading}
        </p>

        {viewAllTo && viewAllLabel && (
          <Link
            to={viewAllTo}
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:text-primary whitespace-nowrap shrink-0 transition-colors"
          >
            <span className="link-underline">{viewAllLabel}</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {items.map(({ key, to, primary, secondary, tone, Icon }) => (
          <Link
            key={key}
            to={to}
            className="group flex items-center gap-3 min-h-[56px] px-3.5 py-3 rounded-xl glass-card glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <IconPod size="md" tone={tone} interactive icon={Icon} />
            <span className="min-w-0 flex-1">
              <span
                className={`block text-sm font-bold text-ink group-hover:text-primary-text truncate transition-colors ${neTextClass}`}
              >
                {primary}
              </span>
              {secondary && (
                <span className="block text-[11px] font-medium text-muted truncate">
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
