/**
 * Fila de visitas feitas no aparelho (FIUFIU-70): cria, envia e reenvia.
 *
 * Não sabe nada de rede: quem chama passa `send`, que devolve um `SendResult`.
 * Assim a regra de status é testável sem navegador e o envio real fica em
 * `lib/offline/visit-sender.ts`.
 */
import {
  normalizeOfflineOwner,
  type OfflineStorage,
  type PendingVisit,
  type PendingVisitPayload,
} from '@/lib/offline/offline-storage';

export type SendResult =
  /** A API gravou (ou já tinha gravado: reenvio com o mesmo id). */
  | { kind: 'sent'; visitId: number | null }
  /** Sem conexão ou falha temporária: continua na fila e tenta de novo depois. */
  | { kind: 'retry'; message: string }
  /** A API recusou os dados: precisa de ação do promotor. */
  | { kind: 'rejected'; message: string }
  /** Sessão expirada: continua na fila até o promotor entrar de novo. */
  | { kind: 'unauthorized'; message: string };

export type SendPendingVisit = (visit: PendingVisit) => Promise<SendResult>;

export type SyncSummary = {
  sent: number;
  rejected: number;
  /** Visitas que continuam aguardando envio. */
  waiting: number;
  stoppedBecause: 'done' | 'offline' | 'unauthorized';
};

/** Dados guardados há mais que isso pedem sincronização (aviso na tela). */
export const OFFLINE_DATA_STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
/** "Enviando" parado há mais que isso: o app fechou no meio do envio; tenta de novo. */
export const STALE_SENDING_AFTER_MS = 60 * 1000;
/** Visitas já enviadas ficam na lista por esse tempo, para o promotor conferir. */
export const KEEP_SENT_VISITS_MS = 7 * 24 * 60 * 60 * 1000;

export function isOfflineDataStale(syncedAt: number | null | undefined, now = Date.now()) {
  return typeof syncedAt !== 'number' || now - syncedAt > OFFLINE_DATA_STALE_AFTER_MS;
}

export function createLocalVisitId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  // Navegadores antigos sem randomUUID: ainda único o bastante por aparelho.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function createPendingVisit(params: {
  owner: string;
  establishmentLabel: string;
  payload: PendingVisitPayload;
  localId?: string;
  now?: number;
}): PendingVisit {
  const now = params.now ?? Date.now();

  return {
    localId: params.localId ?? createLocalVisitId(),
    owner: normalizeOfflineOwner(params.owner),
    createdAt: now,
    updatedAt: now,
    status: 'pending',
    attempts: 0,
    lastError: null,
    serverVisitId: null,
    establishmentLabel: params.establishmentLabel,
    payload: params.payload,
  };
}

/** Status depois do resultado de um envio. */
export function applySendResult(visit: PendingVisit, result: SendResult, now = Date.now()): PendingVisit {
  switch (result.kind) {
    case 'sent':
      return { ...visit, status: 'sent', lastError: null, serverVisitId: result.visitId, updatedAt: now };
    case 'rejected':
      return { ...visit, status: 'error', lastError: result.message, updatedAt: now };
    case 'retry':
    case 'unauthorized':
      return { ...visit, status: 'pending', lastError: result.message, updatedAt: now };
  }
}

/** Visitas que a sincronização automática deve tentar enviar. */
export function isWaitingToSend(visit: PendingVisit, now = Date.now()) {
  return (
    visit.status === 'pending' ||
    (visit.status === 'sending' && now - visit.updatedAt > STALE_SENDING_AFTER_MS)
  );
}

/** Envia uma visita da fila e grava o novo status. */
export async function sendPendingVisit(
  storage: OfflineStorage,
  visit: PendingVisit,
  send: SendPendingVisit,
  now: () => number = Date.now
) {
  const sending: PendingVisit = { ...visit, status: 'sending', attempts: visit.attempts + 1, updatedAt: now() };
  await storage.putPendingVisit(sending);

  let result: SendResult;

  try {
    result = await send(sending);
  } catch (error) {
    result = { kind: 'retry', message: error instanceof Error ? error.message : 'Falha ao enviar.' };
  }

  const updated = applySendResult(sending, result, now());
  await storage.putPendingVisit(updated);

  return { visit: updated, result };
}

const runningSyncs = new Map<string, Promise<SyncSummary>>();

/**
 * Envia, em ordem de criação, as visitas aguardando envio do usuário. Para na
 * primeira falta de conexão (as próximas falhariam também) ou sessão expirada.
 * Chamadas simultâneas para o mesmo usuário reaproveitam a mesma execução.
 */
export function syncPendingVisits(params: {
  storage: OfflineStorage;
  owner: string;
  send: SendPendingVisit;
  now?: () => number;
}): Promise<SyncSummary> {
  const owner = normalizeOfflineOwner(params.owner);
  const running = runningSyncs.get(owner);

  if (running) {
    return running;
  }

  const run = (async (): Promise<SyncSummary> => {
    const now = params.now ?? Date.now;
    const visits = await params.storage.listPendingVisits(owner);
    const queue = visits.filter((visit) => isWaitingToSend(visit, now())).sort((a, b) => a.createdAt - b.createdAt);
    const summary: SyncSummary = { sent: 0, rejected: 0, waiting: queue.length, stoppedBecause: 'done' };

    for (const visit of queue) {
      const { result } = await sendPendingVisit(params.storage, visit, params.send, now);

      if (result.kind === 'sent') {
        summary.sent += 1;
        summary.waiting -= 1;
      } else if (result.kind === 'rejected') {
        summary.rejected += 1;
        summary.waiting -= 1;
      } else {
        summary.stoppedBecause = result.kind === 'unauthorized' ? 'unauthorized' : 'offline';
        break;
      }
    }

    await pruneSentVisits(params.storage, owner, now());

    return summary;
  })().finally(() => {
    runningSyncs.delete(owner);
  });

  runningSyncs.set(owner, run);
  return run;
}

/** Tira da lista as visitas enviadas há mais de uma semana. */
export async function pruneSentVisits(storage: OfflineStorage, owner: string, now = Date.now()) {
  const visits = await storage.listPendingVisits(owner);

  for (const visit of visits) {
    if (visit.status === 'sent' && now - visit.updatedAt > KEEP_SENT_VISITS_MS) {
      await storage.deletePendingVisit(visit.localId);
    }
  }
}
