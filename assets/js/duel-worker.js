// ─────────────────────────────────────────────────────────────
//  DUEL — the computer opponent of a two-player Classic thinks here, off the page's thread, so the board
//  never freezes. The game's engine module is loaded by its URL (same site only).
//  Message in:  { id, engine (URL), st (the game's state), level, seed, timeMs }
//  Message out: { id, steps } or { id, error }
// ─────────────────────────────────────────────────────────────
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const engines = new Map();
self.onmessage = async (e) => {
  const { id, engine, st, level, seed, timeMs } = e.data;
  try {
    const url = new URL(engine, self.location.href);
    if (url.origin !== self.location.origin) throw new Error('engine from another site');
    if (!engines.has(url.href)) engines.set(url.href, import(url.href));
    const mod = await engines.get(url.href);
    const r = mod.think(st, { level, rng: dice(seed), timeMs: timeMs || 0 });
    self.postMessage({ id, steps: r.steps });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err) });
  }
};
