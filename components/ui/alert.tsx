import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';

import { cn } from '@/components/ui/cn';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<AlertTone, { classes: string; Icon: typeof Info }> = {
  info: { classes: 'bg-primary-soft text-fg', Icon: Info },
  success: { classes: 'bg-success-soft text-on-success-soft', Icon: CircleCheck },
  warning: { classes: 'bg-warning-soft text-on-warning-soft', Icon: TriangleAlert },
  danger: { classes: 'bg-danger-soft text-on-danger-soft', Icon: CircleAlert },
};

type AlertProps = {
  tone: AlertTone;
  title?: string;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/** Aviso com ícone + texto (nunca só cor). Erro é anunciado na hora (role="alert"). */
export function Alert({ tone, title, action, className, children }: AlertProps) {
  const { classes, Icon } = TONES[tone];

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-2xl px-4 py-3 text-sm', classes, className)}
    >
      <Icon aria-hidden size={20} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <p className="font-extrabold">{title}</p>}
        {children && <div>{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
