import { redirect } from 'next/navigation';

import { WeeklyVehicleCheckGate } from '@/components/home/weekly-vehicle-check-gate';
import { getSession } from '@/lib/auth';
import { hasWeeklyVehicleCheckFromApi } from '@/lib/weekly-vehicle-check-api';

export default async function CheckinPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  if (session.user.role !== 'promotor') {
    redirect('/comercial');
  }

  const hasCompletedWeeklyVehicleCheck = await hasWeeklyVehicleCheckFromApi(
    session.accessToken
  ).catch(() => false);

  if (hasCompletedWeeklyVehicleCheck) {
    redirect('/promotor');
  }

  return (
    <WeeklyVehicleCheckGate
      initialCompletedForToday={false}
      allowSkip
      redirectTo="/promotor"
    >
      <main className="min-h-screen overflow-y-auto px-4 py-10 pb-28 text-fg">
        <section className="mx-auto w-full max-w-3xl rounded-[28px] border border-border bg-surface p-6 ">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-fg-muted">
            Check-in do app
          </p>
          <h1 className="mt-4 text-3xl font-display uppercase leading-none font-bold">
            Confirme a quilometragem semanal
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-fg-muted">
            Antes de entrar no app, registre a quilometragem do veículo. Se já houver registro nesta semana,
            esta etapa será pulada automaticamente.
          </p>
        </section>
      </main>
    </WeeklyVehicleCheckGate>
  );
}
