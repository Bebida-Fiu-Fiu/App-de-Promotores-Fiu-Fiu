import type { ReactNode } from 'react';

import { BottomNav } from '@/components/layout/bottom-nav';
import { SideNav } from '@/components/layout/side-nav';
import { TopBar } from '@/components/layout/top-bar';
import { getHomePath } from '@/lib/home-path';
import { getNavItems } from '@/lib/navigation';
import type { ThemePreference } from '@/lib/theme';
import type { UserRole } from '@/types/auth';

type AppShellProps = {
  role: UserRole;
  userName: string | null;
  themePreference: ThemePreference;
  children?: ReactNode;
};

/**
 * Moldura das telas autenticadas (FIUFIU-72): barra superior + navegação inferior no
 * celular/tablet, barra lateral no computador (≥ 1024 px). O conteúdo reserva espaço
 * para a barra inferior e a área segura, para ela nunca cobrir botões nem o fim da lista.
 */
export function AppShell({ role, userName, themePreference, children }: AppShellProps) {
  const items = getNavItems(role);
  const homeHref = getHomePath(role);

  return (
    <div className="min-h-screen bg-bg text-fg">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Pular para o conteúdo
      </a>
      <SideNav items={items} homeHref={homeHref} userName={userName} themePreference={themePreference} />
      <TopBar homeHref={homeHref} userName={userName} themePreference={themePreference} />
      <div className="lg:pl-64">
        <main
          id="conteudo"
          className="mx-auto w-full max-w-[1200px] px-4 pt-6 pb-[calc(4rem+env(safe-area-inset-bottom)+1.5rem)] sm:px-6 lg:px-8 lg:pt-10 lg:pb-12"
        >
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
