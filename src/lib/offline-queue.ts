/**
 * Fila offline persistente em IndexedDB.
 *
 * - Cada ação tem um `client_op_id` (uuid) gerado no cliente para
 *   idempotência: o servidor recusa duplicatas via tabela `offline_sync_log`.
 * - Quando offline, ações são enfileiradas; quando volta a internet,
 *   `useOfflineSync` faz o flush em lote.
 */

const DB_NAME = "norta-offline";
const STORE = "queue";
const DB_VERSION = 1;

export type OfflineOpType =
  | "xp_event"
  | "task_complete"
  | "task_status"
  | "answer_submit";

export interface OfflineOp {
  client_op_id: string;
  op_type: OfflineOpType;
  payload: Record<string, unknown>;
  created_at: number;
  attempts: number;
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponível"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "client_op_id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T> | T,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    Promise.resolve(run(store))
      .then((result) => {
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
      .catch(reject);
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineAction(
  op_type: OfflineOpType,
  payload: Record<string, unknown>,
): Promise<OfflineOp> {
  const op: OfflineOp = {
    client_op_id: uuid(),
    op_type,
    payload,
    created_at: Date.now(),
    attempts: 0,
  };
  await tx("readwrite", (store) => reqToPromise(store.add(op)));
  // Notifica listeners (NotificationBell, badges, etc.)
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("offline-queue-changed"));
  }
  return op;
}

export async function getQueuedOps(): Promise<OfflineOp[]> {
  try {
    return await tx("readonly", (store) =>
      reqToPromise(store.getAll() as IDBRequest<OfflineOp[]>),
    );
  } catch {
    return [];
  }
}

export async function removeOps(client_op_ids: string[]): Promise<void> {
  if (client_op_ids.length === 0) return;
  await tx("readwrite", async (store) => {
    for (const id of client_op_ids) {
      await reqToPromise(store.delete(id));
    }
  });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("offline-queue-changed"));
  }
}

export async function incrementAttempts(client_op_ids: string[]): Promise<void> {
  if (client_op_ids.length === 0) return;
  await tx("readwrite", async (store) => {
    for (const id of client_op_ids) {
      const op = (await reqToPromise(store.get(id))) as OfflineOp | undefined;
      if (op) {
        op.attempts += 1;
        await reqToPromise(store.put(op));
      }
    }
  });
}

export async function queueCount(): Promise<number> {
  try {
    return await tx("readonly", (store) =>
      reqToPromise(store.count() as IDBRequest<number>),
    );
  } catch {
    return 0;
  }
}
