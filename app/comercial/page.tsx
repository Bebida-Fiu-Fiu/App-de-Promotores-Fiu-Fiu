import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AppPage } from '@/components/layout/app-page';
import { getSession } from '@/lib/auth';
import { listAllCommercialVisits } from '@/lib/api/comercial';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export default async function ComercialHomePage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string }>;
}) {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }


  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const query = resolvedSearchParams?.q?.trim() ?? '';

  const submissions = await listAllCommercialVisits(session.accessToken).catch(() => []);

  const normalizedQuery = query
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  const filteredSubmissions = submissions.filter((submission) => {
    const matchesQuery =
      !normalizedQuery ||
      [submission.clientName, submission.fantasyName, submission.phone, submission.email ?? '']
        .join(' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(normalizedQuery);

    return matchesQuery;
  });

  return (
    <AppPage session={session}>

      <section className="w-full">
        <div className="flex flex-col gap-4 rounded-[2rem] border border-border bg-surface p-6 md:flex-row md:items-end md:justify-between md:p-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Comercial
            </p>
            <h1 className="mt-3 text-3xl text-fg font-display uppercase leading-none font-bold">Clientes cadastrados</h1>
            <p className="mt-3 text-sm leading-6 text-fg-muted">
              Acompanhe cada cliente, veja o resumo das visitas e abra rapidamente um novo cadastro.
            </p>
          </div>

          <Link
            href="/comercial/novo"
            className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-hover uppercase tracking-wide"
          >
            Abrir formulário
          </Link>
        </div>

        <form className="mt-8 grid gap-4 rounded-[1.75rem] border border-border bg-surface p-4 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <label htmlFor="q" className="text-sm font-semibold text-fg">
              Pesquisar cliente
            </label>
            <input
              id="q"
              name="q"
              defaultValue={query}
              placeholder="Buscar por cliente, fantasia, telefone ou email"
              className="mt-2 block w-full rounded-2xl border border-border-strong bg-surface px-4 py-3 text-fg shadow-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-focus/40"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-extrabold text-on-primary transition hover:bg-primary-hover uppercase tracking-wide"
            >
              Filtrar
            </button>

            <Link
              href="/comercial"
              className="inline-flex items-center justify-center rounded-full border border-border bg-surface px-6 py-3 text-sm font-extrabold text-fg transition hover:bg-surface-muted uppercase tracking-wide"
            >
              Limpar
            </Link>
          </div>
        </form>

        {submissions.length === 0 ? (
          <div className="mt-8 rounded-[2rem] border border-dashed border-border bg-surface px-6 py-12 text-center text-fg-muted">
            Nenhum cliente cadastrado ainda. Use o botão acima para criar o primeiro.
          </div>
        ) : filteredSubmissions.length === 0 ? (
          <div className="mt-8 rounded-[2rem] border border-dashed border-border bg-surface px-6 py-12 text-center text-fg-muted">
            Nenhum cliente encontrado para os filtros atuais.
          </div>
        ) : (
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredSubmissions.map((submission) => (
              <Link
                key={submission.id}
                href={`/comercial/${submission.id}`}
                className="group rounded-[1.75rem] border border-border bg-surface p-6 transition hover:-translate-y-1 hover:border-border hover:bg-surface-muted"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                    Cliente
                  </p>
                  <h2 className="mt-2 text-xl font-black text-fg">{submission.clientName}</h2>
                  <p className="mt-1 text-sm text-fg-muted">{submission.fantasyName}</p>
                </div>

                <dl className="mt-6 space-y-3 text-sm text-fg-muted">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Telefone</dt>
                    <dd className="font-semibold text-fg">{submission.phone}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Valor</dt>
                    <dd className="font-semibold text-fg">{formatCurrency(submission.totalValue)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Qtd visitas</dt>
                    <dd className="font-semibold text-fg">{submission.visitDates.length}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Qtd vendas</dt>
                    <dd className="font-semibold text-fg">{submission.salesQuantity}</dd>
                  </div>
                </dl>

                <p className="mt-6 text-sm font-semibold text-fg transition group-hover:text-primary">
                  Abrir relatório
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </AppPage>
  );
}
