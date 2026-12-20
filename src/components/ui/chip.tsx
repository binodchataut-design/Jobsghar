import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

const chipVariants = cva(
  'inline-flex items-center gap-1.5 min-h-[44px] rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      selected: {
        true: 'bg-primary-soft border-primary text-primary-dark hover:bg-[#DCEBFA]',
        false: 'bg-white border-[#E2ECF7] text-[#1F2A37] hover:bg-primary-soft hover:border-primary hover:text-primary-dark',
      },
    },
    defaultVariants: {
      selected: false,
    },
  }
);

export interface ChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof chipVariants> {
  pressed?: boolean;
  count?: number | string;
  removable?: boolean;
  removeLabel?: string;
}

const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  (
    {
      className,
      selected,
      pressed,
      count,
      removable = false,
      removeLabel,
      children,
      'aria-label': ariaLabel,
      ...props
    },
    ref
  ) => {
    const isSelected = Boolean(selected ?? pressed);
    return (
      <button
        ref={ref}
        type="button"
        aria-pressed={pressed !== undefined ? pressed : isSelected}
        aria-label={ariaLabel ?? (removable ? removeLabel : undefined)}
        className={cn(chipVariants({ selected: isSelected, className }))}
        {...props}
      >
        <span>{children}</span>
        {count !== undefined && (
          <span className="text-xs text-muted tabular-nums">({count})</span>
        )}
        {removable && (
          <X
            className="w-4 h-4 shrink-0 text-primary-dark"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
      </button>
    );
  }
);
Chip.displayName = 'Chip';

export { Chip, chipVariants };
