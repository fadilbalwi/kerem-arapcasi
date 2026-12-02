// Offline Storage: IndexedDB üzerinde küçük bir katman.
// Depolar: kv (ayarlar, PIN, yıldız), items (öğe bazlı öğrenme istatistikleri), events (olay günlüğü).
import { CONFIG } from "../config.js";

const VERSION = 1;
let dbPromise = null;
let memory = null; // IndexedDB kullanılamazsa geçici bellek (ilerleme kalıcı olmaz)

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.open(CONFIG.dbName, VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
      if (!d.objectStoreNames.contains("items")) d.createObjectStore("items", { keyPath: "id" });
      if (!d.objectStoreNames.contains("events")) {
        const s = d.createObjectStore("events", { keyPath: "seq", autoIncrement: true });
        s.createIndex("t", "t");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => {
    console.warn("IndexedDB kullanılamıyor, bellek kullanılıyor", e);
    memory = { kv: new Map(), items: new Map(), events: [] };
    return null;
  });
  return dbPromise;
}

async function run(store, mode, fn) {
  const d = await openDb();
  if (!d) { const r = fn(null); return r && typeof r === "object" && "result" in r ? r.result : r; }
  return new Promise((resolve, reject) => {
    const t = d.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r && typeof r === "object" && "result" in r ? r.result : r);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("transaction aborted"));
  });
}

export const db = {
  get isPersistentStore() { return memory === null; },
  async get(key, fallback = undefined) {
    const v = await run("kv", "readonly", (s) => s ? s.get(key) : { result: memory.kv.get(key) });
    return v === undefined ? fallback : v;
  },
  set(key, value) { return run("kv", "readwrite", (s) => s ? s.put(value, key) : memory.kv.set(key, value)); },
  del(key) { return run("kv", "readwrite", (s) => s ? s.delete(key) : memory.kv.delete(key)); },
  allKv() {
    return run("kv", "readonly", (s) => {
      if (!s) return { result: [...memory.kv.entries()] };
      const out = [];
      const req = s.openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { out.push([c.key, c.value]); c.continue(); } };
      return { get result() { return out; } };
    });
  },
  getItem(id) { return run("items", "readonly", (s) => s ? s.get(id) : { result: memory.items.get(id) }); },
  putItem(item) { return run("items", "readwrite", (s) => s ? s.put(item) : memory.items.set(item.id, item)); },
  allItems() { return run("items", "readonly", (s) => s ? s.getAll() : { result: [...memory.items.values()] }); },
  addEvent(ev) { return run("events", "readwrite", (s) => s ? s.add(ev) : memory.events.push({ ...ev, seq: memory.events.length + 1 })); },
  allEvents() { return run("events", "readonly", (s) => s ? s.getAll() : { result: [...memory.events] }); },
  async clearAll() {
    for (const st of ["kv", "items", "events"]) {
      await run(st, "readwrite", (s) => {
        if (s) return s.clear();
        if (st === "events") memory.events = []; else memory[st].clear();
      });
    }
  },
  async replaceAll({ kv = [], items = [], events = [] }) {
    await this.clearAll();
    await run("kv", "readwrite", (s) => { for (const [k, v] of kv) s ? s.put(v, k) : memory.kv.set(k, v); });
    await run("items", "readwrite", (s) => { for (const it of items) s ? s.put(it) : memory.items.set(it.id, it); });
    await run("events", "readwrite", (s) => { for (const ev of events) s ? s.put(ev) : memory.events.push(ev); });
  },
};

// iOS'un veriyi silme ihtimalini azaltmak için kalıcı depolama ister.
export async function requestPersistence() {
  try {
    if (navigator.storage?.persisted && await navigator.storage.persisted()) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {}
  return false;
}
