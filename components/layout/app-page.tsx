import 'server-only';

import type { ReactNode } from 'react';
import { cookies } from 'next/headers';

import { AppShell } from '@/components/layout/app-shell';
import { parseThemePreference, THEME_COOKIE } from '@/lib/theme';
import type { SessionData } from '@/types/auth';

/**
 * Moldura das telas autenticadas: lê a preferência de tema do cookie e monta o AppShell
 * com o perfil e o nome do usuário da sessão.
 */
export async function AppPage({ session, children }: { session: SessionData; children?: ReactNode }) {
  const themePreference = parseThemePreference((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <AppShell role={session.user.role} userName={session.user.fullName ?? null} themePreference={themePreference}>
      {children}
    </AppShell>
  );
}
