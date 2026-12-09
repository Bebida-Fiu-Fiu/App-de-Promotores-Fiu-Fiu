/**
 * Cópia local (IndexedDB) do formulário de visita, para não perder o que o
 * promotor preencheu se a aba fechar ou o sinal cair.
 *
 * Um object store, `forms`: um registro por formulário (campos e cliente
 * selecionado). Desde a FIUFIU-69 o formulário não tem fotos, então nada de
 * imagem é guardado no aparelho. A versão 2 do banco apaga o store `images`
 * da versão 1, liberando as fotos que já estavam salvas nos aparelhos.
 */

const DEFAULT_DB_NAME = 'fiu-fiu-visit-form';
const DB_VERSION = 2;
const FORMS_STORE = 'forms';
/** Store da versão 1, com as fotos ainda não enviadas. Só existe para ser apagado. */
const LEGACY_IMAGES_STORE = 'images';

/** Muda quando o formato salvo deixa de ser compatível; cópias antigas são ignoradas. */
export const VISIT_FORM_SNAPSHOT_VERSION = 1;

export type VisitFormSnapshot<TValues, TClient> = {
  values: TValues;
  selectedClient: TClient | null;
};

export type StoredVisitFormSnapshot<TValues, TClient> = VisitFormSnapshot<TValues, TClient> & {
  /** Momento do último salvamento local (ms desde epoch). */
  savedAt: number;
};

type FormRecord = {
  key: string;
  version: number;
  savedAt: number;
  values: unknown;
  selectedClient: unknown;
};

export type VisitFormStorage = {
  /** `false` quando o navegador não oferece IndexedDB (SSR, modo privado restrito...). */
  readonly isAvailable: boolean;
  save<TValues, TClient>(key: string, snapshot: VisitFormSnapshot<TValues, TClient>): Promise<void>;
  load<TValues, TClient>(key: string): Promise<StoredVisitFormSnapshot<TValues, TClient> | null>;
  clear(key: string): Promise<void>;
};

export type VisitFormStorageOptions = {
  indexedDB?: IDBFactory | null;
  dbName?: string;
  now?: () => number;
};

/**
 * Chave do formulário no aparelho. Inclui o dono (e-mail do usuário logado) para
 * que dois promotores no mesmo aparelho não vejam a visita um do outro.
 */
export function getVisitFormStorageKey(owner: string | null | undefined, visitId?: number | null) {
  const normalizedOwner = owner?.trim().toLowerCase() || 'anonimo';
  const target = typeof visitId === 'number' && Number.isFinite(visitId) ? `visit:${visitId}` : 'visit:new';

  return `${normalizedOwner}::${target}`;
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

function resolveIndexedDB(option: IDBFactory | null | undefined) {
  if (option !== undefined) {
    return option;
  }

  return typeof indexedDB === 'undefined' ? null : indexedDB;
}

const unavailableStorage: VisitFormStorage = {
  isAvailable: false,
  save: async () => undefined,
  load: async () => null,
  clear: async () => undefined,
};

export function createVisitFormStorage(options: VisitFormStorageOptions = {}): VisitFormStorage {
  const factory = resolveIndexedDB(options.indexedDB);

  if (!factory) {
    return unavailableStorage;
  }

  const dbName = options.dbName ?? DEFAULT_DB_NAME;
  const now = options.now ?? Date.now;
  let dbPromise: Promise<IDBDatabase> | null = null;
  // Operações em fila: um salvamento lento nunca termina depois de um `clear` pedido depois dele.
  let queue: Promise<unknown> = Promise.resolve();

  const openDatabase = () => {
    if (!dbPromise) {
      dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = factory.open(dbName, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;

          if (!db.objectStoreNames.contains(FORMS_STORE)) {
            db.createObjectStore(FORMS_STORE, { keyPath: 'key' });
          }

          // Versão 1 guardava fotos; os campos (store `forms`) continuam recuperáveis.
          if (db.objectStoreNames.contains(LEGACY_IMAGES_STORE)) {
            db.deleteObjectStore(LEGACY_IMAGES_STORE);
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          // Outra aba atualizando o schema: libera a conexão e reabre na próxima operação.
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

  const enqueue = <T>(operation: () => Promise<T>) => {
    const result = queue.then(operation, operation);
    queue = result.catch(() => undefined);
    return result;
  };

  const save: VisitFormStorage['save'] = (key, snapshot) =>
    enqueue(async () => {
      const db = await openDatabase();
      const formRecord: FormRecord = {
        key,
        version: VISIT_FORM_SNAPSHOT_VERSION,
        savedAt: now(),
        values: snapshot.values,
        selectedClient: snapshot.selectedClient,
      };

      const transaction = db.transaction(FORMS_STORE, 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore(FORMS_STORE).put(formRecord);

      await done;
    });

  const load: VisitFormStorage['load'] = <TValues, TClient>(key: string) =>
    enqueue(async () => {
      const db = await openDatabase();
      const transaction = db.transaction(FORMS_STORE, 'readonly');
      const done = transactionDone(transaction);
      const formRecord = await requestToPromise(transaction.objectStore(FORMS_STORE).get(key));
      await done;

      const record = formRecord as FormRecord | undefined;

      if (!record || record.version !== VISIT_FORM_SNAPSHOT_VERSION) {
        return null;
      }

      return {
        savedAt: record.savedAt,
        values: record.values as TValues,
        selectedClient: (record.selectedClient ?? null) as TClient | null,
      } satisfies StoredVisitFormSnapshot<TValues, TClient>;
    });

  const clear: VisitFormStorage['clear'] = (key) =>
    enqueue(async () => {
      const db = await openDatabase();
      const transaction = db.transaction(FORMS_STORE, 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore(FORMS_STORE).delete(key);

      await done;
    });

  return { isAvailable: true, save, load, clear };
}

export type DebouncedTask = {
  /** Agenda a tarefa; chamadas seguidas dentro do intervalo viram uma execução só. */
  schedule(): void;
  /** Executa já a tarefa pendente, se houver. */
  flush(): Promise<void>;
  /** Descarta a execução pendente. */
  cancel(): void;
  readonly isPending: boolean;
};

export function createDebouncedTask(task: () => Promise<void> | void, delayMs: number): DebouncedTask {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const run = async () => {
    timer = null;
    await task();
  };

  return {
    schedule() {
      if (timer) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        void run();
      }, delayMs);
    },
    async flush() {
      if (!timer) {
        return;
      }

      clearTimeout(timer);
      await run();
    },
    cancel() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    },
    get isPending() {
      return timer !== null;
    },
  };
}
