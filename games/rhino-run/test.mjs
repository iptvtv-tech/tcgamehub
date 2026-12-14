// node games/rhino-run/test.mjs
// Plays the real Rhino Run headless (tools/lib/headless.mjs) and proves:
//   1 · every trail can be finished after a real mistake (the benchmark's bot runs into a tree, then plays
//       on), with the game's rules holding at every step
//   2 · trot and charge: a charge runs faster and turns much more stiffly than a trot; with no steer the
//       rhino eases back to straight up; it never turns past A_MAX
//   3 · stamina: a charge runs dry after CHARGE_T s and can't start again until the bar is back to TIRED_AT
//   4 · a bamboo wall: a charge smashes it (and scores); met at a trot it is a bonk: knocked back, dazed,
//       never a life, and the wall still stands
//   5 · a tree is a crash: one life, back to the last salt lick (or the start), walls past it stand again
//   6 · the thicket at the trail's edges only scrapes: never a life
//   7 · mud slows the rhino to MUD_K and won't let it charge
//   8 · melons, salt licks and the waterhole score; the waterhole finishes the trail with its badges
//       (Not a Scratch only without a crash)
//   9 · the same seed builds the same trail (Daily Challenge)
//  10 · on a phone a finger on ◀ / ▶ steers and one on CHARGE charges, and the buttons keep clear of the
//       screen's side edges
//  14 · stampede trails (5, 10, 15, 20 only): the herd runs at herdK × a trot and never stops; a rhino that only
//       trots is trampled (one life, back to the salt lick with the herd STAMP_GAP behind); one that charges
//       whenever its bar is full keeps ahead, and outrunning it pays a bonus and Outran the Herd
//  11 · boulders: none before ROCK_FROM; a charge smashes one (and scores, Rock Breaker after three); a trot
//       into one is a bonk (no life, the boulder stands); steering round one is fine; a crash brings it back
//  12 · pit traps: none before PIT_FROM; a fall is a crash (one life, back to the salt lick) even at a
//       charge; brushing past the rim is safe
//  13 · the pace: beating it pays PACE_PTS × level a second under (and Thundering Hooves from trail 3);
//       finishing behind it pays nothing extra; charging can beat it on a real trail
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { STAMPEDE, STAMP_GAP, herdK, fleeFor, ROCK_FROM, PIT_FROM, PIT_PAD, PACE_PTS, paceOf, nextBlock, W, R, A_MAX, CHARGE_K, CHARGE_T, TIRED_AT, MUD_K, WALL_D, bonkBack, FINAL_LEVEL, lineAt, edgesAt, makeTrail } from './world.js';

const G = await loadGame('rhino-run');
const B = (await import('./bench.mjs')).default;
const t = reporter('rhino-run');
const badges = (s) => { const got = []; const u = s.unlock; s.unlock = (id) => { got.push(id); return u?.call(s, id); }; return got; };

