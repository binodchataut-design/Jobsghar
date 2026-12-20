import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'bg-[linear-gradient(135deg,#0B4AC9_0%,#0038A8_58%,#051367_100%)] text-on-primary hover:brightness-105 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_16px_-6px_rgba(0,56,168,0.45)]',
        accent: 'btn-accent',
        energy: 'btn-energy',
        accentSoft: 'btn-accent-soft',
        secondary:
          'bg-white/85 dark:bg-[#121A2E]/80 border border-primary-line text-primary-text hover:bg-primary-soft',
        outline:
          'bg-white/80 dark:bg-[#121A2E]/75 border border-primary-line text-primary-text hover:bg-primary-soft hover:border-primary',
        ghost: 'bg-transparent text-primary-text hover:bg-primary-soft',
        danger:
          'bg-white dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 text-rose-800 dark:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/80',
        dangerSolid: 'bg-rose-700 text-white hover:bg-rose-800',
      },
      size: {
        default: 'px-5 py-2.5',
        compact: 'px-3.5 sm:px-5 py-2.5',
        lg: 'min-h-[48px] px-5 py-2.5',
        full: 'min-h-[48px] w-full px-5 py-2.5',
        sm: 'px-3.5 py-2 text-xs sm:text-sm',
        icon: 'w-[44px] px-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
