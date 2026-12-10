import type { ReactNode } from 'react';

import { cn } from '@/components/ui/cn';

/** Estado vazio que orienta o próximo passo. */
export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 rounded-[20px] border border-dashed border-border-strong px-6 py-10 text-center', className)}>
      <p className="font-display text-2xl font-bold uppercase text-fg">{title}</p>
      {description && <p className="max-w-md text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
