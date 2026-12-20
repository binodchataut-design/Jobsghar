import { Building2, Globe, Landmark, Wrench } from 'lucide-react';
import { Link } from '../../lib/router';
import { SITE_COPY, useSiteLanguage } from '../../lib/i18n';
import { IconPod } from '../ui/icon-pod';

export function BrowseBySectorLinks({ className = '' }: { className?: string }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs.browseBy;
  const neTextClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : 'leading-snug';

  const items = [
    {
      key: 'government',
      to: '/jobs/category/government',
      primary: copy.governmentNe,
      secondary: copy.governmentEn,
      prominent: true,
      Icon: Landmark,
    },
    {
      key: 'ngo',
      to: '/jobs/category/ngo-ingo',
      primary: copy.ngoNe,
      secondary: copy.ngoEn,
      prominent: true,
      Icon: Globe,
    },
    {
      key: 'private',
      to: '/jobs',
      primary: copy.privateNe,
      secondary: copy.privateEn,
      prominent: false,
      Icon: Building2,
    },
    {
      key: 'kaam',
      to: '/kaam',
      primary: copy.kaamNe,
      secondary: copy.kaamEn,
      prominent: false,
      Icon: Wrench,
    },
  ] as const;

  return (
    <div className={className}>
      <p
        className={`text-xs font-semibold uppercase tracking-wide text-muted mb-2.5 ${
          lang === 'ne' ? 'normal-case tracking-normal leading-[1.4]' : ''
        }`}
      >
        {copy.heading}
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {items.map(({ key, to, primary, secondary, prominent, Icon }) => (
          <Link
            key={key}
            to={to}
            className={`group flex items-center gap-2.5 min-h-[48px] px-3 py-2.5 rounded-xl glass-card glass-card-interactive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
              prominent ? 'glass-card-featured' : ''
            }`}
          >
            <IconPod
              size="md"
              tone={prominent ? 'energy' : key === 'kaam' ? 'warm' : 'cool'}
              interactive
              icon={Icon}
            />
            <span className="min-w-0 flex-1">
              <span
                className={`block text-sm font-bold truncate ${neTextClass} ${
                  prominent ? 'text-primary-text' : 'text-ink'
                }`}
              >
                {primary}
              </span>
              {secondary && secondary !== primary && (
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
