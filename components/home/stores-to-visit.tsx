import { MapPin } from 'lucide-react';
import Link from 'next/link';

import { buildStartVisitHref, describeStoreToVisit, type StoreToVisit } from '@/lib/agenda-today';

const VISIBLE_STORES = 5;

const BADGE_CLASS: Record<string, string> = {
  overdue: 'border-red-300/40 bg-red-500/15 text-red-100',
  upcoming: 'border-amber-300/40 bg-amber-500/15 text-amber-100',
  'first-visit': 'border-sky-300/40 bg-sky-500/15 text-sky-100',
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
    <section aria-labelledby="para-visitar" className="mx-auto w-full max-w-4xl px-6 pt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[#8eb4c4]">Hoje</p>
          <h2 id="para-visitar" className="mt-1 text-2xl font-bold text-white">
            Para visitar
          </h2>
        </div>
        <Link href="/agenda" className="text-sm font-semibold text-[#7fe7c5] underline-offset-2 hover:underline">
          Ver agenda
        </Link>
      </div>

      {loadError ? (
        <p role="alert" className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4 text-sm text-white/75">
          {loadError}
        </p>
      ) : stores.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-4 text-sm text-white/75">
          Nenhuma loja vencida ou com prazo próximo. Tudo em dia!
        </p>
      ) : (
        <ul className="mt-4 grid gap-3" aria-label="Lojas para visitar">
          {visible.map(({ store, status }) => (
            <li
              key={String(store.id ?? store.clientId)}
              className="flex items-center justify-between gap-3 rounded-[20px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.03))] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{store.nickname}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/65">
                  <span className={`rounded-full border px-2 py-0.5 font-semibold ${BADGE_CLASS[status.kind] ?? ''}`}>
                    {describeStoreToVisit(status)}
                  </span>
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
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#009c6c] px-4 text-sm font-bold text-white shadow-[0_12px_30px_rgba(0,156,108,0.28)] transition hover:bg-[#00b57d]"
              >
                Iniciar visita
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hidden > 0 && (
        <p className="mt-3 text-sm text-white/65">
          E mais {hidden === 1 ? '1 loja' : `${hidden} lojas`} na{' '}
          <Link href="/agenda" className="font-semibold text-[#7fe7c5] underline underline-offset-2">
            Agenda
          </Link>
          .
        </p>
      )}
    </section>
  );
}
