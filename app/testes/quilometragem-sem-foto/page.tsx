import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { redirect } from 'next/navigation';

import { WeeklyVehicleCheckGate } from '@/components/home/weekly-vehicle-check-gate';
import { getHomePath, getSession } from '@/lib/auth';

export default async function WeeklyVehicleCheckTestPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  return (
    <WeeklyVehicleCheckGate
      initialCompletedForToday={false}
      requirePhoto={false}
      allowSkip
    >
      <main className="min-h-screen px-4 py-10 pb-28 text-fg">
        <section className="mx-auto w-full max-w-3xl rounded-[28px] border border-border bg-surface p-6 ">
          <Link
            href={getHomePath(session.user.role)}
            className="inline-flex items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg"
          >
            <ArrowLeft size={18} />
            Voltar
          </Link>

          <div className="mt-6 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-fg-muted">
              Visao de teste
            </p>
            <h1 className="text-3xl font-display uppercase leading-none font-bold">
              Check semanal com botão de pulo
            </h1>
            <p className="max-w-2xl text-sm text-fg-muted">
              Nesta rota local você pode confirmar normalmente, seguir sem foto
              ou simplesmente pular a etapa de quilometragem.
            </p>
            <p className="text-sm text-primary">
              Caminho: <span className="font-semibold">/testes/quilometragem-sem-foto</span>
            </p>
          </div>
        </section>
      </main>
    </WeeklyVehicleCheckGate>
  );
}
