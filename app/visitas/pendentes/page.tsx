import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { OfflineStatusBar } from '@/components/offline/offline-status-bar';
import { PendingVisitsList } from '@/components/offline/pending-visits-list';
import { getHomePath, getSession } from '@/lib/auth';

/**
 * Visitas feitas neste aparelho (sem sinal) e o status de envio de cada uma
 * (FIUFIU-70). A lista vem do IndexedDB, então a tela funciona offline quando
 * já está no cache do service worker.
 */
export default async function PendingVisitsPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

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
        <h1 className="mt-6 text-3xl text-fg font-display uppercase leading-none font-bold">Visitas pendentes</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Visitas registradas neste aparelho. As que estão aguardando são enviadas sozinhas quando a conexão voltar.
        </p>
      </div>
      <OfflineStatusBar owner={session.user.email} showPendingLink={false} />
      <section className="mx-auto w-full max-w-4xl">
        <PendingVisitsList owner={session.user.email} />
      </section>
    </AppPage>
  );
}
