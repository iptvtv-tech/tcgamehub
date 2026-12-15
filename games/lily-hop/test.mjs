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
//   7 · 3 undos from pond 6, and the lotus clock from pond 11 (a bonus only)
//   8 · PAD TYPES: a double pad cracks the first time the frog leaves it and sinks the second; a
//       frog-leap flower jumps the nearest pad; a spinning pad turns the frog clockwise and hops it on
//       (or keeps it when nothing is that way); in the game a spin hop is one hop that UNDO takes back whole
//   9 · DRIFTING PADS: one square along the lane after every hop, to the end and back; the frog rides one;
//       a hop finds it where it is now; in the game the frog is drawn on it as it glides, and UNDO puts it back
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import B0 from './bench.mjs';
import { solve, target, hop, startState, popcount, cracked, won, posAt, DIR_NAMES, DIRS, alive, moves, DOUBLE_FROM, LEAP_FROM, DRIFT_FROM, SPIN_FROM } from './pond.js';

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
    const s = G.start({ seed, level: 3 }), g = s.game, B = g.B;           // plain pads only before pond 4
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
    const s2 = G.start({ seed, level: 3 }), g2 = s2.game;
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
  const before = s.score;
  tapBtn('restart'); settle(s);
  t.check(JSON.stringify(g.state) === states[0] && g.history.length === 0, 'RESTART did not put the pond back as it was');
  // RESTART costs points (25 × the pond), never taking the score below 0 (owner's choice, 15 Dec 2026)
  t.check(s.score === Math.max(0, before - 25 * g.level), `RESTART should cost ${25 * g.level} points (score ${before} → ${s.score})`);
  for (let i = 0; i < 3 && g.history.length === 0; i++) { tapBtn('restart'); settle(s); }
  t.check(s.score >= 0, 'RESTART took the score below 0');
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
      const k = `${st.f}|${st.sunk}|${st.cr}`; if (seen.has(k) || path.length > 12) return null; seen.add(k);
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

// ── 8 · pad types ──
{
  const P = (pads, start, lotus, w = 5, h = 5) => ({ w, h, pads, start, lotus });
  // a double pad: leave it once (cracks), come back, leave it again (sinks)
  {
    const B = P([{ x: 0, y: 0 }, { x: 2, y: 0, k: 'double' }, { x: 4, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }], 0, 4);
    let s = hop(B, startState(B), 'right');
    t.check(s.f === 1, 'did not land on the double pad');
    s = hop(B, s, 'right');
    t.check(s.f === 2 && cracked(s, 1) && !(s.sunk & 2), 'leaving a double pad the first time sank it (it should only crack)');
    s = hop(B, s, 'left');
    t.check(s.f === 1, 'could not land on the cracked double pad again');
    s = hop(B, s, 'down');
    t.check(s.f === 3 && (s.sunk & 2) !== 0, 'leaving a cracked double pad did not sink it');
    s = hop(B, s, 'left');
    t.check(won(B, s), 'a pond with a double pad visited twice did not clear');
  }
  // a frog-leap flower jumps the nearest pad (a sunk pad doesn't count)
  {
    const B = P([{ x: 0, y: 0, k: 'leap' }, { x: 1, y: 0 }, { x: 3, y: 0 }, { x: 4, y: 0 }], 0, 1);
    t.check(target(B, startState(B), 'right') === 2, 'a frog-leap flower did not jump the nearest pad');
    t.check(target(B, { ...startState(B), sunk: 2 }, 'right') === 3, 'a frog-leap flower counted a sunk pad as the one to jump');
    t.check(target(B, startState(B), 'down') === -1, 'a frog-leap flower found a pad where there is none');
  }
  // a spinning pad: arrive moving right, turn to face down, hop on at once
  {
    const B = P([{ x: 0, y: 1 }, { x: 2, y: 1, k: 'spin' }, { x: 2, y: 3 }, { x: 4, y: 1 }], 0, 3);
    const s = hop(B, startState(B), 'right');
    t.check(s.f === 2 && s.via.join() === '1,2', `a spinning pad did not turn the frog down and hop it on (landed on ${s.f}, via ${s.via})`);
    t.check((s.sunk & 1) && (s.sunk & 2) && s.n === 2, 'the start pad and the spinning pad should both have sunk');
    const C = P([{ x: 0, y: 1 }, { x: 2, y: 1, k: 'spin' }, { x: 4, y: 1 }], 0, 2);
    const c = hop(C, startState(C), 'right');
    t.check(c.f === 1 && c.via.length === 1 && !(c.sunk & 2), 'a spinning pad with nothing that way did not keep the frog');
  }
  // the levels bring the types in when the tips say so
  for (const [L, k] of [[DOUBLE_FROM, 'double'], [LEAP_FROM, 'leap'], [DRIFT_FROM, 'drift'], [SPIN_FROM, 'spin']]) {
    const g = G.start({ seed: 2, level: L }).game, before = G.start({ seed: 2, level: L - 1 }).game;
    t.check(g.B.pads.some((p) => p.k === k), `pond ${L} has no ${k} pad`);
    t.check(!before.B.pads.some((p) => p.k === k), `pond ${L - 1} already has a ${k} pad`);
  }
  // in the game: a hop through a spinning pad is ONE hop (one UNDO takes it all back), and it clears
  let spun = 0;
  for (let seed = 1; seed <= 30 && spun < 2; seed++) {
    const s = G.start({ seed, level: SPIN_FROM + 2 }), g = s.game, way = solve(g.B).moves;
    for (let k = 0; k < way.length; k++) {
      const n = hop(g.B, g.state, way[k]);
      if (n.via.length < 2) { s.keyDown(way[k]); s.keyUp(way[k]); settle(s); continue; }
      const before = JSON.stringify(g.state), hops = g.hops;
      s.keyDown(way[k]); s.keyUp(way[k]); s.run(0.3 * n.via.length + 0.4, () => false);
      t.check(g.state.f === n.f && g.hops === hops + 1, `seed ${seed}: the spin hop ended on ${g.state.f}, not ${n.f}`);
      s.tap(g.btn.undo.x, g.btn.undo.y); settle(s);
      t.check(JSON.stringify(g.state) === before, `seed ${seed}: one UNDO did not take the whole spin hop back`);
      for (const d of way.slice(k)) { s.keyDown(d); s.keyUp(d); s.run(1.2, () => false); }
      s.run(2, (sh) => sh.cleared > 0);
      t.check(s.cleared === 1, `seed ${seed}: the pond with a spin hop did not clear`);
      spun++; break;
    }
  }
  t.check(spun >= 2, `only ${spun} ponds with a spin hop on the way found`);
}

