'use client';

import { RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  OFFLINE_DATA_CHANGED_EVENT,
  getOfflineStorage,
  isBrowserOffline,
  notifyOfflineDataChanged,
} from '@/lib/offline/offline-client';
import type { PendingVisit, PendingVisitStatus } from '@/lib/offline/offline-storage';
import { sendPendingVisit } from '@/lib/offline/pending-visit-sync';
import { sendQueuedVisit } from '@/lib/offline/visit-sender';

const STATUS_LABEL: Record<PendingVisitStatus, string> = {
  pending: 'Aguardando',
  sending: 'Enviando',
  sent: 'Enviada',
  error: 'Erro',
};

const STATUS_CLASS: Record<PendingVisitStatus, string> = {
  pending: 'border-warning bg-warning-soft text-on-warning-soft',
  sending: 'border-primary bg-primary-soft text-primary',
  sent: 'border-success bg-success-soft text-on-success-soft',
  error: 'border-danger bg-danger-soft text-on-danger-soft',
};

function formatVisitDate(isoDate: string | null) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return 'Data não definida';
  }

  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

function formatDateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Lista das visitas feitas neste aparelho e o status de envio de cada uma (FIUFIU-70). */
export function PendingVisitsList({ owner }: { owner: string }) {
  const [visits, setVisits] = useState<PendingVisit[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    const load = () => {
      getOfflineStorage()
        .listPendingVisits(owner)
        .catch((error: unknown) => {
          console.warn('Não foi possível ler as visitas guardadas no aparelho.', error);
          return [] as PendingVisit[];
        })
        .then((list) => {
          if (isActive) {
            setVisits(list);
          }
        });
    };

    load();
    window.addEventListener(OFFLINE_DATA_CHANGED_EVENT, load);
    return () => {
      isActive = false;
      window.removeEventListener(OFFLINE_DATA_CHANGED_EVENT, load);
    };
  }, [owner]);

  const handleResend = async (visit: PendingVisit) => {
    if (isBrowserOffline()) {
      setMessage('Sem sinal. A visita será enviada quando a conexão voltar.');
      return;
    }

    setBusyId(visit.localId);
    setMessage(null);

    const { result } = await sendPendingVisit(getOfflineStorage(), visit, sendQueuedVisit);

    if (result.kind === 'unauthorized') {
      setMessage('Sua sessão expirou. Entre novamente para enviar as visitas.');
    } else if (result.kind === 'retry') {
      setMessage('Sem conexão com o servidor. A visita continua aguardando envio.');
    }

    setBusyId(null);
    notifyOfflineDataChanged();
  };

  const handleDiscard = async (visit: PendingVisit) => {
    if (!window.confirm('Descartar esta visita? Ela não foi enviada e será apagada do aparelho.')) {
      return;
    }

    await getOfflineStorage().deletePendingVisit(visit.localId);
    notifyOfflineDataChanged();
  };

  if (!visits) {
    return <p className="mt-6 text-sm text-fg-muted">Carregando…</p>;
  }

  if (visits.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-fg-muted">
        Nenhuma visita feita sem sinal neste aparelho.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-3">
      {message && (
        <p role="alert" className="rounded-2xl border border-warning bg-warning-soft px-4 py-3 text-sm text-on-warning-soft">
          {message}
        </p>
      )}

      <ul className="space-y-3" aria-label="Visitas feitas neste aparelho">
        {visits.map((visit) => {
          const canResend = visit.status === 'pending' || visit.status === 'error';

          return (
            <li key={visit.localId} className="rounded-2xl border border-border bg-surface p-4 text-fg">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{visit.establishmentLabel || 'Estabelecimento não informado'}</p>
                  <p className="mt-1 text-xs text-fg-muted">
                    Visita de {formatVisitDate(visit.payload.visitDate)} · registrada em {formatDateTime(visit.createdAt)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_CLASS[visit.status]}`}
                >
                  {STATUS_LABEL[visit.status]}
                </span>
              </div>

              {visit.lastError && visit.status !== 'sent' && (
                <p className="mt-2 text-xs text-fg-muted">Último erro: {visit.lastError}</p>
              )}

              {canResend && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {visit.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => void handleDiscard(visit)}
                      className="inline-flex items-center gap-2 border border-danger px-3 py-2 text-xs transition rounded-full bg-transparent text-danger hover:bg-danger-soft font-extrabold uppercase tracking-wide"
                    >
                      <Trash2 size={14} />
                      Descartar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === visit.localId}
                    onClick={() => void handleResend(visit)}
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-2 text-xs font-extrabold text-on-primary transition hover:bg-primary-hover disabled:opacity-60 uppercase tracking-wide"
                  >
                    <RefreshCw size={14} className={busyId === visit.localId ? 'animate-spin' : undefined} />
                    {busyId === visit.localId ? 'Enviando…' : 'Reenviar'}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
