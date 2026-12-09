"use client";

/*
 * Reports kept on the phone when the network is down ("Votre signalement est gardé sur le téléphone.
 * Il part tout seul dès que le réseau revient"). Each one carries a client id, so a report that
 * reached the server before the connection dropped is not stored twice.
 */

export type Pending = {
  clientId: string;
  fields: Record<string, string>;
  photo: Blob;
  photoName: string;
  voice?: Blob | null;
  savedAt: number;
};

const DB = "cpd-offline";
const STORE = "reports";

function open(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "clientId" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((ok, ko) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(req.result);
    t.onerror = () => ko(t.error);
  });
}

export const keep = (p: Pending) => tx("readwrite", (s) => s.put(p));
export const drop = (id: string) => tx("readwrite", (s) => s.delete(id));
export const pending = () => tx<Pending[]>("readonly", (s) => s.getAll());

export function toForm(p: Pending): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(p.fields)) f.set(k, v);
  f.set("clientId", p.clientId);
  f.set("photo", new File([p.photo], p.photoName, { type: p.photo.type }));
  if (p.voice) f.set("voice", new File([p.voice], "note.webm", { type: p.voice.type }));
  return f;
}
