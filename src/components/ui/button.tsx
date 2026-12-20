import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-on-primary hover:bg-primary-hover',
        accent: 'bg-accent text-on-accent hover:opacity-90',
        secondary: 'bg-primary-soft text-primary hover:bg-primary-line',
        outline: 'bg-white border border-primary-line text-primary hover:bg-primary-soft hover:border-primary',
        ghost: 'bg-transparent text-primary hover:bg-primary-soft',
        danger: 'bg-white border border-rose-200 text-rose-800 hover:bg-rose-50',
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
