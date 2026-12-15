import type { ReactNode } from 'react';

import { Logo } from '@/components/ui/logo';

type AuthShellProps = {
  title: string;
  description?: string;
  children?: ReactNode;
};

/**
 * Moldura das telas de acesso (login, cadastro, recuperação de senha), no estilo das
 * capas do manual MKT-638: fundo roxo chapado, logo creme com respiro e cartão central.
 */
export function AuthShell({ title, description, children }: AuthShellProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-brand px-4 py-10 text-fg">
      <Logo className="block h-auto w-32 text-on-brand sm:w-40" />
      <div data-auth-card className="w-full max-w-[420px] space-y-6 rounded-[24px] bg-surface p-6 sm:p-8">
        <div className="space-y-2 text-center">
          <h1 className="font-display text-[2rem] uppercase leading-none font-bold">{title}</h1>
          {description && <p className="text-sm text-fg-muted">{description}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}
