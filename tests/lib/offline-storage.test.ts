import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';

import { createOfflineStorage, normalizeOfflineOwner } from '@/lib/offline/offline-storage';
import { createPendingVisit } from '@/lib/offline/pending-visit-sync';

const PAYLOAD = { establishment: 500, visitDate: '2026-12-09', products: [], observation: null };

function setup() {
  return createOfflineStorage({ indexedDB: new IDBFactory() });
}

describe('createOfflineStorage', () => {
  it('guarda e lê as lojas por usuário, sem diferenciar maiúsculas no e-mail', async () => {
    const storage = setup();

    await storage.saveSnapshot({ owner: 'Ana@Teste.local', syncedAt: 10, stores: [], userFullName: 'Ana' });

    expect(await storage.loadSnapshot('ana@teste.local')).toEqual({
      owner: 'ana@teste.local',
      syncedAt: 10,
      stores: [],
      userFullName: 'Ana',
    });
    expect(await storage.loadSnapshot('outro@teste.local')).toBeNull();
  });

  it('lista as visitas do usuário, mais recentes primeiro, e separa usuários', async () => {
    const storage = setup();
    const older = createPendingVisit({ owner: 'ana@teste.local', establishmentLabel: 'Centro', payload: PAYLOAD, now: 1 });
    const newer = createPendingVisit({ owner: 'ana@teste.local', establishmentLabel: 'Norte', payload: PAYLOAD, now: 2 });
    const other = createPendingVisit({ owner: 'carlos@teste.local', establishmentLabel: 'Sul', payload: PAYLOAD, now: 3 });

    await Promise.all([older, newer, other].map((visit) => storage.putPendingVisit(visit)));

    expect((await storage.listPendingVisits('ANA@teste.local')).map((visit) => visit.establishmentLabel)).toEqual([
      'Norte',
      'Centro',
    ]);
  });

  it('atualiza e apaga uma visita pelo id do aparelho', async () => {
    const storage = setup();
    const visit = createPendingVisit({ owner: 'ana@teste.local', establishmentLabel: 'Centro', payload: PAYLOAD });

    await storage.putPendingVisit(visit);
    await storage.putPendingVisit({ ...visit, status: 'sent', serverVisitId: 77 });
    expect(await storage.getPendingVisit(visit.localId)).toMatchObject({ status: 'sent', serverVisitId: 77 });

    await storage.deletePendingVisit(visit.localId);
    expect(await storage.getPendingVisit(visit.localId)).toBeNull();
  });

  it('sem IndexedDB não lê nada e recusa guardar visita', async () => {
    const storage = createOfflineStorage({ indexedDB: null });

    expect(storage.isAvailable).toBe(false);
    expect(await storage.listPendingVisits('ana@teste.local')).toEqual([]);
    await expect(
      storage.putPendingVisit(createPendingVisit({ owner: 'ana', establishmentLabel: '', payload: PAYLOAD }))
    ).rejects.toThrow();
  });

  it('normaliza o dono', () => {
    expect(normalizeOfflineOwner('  Ana@Teste.Local ')).toBe('ana@teste.local');
    expect(normalizeOfflineOwner(null)).toBe('anonimo');
  });
});
