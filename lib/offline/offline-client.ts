/**
 * Ponte do navegador com os dados offline (FIUFIU-70): baixa as lojas, deixa as
 * telas de visita no cache do service worker e envia a fila de visitas.
 * Só para componentes do cliente.
 */
import { getOfflineVisitData } from '@/lib/actions';
import {
  filterAttendedStoresForVisit,
  type AttendedStoreSearchFilters,
  type VisitClientOption,
} from '@/lib/attended-store-search';
import { createOfflineStorage, type OfflineStorage, type PendingVisitPayload } from '@/lib/offline/offline-storage';
import {
  createPendingVisit,
  sendPendingVisit,
  syncPendingVisits,
  type SyncSummary,
} from '@/lib/offline/pending-visit-sync';
import { sendQueuedVisit, submitVisit } from '@/lib/offline/visit-sender';

/** Disparado no `window` sempre que a fila ou os dados guardados mudam. */
export const OFFLINE_DATA_CHANGED_EVENT = 'fiu-fiu:offline-data-changed';

/** Telas que precisam abrir sem sinal: guardadas no cache do service worker. */
export const OFFLINE_PAGES = ['/promotor', '/visitas/nova', '/visitas/pendentes'];

let storage: OfflineStorage | null = null;

export function getOfflineStorage() {
  storage ??= createOfflineStorage();
  return storage;
}

export function notifyOfflineDataChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OFFLINE_DATA_CHANGED_EVENT));
  }
}

export function isBrowserOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Baixa as lojas da agenda e o nome do promotor e guarda no aparelho. */
export async function refreshOfflineData(owner: string) {
  const result = await getOfflineVisitData();

  if (!result.success || !result.stores) {
    return result;
  }

  await getOfflineStorage().saveSnapshot({
    owner,
    syncedAt: Date.now(),
    stores: result.stores,
    userFullName: result.userFullName ?? null,
  });
  notifyOfflineDataChanged();

  return result;
}

/** Pede ao service worker para guardar as telas usadas sem sinal (e os arquivos delas). */
export async function cacheOfflinePages(urls: string[] = OFFLINE_PAGES) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // No primeiro acesso o service worker ainda está instalando: espera ficar ativo.
  // Sem service worker (modo dev), `ready` nunca resolve; desiste depois do prazo.
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), SERVICE_WORKER_READY_TIMEOUT_MS)),
  ]);

  registration?.active?.postMessage({ type: 'CACHE_PAGES', urls });
}

const SERVICE_WORKER_READY_TIMEOUT_MS = 15_000;

/** Busca nas lojas guardadas no aparelho; `null` se ainda não há nada guardado. */
export async function searchStoresOnDevice(
  owner: string,
  filters: Partial<AttendedStoreSearchFilters>
): Promise<{ clients: VisitClientOption[]; syncedAt: number } | null> {
  const snapshot = await getOfflineStorage().loadSnapshot(owner);

  if (!snapshot) {
    return null;
  }

  return { clients: filterAttendedStoresForVisit(snapshot.stores, filters), syncedAt: snapshot.syncedAt };
}

export type NewVisitSubmitOutcome =
  | { outcome: 'sent'; visitId: number | null }
  /** Sem sinal (ou servidor fora): ficou na fila do aparelho. */
  | { outcome: 'queued' }
  | { outcome: 'rejected'; message: string }
  | { outcome: 'unauthorized'; message: string };

/**
 * Envio de visita nova (final). Grava primeiro na fila do aparelho e só então
 * tenta enviar: se o sinal cair no meio, a visita não se perde. O id da fila vai
 * como `clientVisitId`, então um reenvio nunca duplica a visita na API.
 */
export async function submitNewVisit(params: {
  owner: string;
  establishmentLabel: string;
  payload: PendingVisitPayload;
}): Promise<NewVisitSubmitOutcome> {
  const storage = getOfflineStorage();

  if (!storage.isAvailable) {
    const result = await submitVisit({ ...params.payload, isDraft: false });

    if (result.kind === 'sent') return { outcome: 'sent', visitId: result.visitId };
    if (result.kind === 'unauthorized') return { outcome: 'unauthorized', message: result.message };
    return { outcome: 'rejected', message: result.kind === 'retry' ? 'Sem conexão. Tente novamente.' : result.message };
  }

  const visit = createPendingVisit(params);
  await storage.putPendingVisit(visit);

  try {
    if (isBrowserOffline()) {
      return { outcome: 'queued' };
    }

    const { result } = await sendPendingVisit(storage, visit, sendQueuedVisit);

    switch (result.kind) {
      case 'sent':
        return { outcome: 'sent', visitId: result.visitId };
      case 'retry':
        return { outcome: 'queued' };
      case 'unauthorized':
        // Fica na fila: sobe sozinha depois que o promotor entrar de novo.
        return { outcome: 'unauthorized', message: result.message };
      case 'rejected':
        // Dados recusados: o promotor corrige no próprio formulário, que continua preenchido.
        await storage.deletePendingVisit(visit.localId);
        return { outcome: 'rejected', message: result.message };
    }
  } finally {
    notifyOfflineDataChanged();
  }
}

/** Envia as visitas aguardando envio deste usuário. */
export async function syncOfflineVisits(owner: string): Promise<SyncSummary> {
  const summary = await syncPendingVisits({ storage: getOfflineStorage(), owner, send: sendQueuedVisit });
  notifyOfflineDataChanged();
  return summary;
}
