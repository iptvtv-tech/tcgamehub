// ─────────────────────────────────────────────────────────────
//  RETRO VAULT saves — kept in this browser only (IndexedDB), never sent anywhere.
//  Used by the Vault page (which games can be continued) and by the player frame
//  (writes and reads the emulator's save states). Same site, so both see the same store.
//
//  Keys:  auto:<game>   written by itself when you leave a game, every minute, and when the
//                       phone switches apps; "Continue" starts from it.
//         slot:<game>   the Save / Load buttons.
//  <game> is a hosted game's id, or own:<system>:<file name> for a visitor's own ROM.
//  Value: { state: Uint8Array, at: time saved, title }
// ─────────────────────────────────────────────────────────────
const DB = 'tc-retro-vault', STORE = 'saves';
let opening = null;

function db() {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    opening.catch(() => { opening = null; });
  }
  return opening;
}
function run(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  }));
}

export const RetroSaves = {
  /** The id a visitor's own ROM is saved under (the file itself is never stored). */
  ownId: (system, fileName) => `own:${system}:${fileName}`,
  get: (key) => run('readonly', (s) => s.get(key)).catch(() => undefined),
  put: (key, value) => run('readwrite', (s) => s.put(value, key)).then(() => true).catch(() => false),
  del: (key) => run('readwrite', (s) => s.delete(key)).then(() => true).catch(() => false),
  /** { 'auto:thwaite': at, 'slot:thwaite': at, … }: what's saved and when, without the (large) states. */
  async list() {
    const out = {};
    try {
      const d = await db();
      await new Promise((resolve, reject) => {
        const tx = d.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).openCursor();
        req.onsuccess = () => { const c = req.result; if (!c) return; out[c.key] = c.value?.at || 0; c.continue(); };
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
      });
    } catch { /* private mode or storage off: nothing saved */ }
    return out;
  },
};
