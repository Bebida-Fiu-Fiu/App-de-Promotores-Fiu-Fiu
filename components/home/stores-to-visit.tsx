import { MapPin } from 'lucide-react';
import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { buttonClasses } from '@/components/ui/button';
import { StatusChip, type StatusTone } from '@/components/ui/status-chip';
import { buildStartVisitHref, describeStoreToVisit, type StoreToVisit } from '@/lib/agenda-today';

const VISIBLE_STORES = 5;

const BADGE_TONE: Record<string, StatusTone> = {
  overdue: 'danger',
  upcoming: 'warning',
  'first-visit': 'primary',
};

/**
 * Bloco "Para visitar" da home do promotor (FIUFIU-38): lojas vencidas, com prazo
 * próximo ou nunca visitadas, cada uma com "Iniciar visita" (abre a nova visita
 * com a loja já escolhida).
 */
export function StoresToVisit({ stores, loadError }: { stores: StoreToVisit[]; loadError: string | null }) {
  const visible = stores.slice(0, VISIBLE_STORES);
  const hidden = stores.length - visible.length;

  return (
    <section aria-labelledby="para-visitar" className="mt-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-fg-muted">Hoje</p>
          <h2 id="para-visitar" className="mt-1 font-display text-[1.375rem] font-bold uppercase leading-none text-fg lg:text-[1.625rem]">
            Para visitar
          </h2>
        </div>
        <Link href="/agenda" className="inline-flex min-h-11 items-center text-sm font-bold text-primary underline-offset-2 hover:underline">
          Ver agenda
        </Link>
      </div>

      {loadError ? (
        <Alert tone="danger" className="mt-4">
          {loadError}
        </Alert>
      ) : stores.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-border bg-surface px-4 py-4 text-sm text-fg-muted">
          Nenhuma loja vencida ou com prazo próximo. Tudo em dia!
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-label="Lojas para visitar">
          {visible.map(({ store, status }) => (
            <li
              key={String(store.id ?? store.clientId)}
              className="flex items-center justify-between gap-3 rounded-[20px] border border-border bg-surface px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-fg">{store.nickname}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                  <StatusChip tone={BADGE_TONE[status.kind] ?? 'neutral'} className="normal-case tracking-normal">
                    {describeStoreToVisit(status)}
                  </StatusChip>
                  {store.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} />
                      {store.city}
                    </span>
                  )}
                </div>
              </div>
              <Link
                href={buildStartVisitHref(store)}
                aria-label={`Iniciar visita em ${store.nickname}`}
                className={buttonClasses({ variant: 'primary', className: 'shrink-0' })}
              >
                Iniciar visita
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hidden > 0 && (
        <p className="mt-3 text-sm text-fg-muted">
          E mais {hidden === 1 ? '1 loja' : `${hidden} lojas`} na{' '}
          <Link href="/agenda" className="font-semibold text-primary underline underline-offset-2">
            Agenda
          </Link>
          .
        </p>
      )}
    </section>
  );
}
