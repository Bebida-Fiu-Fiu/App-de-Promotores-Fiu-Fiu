import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { CommercialSubmissionForm } from '@/components/commercial/commercial-submission-form';
import { getSession } from '@/lib/auth';

export default async function NewCommercialSubmissionPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  return (
    <AppPage session={session}>
      <div className="mx-auto w-full max-w-4xl">
        <Link
          href="/comercial"
          className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg"
        >
          <ArrowLeft size={18} />
          Voltar para clientes
        </Link>
      </div>

      <CommercialSubmissionForm mode="create" />
    </AppPage>
  );
}
