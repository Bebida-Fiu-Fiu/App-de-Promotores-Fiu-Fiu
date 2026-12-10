import type { HTMLAttributes } from 'react';

import { cn } from '@/components/ui/cn';

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  padding?: 'sm' | 'md';
};

/** Superfície chapada no estilo dos cartões do manual (cantos arredondados, sem sombra colorida). */
export function Card({ as: Tag = 'div', padding = 'md', className, ...props }: CardProps) {
  return (
    <Tag
      className={cn('rounded-[20px] border border-border bg-surface text-fg', padding === 'sm' ? 'p-4' : 'p-5 sm:p-6', className)}
      {...props}
    />
  );
}
