// Base de datos local (IndexedDB). Todo se guarda en el propio móvil.
const DB_NAME = 'mi-armario';
const DB_VERSION = 1;
export const STORES = ['items', 'images', 'outfits', 'wears', 'trips', 'kv'];
const KEYS = { items: 'id', images: 'id', outfits: 'id', wears: 'date', trips: 'id', kv: 'key' };

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: KEYS[s] });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('La base de datos está bloqueada por otra pestaña.'));
  });
  return dbPromise;
}

function run(store, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const os = tx.objectStore(store);
        let result;
        Promise.resolve(fn(os)).then((r) => (result = r));
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Operación cancelada'));
      }),
  );
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const getAll = (store) => run(store, 'readonly', (os) => reqP(os.getAll()));
export const get = (store, key) => run(store, 'readonly', (os) => reqP(os.get(key)));
export const put = (store, value) => run(store, 'readwrite', (os) => { os.put(value); });
export const putMany = (store, values) => run(store, 'readwrite', (os) => { for (const v of values) os.put(v); });
export const del = (store, key) => run(store, 'readwrite', (os) => { os.delete(key); });
export const delMany = (store, keys) => run(store, 'readwrite', (os) => { for (const k of keys) if (k) os.delete(k); });
export const clear = (store) => run(store, 'readwrite', (os) => { os.clear(); });
export const allKeys = (store) => run(store, 'readonly', (os) => reqP(os.getAllKeys()));

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '').slice(0, 16);

// ---------- Imágenes ----------
const urlCache = new Map();

export async function saveImage(blob) {
  const id = uid();
  await put('images', { id, blob, type: blob.type, size: blob.size });
  return id;
}

export async function imageBlob(id) {
  if (!id) return null;
  const rec = await get('images', id);
  return rec ? rec.blob : null;
}

export async function imageURL(id) {
  if (!id) return null;
  if (urlCache.has(id)) return urlCache.get(id);
  const p = imageBlob(id).then((b) => (b ? URL.createObjectURL(b) : null));
  urlCache.set(id, p);
  const url = await p;
  if (!url) urlCache.delete(id);
  return url;
}

export async function deleteImages(ids) {
  const list = ids.filter(Boolean);
  for (const id of list) {
    const p = urlCache.get(id);
    if (p) p.then((u) => u && URL.revokeObjectURL(u));
    urlCache.delete(id);
  }
  if (list.length) await delMany('images', list);
}

// Pide al navegador que no borre los datos aunque falte espacio
export async function askPersistence() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch {}
  return false;
}

export async function storageEstimate() {
  try {
    if (navigator.storage && navigator.storage.estimate) return await navigator.storage.estimate();
  } catch {}
  return null;
}
