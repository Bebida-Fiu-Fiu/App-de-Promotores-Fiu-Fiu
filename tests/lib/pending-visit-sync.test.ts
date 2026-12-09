import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';

import { createOfflineStorage, type PendingVisit } from '@/lib/offline/offline-storage';
import {
  KEEP_SENT_VISITS_MS,
  OFFLINE_DATA_STALE_AFTER_MS,
  STALE_SENDING_AFTER_MS,
  applySendResult,
  createPendingVisit,
  isOfflineDataStale,
  sendPendingVisit,
  syncPendingVisits,
  type SendPendingVisit,
  type SendResult,
} from '@/lib/offline/pending-visit-sync';

const OWNER = 'ana@teste.local';
const PAYLOAD = { establishment: 500, visitDate: '2026-12-09', products: [], observation: null };

function setup() {
  return createOfflineStorage({ indexedDB: new IDBFactory() });
}

function visit(label: string, createdAt: number, overrides: Partial<PendingVisit> = {}) {
  return { ...createPendingVisit({ owner: OWNER, establishmentLabel: label, payload: PAYLOAD, now: createdAt }), ...overrides };
}

describe('createPendingVisit', () => {
  it('cria aguardando envio, com id único do aparelho', () => {
    const first = createPendingVisit({ owner: 'Ana@Teste.local', establishmentLabel: 'Centro', payload: PAYLOAD, now: 5 });
    const second = createPendingVisit({ owner: OWNER, establishmentLabel: 'Centro', payload: PAYLOAD, now: 5 });

    expect(first).toMatchObject({ owner: OWNER, status: 'pending', attempts: 0, createdAt: 5, serverVisitId: null });
    expect(first.localId).not.toBe(second.localId);
    expect(first.localId.length).toBeGreaterThanOrEqual(8);
  });
});

describe('applySendResult', () => {
  const base = visit('Centro', 1, { status: 'sending' });

  it.each<[SendResult, Partial<PendingVisit>]>([
    [{ kind: 'sent', visitId: 9 }, { status: 'sent', serverVisitId: 9, lastError: null }],
    [{ kind: 'rejected', message: 'Dados inválidos' }, { status: 'error', lastError: 'Dados inválidos' }],
    [{ kind: 'retry', message: 'Sem conexão.' }, { status: 'pending', lastError: 'Sem conexão.' }],
    [{ kind: 'unauthorized', message: 'Sessão expirada' }, { status: 'pending', lastError: 'Sessão expirada' }],
  ])('%o', (result, expected) => {
    expect(applySendResult(base, result, 100)).toMatchObject({ ...expected, updatedAt: 100 });
  });
});

describe('sendPendingVisit', () => {
  it('conta a tentativa e grava o resultado; erro inesperado vira nova tentativa', async () => {
    const storage = setup();
    const pending = visit('Centro', 1);
    await storage.putPendingVisit(pending);

    const { visit: updated } = await sendPendingVisit(storage, pending, async () => {
      throw new Error('Failed to fetch');
    });

    expect(updated).toMatchObject({ status: 'pending', attempts: 1, lastError: 'Failed to fetch' });
    expect(await storage.getPendingVisit(pending.localId)).toMatchObject({ status: 'pending', attempts: 1 });
  });
});

