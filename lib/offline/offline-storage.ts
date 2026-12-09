/**
 * Dados do app guardados no aparelho para cadastrar visitas sem sinal (FIUFIU-70).
 *
 * Banco IndexedDB `fiu-fiu-offline`, separado da cópia do formulário
 * (`lib/visit-form-storage.ts`), com dois object stores:
 * - `snapshots`: um registro por usuário (e-mail) com as lojas da agenda, o nome
 *   do promotor e o momento da última sincronização.
 * - `pendingVisits`: a fila de visitas feitas no aparelho, com o status de envio.
 *   O `localId` de cada visita vai para a API como `clientVisitId`, o que impede
 *   duplicar a visita num reenvio.
 */
import type { AttendedStore, OpaqueId, PromotorVisitProduct } from '@/types/promotor';

const DEFAULT_DB_NAME = 'fiu-fiu-offline';
const DB_VERSION = 1;
const SNAPSHOTS_STORE = 'snapshots';
const PENDING_VISITS_STORE = 'pendingVisits';
const PENDING_BY_OWNER_INDEX = 'owner';

export type OfflineSnapshot = {
  owner: string;
  /** Momento da última sincronização com a API (ms desde epoch). */
  syncedAt: number;
  stores: AttendedStore[];
  userFullName: string | null;
};

/** `pending`: aguardando envio; `sending`: enviando; `sent`: enviada; `error`: a API recusou. */
export type PendingVisitStatus = 'pending' | 'sending' | 'sent' | 'error';

export type PendingVisitPayload = {
  establishment: OpaqueId | null;
  /** AAAA-MM-DD */
  visitDate: string | null;
  products: PromotorVisitProduct[];
  observation: string | null;
};

export type PendingVisit = {
  /** Id gerado no aparelho; enviado como `clientVisitId`. */
  localId: string;
  owner: string;
  createdAt: number;
  updatedAt: number;
  status: PendingVisitStatus;
  attempts: number;
  lastError: string | null;
  serverVisitId: number | null;
  /** Nome da loja para mostrar na tela de visitas pendentes. */
  establishmentLabel: string;
  payload: PendingVisitPayload;
};

export type OfflineStorage = {
  readonly isAvailable: boolean;
  saveSnapshot(snapshot: OfflineSnapshot): Promise<void>;
  loadSnapshot(owner: string): Promise<OfflineSnapshot | null>;
  putPendingVisit(visit: PendingVisit): Promise<void>;
  getPendingVisit(localId: string): Promise<PendingVisit | null>;
  /** Visitas do usuário, mais recentes primeiro. */
  listPendingVisits(owner: string): Promise<PendingVisit[]>;
  deletePendingVisit(localId: string): Promise<void>;
};

export type OfflineStorageOptions = {
  indexedDB?: IDBFactory | null;
  dbName?: string;
};

/** Mesma regra da cópia do formulário: e-mail sem diferença de maiúsculas. */
export function normalizeOfflineOwner(owner: string | null | undefined) {
  return owner?.trim().toLowerCase() || 'anonimo';
}

function requestToPromise<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error('Transação do IndexedDB abortada.'));
  });
}

const unavailableStorage: OfflineStorage = {
  isAvailable: false,
  saveSnapshot: async () => undefined,
  loadSnapshot: async () => null,
  putPendingVisit: async () => {
    throw new Error('Este aparelho não permite guardar visitas offline.');
  },
  getPendingVisit: async () => null,
  listPendingVisits: async () => [],
  deletePendingVisit: async () => undefined,
};

export function createOfflineStorage(options: OfflineStorageOptions = {}): OfflineStorage {
  const factory =
    options.indexedDB !== undefined ? options.indexedDB : typeof indexedDB === 'undefined' ? null : indexedDB;

  if (!factory) {
    return unavailableStorage;
  }

  const dbName = options.dbName ?? DEFAULT_DB_NAME;
  let dbPromise: Promise<IDBDatabase> | null = null;

  const openDatabase = () => {
    if (!dbPromise) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = factory.open(dbName, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;

          if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
            db.createObjectStore(SNAPSHOTS_STORE, { keyPath: 'owner' });
          }

          if (!db.objectStoreNames.contains(PENDING_VISITS_STORE)) {
            const pending = db.createObjectStore(PENDING_VISITS_STORE, { keyPath: 'localId' });
            pending.createIndex(PENDING_BY_OWNER_INDEX, 'owner', { unique: false });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
        request.onerror = () => {
          dbPromise = null;
          reject(request.error);
        };
        request.onblocked = () => {
          dbPromise = null;
          reject(new Error('IndexedDB bloqueado por outra aba.'));
        };
      });
    }

    return dbPromise;
  };

  const write = async (storeName: string, operation: (store: IDBObjectStore) => void) => {
    const db = await openDatabase();
    const transaction = db.transaction(storeName, 'readwrite');
    const done = transactionDone(transaction);
    operation(transaction.objectStore(storeName));
    await done;
  };

  const read = async <T>(storeName: string, operation: (store: IDBObjectStore) => IDBRequest<T>) => {
    const db = await openDatabase();
    const transaction = db.transaction(storeName, 'readonly');
    const done = transactionDone(transaction);
    const result = await requestToPromise(operation(transaction.objectStore(storeName)));
    await done;
    return result;
  };

  return {
    isAvailable: true,
    saveSnapshot: (snapshot) =>
      write(SNAPSHOTS_STORE, (store) => {
        store.put({ ...snapshot, owner: normalizeOfflineOwner(snapshot.owner) });
      }),
    loadSnapshot: async (owner) =>
      ((await read(SNAPSHOTS_STORE, (store) => store.get(normalizeOfflineOwner(owner)))) as OfflineSnapshot | undefined) ??
      null,
    putPendingVisit: (visit) =>
      write(PENDING_VISITS_STORE, (store) => {
        store.put({ ...visit, owner: normalizeOfflineOwner(visit.owner) });
      }),
    getPendingVisit: async (localId) =>
      ((await read(PENDING_VISITS_STORE, (store) => store.get(localId))) as PendingVisit | undefined) ?? null,
    listPendingVisits: async (owner) => {
      const visits = (await read(PENDING_VISITS_STORE, (store) =>
        store.index(PENDING_BY_OWNER_INDEX).getAll(IDBKeyRange.only(normalizeOfflineOwner(owner)))
      )) as PendingVisit[];

      return visits.sort((a, b) => b.createdAt - a.createdAt);
    },
    deletePendingVisit: (localId) =>
      write(PENDING_VISITS_STORE, (store) => {
        store.delete(localId);
      }),
  };
}
