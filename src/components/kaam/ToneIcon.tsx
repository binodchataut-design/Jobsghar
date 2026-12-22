import type { LucideIcon } from 'lucide-react';
import { IconPod } from '../ui/icon-pod';
import type { IconLook, IconRegistryKey, IconTone } from '../../lib/iconTones';

export type KaamTone = IconTone;

export const TONE_TILE_CLASS: Record<KaamTone, string> = {
  blue: 'tone-tile-blue',
  cyan: 'tone-tile-cyan',
  amber: 'tone-tile-amber',
  rose: 'tone-tile-rose',
  green: 'tone-tile-green',
  violet: 'tone-tile-violet',
  coral: 'tone-tile-coral',
};

export const TONE_CARD_CLASS: Record<KaamTone, string> = {
  blue: 'tone-card-blue',
  cyan: 'tone-card-cyan',
  amber: 'tone-card-amber',
  rose: 'tone-card-rose',
  green: 'tone-card-green',
  violet: 'tone-card-violet',
  coral: 'tone-card-coral',
};

export const TONE_AVATAR_CYCLE: readonly KaamTone[] = ['blue', 'cyan', 'amber', 'rose'];

const WORK_TYPE_TONE_CYCLE: readonly KaamTone[] = ['blue', 'cyan', 'amber', 'rose', 'green'];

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
  look = 'soft',
  registryKey,
  icon,
  text,
  size = 'md',
  interactive = false,
  className = '',
  label,
}: {
  tone?: KaamTone;
  look?: IconLook;
  registryKey?: IconRegistryKey;
  icon?: LucideIcon;
  text?: string;
  size?: 'lg' | 'md' | 'sm' | 'xs';
  interactive?: boolean;
  className?: string;
  label?: string;
}) {
  const mappedSize =
    size === 'xs'
      ? 'xs'
      : size === 'sm'
        ? 'sm'
        : size === 'lg'
          ? 'lg'
          : 'md';

  return (
    <IconPod
      tone={tone}
      look={look}
      registryKey={registryKey}
      icon={icon}
      text={text}
      size={mappedSize}
      interactive={interactive}
      label={label}
      className={size === 'xs' ? `h-7 w-7 rounded-lg [&>svg]:h-4 [&>svg]:w-4 ${className}` : className}
    />
  );
}
