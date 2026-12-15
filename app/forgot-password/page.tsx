import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { getAppEntryPath, getSession } from '@/lib/auth';

export default async function ForgotPasswordPage() {
  const session = await getSession();

  if (session) {
    redirect(getAppEntryPath(session.user.role));
  }

  return (
    <AuthShell title="Recuperar Senha" description="Siga os passos para redefinir sua senha.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