// ── 9 · drifting pads ──
{
  // a pad drifting along row 0 over x = 1..3, starting at x = 1 going right
  const D = { x: 1, y: 0, k: 'drift', lane: { ax: 'x', a: 1, b: 3, ph: 0 } };
  const seq = [0, 1, 2, 3, 4, 5].map((t) => posAt(D, t)[0]).join();
  t.check(seq === '1,2,3,2,1,2', `a drifting pad went ${seq} (wanted 1,2,3,2,1,2: to the end and back)`);
  // the frog at (2,2) hops up: the drifting pad is at x = 1 then, so nothing is there … after one more hop it is
  const B = { w: 5, h: 4, pads: [{ x: 2, y: 2 }, { ...D }, { x: 0, y: 2 }, { x: 0, y: 3 }, { x: 4, y: 3 }], start: 0, lotus: 4 };
  t.check(target(B, startState(B), 'up') === -1, 'a hop found the drifting pad where it is not');
  t.check(target(B, { ...startState(B), t: 1 }, 'up') === 1, 'a hop missed the drifting pad where it is');
  // ride it: land on it at x = 2 (after 1 hop), it carries the frog to x = 3
  let st = { ...startState(B), t: 1 };
  st = hop(B, st, 'up');
  t.check(st.f === 1 && st.t === 2 && posAt(B.pads[1], st.t)[0] === 3, 'the frog did not ride the drifting pad along');
  // in the game: a pond with a drifting pad clears, the frog sits on the pad where it is, and UNDO puts the time back
  const s = G.start({ seed: 3, level: DRIFT_FROM + 1 }), g = s.game, way = solve(g.B).moves;
  t.check(g.B.drift.length >= 1, 'no drifting pad on the pond');
  let rode = 0;
  for (let k = 0; k < way.length; k++) {
    s.keyDown(way[k]); s.keyUp(way[k]); s.run(1.2, () => false);
    const c = g.center(g.state.f), [x, y] = posAt(g.B.pads[g.state.f], g.state.t);
    if (Math.abs(c.x - (g.ox + (x + 0.5) * g.tile)) > 0.5 || Math.abs(c.y - (g.oy + (y + 0.5) * g.tile)) > 0.5) t.check(false, `the frog is drawn away from its pad after hop ${k + 1}`);
    if (g.B.pads[g.state.f].lane) rode++;
    if (k === 2) {
      const before = JSON.stringify(g.state);
      s.keyDown(way[k + 1]); s.keyUp(way[k + 1]); settle(s);
      s.tap(g.btn.undo.x, g.btn.undo.y); settle(s);
      t.check(JSON.stringify(g.state) === before && g.tTo === g.state.t, 'UNDO did not put the drifting pads back');
    }
  }
  s.run(2, (sh) => sh.cleared > 0);
  t.check(s.cleared === 1, 'the pond with a drifting pad did not clear');
  t.check(rode >= 1, 'the way through never rode the drifting pad');
}

t.done(`${runs} ponds finished after a real mistake; hops, sinking, UNDO (3 a pond from pond 6), RESTART, the lotus clock, the lotus, taps, the seed, the pad types and the drifting pads all check out`);
