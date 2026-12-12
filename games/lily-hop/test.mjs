// node games/lily-hop/test.mjs
// Plays the real Lily Hop headless (tools/lib/headless.mjs) and proves:
//   1 · every pond can be finished after a real mistake (the benchmark's bot hops into a dead end,
//       then undoes and plays on), with the game's rules holding at every step; nothing costs a life
//   2 · THE HOP: a hop lands on the nearest pad still floating in that line, over water and over sunk
//       pads; the pad left behind sinks; a way with nothing to land on does nothing
//   3 · UNDO puts back the last hop (the sunk pad floats again) and RESTART the whole pond; neither
//       does anything before the first hop
//   4 · the lotus: landing on it with pads left is not a win (and the frog is stuck there); the last
//       pad, on the lotus, clears the pond
//   5 · TAPS: a tap on a glowing pad hops there; the UNDO and RESTART buttons work by tap
//   6 · the same seed builds the same pond (Daily Challenge)
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import B0 from './bench.mjs';
import { solve, target, hop, startState, popcount, DIR_NAMES, DIRS, alive, moves } from './pond.js';

const G = await loadGame('lily-hop');
const t = reporter('lily-hop');
const sunk = (g, i) => Math.floor(g.state.sunk / 2 ** i) % 2 === 1;
const settle = (s) => s.run(0.5, () => false);

// ── 1 · finishable after a mistake ──
let runs = 0;
for (let level = 1; level <= 20; level++) for (const seed of [1, 2]) {
  const r = botPlay(G, B0, { level, seed, mistake: true, each: (g) => B0.invariants(g) });
  t.check(r.cleared, `pond ${level} seed ${seed}: ${why(r)}`);
  t.check(!r.deaths, `pond ${level} seed ${seed}: lost ${r.deaths} lives`);
  runs++;
}

// ── 2 · the hop ──
{
  let checked = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = G.start({ seed, level: 8 }), g = s.game, B = g.B;
    // play the way through, checking every hop by hand
    const way = solve(B).moves;
    for (const d of way) {
      const [dx, dy] = DIRS[d], p = B.pads[g.state.f];
      let want = -1;
      for (let x = p.x + dx, y = p.y + dy; x >= 0 && y >= 0 && x < B.w && y < B.h && want < 0; x += dx, y += dy) {
        const i = B.pads.findIndex((q) => q.x === x && q.y === y);
        if (i >= 0 && !sunk(g, i)) want = i;
      }
      const from = g.state.f;
      s.keyDown(d); s.keyUp(d); settle(s);
      t.check(g.state.f === want, `seed ${seed}: hopped ${d} to pad ${g.state.f}, the nearest floating one is ${want}`);
      t.check(sunk(g, from), `seed ${seed}: the pad left behind did not sink`);
      checked++;
      if (g.done) break;
    }
    // a way with nothing to land on does nothing
    const s2 = G.start({ seed, level: 8 }), g2 = s2.game;
    for (const d of DIR_NAMES) if (target(g2.B, g2.state, d) < 0) {
      const before = JSON.stringify(g2.state);
      s2.keyDown(d); s2.keyUp(d); settle(s2);
      t.check(JSON.stringify(g2.state) === before && g2.hops === 0, `seed ${seed}: hopping ${d} onto nothing changed the pond`);
    }
  }
  t.check(checked > 50, `only ${checked} hops checked`);
}

// ── 3 · undo and restart ──
{
  const s = G.start({ seed: 3, level: 10 }), g = s.game, way = solve(g.B).moves;
  const tapBtn = (k) => s.tap(g.btn[k].x, g.btn[k].y);
  tapBtn('undo'); tapBtn('restart'); settle(s);
  t.check(g.hops === 0 && g.undos === 0 && g.restarts === 0, 'UNDO or RESTART did something before the first hop');
  const states = [JSON.stringify(g.state)];
  for (const d of way.slice(0, 4)) { s.keyDown(d); s.keyUp(d); settle(s); states.push(JSON.stringify(g.state)); }
  tapBtn('undo'); settle(s);
  t.check(JSON.stringify(g.state) === states[3], 'UNDO did not put back the last hop');
  t.check(!sunk(g, g.state.f), 'after UNDO the frog sits on a sunk pad');
  tapBtn('restart'); settle(s);
  t.check(JSON.stringify(g.state) === states[0] && g.history.length === 0, 'RESTART did not put the pond back as it was');
}

