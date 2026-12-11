// ─────────────────────────────────────────────────────────────
//  OBSIDIAN BRIDGE — how hard each bridge is (the difficulty standard for an undo puzzle: lives
//  can't measure it, so the budget does). ROOM is how much the budget leaves over the leanest bridge
//  found by taking struts out of our own bridge, dearest first, one at a time, keeping each removal
//  the cart still gets across. A real player may find a leaner one, so it is the most room there
//  could be: the less room, the more exactly the bridge has to be built.
//  Used by check.mjs (section 6: the curve) and bench.mjs (reported on the benchmark).
// ─────────────────────────────────────────────────────────────
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { Design, cross, beamCost } from './physics.js';

/** Build a list of beams one at a time from the anchors (in any order that works); null if it can't be. */
export function build(L, list) {
  const d = new Design({ ...L, budget: 1e9 }), todo = [...list];
  while (todo.length) {
    const i = todo.findIndex((b) => d.check(b.a, b.b, b.mat).ok);
    if (i < 0) return null;
    const b = todo.splice(i, 1)[0];
    d.place(b.a, b.b, b.mat);
  }
  return d;
}

/** The leanest bridge found from ours, its cost, and the room the budget leaves over it. */
export function room(L) {
  let keep = [...L.ours];
  const order = L.ours.filter((b) => b.mat !== 'road').sort((a, b) => beamCost(b.a, b.b, b.mat) - beamCost(a.a, a.b, a.mat));
  for (const s of order) {
    const t = keep.filter((b) => b !== s), d = build(L, t);
    if (d && cross(L, d).ok) keep = t;
  }
  const lean = build(L, keep).cost();
  return { lean, room: L.budget / lean - 1, dropped: L.ours.length - keep.length };
}

// The curve (owner, 11 Dec 2026): no bridge has to be built almost exactly (every one leaves at least
// MIN_ROOM), and the last three bridges are the three tightest of the game.
export const MIN_ROOM = 0.12;

export function measure() {
  const levels = [];
  for (let n = 1; n <= FINAL_LEVEL; n++) { const r = room(LEVELS[n]); levels.push({ L: n, room: r.room, show: `${Math.round(r.room * 100)}%` }); }
  const notes = [];
  const tight = levels.filter((r) => r.room < MIN_ROOM);
  if (tight.length) notes.push(`almost no budget room on ${tight.map((r) => `bridge ${r.L} (${r.show})`).join(', ')} (wanted at least ${Math.round(MIN_ROOM * 100)}%)`);
  const last = levels.slice(-3), most = Math.max(...last.map((r) => r.room)), before = levels.slice(0, -3).filter((r) => r.room < most);
  if (before.length) notes.push(`the last three bridges are not the tightest: ${before.map((r) => `bridge ${r.L} (${r.show})`).join(', ')} leave${before.length === 1 ? 's' : ''} less room than ${last.map((r) => r.show).join(' / ')}`);
  return { name: 'budget room over the leanest bridge found', levels, notes, hard: (r) => Math.max(0, Math.min(1, 1 - r.room / 0.6)) };
}
