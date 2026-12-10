import type { ReactNode } from 'react';

import { cn } from '@/components/ui/cn';

export type StatusTone = 'success' | 'warning' | 'danger' | 'primary' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success-soft text-on-success-soft',
  warning: 'bg-warning-soft text-on-warning-soft',
  danger: 'bg-danger-soft text-on-danger-soft',
  primary: 'bg-primary-soft text-primary',
  neutral: 'bg-surface-muted text-fg',
};

/** Etiqueta de status (agenda, fila offline, rascunho). */
export function StatusChip({ tone, children, className }: { tone: StatusTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide',
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
