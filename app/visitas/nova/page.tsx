import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { OfflineStatusBar } from '@/components/offline/offline-status-bar';
import { NewVisitForm } from '@/components/visits/new-visit-form';
import { getHomePath, getSession } from '@/lib/auth';
import { getVisitConfirmationFullName } from '@/lib/header-user';

type NewVisitPageProps = {
  searchParams?: Promise<{
    clientId?: string;
    nickname?: string;
    clientName?: string;
    fantasyName?: string;
    document?: string;
    city?: string;
    address?: string;
    addressNumber?: string;
    neighborhood?: string;
    state?: string;
  }>;
};

export default async function NewVisitPage({ searchParams }: NewVisitPageProps) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const userFullName = await getVisitConfirmationFullName(
    session.accessToken,
    session.user.email,
    session.user.fullName
  );
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const initialClient =
    resolvedSearchParams.clientId && resolvedSearchParams.clientName
      ? {
          id: resolvedSearchParams.clientId,
          nickname: resolvedSearchParams.nickname ?? '',
          client_name: resolvedSearchParams.clientName,
          fantasy_name: resolvedSearchParams.fantasyName ?? '',
          document: resolvedSearchParams.document ?? '',
          city: resolvedSearchParams.city ?? '',
          address: resolvedSearchParams.address ?? '',
          address_number: resolvedSearchParams.addressNumber ?? null,
          neighborhood: resolvedSearchParams.neighborhood ?? '',
          state: resolvedSearchParams.state ?? '',
        }
      : null;

  return (
    <AppPage session={session}>
      <div className="mx-auto w-full max-w-4xl">
        <Link
          href={getHomePath(session.user.role)}
          className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg"
        >
          <ArrowLeft size={18} />
          Voltar para o início
        </Link>
      </div>
      <OfflineStatusBar owner={session.user.email} />
      <NewVisitForm
        initialClient={initialClient}
        userFullName={userFullName}
        localDraftOwner={session.user.email}
        initialData={{
          establishmentLabel:
            initialClient?.nickname || initialClient?.fantasy_name || initialClient?.client_name || '',
          establishmentId: initialClient?.id ?? null,
        }}
      />
    </AppPage>
  );
}