describe('syncPendingVisits', () => {
  it('envia em ordem de criação, com o id do aparelho, e marca como enviadas', async () => {
    const storage = setup();
    const visits = [visit('C', 3), visit('A', 1), visit('B', 2)];
    await Promise.all(visits.map((item) => storage.putPendingVisit(item)));
    const sentLabels: string[] = [];

    const summary = await syncPendingVisits({
      storage,
      owner: OWNER,
      send: async (item) => {
        sentLabels.push(item.establishmentLabel);
        return { kind: 'sent', visitId: sentLabels.length };
      },
    });

    expect(sentLabels).toEqual(['A', 'B', 'C']);
    expect(summary).toEqual({ sent: 3, rejected: 0, waiting: 0, stoppedBecause: 'done' });
    expect((await storage.listPendingVisits(OWNER)).every((item) => item.status === 'sent')).toBe(true);
  });

  it('para na primeira falta de conexão e mantém o resto aguardando', async () => {
    const storage = setup();
    await Promise.all([visit('A', 1), visit('B', 2)].map((item) => storage.putPendingVisit(item)));
    const send = vi.fn(async (): Promise<SendResult> => ({ kind: 'retry', message: 'Sem conexão.' }));

    const summary = await syncPendingVisits({ storage, owner: OWNER, send });

    expect(send).toHaveBeenCalledTimes(1);
    expect(summary).toEqual({ sent: 0, rejected: 0, waiting: 2, stoppedBecause: 'offline' });
  });

  it('recusada pela API sai da fila automática (status erro) e as próximas seguem', async () => {
    const storage = setup();
    await Promise.all([visit('A', 1), visit('B', 2)].map((item) => storage.putPendingVisit(item)));

    const summary = await syncPendingVisits({
      storage,
      owner: OWNER,
      send: async (item) =>
        item.establishmentLabel === 'A' ? { kind: 'rejected', message: 'Loja inválida' } : { kind: 'sent', visitId: 1 },
    });

    expect(summary).toMatchObject({ sent: 1, rejected: 1, waiting: 0 });
    const again = vi.fn();
    await syncPendingVisits({ storage, owner: OWNER, send: again });
    expect(again).not.toHaveBeenCalled();
  });

  it('não reenvia visita "enviando" recente, mas retoma a que ficou presa (app fechou no meio)', async () => {
    const storage = setup();
    const now = 1_000_000;
    await storage.putPendingVisit(visit('recente', 1, { status: 'sending', updatedAt: now - 1000 }));
    await storage.putPendingVisit(visit('presa', 2, { status: 'sending', updatedAt: now - STALE_SENDING_AFTER_MS - 1 }));
    const send = vi.fn<SendPendingVisit>(async () => ({ kind: 'sent', visitId: 1 }));

    await syncPendingVisits({ storage, owner: OWNER, send, now: () => now });

    expect(send.mock.calls.map(([item]) => item.establishmentLabel)).toEqual(['presa']);
  });

  it('duas sincronizações ao mesmo tempo não enviam a mesma visita duas vezes', async () => {
    const storage = setup();
    await storage.putPendingVisit(visit('A', 1));
    const send = vi.fn(async (): Promise<SendResult> => ({ kind: 'sent', visitId: 1 }));

    await Promise.all([
      syncPendingVisits({ storage, owner: OWNER, send }),
      syncPendingVisits({ storage, owner: OWNER, send }),
    ]);

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('tira da lista as visitas enviadas há mais de uma semana', async () => {
    const storage = setup();
    const now = 10 * KEEP_SENT_VISITS_MS;
    await storage.putPendingVisit(visit('antiga', 1, { status: 'sent', updatedAt: now - KEEP_SENT_VISITS_MS - 1 }));
    await storage.putPendingVisit(visit('recente', 2, { status: 'sent', updatedAt: now - 1000 }));

    await syncPendingVisits({ storage, owner: OWNER, send: vi.fn(), now: () => now });

    expect((await storage.listPendingVisits(OWNER)).map((item) => item.establishmentLabel)).toEqual(['recente']);
  });
});

describe('isOfflineDataStale', () => {
  it('avisa sem dados ou com dados de mais de 7 dias', () => {
    const now = 100 * OFFLINE_DATA_STALE_AFTER_MS;

    expect(isOfflineDataStale(null, now)).toBe(true);
    expect(isOfflineDataStale(now - OFFLINE_DATA_STALE_AFTER_MS - 1, now)).toBe(true);
    expect(isOfflineDataStale(now - OFFLINE_DATA_STALE_AFTER_MS + 1000, now)).toBe(false);
  });
});
