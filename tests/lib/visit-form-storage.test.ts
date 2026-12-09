import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createDebouncedTask,
  createVisitFormStorage,
  getVisitFormStorageKey,
  type VisitFormSnapshot,
} from '@/lib/visit-form-storage';

type Values = {
  establishmentId: string | null;
  visitDate: string;
  observation: string;
  products: Array<{ name: string; quantity: number; unit: string; expirationDate: string }>;
};

type Client = { id: string; client_name: string };

const KEY = getVisitFormStorageKey('ana@teste.local');
const DB_NAME = 'fiu-fiu-visit-form';

function makeSnapshot(overrides: Partial<VisitFormSnapshot<Values, Client>> = {}): VisitFormSnapshot<Values, Client> {
  return {
    values: {
      establishmentId: '42',
      visitDate: '17/11/2026',
      observation: 'Gondola reorganizada',
      products: [{ name: 'ICE Cajalemon', quantity: 3, unit: 'pack', expirationDate: '10/05/2027' }],
    },
    selectedClient: { id: '42', client_name: 'Mercado Teste' },
    ...overrides,
  };
}

function setup(now = () => 1_763_380_800_000) {
  const factory = new IDBFactory();
  const storage = createVisitFormStorage({ indexedDB: factory, now });

  return { factory, storage };
}

