// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getOfflineVisitData } = vi.hoisted(() => ({ getOfflineVisitData: vi.fn() }));

vi.mock('@/lib/actions', () => ({ getOfflineVisitData }));

import {
  OFFLINE_DATA_CHANGED_EVENT,
  OFFLINE_PAGES,
  cacheOfflinePages,
  getOfflineStorage,
  refreshOfflineData,
  searchStoresOnDevice,
  submitNewVisit,
  syncOfflineVisits,
} from '@/lib/offline/offline-client';
import { createPendingVisit } from '@/lib/offline/pending-visit-sync';
import type { AttendedStore } from '@/types/promotor';

const PAYLOAD = { establishment: 500, visitDate: '2026-12-09', products: [], observation: 'Teste' };

const STORE: AttendedStore = {
  id: 900,
  promotorId: 42,
  promotorName: 'Ana',
  promotorEmail: 'ana@teste.local',
  clientId: 500,
  clientName: 'Mercado Teste',
  fantasyName: 'Mercado Centro',
  city: 'Goiânia',
  state: 'GO',
  nickname: 'Centro',
  notes: null,
  document: '',
  address: '',
  addressNumber: null,
  neighborhood: '',
  daysBetweenVisits: 7,
  lastVisitDate: null,
  createdAt: null,
  updatedAt: null,
};

// O armazenamento do aparelho é um só no módulo: cada teste usa um dono diferente.
let ownerSeq = 0;
function newOwner() {
  ownerSeq += 1;
  return `promotor${ownerSeq}@teste.local`;
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

function stubApi(status: number, body: unknown) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status })
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  setOnline(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('refreshOfflineData', () => {
  it('guarda as lojas e o nome no aparelho e avisa a tela', async () => {
    const owner = newOwner();
    const changed = vi.fn();
    window.addEventListener(OFFLINE_DATA_CHANGED_EVENT, changed);
    getOfflineVisitData.mockResolvedValue({ success: true, stores: [STORE], userFullName: 'Ana' });

    await refreshOfflineData(owner);

    expect(await getOfflineStorage().loadSnapshot(owner)).toMatchObject({ stores: [STORE], userFullName: 'Ana' });
    expect(changed).toHaveBeenCalled();
    window.removeEventListener(OFFLINE_DATA_CHANGED_EVENT, changed);
  });

  it('falha da Server Action não apaga o que já estava guardado', async () => {
    const owner = newOwner();
    await getOfflineStorage().saveSnapshot({ owner, syncedAt: 1, stores: [STORE], userFullName: null });
    getOfflineVisitData.mockResolvedValue({ success: false, error: 'falhou' });

    await expect(refreshOfflineData(owner)).resolves.toMatchObject({ success: false });
    expect((await getOfflineStorage().loadSnapshot(owner))?.stores).toEqual([STORE]);
  });
});

describe('searchStoresOnDevice', () => {
  it('null sem lojas guardadas; com lojas, filtra como a busca da Agenda', async () => {
    const owner = newOwner();
    expect(await searchStoresOnDevice(owner, { clientName: 'centro' })).toBeNull();

    await getOfflineStorage().saveSnapshot({ owner, syncedAt: 99, stores: [STORE], userFullName: null });

    expect(await searchStoresOnDevice(owner, { clientName: 'centro' })).toEqual({
      syncedAt: 99,
      clients: [expect.objectContaining({ id: 500, nickname: 'Centro' })],
    });
    expect((await searchStoresOnDevice(owner, { clientName: 'norte' }))?.clients).toEqual([]);
  });
});

describe('submitNewVisit (fila primeiro, depois envio)', () => {
  it('enviada: fica na lista como enviada, com o id do servidor e o id do aparelho no payload', async () => {
    const owner = newOwner();
    const fetchMock = stubApi(201, { success: true, visitId: 77 });

    await expect(submitNewVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD })).resolves.toEqual({
      outcome: 'sent',
      visitId: 77,
    });

    const [visit] = await getOfflineStorage().listPendingVisits(owner);
    expect(visit).toMatchObject({ status: 'sent', serverVisitId: 77 });
    const [, init] = fetchMock.mock.calls[0];
    const sentPayload = JSON.parse(String((init.body as FormData).get('payload')));
    expect(sentPayload).toMatchObject({ clientVisitId: visit.localId, isDraft: false });
  });

  it('sem sinal: guarda na fila e nem tenta enviar', async () => {
    const owner = newOwner();
    const fetchMock = stubApi(201, { success: true, visitId: 1 });
    setOnline(false);

    await expect(submitNewVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD })).resolves.toEqual({
      outcome: 'queued',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await getOfflineStorage().listPendingVisits(owner)).toEqual([expect.objectContaining({ status: 'pending' })]);
  });

  it('servidor fora do ar: fica aguardando na fila', async () => {
    const owner = newOwner();
    stubApi(503, { success: false, error: 'Indisponível' });

    await expect(submitNewVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD })).resolves.toEqual({
      outcome: 'queued',
    });
    expect(await getOfflineStorage().listPendingVisits(owner)).toEqual([
      expect.objectContaining({ status: 'pending', lastError: 'Indisponível' }),
    ]);
  });

  it('recusada pela API: sai da fila e devolve a mensagem para o formulário', async () => {
    const owner = newOwner();
    stubApi(400, { success: false, error: 'Establishment not found' });

    await expect(submitNewVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD })).resolves.toEqual({
      outcome: 'rejected',
      message: 'Establishment not found',
    });
    expect(await getOfflineStorage().listPendingVisits(owner)).toEqual([]);
  });

  it('sessão expirada: continua na fila para subir depois do login', async () => {
    const owner = newOwner();
    stubApi(401, { success: false, error: 'Sessão expirada', shouldRedirectToLogin: true });

    await expect(submitNewVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD })).resolves.toMatchObject({
      outcome: 'unauthorized',
    });
    expect(await getOfflineStorage().listPendingVisits(owner)).toEqual([expect.objectContaining({ status: 'pending' })]);
  });
});

describe('syncOfflineVisits', () => {
  it('envia a fila do usuário e avisa a tela', async () => {
    const owner = newOwner();
    await getOfflineStorage().putPendingVisit(createPendingVisit({ owner, establishmentLabel: 'Centro', payload: PAYLOAD }));
    stubApi(201, { success: true, visitId: 5 });
    const changed = vi.fn();
    window.addEventListener(OFFLINE_DATA_CHANGED_EVENT, changed);

    await expect(syncOfflineVisits(owner)).resolves.toMatchObject({ sent: 1, waiting: 0 });
    expect(changed).toHaveBeenCalled();
    window.removeEventListener(OFFLINE_DATA_CHANGED_EVENT, changed);
  });
});

describe('cacheOfflinePages', () => {
  it('pede ao service worker ativo para guardar as telas de visita', async () => {
    const postMessage = vi.fn();
    Object.defineProperty(window.navigator, 'serviceWorker', {
      configurable: true,
      value: { ready: Promise.resolve({ active: { postMessage } }) },
    });

    await cacheOfflinePages();

    expect(postMessage).toHaveBeenCalledWith({ type: 'CACHE_PAGES', urls: OFFLINE_PAGES });
    Reflect.deleteProperty(window.navigator, 'serviceWorker');
  });

  it('sem service worker não faz nada', async () => {
    await expect(cacheOfflinePages()).resolves.toBeUndefined();
  });
});