// ── 4 · the lotus ──
{
  let early = 0;
  for (let seed = 1; seed <= 40 && early < 3; seed++) {
    const s = G.start({ seed, level: 6 }), g = s.game, B = g.B;
    // find a way onto the lotus with pads still floating
    const seen = new Set();
    const find = (st, path) => {
      if (st.f === B.lotus) return popcount(st.sunk) < B.pads.length - 1 ? path : null;
      const k = `${st.f}|${st.sunk}`; if (seen.has(k) || path.length > 12) return null; seen.add(k);
      for (const d of DIR_NAMES) { const n = hop(B, st, d); if (n) { const r = find(n, [...path, d]); if (r) return r; } }
      return null;
    };
    const path = find(startState(B), []);
    if (!path) continue;
    early++;
    for (const d of path) { s.keyDown(d); s.keyUp(d); settle(s); }
    t.check(g.state.f === B.lotus && !g.done, `seed ${seed}: landing on the lotus with pads left cleared the pond`);
    s.run(1.5, () => false);
    t.check(s.cleared === 0, `seed ${seed}: the pond cleared with pads left`);
  }
  t.check(early >= 3, `only ${early} ponds with an early way onto the lotus found`);
  const s = G.start({ seed: 5, level: 4 }), g = s.game;
  for (const d of solve(g.B).moves) { s.keyDown(d); s.keyUp(d); settle(s); }
  s.run(2, (sh) => sh.cleared > 0);
  t.check(g.done && s.cleared === 1, 'the last pad, on the lotus, did not clear the pond');
}

// ── 5 · taps ──
{
  const s = G.start({ seed: 9, level: 7 }), g = s.game, d = solve(g.B).moves[0], to = target(g.B, g.state, d), c = g.center(to);
  s.tap(c.x, c.y); settle(s);
  t.check(g.state.f === to, 'a tap on a glowing pad did not hop there');
}

// ── 6 · seeded ──
{
  const a = G.start({ seed: 77, level: 9 }).game, b = G.start({ seed: 77, level: 9 }).game;
  t.check(JSON.stringify(a.B.pads) === JSON.stringify(b.B.pads) && a.B.lotus === b.B.lotus && a.B.start === b.B.start, 'the same seed built two different ponds');
}

// ── 7 · 3 undos from pond 6, and the lotus clock from pond 11 (a bonus only) ──
{
  const s5 = G.start({ seed: 4, level: 5 }).game;
  t.check(s5.undoLeft === Infinity && s5.clockMax === 0, 'pond 5 already limits undos or runs the clock');
  const s = G.start({ seed: 4, level: 8 }), g = s.game, way = solve(g.B).moves;
  const tapBtn = (k) => s.tap(g.btn[k].x, g.btn[k].y);
  t.check(g.undoLeft === 3 && g.clockMax === 0, 'pond 8 should have 3 undos and no clock');
  for (const d of way.slice(0, 5)) { s.keyDown(d); s.keyUp(d); settle(s); }
  for (let k = 0; k < 3; k++) { tapBtn('undo'); settle(s); }
  t.check(g.history.length === 2 && g.undoLeft === 0, `3 undos left ${g.history.length} hops and ${g.undoLeft} undos`);
  tapBtn('undo'); settle(s);
  t.check(g.history.length === 2, 'a 4th UNDO still took a hop back');
  tapBtn('restart'); settle(s);
  t.check(g.history.length === 0 && g.undoLeft === 3, 'RESTART did not give the 3 undos back');
  for (const d of solve(g.B).moves) { s.keyDown(d); s.keyUp(d); settle(s); }
  s.run(2, (sh) => sh.cleared > 0);
  t.check(s.cleared === 1, 'pond 8 did not clear after using every undo and a restart');
  // the clock runs down but never ends the pond
  const c = G.start({ seed: 6, level: 12 }), h = c.game;
  t.check(h.clockMax > 20, `pond 12's clock is only ${h.clockMax}s`);
  c.run(h.clockMax + 5, () => false);
  t.check(h.clock === 0 && !h.done, 'the lotus clock did not run out');
  for (const d of solve(h.B).moves) { c.keyDown(d); c.keyUp(d); settle(c); }
  c.run(2, (sh) => sh.cleared > 0);
  t.check(c.cleared === 1, 'a pond could not be finished after the lotus clock ran out');
}

t.done(`${runs} ponds finished after a real mistake; hops, sinking, UNDO (3 a pond from pond 6), RESTART, the lotus clock, the lotus, taps and the seed all check out`);
