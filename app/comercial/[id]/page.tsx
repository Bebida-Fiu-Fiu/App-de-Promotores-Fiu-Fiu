import { ArrowLeft, CalendarDays, ClipboardList, PencilLine } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { getSession } from '@/lib/auth';
import { getCommercialVisitById } from '@/lib/api/comercial';
import { toDisplayVisitDate } from '@/lib/commercial-dates';
import { MESSAGES } from '@/lib/messages';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export default async function CommercialClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }


  const resolvedParams = await params;
  const submissionId = Number(resolvedParams.id);

  if (!Number.isInteger(submissionId) || submissionId <= 0) {
    notFound();
  }

  const submission = await getCommercialVisitById(session.accessToken, submissionId).catch(() => null);

  if (!submission) {
    notFound();
  }

  return (
    <AppPage session={session}>

      <section className="w-full">
        <Link
          href="/comercial"
          className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition hover:text-fg"
        >
          <ArrowLeft size={18} />
          Voltar para clientes
        </Link>

        <div className="mt-6 rounded-[2rem] border border-border bg-surface p-6 md:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
                Relatório geral
              </p>
              <h1 className="mt-3 text-3xl text-fg font-display uppercase leading-none font-bold">{submission.clientName}</h1>
              <p className="mt-2 text-lg text-fg-muted">{submission.fantasyName}</p>
              <p className="mt-4 max-w-2xl text-sm leading-6 text-fg-muted">
                Veja os dados principais do cliente, acompanhe o histórico de visitas e atualize esse
                cadastro sempre que precisar.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href={`/comercial/${submission.id}/editar`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-hover uppercase tracking-wide"
              >
                <PencilLine size={18} />
                Editar cliente
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <article className="rounded-[1.5rem] border border-border bg-surface p-5">
              <div className="flex items-center gap-3 text-primary">
                <ClipboardList size={18} />
                <p className="text-xs font-semibold uppercase tracking-[0.18em]">Valor</p>
              </div>
              <p className="mt-4 text-2xl font-black text-fg">{formatCurrency(submission.totalValue)}</p>
            </article>

            <article className="rounded-[1.5rem] border border-border bg-surface p-5">
              <div className="flex items-center gap-3 text-primary">
                <CalendarDays size={18} />
                <p className="text-xs font-semibold uppercase tracking-[0.18em]">Visitas</p>
              </div>
              <p className="mt-4 text-2xl font-black text-fg">{submission.visitDates.length}</p>
            </article>

            <article className="rounded-[1.5rem] border border-border bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Qtd vendas</p>
              <p className="mt-4 text-2xl font-black text-fg">{submission.salesQuantity}</p>
            </article>
          </div>

          <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <article className="rounded-[1.75rem] border border-border bg-surface p-6">
              <h2 className="text-lg font-black text-fg">Histórico de visitas</h2>
              {submission.visitDates.length === 0 ? (
                <p className="mt-4 text-sm text-fg-muted">Nenhuma visita registrada para esse cliente.</p>
              ) : (
                <div className="mt-4 flex flex-wrap gap-3">
                  {submission.visitDates.map((visitDate, index) => (
                    <span
                      key={`${visitDate}-${index}`}
                      className="rounded-full border border-border bg-primary-soft px-4 py-2 text-sm font-semibold text-success"
                    >
                      {toDisplayVisitDate(visitDate)}
                    </span>
                  ))}
                </div>
              )}
            </article>

            <article className="rounded-[1.75rem] border border-border bg-surface p-6">
              <h2 className="text-lg font-black text-fg">Dados do cliente</h2>
              <dl className="mt-4 space-y-4 text-sm text-fg-muted">
                <div>
                  <dt className="font-semibold text-fg">Telefone</dt>
                  <dd className="mt-1">{submission.phone}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-fg">Endereço</dt>
                  <dd className="mt-1">{submission.address}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-fg">CNPJ</dt>
                  <dd className="mt-1">{submission.cnpj || MESSAGES.common.notInformed}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-fg">Email</dt>
                  <dd className="mt-1">{submission.email || MESSAGES.common.notInformed}</dd>
                </div>
              </dl>
            </article>
          </div>
        </div>
      </section>
    </AppPage>
  );
}
