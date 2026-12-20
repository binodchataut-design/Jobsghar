import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

export const ICON_STROKE = 1.75;

const iconPodVariants = cva('icon-pod select-none', {
  variants: {
    tone: {
      cool: 'icon-pod-cool',
      warm: 'icon-pod-warm',
      energy: 'icon-pod-energy',
      energyWarm: 'icon-pod-energy-warm',
      success: 'icon-pod-success',
      warning: 'icon-pod-warning',
      danger: 'icon-pod-danger',
    },
    size: {
      xs: 'h-5 w-5 rounded-[6px] [&>svg]:h-3 [&>svg]:w-3',
      sm: 'h-7 w-7 rounded-lg [&>svg]:h-3.5 [&>svg]:w-3.5',
      md: 'h-9 w-9 rounded-xl [&>svg]:h-[18px] [&>svg]:w-[18px]',
      lg: 'h-11 w-11 rounded-2xl [&>svg]:h-[22px] [&>svg]:w-[22px]',
    },
    interactive: {
      false: '',
      true: 'icon-pod-interactive',
    },
  },
  defaultVariants: {
    tone: 'cool',
    size: 'md',
    interactive: false,
  },
});

const ICON_SIZE_CLASS: Record<NonNullable<VariantProps<typeof iconPodVariants>['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-[18px] w-[18px]',
  lg: 'h-[22px] w-[22px]',
};

export interface IconPodProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof iconPodVariants> {
  icon?: LucideIcon;
  label?: string;
}

export const IconPod = React.forwardRef<HTMLSpanElement, IconPodProps>(
  ({ className, tone, size = 'md', interactive, icon: Icon, label, children, ...props }, ref) => {
    const resolvedSize = size ?? 'md';
    return (
      <span
        ref={ref}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className={cn(iconPodVariants({ tone, size: resolvedSize, interactive }), className)}
        {...props}
      >
        {Icon ? (
          <Icon className={ICON_SIZE_CLASS[resolvedSize]} strokeWidth={ICON_STROKE} aria-hidden="true" />
        ) : (
          children
        )}
      </span>
    );
  }
);
IconPod.displayName = 'IconPod';

export { iconPodVariants };
