import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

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
    <main className="min-h-screen bg-[var(--background)] pb-28">
      <div className="mx-auto w-full max-w-4xl px-4 pt-10">
        <Link
          href={getHomePath(session.user.role)}
          className="flex w-fit items-center gap-2 text-sm font-medium text-white/70 transition hover:text-white"
        >
          <ArrowLeft size={18} />
          Voltar para o início
        </Link>
        <h1 className="mt-6 text-3xl font-black text-white">Visitas pendentes</h1>
        <p className="mt-2 text-sm text-white/70">
          Visitas registradas neste aparelho. As que estão aguardando são enviadas sozinhas quando a conexão voltar.
        </p>
      </div>
      <OfflineStatusBar owner={session.user.email} showPendingLink={false} />
      <section className="mx-auto w-full max-w-4xl px-4">
        <PendingVisitsList owner={session.user.email} />
      </section>
    </main>
  );
}
