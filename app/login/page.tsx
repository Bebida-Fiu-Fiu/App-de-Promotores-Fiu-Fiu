import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { getAppEntryPath, getSession } from '@/lib/auth';

type LoginPageProps = {
  searchParams?: Promise<{ sessao?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession();
  const sessionExpired = (await searchParams)?.sessao === 'expirada';

  if (session) {
    redirect(getAppEntryPath(session.user.role));
  }

  return (
    <AuthShell title="Login" description="Entre para acessar a home do sistema.">
      {sessionExpired ? (
        <p
          role="status"
          className="rounded-lg border border-warning bg-warning-soft px-4 py-3 text-center text-sm text-on-warning-soft"
        >
          Sua sessão expirou. Entre novamente para continuar.
        </p>
      ) : null}

      <LoginForm />
    </AuthShell>
  );
}