function openRaw(factory: IDBFactory, version?: number, onUpgrade?: (db: IDBDatabase) => void) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = version === undefined ? factory.open(DB_NAME) : factory.open(DB_NAME, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Cria o banco como a versão 1 (FIUFIU-34) deixava: formulário + fotos no store `images`. */
async function seedVersion1Database(factory: IDBFactory) {
  const db = await openRaw(factory, 1, (upgradeDb) => {
    upgradeDb.createObjectStore('forms', { keyPath: 'key' });
    const images = upgradeDb.createObjectStore('images', { keyPath: 'storageId' });
    images.createIndex('formKey', 'formKey', { unique: false });
  });

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(['forms', 'images'], 'readwrite');
    transaction.objectStore('forms').put({
      key: KEY,
      version: 1,
      savedAt: 1_700_000_000_000,
      values: makeSnapshot().values,
      selectedClient: makeSnapshot().selectedClient,
      beforeImages: [{ id: 'a', existingValue: null, hasFile: true }],
      afterImages: [],
    });
    transaction.objectStore('images').put({
      storageId: `${KEY}::a`,
      formKey: KEY,
      imageId: 'a',
      data: new ArrayBuffer(8),
      name: 'a.jpg',
      type: 'image/jpeg',
      lastModified: 1,
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

describe('getVisitFormStorageKey', () => {
  it('separa visita nova e edição, por usuário', () => {
    expect(getVisitFormStorageKey('Ana@Teste.local')).toBe('ana@teste.local::visit:new');
    expect(getVisitFormStorageKey('ana@teste.local', 7)).toBe('ana@teste.local::visit:7');
    expect(getVisitFormStorageKey(null, 7)).toBe('anonimo::visit:7');
    expect(getVisitFormStorageKey('ana@teste.local', Number.NaN)).toBe('ana@teste.local::visit:new');
  });
});

describe('createVisitFormStorage', () => {
  it('devolve null quando não há nada salvo', async () => {
    const { storage } = setup();

    await expect(storage.load(KEY)).resolves.toBeNull();
  });

  it('salva e recupera campos, cliente e data do salvamento', async () => {
    const { storage } = setup();
    const snapshot = makeSnapshot();

    await storage.save(KEY, snapshot);
    const loaded = await storage.load<Values, Client>(KEY);

    expect(loaded).toEqual({ ...snapshot, savedAt: 1_763_380_800_000 });
  });

  it('um salvamento novo substitui o anterior', async () => {
    const { storage } = setup();

    await storage.save(KEY, makeSnapshot());
    await storage.save(KEY, makeSnapshot({ values: { ...makeSnapshot().values, observation: 'nova' } }));

    expect((await storage.load<Values, Client>(KEY))?.values.observation).toBe('nova');
  });

  it('mantém formulários de chaves diferentes separados', async () => {
    const { storage } = setup();
    const otherKey = getVisitFormStorageKey('ana@teste.local', 7);

    await storage.save(KEY, makeSnapshot());
    await storage.save(otherKey, makeSnapshot({ values: { ...makeSnapshot().values, observation: 'edicao' } }));
    await storage.clear(KEY);

    expect(await storage.load(KEY)).toBeNull();
    expect((await storage.load<Values, Client>(otherKey))?.values.observation).toBe('edicao');
  });

  it('um clear pedido depois de um save sempre vence, mesmo sem esperar o save', async () => {
    const { storage } = setup();

    const pendingSave = storage.save(KEY, makeSnapshot());
    const pendingClear = storage.clear(KEY);
    await Promise.all([pendingSave, pendingClear]);

    expect(await storage.load(KEY)).toBeNull();
  });

  it('não guarda foto nenhuma no aparelho (FIUFIU-69)', async () => {
    const { factory, storage } = setup();

    await storage.save(KEY, makeSnapshot());

    const db = await openRaw(factory);
    expect(Array.from(db.objectStoreNames)).toEqual(['forms']);
    db.close();
  });

  it('atualiza o banco da versão com fotos: apaga as fotos e mantém os campos recuperáveis', async () => {
    const factory = new IDBFactory();
    await seedVersion1Database(factory);
    const storage = createVisitFormStorage({ indexedDB: factory });

    const loaded = await storage.load<Values, Client>(KEY);

    expect(loaded).toEqual({
      savedAt: 1_700_000_000_000,
      values: makeSnapshot().values,
      selectedClient: makeSnapshot().selectedClient,
    });

    const db = await openRaw(factory);
    expect(db.version).toBe(2);
    expect(Array.from(db.objectStoreNames)).toEqual(['forms']);
    db.close();
  });

  it('sem IndexedDB, não salva nem quebra', async () => {
    const storage = createVisitFormStorage({ indexedDB: null });

    expect(storage.isAvailable).toBe(false);
    await expect(storage.save(KEY, makeSnapshot())).resolves.toBeUndefined();
    await expect(storage.load(KEY)).resolves.toBeNull();
    await expect(storage.clear(KEY)).resolves.toBeUndefined();
  });

  it('ignora cópia salva em formato antigo', async () => {
    const { factory, storage } = setup();

    await storage.save(KEY, makeSnapshot());

    const db = await openRaw(factory);
    await new Promise<void>((resolve) => {
      const transaction = db.transaction('forms', 'readwrite');
      const store = transaction.objectStore('forms');
      const request = store.get(KEY);
      request.onsuccess = () => store.put({ ...request.result, version: 0 });
      transaction.oncomplete = () => resolve();
    });
    db.close();

    await expect(storage.load(KEY)).resolves.toBeNull();
  });
});

describe('createDebouncedTask', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('junta chamadas seguidas em uma execução só, depois do intervalo', async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const debounced = createDebouncedTask(task, 800);

    debounced.schedule();
    await vi.advanceTimersByTimeAsync(500);
    debounced.schedule();
    await vi.advanceTimersByTimeAsync(500);

    expect(task).not.toHaveBeenCalled();
    expect(debounced.isPending).toBe(true);

    await vi.advanceTimersByTimeAsync(300);

    expect(task).toHaveBeenCalledTimes(1);
    expect(debounced.isPending).toBe(false);
  });

  it('flush executa na hora a tarefa pendente, e não faz nada sem pendência', async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const debounced = createDebouncedTask(task, 800);

    await debounced.flush();
    expect(task).not.toHaveBeenCalled();

    debounced.schedule();
    await debounced.flush();
    expect(task).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('cancel descarta a execução pendente', async () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const debounced = createDebouncedTask(task, 800);

    debounced.schedule();
    debounced.cancel();
    await vi.advanceTimersByTimeAsync(1000);

    expect(task).not.toHaveBeenCalled();
    expect(debounced.isPending).toBe(false);
  });
});
