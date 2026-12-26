/** Minimal promise wrapper over IndexedDB with an in-memory fallback (private windows, file://). */
export type StoreName = 'kv' | 'series' | 'replays';
const NAME = 'one-breath', VER = 1; let dbp: Promise<IDBDatabase | null> | null = null; const mem = new Map<string, unknown>();
function open(): Promise<IDBDatabase | null> {
  return (dbp ??= new Promise((res) => {
    if (typeof indexedDB === 'undefined') return res(null); let q: IDBOpenDBRequest; try { q = indexedDB.open(NAME, VER); } catch { return res(null); }
    q.onupgradeneeded = () => { for (const s of ['kv', 'series', 'replays']) if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s); };
    q.onsuccess = () => res(q.result); q.onerror = () => res(null); q.onblocked = () => res(null); setTimeout(() => res(null), 4000);
  }));
}
async function run<T>(s: StoreName, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> { const db = await open(); if (!db) throw new Error('no-db'); return new Promise((res, rej) => { const t = db.transaction(s, mode), q = f(t.objectStore(s)); let v: T; q.onsuccess = () => { v = q.result; }; t.oncomplete = () => res(v); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); }
export const db = {
  async get<T>(s: StoreName, k: string): Promise<T | undefined> { try { return (await run(s, 'readonly', (o) => o.get(k))) as T; } catch { return mem.get(s + k) as T; } },
  async set(s: StoreName, k: string, v: unknown): Promise<boolean> { try { await run(s, 'readwrite', (o) => o.put(v, k)); return true; } catch { mem.set(s + k, v); return false; } },
  async del(s: StoreName, k: string) { mem.delete(s + k); try { await run(s, 'readwrite', (o) => o.delete(k)); } catch { /* memory only */ } },
  async keys(s: StoreName): Promise<string[]> { try { return ((await run(s, 'readonly', (o) => o.getAllKeys())) ?? []).map(String); } catch { return [...mem.keys()].filter((k) => k.startsWith(s)).map((k) => k.slice(s.length)); } },
};
