// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — how hard each chamber is (the difficulty standard for an undo puzzle: UNDO and
//  RESTART make slips free, so lives can't measure it). For each chamber, every position it can
//  reach is mapped:
//    POSITIONS  how many positions the solver looks through before it finds the way out (the size
//               of the puzzle a player has to think through)
//    RUINOUS    how many steps on the way out offer a move that ruins the chamber: after it there is
//               no way out any more (a stone in a corner, a stone sunk in the wrong water, a stone
//               wedged in the beam), so it takes UNDO or RESTART
//    DEAD       the share of all its positions from which there is no way out
//  Used by check.mjs (the curve) and bench.mjs (reported on the benchmark).
// ─────────────────────────────────────────────────────────────
import { ROOMS, FINAL_ROOM } from './rooms.js';
import { startState, move, solve, DIR_NAMES, BEAT } from './rules.js';

/** Map a chamber: its par, positions, ruinous steps on the way out and dead share (cap: positions to map). */
export function chamber(R, cap = 2000000) {
  const s0 = startState(R), sol = solve(R, s0, cap);
  if (!sol) return null;
  const keyOf = (s) => `${s.p}|${s.blocks.join(',')}|${s.boulders.map((b) => `${b.i}${b.dir[0]}${b.roll ? 1 : 0}${b.tripped ? 1 : 0}`).join(',')}|${R.mutable.map((i) => s.tiles[i]).join('')}|${R.beat ? s.t % BEAT : ''}`;
  const idx = new Map([[keyOf(s0), 0]]), states = [s0], kids = [], out = [];
  for (let k = 0; k < states.length && states.length <= cap; k++) {
    const ks = [];
    for (const dn of DIR_NAMES) {
      const r = move(R, states[k], dn);
      if (!r || r.caught) continue;
      if (r.escaped) { out[k] = true; continue; }
      const key = keyOf(r.state);
      let j = idx.get(key);
      if (j === undefined) { j = states.length; idx.set(key, j); states.push(r.state); }
      if (j !== k) ks.push(j);
    }
    kids[k] = ks;
  }
  // the positions that still have a way out, found backwards from those next to the stairs
  const N = kids.length, parents = Array.from({ length: states.length }, () => []);
  for (let k = 0; k < N; k++) for (const j of kids[k]) parents[j].push(k);
  const live = new Uint8Array(states.length), q = [];
  for (let k = 0; k < N; k++) if (out[k]) { live[k] = 1; q.push(k); }
  for (let h = 0; h < q.length; h++) for (const p of parents[q[h]]) if (!live[p]) { live[p] = 1; q.push(p); }
  let dead = 0; for (let k = 0; k < N; k++) if (!live[k]) dead++;
  let s = s0, ruinous = 0;
  for (const d of sol.moves) { const k = idx.get(keyOf(s)); if (kids[k].some((j) => j < N && !live[j])) ruinous++; s = move(R, s, d).state; }
  return { par: sol.par, positions: sol.states, states: N, dead: dead / N, ruinous };
}

// The curve (owner, 11 Dec 2026): from chamber 2 on, every chamber has a move on the way out that ruins
// it (chamber 11, the first light chamber, is the gentle lesson), and the last three chambers have at
// least as many ruinous steps as the first three.
export const GENTLE = [1, 11];

export function measure() {
  const levels = [];
  for (let n = 1; n <= FINAL_ROOM; n++) { const c = chamber(ROOMS[n]); levels.push({ L: n, ...c, show: `${c.ruinous}/${c.positions}` }); }
  const notes = [];
  const flat = levels.filter((r) => !GENTLE.includes(r.L) && r.ruinous < 1);
  if (flat.length) notes.push(`no move on the way out can ruin ${flat.map((r) => `chamber ${r.L}`).join(', ')}`);
  const avg = (xs) => xs.reduce((a, r) => a + r.ruinous, 0) / xs.length, first = avg(levels.slice(0, 3)), last = avg(levels.slice(-3));
  if (last < first) notes.push(`no climb: the last three chambers have ${last.toFixed(1)} ruinous steps on average, the first three ${first.toFixed(1)}`);
  return { name: 'ruinous steps on the way out / positions to think through', levels, notes, hard: (r) => Math.min(1, r.ruinous / 6) };
}
