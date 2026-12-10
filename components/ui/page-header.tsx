import type { ReactNode } from 'react';

import { cn } from '@/components/ui/cn';

type PageHeaderProps = {
  eyebrow?: string;
  /** Palavras de apoio, em peso fino (ex.: "Espaço de"). */
  light: string;
  /** Palavra-chave, em peso forte (ex.: "Respiro"). */
  strong?: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
};

/** Título de página no padrão do manual: caixa alta condensada, fino + forte. */
export function PageHeader({ eyebrow, light, strong, description, actions, className }: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-fg-muted">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[2rem] uppercase leading-none text-fg lg:text-[2.75rem]">
          <span className="font-light">{light}</span>
          {strong && (
            <>
              {' '}
              <span className="font-bold">{strong}</span>
            </>
          )}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-base text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
