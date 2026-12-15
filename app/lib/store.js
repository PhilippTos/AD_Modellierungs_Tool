/* AD-Mod – Ablage im Browser über IndexedDB (deutlich mehr Platz als localStorage).
   Speicher: „kv“ (aktueller Stand, Referenzmodell), „versions“ (gespeicherte Versionen mit Inhalt), „backups“ (automatische Sicherungen). */
(function (root) {
  "use strict";
  /** @type {Adm} */
  const ADM = (root.ADM = root.ADM || /** @type {Adm} */ ({}));
  const DB = "ad-mod",
    VER = 1;
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!root.indexedDB) return rej(new Error("IndexedDB nicht verfügbar"));
      const r = root.indexedDB.open(DB, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains("versions")) db.createObjectStore("versions", { autoIncrement: true });
        if (!db.objectStoreNames.contains("backups")) db.createObjectStore("backups", { autoIncrement: true });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error || new Error("IndexedDB nicht geöffnet"));
    });
    dbp.catch(() => {
      dbp = null;
    });
    return dbp;
  }
  const req = (r) =>
    new Promise((res, rej) => {
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  const get = (store, key) => open().then((db) => req(db.transaction(store).objectStore(store).get(key)));
  const put = (store, value, key) => open().then((db) => req(db.transaction(store, "readwrite").objectStore(store).put(value, key)));
  const del = (store, key) => open().then((db) => req(db.transaction(store, "readwrite").objectStore(store).delete(key)));
  // alle Einträge als [{ key, value }] (ältester zuerst)
  function all(store) {
    return open().then(
      (db) =>
        new Promise((res, rej) => {
          const out = [],
            c = db.transaction(store).objectStore(store).openCursor();
          c.onsuccess = () => {
            const cur = c.result;
            if (cur) {
              out.push({ key: cur.key, value: cur.value });
              cur.continue();
            } else res(out);
          };
          c.onerror = () => rej(c.error);
        }),
    );
  }
  // nur die neuesten max Einträge behalten
  async function trim(store, max) {
    const a = await all(store);
    for (const x of a.slice(0, Math.max(0, a.length - max))) await del(store, x.key);
  }
  async function estimate() {
    try {
      return root.navigator && navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    } catch (e) {
      return null;
    }
  }

  ADM.store = { open, get, put, del, all, trim, estimate };
})(typeof window !== "undefined" ? window : globalThis);
