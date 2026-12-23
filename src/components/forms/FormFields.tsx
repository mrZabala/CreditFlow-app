import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { clsx } from 'clsx';

export function FormField({
  id,
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const baseFieldClass =
  'w-full h-[46px] rounded-[10px] border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:ring-4 focus:ring-[#2583EB]/12 focus:border-[#2583EB] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-900';

const normalBorder = 'border-slate-200 hover:border-slate-300 dark:border-slate-700/90 dark:hover:border-slate-600';
const errorBorder = 'border-[#CE1126] focus:border-[#CE1126] focus:ring-[#CE1126]/15';

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(({ hasError, className, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={hasError ? 'true' : undefined}
    className={clsx(baseFieldClass, hasError ? errorBorder : normalBorder, className)}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & { hasError?: boolean }
>(({ hasError, className, children, ...props }, ref) => (
  <select
    ref={ref}
    aria-invalid={hasError ? 'true' : undefined}
    className={clsx(baseFieldClass, hasError ? errorBorder : normalBorder, className)}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { hasError?: boolean }
>(({ hasError, className, ...props }, ref) => (
  <textarea
    ref={ref}
    aria-invalid={hasError ? 'true' : undefined}
    className={clsx(
      baseFieldClass,
      'h-auto min-h-[92px] py-2.5 resize-y',
      hasError ? errorBorder : normalBorder,
      className,
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