// ── 1 · finishable after a real mistake ──
for (let level = 1; level <= FINAL_LEVEL; level++) {
  for (let seed = 1; seed <= 2; seed++) {
    const r = botPlay(G, B, { level, seed });
    t.check(r.cleared, `trail ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `trail ${level} seed ${seed}: the mistake never happened`);
  }
}

/** A trail with nothing on it but its edges (to test the rhino on its own). */
function bare(level = 1, seed = 3) {
  const s = G.start({ seed, level, unlimited: true }), g = s.game, tr = g.trail;
  tr.trees.length = 0; tr.walls.length = 0; tr.rocks.length = 0; tr.pits.length = 0; tr.mud.length = 0; tr.melons.length = 0;
  for (let i = 0; i < tr.line.length; i++) { tr.line[i] = W / 2; tr.edgeL[i] = 40; tr.edgeR[i] = W - 40; }
  g.sim.p.x = W / 2;
  return { s, g };
}

// ── 2 · trot and charge ──
{
  const { s, g } = bare(), p = g.sim.p, trot = g.trail.trot;
  s.run(0.5);
  t.check(Math.abs(p.v - trot) < 1, `a trot runs at ${p.v.toFixed(0)} px/s (want ${trot})`);
  s.hold(['right']); s.run(0.15); const aTrot = p.a;
  s.hold([]); s.run(1.5);
  t.check(Math.abs(p.a) < 0.02, `with no steer the trot did not ease back straight (a ${p.a.toFixed(2)})`);
  s.hold(['action']); s.run(0.6);
  t.check(p.charging && Math.abs(p.v - trot * CHARGE_K) < 1, `a charge runs at ${p.v.toFixed(0)} px/s (want ${(trot * CHARGE_K).toFixed(0)})`);
  s.hold(['action', 'right']); s.run(0.15); const aCharge = p.a;
  t.check(aTrot > 3 * aCharge && aCharge > 0, `a charge should turn much more stiffly than a trot (0.15 s: trot ${aTrot.toFixed(2)}, charge ${aCharge.toFixed(2)} rad)`);
  s.hold(['up']); s.run(0.1);
  t.check(p.charging, '↑ does not charge');
  const { s: s2, g: g2 } = bare(); let most = 0;
  s2.hold(['left']); s2.run(3, () => { most = Math.max(most, Math.abs(g2.sim.p.a)); return false; });
  t.check(most <= A_MAX + 1e-9, `the rhino turned ${most.toFixed(2)} rad (most ${A_MAX})`);
}

// ── 3 · stamina ──
{
  const { s, g } = bare(), p = g.sim.p;
  s.hold(['action']); let ranFor = 0;
  s.run(CHARGE_T + 1, () => { if (p.charging) ranFor += 1 / 120; return p.tired; });
  t.check(Math.abs(ranFor - CHARGE_T) < 0.05 && p.tired && !p.charging, `a charge ran ${ranFor.toFixed(2)} s on a full bar (want ${CHARGE_T}) and then tired`);
  s.run(0.3);
  t.check(!p.charging, 'a tired rhino charged again before its bar came back');
  s.run(3, () => p.charging);
  t.check(p.charging && p.stam >= TIRED_AT - 0.01 && p.stam < TIRED_AT + 0.05, `the charge came back at ${p.stam.toFixed(2)} of the bar (want ${TIRED_AT})`);
}

// ── 4 · bamboo walls ──
{
  const { s, g } = bare(), sim = g.sim, p = sim.p, got = badges(s);
  const w = { z: 700, x0: 30, x1: W - 30 }; g.trail.walls.push(w);
  const lives = s.lives, sc = s.score;
  s.run(4, () => p.z > 600);
  s.run(1, () => p.stun > 0);
  t.check(p.stun > 0 && Math.abs(p.z - (w.z - R - bonkBack(g.trail))) < 1 && !sim.broken.has(w) && s.lives === lives, `a trot into a wall should bonk (knocked back, dazed, no life; z ${p.z.toFixed(0)}, lives ${s.lives}/${lives})`);
  s.run(1); s.hold(['action']);
  s.run(3, () => sim.broken.has(w));
  t.check(sim.broken.has(w) && s.score > sc && got.includes('smash') && s.lives === lives, 'a charge did not smash the wall (or it scored nothing)');
  s.hold([]); s.run(0.5);
  t.check(p.z > w.z + WALL_D, 'the rhino did not run on through the smashed wall');
}

// ── 5 · trees: a crash ──
{
  const { s, g } = bare(1, 4), sim = g.sim, p = sim.p, tr = g.trail;
  const lick = tr.licks[0];
  t.check(!!lick, 'trail 1 has no salt lick');
  const w = { z: lick.z + 400, x0: 30, x1: W - 30 }; tr.walls.push(w);
  tr.trees.push({ x: W / 2, z: w.z + 300, r: 24 });
  s.run(20, () => p.z > w.z - 240);
  s.hold(['action']); s.run(3, () => sim.broken.has(w));
  t.check(sim.broken.has(w), 'set-up: the wall past the salt lick was not smashed');
  s.hold([]);
  const lives = s.lives;
  s.run(5, () => sim.lost > 0);
  s.run(3, () => s.state === 'playing' && !sim.crashed);
  t.check(s.lives === lives - 1, `a tree cost ${lives - s.lives} lives (want 1)`);
  const q = sim.p;   // a fresh start makes a fresh rhino
  t.check(Math.abs(q.z - lick.z) < 5 && Math.abs(q.x - lineAt(tr, lick.z)) < 2, `after a crash the rhino did not start again at the salt lick (z ${q.z.toFixed(0)}, lick ${lick.z})`);
  t.check(!sim.broken.has(w), 'a wall past the salt lick stayed smashed after the crash');
  const { s: s2, g: g2 } = bare(1, 5);
  g2.trail.trees.push({ x: W / 2, z: 400, r: 24 });
  s2.run(5, () => g2.sim.lost > 0); s2.run(3, () => s2.state === 'playing' && !g2.sim.crashed);
  t.check(Math.abs(g2.sim.p.z) < 5, `a crash before the first salt lick should start at the start (z ${g2.sim.p.z.toFixed(0)})`);
}

// ── 6 · the thicket only scrapes ──
{
  const { s, g } = bare(), p = g.sim.p, lives = s.lives;
  s.hold(['left']); let outside = 0;
  s.run(4, () => { const [l] = edgesAt(g.trail, p.z); if (p.x < l + R - 0.5) outside++; return false; });
  t.check(outside === 0 && s.lives === lives && Math.abs(p.x - (40 + R)) < 6, `steering into the thicket should only scrape along it (x ${p.x.toFixed(0)}, lives ${s.lives}/${lives})`);
}

// ── 7 · mud ──
{
  const { s, g } = bare(), p = g.sim.p, trot = g.trail.trot;
  g.trail.mud.push({ x: W / 2, z: 600, rx: 120, rz: 200 });
  s.hold(['action']);
  s.run(5, () => p.z > 560);
  s.run(0.4);
  t.check(p.mud && !p.charging && Math.abs(p.v - trot * MUD_K) < 2, `in the mud: charging ${p.charging}, ${p.v.toFixed(0)} px/s (want ${(trot * MUD_K).toFixed(0)}, no charge)`);
  s.run(5, () => p.z > 820);
  s.run(0.5);
  t.check(p.charging, 'the charge did not come back out of the mud');
}

// ── 8 · scoring and the waterhole ──
{
  const s = G.start({ seed: 6, level: 4, unlimited: true }), g = s.game, got = badges(s);
  const r = botPlay(G, B, { level: 4, seed: 6, mistake: false });
  t.check(r.cleared && r.deaths === 0, `set-up: the expert did not run trail 4 cleanly (${why(r)})`);
  const s2 = r.shell, tr = s2.game.trail;
  t.check(tr.melons.filter((m) => m.got).length >= tr.melons.length * 0.8, `the expert ate only ${tr.melons.filter((m) => m.got).length}/${tr.melons.length} melons on the line`);
  // the waterhole on a bare trail, after a crash: no Not a Scratch
  const { s: s3, g: g3 } = bare(3, 7), got3 = badges(s3);
  g3.trail.trees.push({ x: W / 2, z: 300, r: 24 });
  s3.run(5, () => g3.sim.lost > 0); s3.run(3, () => s3.state === 'playing' && !g3.sim.crashed);
  g3.trail.trees.length = 0;
  s3.run(60, () => s3.cleared);
  t.check(s3.cleared && got3.includes('waterhole') && !got3.includes('clean'), `waterhole after a crash: cleared ${s3.cleared}, badges ${got3}`);
  const { s: s4, g: g4 } = bare(3, 8), got4 = badges(s4); let sc = 0, licks = 0;
  s4.run(60, () => { if (g4.sim.lick > licks) { licks = g4.sim.lick; } return s4.cleared; });
  t.check(s4.cleared && got4.includes('waterhole') && got4.includes('clean') && licks > 0, `a clean run on trail 3: badges ${got4}`);
  void g; void got; void sc;
}

// ── 9 · seeded ──
{
  const rng = (seed) => { let x = seed >>> 0; const f = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); return { range: (a, b) => a + (b - a) * f(), chance: (p) => f() < p, next: f }; };
  const a = makeTrail(9, rng(42)), b = makeTrail(9, rng(42)), c = makeTrail(9, rng(43));
  t.check(JSON.stringify(a) === JSON.stringify(b), 'the same seed built two different trails');
  t.check(JSON.stringify(a) !== JSON.stringify(c), 'two seeds built the same trail');
  const s1 = G.start({ seed: 77, level: 6 }), s2 = G.start({ seed: 77, level: 6 });
  t.check(JSON.stringify(s1.game.trail) === JSON.stringify(s2.game.trail), 'the game built two different trails from one seed');
}

// ── 10 · phone buttons ──
{
  const { s, g } = bare();
  s.coarse = true; g.layout();
  const C = g.ctl;
  for (const k of ['left', 'right', 'charge']) t.check(C[k].x - C[k].r >= 26 && C[k].x + C[k].r <= W - 26, `the ${k} button is within 26 px of a side edge`);
  s.pointerDown(C.right.x, C.right.y); s.run(0.15);
  t.check(g.sim.p.a > 0.2, 'a finger on ▶ did not steer right');
  s.pointerUp(); s.run(1);
  s.pointerDown(C.charge.x, C.charge.y); s.run(0.4);
  t.check(g.sim.p.charging, 'a finger on CHARGE did not charge');
  s.pointerUp(); s.run(0.1);
  t.check(!g.sim.p.charging, 'the charge went on after the finger lifted');
  s.pointerDown(W / 2, 300); s.run(0.3);
  t.check(!g.sim.p.charging, 'on a phone a finger on the picture charged (only CHARGE should)');
  s.pointerUp();
  // on a computer the mouse button held charges
  const { s: s5, g: g5 } = bare();
  s5.pointerDown(W / 2, 300); s5.run(0.4);
  t.check(g5.sim.p.charging, 'on a computer holding the mouse button did not charge');
  s5.pointerUp();
}

// ── 11 · boulders ──
{
  for (let L = 1; L < ROCK_FROM; L++) t.check(G.start({ seed: 2, level: L }).game.trail.rocks.length === 0, `boulders on trail ${L} (from ${ROCK_FROM})`);
  t.check(G.start({ seed: 2, level: ROCK_FROM + 3 }).game.trail.rocks.length > 0, `no boulders on trail ${ROCK_FROM + 3}`);
  const { s, g } = bare(4), sim = g.sim, got = badges(s), lives = s.lives;
  const rocks = [600, 1100, 1600].map((z) => ({ x: W / 2, z, r: 26 }));
  g.trail.rocks.push(...rocks);
  t.check(nextBlock(g.trail, 0).rock === rocks[0], 'nextBlock does not find the first boulder');
  s.run(5, () => sim.p.stun > 0);
  t.check(sim.p.stun > 0 && !sim.broken.has(rocks[0]) && s.lives === lives, 'a trot into a boulder should bonk it (no life, it stands)');
  s.run(1); const sc = s.score;
  s.hold(['action']); s.run(2, () => sim.broken.has(rocks[0]));
  t.check(sim.broken.has(rocks[0]) && s.score > sc, 'a charge did not smash the boulder (or scored nothing)');
  s.hold([]);
  for (const o of rocks.slice(1)) { s.run(10, () => sim.p.z > o.z - o.r - 200); s.hold(['action']); s.run(2, () => sim.broken.has(o)); s.hold([]); s.run(0.4); }
  t.check(rocks.every((o) => sim.broken.has(o)) && got.includes('rocks'), `three boulders smashed: Rock Breaker ${got.includes('rocks')}`);
  // steering round
  const { s: s2, g: g2 } = bare(4, 9);
  g2.trail.rocks.push({ x: W / 2, z: 700, r: 26 });
  s2.run(10, () => g2.sim.p.z > 450); s2.hold(['left']); s2.run(0.25); s2.hold([]);
  s2.run(3, () => g2.sim.p.z > 800);
  t.check(g2.sim.p.z > 800 && g2.sim.p.stun <= 0 && s2.livesLost === 0, `steering round a boulder should get past it (z ${g2.sim.p.z.toFixed(0)})`);
}

// ── 12 · pit traps ──
{
  for (let L = 1; L < PIT_FROM; L++) t.check(G.start({ seed: 3, level: L }).game.trail.pits.length === 0, `pits on trail ${L} (from ${PIT_FROM})`);
  t.check(G.start({ seed: 3, level: PIT_FROM + 4 }).game.trail.pits.length > 0, `no pits on trail ${PIT_FROM + 4}`);
  const { s, g } = bare(6, 10), lives = s.lives;
  g.trail.pits.push({ x: W / 2, z: 500, rx: 36, rz: 28 });
  s.hold(['action']); s.run(5, () => g.sim.lost > 0);
  s.hold([]); s.run(3, () => s.state === 'playing' && !g.sim.crashed);
  t.check(s.lives === lives - 1 && Math.abs(g.sim.p.z) < 5, `a charge into a pit should cost one life and start again (lives ${s.lives}/${lives}, z ${g.sim.p.z.toFixed(0)})`);
  const { s: s2, g: g2 } = bare(6, 11);
  g2.trail.pits.push({ x: W / 2 + 36 + R * PIT_PAD + 3, z: 500, rx: 36, rz: 28 });     // its rim just clear of the rhino's middle
  s2.run(4, () => g2.sim.p.z > 600);
  t.check(g2.sim.lost === 0 && g2.sim.p.z > 600, 'brushing past a pit\'s rim cost a life');
}

// ── 13 · the pace ──
{
  const { s, g } = bare(5, 12), got = badges(s);
  s.hold(['action']); let sc0 = 0;
  s.run(60, () => { if (g.sim.done && !sc0) sc0 = 1; return s.cleared; });
  t.check(s.cleared && got.includes('pace'), `charging up a bare trail did not beat the pace (time ${g.sim.time.toFixed(1)} s, pace ${paceOf(g.trail).toFixed(1)} s)`);
  // the same trail at a trot: behind the pace, so the bonus is missing
  const { s: s2, g: g2 } = bare(5, 12), got2 = badges(s2);
  s2.run(60, () => s2.cleared);
  t.check(s2.cleared && !got2.includes('pace') && g2.sim.time > paceOf(g2.trail), 'a trot beat the pace');
  t.check(s.score - s2.score >= PACE_PTS * 5, `beating the pace paid ${s.score - s2.score} more (want at least ${PACE_PTS * 5})`);
}

// ── 14 · stampede ──
{
  for (let L = 1; L <= FINAL_LEVEL; L++) t.check(G.start({ seed: 4, level: L }).game.trail.stampede === STAMPEDE.includes(L), `trail ${L}: stampede ${!STAMPEDE.includes(L) ? 'where there should be none' : 'missing'}`);
  const { s, g } = bare(10, 13), sim = g.sim, tr = g.trail, lives = s.lives;
  tr.stampede = true; sim.start(0);
  t.check(Math.abs(sim.herd + STAMP_GAP) < 1e-6, `the herd sets off ${-sim.herd} px behind (want ${STAMP_GAP})`);
  const h0 = sim.herd; s.run(1);
  t.check(Math.abs((sim.herd - h0) - tr.trot * herdK(10)) < 3, `the herd ran ${(sim.herd - h0).toFixed(0)} px in a second (want ${(tr.trot * herdK(10)).toFixed(0)})`);
  s.run(30, () => sim.lost > 0);
  t.check(sim.lost === 1 && sim.trampled, 'a trotting rhino was never trampled');
  s.run(3, () => s.state === 'playing' && !sim.crashed);
  const lick = tr.licks.filter((k) => k.z <= sim.p.z + 1).pop();
  t.check(s.lives === lives - 1 && Math.abs(sim.herd - (sim.p.z - STAMP_GAP)) < 5, `after the trampling: lives ${s.lives}/${lives}, herd ${(sim.p.z - sim.herd).toFixed(0)} px behind (want ${STAMP_GAP})`);
  void lick;
  // charging whenever the bar is full keeps ahead, and pays
  const { s: s2, g: g2 } = bare(10, 14), got = badges(s2), hold = { on: false };
  g2.trail.stampede = true; g2.sim.start(0);
  s2.run(90, () => { const p = g2.sim.p; s2.hold(fleeFor(p, null, hold) ? ['action'] : []); return s2.cleared || g2.sim.lost > 0; });
  t.check(s2.cleared && g2.sim.lost === 0 && got.includes('stampede'), `charging on a full bar did not outrun the herd (cleared ${s2.cleared}, trampled ${g2.sim.lost})`);
}

t.done();
