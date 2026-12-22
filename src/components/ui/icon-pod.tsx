import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  resolvePodTone,
  type IconLook,
  type IconRegistryKey,
  type IconTone,
  type LegacyPodTone,
} from '../../lib/iconTones';

export const ICON_STROKE = 1.75;

export type IconPodSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASS: Record<IconPodSize, string> = {
  xs: 'icon-pod-xs h-5 w-5 rounded-[6px] [&>svg]:h-3 [&>svg]:w-3',
  sm: 'h-8 w-8 rounded-[12px] [&>svg]:h-4 [&>svg]:w-4',
  md: 'h-11 w-11 rounded-[14px] [&>svg]:h-5 [&>svg]:w-5',
  lg: 'h-14 w-14 rounded-2xl [&>svg]:h-6 [&>svg]:w-6',
};

export interface IconPodProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'> {
  tone?: IconTone | LegacyPodTone;
  look?: IconLook;
  size?: IconPodSize;
  interactive?: boolean;
  registryKey?: IconRegistryKey;
  duotone?: boolean;
  icon?: LucideIcon;
  text?: string;
  label?: string;
}

export const IconPod = React.forwardRef<HTMLSpanElement, IconPodProps>(
  (
    {
      className,
      tone,
      look,
      registryKey: _registryKey,
      duotone = false,
      size = 'md',
      interactive = false,
      icon: Icon,
      text,
      label,
      children,
      ...props
    },
    ref
  ) => {
    const legacyResolved = resolvePodTone(tone);
    const resolvedLook: IconLook = look ?? legacyResolved.defaultLook;
    const useDuotone = resolvedLook === 'glass' && duotone;

    return (
      <span
        ref={ref}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={cn(
          'icon-pod select-none',
          `icon-pod-tone-${legacyResolved.tone}`,
          `icon-pod-${resolvedLook}`,
          SIZE_CLASS[size],
          interactive && 'icon-pod-interactive',
          className
        )}
        {...props}
      >
        {text !== undefined ? (
          <span className="font-nepali text-sm font-extrabold leading-none tabular-nums">
            {text}
          </span>
        ) : Icon ? (
          <Icon
            strokeWidth={ICON_STROKE}
            fill={useDuotone ? 'currentColor' : 'none'}
            fillOpacity={useDuotone ? 0.2 : undefined}
            aria-hidden="true"
          />
        ) : (
          children
        )}
      </span>
    );
  }
);
IconPod.displayName = 'IconPod';
