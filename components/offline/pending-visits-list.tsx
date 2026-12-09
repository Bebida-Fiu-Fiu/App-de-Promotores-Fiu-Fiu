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
  pending: 'border-amber-300/40 bg-amber-500/15 text-amber-100',
  sending: 'border-sky-300/40 bg-sky-500/15 text-sky-100',
  sent: 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100',
  error: 'border-red-300/40 bg-red-500/15 text-red-100',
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
    return <p className="mt-6 text-sm text-white/60">Carregando…</p>;
  }

  if (visits.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center text-sm text-white/65">
        Nenhuma visita feita sem sinal neste aparelho.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-3">
      {message && (
        <p role="alert" className="rounded-2xl border border-amber-300/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-50">
          {message}
        </p>
      )}

      <ul className="space-y-3" aria-label="Visitas feitas neste aparelho">
        {visits.map((visit) => {
          const canResend = visit.status === 'pending' || visit.status === 'error';

          return (
            <li key={visit.localId} className="rounded-2xl border border-white/10 bg-white/6 p-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{visit.establishmentLabel || 'Estabelecimento não informado'}</p>
                  <p className="mt-1 text-xs text-white/65">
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
                <p className="mt-2 text-xs text-white/70">Último erro: {visit.lastError}</p>
              )}

              {canResend && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {visit.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => void handleDiscard(visit)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#ff8c8c]/30 bg-[#5c1f1f]/35 px-3 py-2 text-xs font-semibold text-[#ffd6d6] transition hover:bg-[#6f2626]/45"
                    >
                      <Trash2 size={14} />
                      Descartar
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === visit.localId}
                    onClick={() => void handleResend(visit)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#009c6c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#00b57d] disabled:opacity-60"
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
