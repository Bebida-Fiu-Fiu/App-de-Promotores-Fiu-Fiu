import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/auth-shell';
import { SignupForm } from '@/components/auth/signup-form';
import { getAppEntryPath, getSession } from '@/lib/auth';

export default async function SignupPage() {
  const session = await getSession();

  if (session) {
    redirect(getAppEntryPath(session.user.role));
  }

  return (
    <AuthShell title="Criar conta" description="Cadastre-se para acessar a home do sistema.">
      <SignupForm />
    </AuthShell>
  );
}
