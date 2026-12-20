import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const inputVariants = cva(
  'glass-input flex h-[44px] min-h-[44px] w-full min-w-0 rounded-xl py-2 text-sm text-ink placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      leadingIcon: {
        false: 'px-3.5',
        true: 'pl-10 pr-3.5',
      },
    },
    defaultVariants: {
      leadingIcon: false,
    },
  }
);

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, leadingIcon, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(inputVariants({ leadingIcon, className }))}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input, inputVariants };
