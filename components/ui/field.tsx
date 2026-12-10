import {
  Children,
  cloneElement,
  isValidElement,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { CircleAlert } from 'lucide-react';

import { cn } from '@/components/ui/cn';

type FieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  className?: string;
  children: ReactNode;
};

/** Rótulo sempre visível, ajuda e erro ligados ao campo por aria-describedby. */
export function Field({ label, htmlFor, hint, error, className, children }: FieldProps) {
  const describedBy = [hint && `${htmlFor}-hint`, error && `${htmlFor}-error`].filter(Boolean).join(' ') || undefined;
  const control = Children.map(children, (child) =>
    isValidElement(child) && describedBy
      ? cloneElement(child as ReactElement<{ 'aria-describedby'?: string }>, { 'aria-describedby': describedBy })
      : child
  );

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-fg">
        {label}
      </label>
      {control}
      {hint && (
        <p id={`${htmlFor}-hint`} className="text-sm text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${htmlFor}-error`} className="flex items-center gap-1.5 text-sm font-semibold text-danger">
          <CircleAlert aria-hidden size={16} />
          {error}
        </p>
      )}
    </div>
  );
}

const CONTROL_CLASSES =
  'w-full rounded-xl border bg-surface px-4 text-base text-fg placeholder:text-fg-muted transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60';

function controlClasses(invalid: boolean | undefined, className?: string) {
  return cn(CONTROL_CLASSES, invalid ? 'border-danger' : 'border-border-strong', className);
}

type InvalidProp = { invalid?: boolean };

export function Input({ invalid, className, ...props }: InputHTMLAttributes<HTMLInputElement> & InvalidProp) {
  return <input aria-invalid={invalid || undefined} className={controlClasses(invalid, cn('min-h-12', className))} {...props} />;
}

export function Select({ invalid, className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & InvalidProp) {
  return <select aria-invalid={invalid || undefined} className={controlClasses(invalid, cn('min-h-12', className))} {...props} />;
}

export function Textarea({ invalid, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & InvalidProp) {
  return <textarea aria-invalid={invalid || undefined} className={controlClasses(invalid, cn('min-h-28 py-3', className))} {...props} />;
}
