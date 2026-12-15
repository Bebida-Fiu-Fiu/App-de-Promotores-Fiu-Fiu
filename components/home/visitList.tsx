'use client';

import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { StatusChip } from '@/components/ui/status-chip';
import { DeleteDraftButton } from '@/components/visits/delete-draft-button';
import type { PromotorVisit } from '@/types/promotor';
import { canContinueVisit } from '@/lib/visit-permissions';
import { MESSAGES } from '@/lib/messages';

type VisitListProps = {
  /** Visitas enviadas, paginadas. */
  visits: PromotorVisit[];
  /** Rascunhos, fixados no topo (FIUFIU-38). */
  drafts?: PromotorVisit[];
  page: number;
  /** Busca por loja (e o que mais a API procurar: observação, produtos...). */
  search?: string;
  hasNextPage: boolean;
  totalVisits: number | null;
  pageSize: number;
  loadError?: string | null;
};

function buildPageHref(page: number, search: string) {
  const params = new URLSearchParams();

  if (page > 1) params.set('page', String(page));
  if (search) params.set('q', search);

  const query = params.toString();
  return query ? `/promotor?${query}` : '/promotor';
}

function VisitCard({ visit, onDeleted }: { visit: PromotorVisit; onDeleted: (visitId: number) => void }) {
  return (
    <Card as="article" className="flex h-full flex-col transition-colors duration-150 hover:border-border-strong">
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xl font-bold leading-tight text-fg">{visit.establishment}</h3>
            {visit.isDraft && (
              <StatusChip tone="warning">Rascunho</StatusChip>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
            <span className="rounded-full border border-border bg-surface-muted px-3 py-1 font-medium">
              {visit.visitDate ? visit.visitDate.split('-').reverse().join('/') : MESSAGES.common.dateNotDefined}
            </span>
          </div>

          {visit.products && visit.products.length > 0 && (
            <div className="space-y-1 border-t border-border pt-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-fg-muted">Produtos</p>
              <div className="grid gap-1">
                {visit.products.slice(0, 3).map((product, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-fg-muted">
                    <span className="mt-0.5">•</span>
                    <span>
                      {product.name} ({product.quantity} {product.unit})
                      {product.expirationDate && product.expirationDate !== 'indefinido' && (
                        <span className="ml-1 text-fg-muted">- {product.expirationDate.split('-').reverse().join('/')}</span>
                      )}
                    </span>
                  </div>
                ))}
                {visit.products.length > 3 && (
                  <div className="text-xs text-fg-muted">
                    +{visit.products.length - 3} produto{visit.products.length - 3 > 1 ? 's' : ''}
                  </div>
                )}
              </div>
            </div>
          )}

          {visit.observation && (
            <div className="border-t border-border pt-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-fg-muted">Observação</p>
              <p className="text-xs text-fg-muted">{visit.observation}</p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Link
            href={`/visitas/${visit.id}`}
            className={buttonClasses({ variant: 'secondary' })}
          >
            Ver
          </Link>
          {canContinueVisit(visit) && (
            <Link
              href={`/visitas/${visit.id}/editar`}
              className={buttonClasses({ variant: 'primary' })}
            >
              Continuar
            </Link>
          )}
          {visit.isDraft && (
            <DeleteDraftButton
              visitId={visit.id}
              onDeleted={onDeleted}
              className={buttonClasses({ variant: 'danger-ghost' })}
            />
          )}
        </div>
      </div>
    </Card>
  );
}

export function VisitList({
  visits,
  drafts = [],
  page,
  search = '',
  hasNextPage,
  totalVisits,
  pageSize,
  loadError = null,
}: VisitListProps) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();
  // Guarda só os IDs excluídos e deriva a lista das props: assim a lista acompanha
  // a troca de página e o router.refresh() sem ficar presa a uma cópia antiga.
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<PromotorVisit['id']>>(() => new Set());
  const items = visits.filter((visit) => !deletedIds.has(visit.id));
  const draftItems = drafts.filter((visit) => !deletedIds.has(visit.id));
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const hasPreviousPage = page > 1;
  const visibleTotalVisits =
    totalVisits === null ? null : Math.max(totalVisits - (visits.length - items.length), 0);

  const handleDeleted = (visitId: number) => {
    setDeletedIds((current) => new Set(current).add(visitId));
    setSuccessMessage(MESSAGES.visit.draftDeleted);
  };

  return (
    <section aria-label="Lista de visitas" className="mt-8">
      <form action="/promotor" role="search" className="flex gap-2">
        <label htmlFor="visit-search" className="sr-only">
          Buscar visitas por loja
        </label>
        <Input
          id="visit-search"
          type="search"
          name="q"
          defaultValue={search}
          placeholder="Buscar por loja, produto ou observação"
          className="min-w-0 flex-1"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className={buttonClasses({ variant: 'secondary', className: 'min-h-12 shrink-0' })}
        >
          <Search size={16} />
          <span className="hidden sm:inline">Buscar</span>
        </button>
        {search && (
          <Link
            href="/promotor"
            aria-label="Limpar busca"
            className={buttonClasses({ variant: 'ghost', className: 'min-h-12 shrink-0 px-3' })}
          >
            <X size={16} />
          </Link>
        )}
      </form>

      {search && !loadError && (
        <p className="mt-3 text-sm text-fg-muted">
          Resultados para <span className="font-semibold text-fg">“{search}”</span>
        </p>
      )}

      {successMessage ? (
        <Alert tone="success" className="mt-6">
          {successMessage}
        </Alert>
      ) : null}

      {!loadError && draftItems.length > 0 && (
        <section aria-labelledby="rascunhos" className="mt-6">
          <h3 id="rascunhos" className="text-sm font-extrabold uppercase tracking-[0.2em] text-fg-muted">
            Rascunhos ({draftItems.length})
          </h3>
          <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="list" aria-label="Rascunhos">
            {draftItems.map((visit) => (
              <div role="listitem" key={visit.id}>
                <VisitCard visit={visit} onDeleted={handleDeleted} />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="list" aria-label="Visitas enviadas">
        {loadError ? (
          <Alert
            tone="danger"
            className="md:col-span-2 xl:col-span-3"
            action={
            <button
              type="button"
              // Um Link para a mesma URL reaproveitaria o cache do roteador; refresh() busca de novo no servidor.
              onClick={() => startRetry(() => router.refresh())}
              disabled={isRetrying}
              className={buttonClasses({ variant: 'secondary' })}
            >
              {isRetrying ? 'Tentando...' : 'Tentar novamente'}
            </button>
            }
          >
            {loadError}
          </Alert>
        ) : items.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-border-strong px-5 py-7 text-sm text-fg-muted md:col-span-2 xl:col-span-3">
            {search
              ? 'Nenhuma visita enviada encontrada para essa busca.'
              : page > 1
                ? 'Não há visitas nesta página.'
                : draftItems.length > 0
                  ? 'Nenhuma visita enviada ainda.'
                  : 'Nenhuma visita cadastrada ainda.'}
          </div>
        ) : (
          items.map((visit) => (
            <div role="listitem" key={visit.id}>
              <VisitCard visit={visit} onDeleted={handleDeleted} />
            </div>
          ))
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-[20px] border border-border bg-surface px-5 py-4 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between">
        <span>
          Página {page}
          {visibleTotalVisits !== null
            ? ` de ${Math.max(1, Math.ceil(visibleTotalVisits / pageSize))} · ${visibleTotalVisits} ${
                visibleTotalVisits === 1 ? 'visita enviada' : 'visitas enviadas'
              }`
            : ''}
        </span>

        <div className="flex gap-2">
          <Link
            href={buildPageHref(hasPreviousPage ? page - 1 : 1, search)}
            aria-disabled={!hasPreviousPage}
            className={buttonClasses({
              variant: 'secondary',
              className: hasPreviousPage ? undefined : 'pointer-events-none opacity-50',
            })}
          >
            Anterior
          </Link>
          <Link
            href={buildPageHref(page + 1, search)}
            aria-disabled={!hasNextPage}
            className={buttonClasses({
              variant: hasNextPage ? 'primary' : 'secondary',
              className: hasNextPage ? undefined : 'pointer-events-none opacity-50',
            })}
          >
            Próxima
          </Link>
        </div>
      </div>
    </section>
  );
}
