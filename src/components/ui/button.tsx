import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Icon } from './icon';

export type ButtonTone = 'blue' | 'green' | 'rose' | 'cyan' | 'violet' | 'amber';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-[color,background-color,border-color,box-shadow,transform,filter] duration-150 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-[#00015E] dark:focus-visible:outline-white focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        finish:
          'bg-[linear-gradient(135deg,#FFA33B_0%,#FE8F17_55%,#EB7B05_100%)] text-[#00015E] dark:text-[#00015E] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_-6px_rgba(254,143,23,0.48)] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_24px_-6px_rgba(254,143,23,0.58)]',
        primary:
          'bg-[linear-gradient(135deg,#0B4AC9_0%,#0038A8_58%,#051367_100%)] text-on-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_16px_-6px_rgba(0,56,168,0.45)] hover:brightness-105',
        secondary:
          'bg-white/90 dark:bg-[#121A2E]/85 border border-primary-line text-navy hover:bg-primary-soft hover:border-primary/40',
        toneSoft: 'border',
        link: 'bg-transparent text-primary-text hover:underline underline-offset-4',
        danger:
          'bg-surface dark:bg-rose-950/50 border border-[var(--tone-rose-fg)]/35 text-[var(--tone-rose-fg)] hover:bg-[var(--tone-rose-bg)]',
        dangerSolid:
          'bg-rose-700 text-white hover:bg-rose-800 shadow-[0_6px_16px_-6px_rgba(190,18,60,0.45)]',

        // Backward-compatibility aliases (kept for unmigrated BT2/BT3 pages)
        default:
          'bg-[linear-gradient(135deg,#0B4AC9_0%,#0038A8_58%,#051367_100%)] text-on-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_16px_-6px_rgba(0,56,168,0.45)] hover:brightness-105',
        accent:
          'bg-[linear-gradient(135deg,#FFA33B_0%,#FE8F17_55%,#EB7B05_100%)] text-[#00015E] dark:text-[#00015E] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_-6px_rgba(254,143,23,0.48)] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_24px_-6px_rgba(254,143,23,0.58)]',
        energy:
          'bg-[linear-gradient(135deg,#FFA33B_0%,#FE8F17_55%,#EB7B05_100%)] text-[#00015E] dark:text-[#00015E] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_20px_-6px_rgba(254,143,23,0.48)] hover:brightness-105 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_10px_24px_-6px_rgba(254,143,23,0.58)]',
        accentSoft:
          'bg-[var(--tone-amber-bg)] border border-[var(--tone-amber-fg)]/25 text-[var(--tone-amber-fg)] hover:brightness-95 dark:hover:brightness-110',
        outline:
          'bg-white/90 dark:bg-[#121A2E]/85 border border-primary-line text-navy hover:bg-primary-soft hover:border-primary/40',
        ghost: 'bg-transparent text-primary-text hover:bg-primary-soft',
      },
      tone: {
        blue: 'bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)] border-[var(--tone-blue-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
        green:
          'bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] border-[var(--tone-green-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
        rose: 'bg-[var(--tone-rose-bg)] text-[var(--tone-rose-fg)] border-[var(--tone-rose-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
        cyan: 'bg-[var(--tone-cyan-bg)] text-[var(--tone-cyan-fg)] border-[var(--tone-cyan-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
        violet:
          'bg-[var(--tone-violet-bg)] text-[var(--tone-violet-fg)] border-[var(--tone-violet-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
        amber:
          'bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)] border-[var(--tone-amber-fg)]/20 hover:brightness-95 dark:hover:brightness-115',
      },
      size: {
        default: 'px-5 py-2.5',
        compact: 'px-3.5 sm:px-5 py-2.5',
        lg: 'min-h-[48px] px-5 py-2.5',
        full: 'min-h-[48px] w-full px-5 py-2.5',
        sm: 'min-h-[36px] px-3.5 py-1.5 text-xs sm:text-sm',
        capsule: 'min-h-[48px] sm:min-h-[40px] sm:h-[40px] px-5 py-2 sm:py-0',
        icon: 'min-h-[44px] h-[44px] w-[44px] px-0',
      },
    },
    compoundVariants: [
      {
        variant: ['finish', 'primary', 'default', 'accent', 'energy'],
        size: ['default', 'compact'],
        class: 'min-h-[48px] sm:min-h-[44px]',
      },
      {
        variant: [
          'secondary',
          'toneSoft',
          'link',
          'danger',
          'dangerSolid',
          'accentSoft',
          'outline',
          'ghost',
        ],
        size: ['default', 'compact'],
        class: 'min-h-[44px]',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  success?: boolean;
  leadingIcon?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      tone,
      size,
      type = 'button',
      loading = false,
      success = false,
      leadingIcon,
      disabled,
      children,
      ...props
    },
    ref
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, tone, size, className }))}
      {...props}
    >
      {loading ? (
        <Icon
          icon={Loader2}
          size="md"
          className="animate-spin motion-reduce:animate-none"
        />
      ) : success ? (
        <Icon icon={Check} size="md" />
      ) : (
        leadingIcon
      )}
      {children}
    </button>
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
