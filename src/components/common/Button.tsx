import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#2583EB] text-white hover:bg-[#1B6FD1] active:bg-[#165EB4] focus-visible:ring-[#2583EB] shadow-[0_1px_2px_rgba(9,43,89,0.12),0_4px_12px_-2px_rgba(37,131,235,0.28)]',
  secondary:
    'bg-[#092B59] text-white hover:bg-[#124A91] focus-visible:ring-[#092B59] shadow-[0_1px_2px_rgba(9,43,89,0.14)] dark:bg-[#124A91] dark:hover:bg-[#1A5DB0]',
  outline:
    'border border-slate-200/90 bg-white text-slate-700 hover:bg-[#EAF3FC]/60 hover:border-[#2583EB]/30 hover:text-[#092B59] focus-visible:ring-[#2583EB] shadow-[0_1px_2px_rgba(9,43,89,0.03)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
  ghost:
    'text-slate-600 hover:bg-[#EAF3FC]/70 hover:text-[#092B59] focus-visible:ring-[#2583EB] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
  danger:
    'bg-[#CE1126] text-white hover:bg-[#A80D1F] focus-visible:ring-[#CE1126] shadow-[0_1px_2px_rgba(206,17,38,0.18)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs gap-1.5 rounded-[8px]',
  md: 'h-11 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-[50px] px-5 text-sm font-semibold gap-2 rounded-[10px]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading}
        className={clsx(
          'inline-flex items-center justify-center font-medium transition-all duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950',
          'disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer select-none',
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : leftIcon}
        {children}
        {!isLoading && rightIcon}
      </button>
    );
  },
);

Button.displayName = 'Button';
