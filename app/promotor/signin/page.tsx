import { redirect } from 'next/navigation';

import { AuthShell } from '@/components/auth/auth-shell';
import { PromoterLoginForm } from '@/components/auth/promoter-login-form';
import { getAppEntryPath, getSession } from '@/lib/auth';

export default async function PromotorSigninPage() {
  const session = await getSession();

  if (session) {
    redirect(getAppEntryPath(session.user.role));
  }

  return (
    <AuthShell title="Login Promotor" description="Acesso exclusivo para promotores Fiu Fiu.">
      <PromoterLoginForm />
    </AuthShell>
  );
}

