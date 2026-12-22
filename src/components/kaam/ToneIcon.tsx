import type { LucideIcon } from 'lucide-react';

export type KaamTone = 'blue' | 'cyan' | 'amber' | 'coral' | 'green';

const TONE_TILE_CLASS: Record<KaamTone, string> = {
  blue: 'tone-tile-blue',
  cyan: 'tone-tile-cyan',
  amber: 'tone-tile-amber',
  coral: 'tone-tile-coral',
  green: 'tone-tile-green',
};

export const TONE_CARD_CLASS: Record<KaamTone, string> = {
  blue: 'tone-card-blue',
  cyan: 'tone-card-cyan',
  amber: 'tone-card-amber',
  coral: 'tone-card-coral',
  green: 'tone-card-green',
};

export function ToneIcon({
  tone,
  icon: Icon,
  size = 'md',
  className = '',
  label,
}: {
  tone: KaamTone;
  icon: LucideIcon;
  size?: 'md' | 'sm' | 'xs';
  className?: string;
  label?: string;
}) {
  const boxClass =
    size === 'xs'
      ? 'w-7 h-7 rounded-lg'
      : size === 'sm'
        ? 'w-8 h-8 rounded-lg'
        : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'xs' ? 16 : size === 'sm' ? 18 : 20;

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-flex items-center justify-center shrink-0 ${boxClass} ${TONE_TILE_CLASS[tone]} ${className}`}
    >
      <Icon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
    </span>
  );
}
