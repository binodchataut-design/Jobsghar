import * as React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ICON_TONE_TEXT_CLASS, type IconTone } from '../../lib/iconTones';
import { ICON_STROKE } from './icon-pod';

export type IconSize = 'xs' | 'sm' | 'md' | 'lg';

export const ICON_SIZE_PX: Record<IconSize, number> = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
};

const ICON_SIZE_CLASS: Record<IconSize, string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export interface IconProps
  extends Omit<
    React.SVGAttributes<SVGSVGElement>,
    'strokeWidth' | 'size' | 'children'
  > {
  icon: LucideIcon;
  size?: IconSize;
  tone?: IconTone;
  filled?: boolean;
}

export const Icon = React.forwardRef<SVGSVGElement, IconProps>(
  ({ icon: LucideComponent, size = 'sm', tone, filled = false, className, ...props }, ref) => {
    return (
      <LucideComponent
        ref={ref}
        strokeWidth={ICON_STROKE}
        fill={filled ? 'currentColor' : 'none'}
        aria-hidden="true"
        className={cn(
          'shrink-0',
          ICON_SIZE_CLASS[size],
          tone && ICON_TONE_TEXT_CLASS[tone],
          className
        )}
        {...props}
      />
    );
  }
);
Icon.displayName = 'Icon';
