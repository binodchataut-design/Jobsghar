import type { LucideIcon } from 'lucide-react';

export type KaamTone = 'blue' | 'cyan' | 'amber' | 'coral' | 'green';

export const TONE_TILE_CLASS: Record<KaamTone, string> = {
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

export const TONE_AVATAR_CYCLE: readonly KaamTone[] = ['blue', 'cyan', 'amber', 'coral'];

const WORK_TYPE_TONE_CYCLE: readonly KaamTone[] = ['blue', 'cyan', 'amber', 'coral', 'green'];

export function getWorkTypeTone(key: string): KaamTone {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return WORK_TYPE_TONE_CYCLE[hash % WORK_TYPE_TONE_CYCLE.length];
}

function extractInitialGrapheme(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'क';
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('ne', { granularity: 'grapheme' });
    const first = seg.segment(trimmed)[Symbol.iterator]().next();
    if (!first.done && first.value?.segment) {
      return first.value.segment.toUpperCase();
    }
  }
  const firstCodePoint = Array.from(trimmed)[0];
  return firstCodePoint ? firstCodePoint.toUpperCase() : 'क';
}

export function ToneAvatar({
  name,
  tone,
  size = 'md',
  className = '',
}: {
  name: string;
  tone: KaamTone;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const boxClass = size === 'sm' ? 'w-9 h-9 text-sm' : 'w-10 h-10 text-base';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 rounded-full font-nepali font-bold leading-none select-none ${boxClass} ${TONE_TILE_CLASS[tone]} ${className}`}
    >
      {extractInitialGrapheme(name)}
    </span>
  );
}

export function ToneIcon({
  tone,
  icon: Icon,
  text,
  size = 'md',
  className = '',
  label,
}: {
  tone: KaamTone;
  icon?: LucideIcon;
  text?: string;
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
      {text !== undefined ? (
        <span className="font-nepali text-sm font-extrabold leading-none tabular-nums">
          {text}
        </span>
      ) : (
        Icon && <Icon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
      )}
    </span>
  );
}
