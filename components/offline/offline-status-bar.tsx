'use client';

import { CloudOff, RefreshCw, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import {
  OFFLINE_DATA_CHANGED_EVENT,
  cacheOfflinePages,
  getOfflineStorage,
  isBrowserOffline,
  refreshOfflineData,
  syncOfflineVisits,
} from '@/lib/offline/offline-client';
import { isOfflineDataStale } from '@/lib/offline/pending-visit-sync';

type OfflineStatusBarProps = {
  /** E-mail do usuário logado: separa os dados de cada promotor no aparelho. */
  owner: string;
  /** Na tela de visitas pendentes o link para ela não faz sentido. */
  showPendingLink?: boolean;
};

type OfflineState = {
  syncedAt: number | null;
  waiting: number;
  errors: number;
};

function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function formatSyncDate(syncedAt: number) {
  return new Date(syncedAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Barra de situação offline (FIUFIU-70). Com sinal, ao abrir: baixa as lojas da
 * agenda, guarda as telas de visita no aparelho e envia as visitas pendentes.
 * Mostra quando está sem sinal, quantas visitas aguardam envio e a data da
 * última sincronização (com aviso se passar de 7 dias).
 */
export function OfflineStatusBar({ owner, showPendingLink = true }: OfflineStatusBarProps) {
  const isOffline = useSyncExternalStore(subscribeToConnection, isBrowserOffline, () => false);
  const [state, setState] = useState<OfflineState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const readState = useCallback(async () => {
    try {
      const storage = getOfflineStorage();
      const [snapshot, visits] = await Promise.all([storage.loadSnapshot(owner), storage.listPendingVisits(owner)]);

      setState({
        syncedAt: snapshot?.syncedAt ?? null,
        waiting: visits.filter((visit) => visit.status === 'pending' || visit.status === 'sending').length,
        errors: visits.filter((visit) => visit.status === 'error').length,
      });
    } catch (error) {
      console.warn('Não foi possível ler os dados guardados no aparelho.', error);
    }
  }, [owner]);

  const syncEverything = useCallback(async () => {
    if (isBrowserOffline()) {
      return;
    }

    setIsSyncing(true);

    try {
      await syncOfflineVisits(owner);
      await refreshOfflineData(owner);
      // Em segundo plano: o service worker baixa as telas sem travar a barra.
      void cacheOfflinePages().catch(() => undefined);
    } catch (error) {
      // Sem sinal no meio do caminho: tenta de novo quando a conexão voltar.
      console.warn('Sincronização offline interrompida.', error);
    } finally {
      setIsSyncing(false);
      void readState();
    }
  }, [owner, readState]);

  useEffect(() => {
    // Conexão voltou: envia a fila e atualiza os dados.
    const handleOnline = () => {
      void syncEverything();
    };
    const handleDataChanged = () => {
      void readState();
    };

    void readState();
    void syncEverything();

    window.addEventListener('online', handleOnline);
    window.addEventListener(OFFLINE_DATA_CHANGED_EVENT, handleDataChanged);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener(OFFLINE_DATA_CHANGED_EVENT, handleDataChanged);
    };
  }, [readState, syncEverything]);

  if (!state) {
    return null;
  }

  // Durante a primeira sincronização ainda não há data: não alarma à toa.
  const isStale = !isSyncing && isOfflineDataStale(state.syncedAt);
  const hasQueue = state.waiting > 0 || state.errors > 0;

  if (!isOffline && !hasQueue && !isStale) {
    return (
      <p role="status" aria-label="Situação offline" className="mt-3 w-full text-xs text-fg-muted">
        {isSyncing || !state.syncedAt
          ? 'Sincronizando…'
          : `Lojas atualizadas para uso sem sinal em ${formatSyncDate(state.syncedAt)}.`}
      </p>
    );
  }

  return (
    <section
      role="status"
      aria-label="Situação offline"
      className="mt-4 w-full space-y-2 text-sm"
    >
      {isOffline && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning bg-warning-soft px-4 py-3 text-on-warning-soft">
          <CloudOff size={18} className="mt-0.5 shrink-0" />
          <p>Sem sinal. Você pode registrar visitas normalmente: elas ficam no aparelho e são enviadas quando a conexão voltar.</p>
        </div>
      )}

      {hasQueue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-fg">
          <p>
            {state.waiting > 0 &&
              (state.waiting === 1 ? '1 visita aguardando envio.' : `${state.waiting} visitas aguardando envio.`)}{' '}
            {state.errors > 0 &&
              (state.errors === 1 ? '1 visita com erro.' : `${state.errors} visitas com erro.`)}
          </p>
          <div className="flex items-center gap-2">
            {!isOffline && (
              <button
                type="button"
                onClick={() => void syncEverything()}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-2 text-xs font-extrabold transition hover:bg-surface-muted disabled:opacity-60 uppercase tracking-wide"
              >
                <RefreshCw size={14} className={isSyncing ? 'animate-spin' : undefined} />
                {isSyncing ? 'Enviando…' : 'Enviar agora'}
              </button>
            )}
            {showPendingLink && (
              <Link
                href="/visitas/pendentes"
                className="rounded-full bg-primary px-3 py-2 text-xs font-extrabold text-on-primary transition hover:bg-primary-hover uppercase tracking-wide"
              >
                Ver visitas pendentes
              </Link>
            )}
          </div>
        </div>
      )}

      {isStale && (
        <div className="flex items-start gap-3 rounded-2xl border border-danger bg-danger-soft px-4 py-3 text-on-danger-soft">
          <TriangleAlert size={18} className="mt-0.5 shrink-0" />
          <p>
            {state.syncedAt
              ? `As lojas guardadas no aparelho são de ${formatSyncDate(state.syncedAt)}, há mais de 7 dias. Abra o app com internet para atualizar.`
              : 'Ainda não há lojas guardadas neste aparelho. Abra o app com internet para usar sem sinal.'}
          </p>
        </div>
      )}
    </section>
  );
}
