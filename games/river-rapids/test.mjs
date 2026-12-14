// node games/river-rapids/test.mjs
// Plays the real River Rapids 3D headless (tools/lib/headless.mjs) and proves:
//   1 · every river can be finished after a real mistake (the benchmark's bot paddles into a rock, then
//       plays on), with the game's rules holding at every step
//   2 · the two paddles: holding a direction swings the raft's nose that way and the current ferries it
//       across (never past TURN_LIM, never faster than FERRY); letting go, the current swings it straight
//   3 · a rock flips the raft: one life, and it starts again at the last flag it passed (or the put-in),
//       with clear water ahead
//   4 · a bank only bumps the raft back out and slows it for a moment: never a life
//   5 · flags and mangoes score; the landing finishes the river, with its badges (and Dry Fur only
//       without a flip)
//   6 · the same seed builds the same river (Daily Challenge)
//   7 · on a phone a finger on ◀ or ▶ steers, and the buttons keep clear of the screen's side edges
//   8 · reading the water: a tongue speeds the raft up and scores, an eddy slows it and draws it in, a rock's
//       pillow pushes it off, a bend pushes it to the outside; none of them from before its level
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { halfAt, lineAt, paddleFor, followSpeed, waterAt, bendAt, FERRY, TURN_LIM, PR, CLEAR, FINAL_LEVEL, TONGUE_K, TONGUE_FROM, EDDY_FROM, EDDY_K } from './world.js';

const G = await loadGame('river-rapids');
const B = (await import('./bench.mjs')).default;
const t = reporter('river-rapids');
const badges = (s) => { const got = []; const u = s.unlock; s.unlock = (id) => { got.push(id); return u?.call(s, id); }; return got; };

// ── 1 · finishable after a real mistake ──
for (let level = 1; level <= FINAL_LEVEL; level++) {
  for (let seed = 1; seed <= 2; seed++) {
    const r = botPlay(G, B, { level, seed });
    t.check(r.cleared, `river ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `river ${level} seed ${seed}: the mistake never happened`);
  }
}

/** A river with no rocks or mangoes (to test steering and banks on their own). */
function bare(level = 1, seed = 3) {
  const s = G.start({ seed, level, unlimited: true }), g = s.game;
  g.river.rocks.length = 0; g.river.fruit.length = 0; g.sim.next = 0;
  return { s, g };
}

// ── 2 · the two paddles ──
{
  const { s, g } = bare(), p = g.sim.p, x0 = p.x;
  let fastest = 0, most = 0;
  s.hold(['right']); s.run(0.15);
  t.check(p.th > 0.05 && p.x - x0 < 0.1, `a stroke on the left did not swing the nose right before the raft moved (th ${p.th.toFixed(2)})`);
  s.run(0.6, () => { fastest = Math.max(fastest, Math.abs(p.vx)); most = Math.max(most, Math.abs(p.th)); return false; });
  t.check(p.x > x0 + 0.8, `holding right did not ferry the raft right (${x0.toFixed(2)} → ${p.x.toFixed(2)})`);
  t.check(fastest <= FERRY + 1e-9 && most <= TURN_LIM + 1e-9, `the raft turned ${most.toFixed(2)} rad / crossed at ${fastest.toFixed(2)} m/s`);
  s.hold([]);
  const om0 = p.om; s.run(0.05);
  t.check(Math.abs(p.th) > 0.1, 'the raft straightened at once (it should keep turning a little, then swing straight)');
  s.run(5);
  t.check(Math.abs(p.th) < 0.05 && Math.abs(p.vx) < 0.3, `letting go did not let the current swing the raft straight (th ${p.th.toFixed(2)}, vx ${p.vx.toFixed(2)})`);
  const x1 = p.x; s.hold(['left']); s.run(0.75);
  t.check(p.x < x1 - 0.8, 'holding left did not ferry the raft left');
  s.hold([]);
}

/** Paddle along the safe line (the checker's own way down every river). */
const alongLine = (s, g) => { const p = g.sim.p, r = g.river, z = p.z + p.v * 0.15, d = paddleFor(p, followSpeed(p, lineAt(r, z), lineAt(r, z + 1) - lineAt(r, z))); s.hold(d < 0 ? ['left'] : d > 0 ? ['right'] : []); };
/** Paddle at the next rock. */
const atRock = (s, g) => { const p = g.sim.p, o = g.river.rocks.find((q) => q.z > p.z + 1); const d = o ? paddleFor(p, followSpeed(p, o.x, 0)) : 0; s.hold(d < 0 ? ['left'] : d > 0 ? ['right'] : []); };

// ── 3 · a rock flips the raft ──
{
  const s = G.start({ seed: 5, level: 3, unlimited: true }), g = s.game, r = g.river;
  // let it pass the first flag on the safe line, then paddle into the next rock
  const f1 = r.flags[0];
  s.run(60, () => { alongLine(s, g); return g.sim.p.z > f1.z + 5; });
  t.check(f1.passed, 'the first flag was not passed on the safe line');
  const lost = s.livesLost;
  s.run(30, () => { if (s.state !== 'playing') return true; atRock(s, g); return s.livesLost > lost; });
  s.hold([]);
  t.check(s.livesLost === lost + 1, `paddling into a rock cost ${s.livesLost - lost} lives`);
  s.run(3, () => s.state === 'playing' && !g.sim.flipped);
  const p = g.sim.p;
  t.check(Math.abs(p.z - f1.z) < 0.5, `after the flip the raft started at ${p.z.toFixed(1)} m, not the flag at ${f1.z} m`);
  t.check(!r.rocks.some((o) => o.z > p.z && o.z < p.z + CLEAR - 1), 'no clear water after the restart');
}

// ── 4 · a bank only bumps ──
{
  const { s, g } = bare(4), p = g.sim.p;
  s.run(1);
  let bumped = false, slowest = Infinity;
  s.hold(['left']); s.run(3, () => { if (Math.abs(p.x) >= halfAt(g.river, p.z) - PR - 1e-6) bumped = true; slowest = Math.min(slowest, p.v); return false; });
  s.hold([]);
  t.check(bumped, 'steering left for 3 s never reached the bank');
  t.check(s.livesLost === 0, 'a bank cost a life');
  t.check(slowest < g.river.v * 0.9, 'a bank did not slow the raft');
  t.check(Math.abs(p.x) <= halfAt(g.river, p.z) - PR + 1e-6, 'the raft went into the bank');
  s.run(2);
  t.check(Math.abs(p.v - g.river.v) < 1e-6, 'the raft did not pick up the current again after the bump');
}

// ── 5 · scoring and the landing ──
{
  const s = G.start({ seed: 8, level: 2 }), g = s.game, r = g.river, got = badges(s);
  const level = s.level;
  let score0 = s.score, flagged = false, fruit = false;
  s.run(120, () => {
    alongLine(s, g);
    if (!flagged && r.flags[0].passed) { flagged = s.score > score0; }
    if (!fruit && r.fruit.some((q) => q.got)) fruit = true;
    return s.level > level || s.cleared > 0;
  });
  s.hold([]);
  t.check(flagged, 'passing a flag did not score');
  t.check(fruit, 'no mango picked up on the safe line');
  t.check(s.cleared > 0 || s.level > level, 'reaching the landing did not finish the river');
  t.check(got.includes('landing'), 'no Safe Landing badge');
  t.check(got.includes('clean'), 'no Dry Fur badge for a river without a flip');
  t.check(s.livesLost === 0, 'the safe line flipped the raft');
}
{
  // a flip on the way: no Dry Fur
  const s = G.start({ seed: 8, level: 1 }), g = s.game, r = g.river, got = badges(s);
  const level = s.level; let flipped = false;
  s.run(120, () => {
    const p = g.sim.p;
    if (!flipped && s.state === 'playing') atRock(s, g);
    else alongLine(s, g);
    if (s.livesLost) flipped = true;
    return s.level > level || s.cleared > 0;
  });
  t.check(flipped && (s.cleared > 0 || s.level > level), 'did not finish a river after a flip');
  t.check(got.includes('landing') && !got.includes('clean'), 'Dry Fur was given after a flip');
}

// ── 6 · the same seed builds the same river ──
{
  const a = G.start({ seed: 42, level: 7 }).game.river, b = G.start({ seed: 42, level: 7 }).game.river, c = G.start({ seed: 43, level: 7 }).game.river;
  const key = (r) => JSON.stringify([r.len, r.rocks.map((o) => [o.z, o.x, o.r]), r.narrows, r.line.slice(0, 200)]);
  t.check(key(a) === key(b), 'the same seed built two different rivers');
  t.check(key(a) !== key(c), 'two seeds built the same river');
}

// ── 7 · touch buttons ──
for (const bottom of [0, 220]) {
  const s = G.start({ seed: 2, level: 1, unlimited: true }), g = s.game;
  s.coarse = true; s.bands = { top: 0, bottom }; g.onBandsChange?.();
  for (const k of ['left', 'right']) {
    const c = g.ctl[k];
    t.check(c.x - c.r >= 26 && c.x + c.r <= 480 - 26, `the ${k} button (band ${bottom}) is within 26 px of the screen's side`);
  }
  g.river.rocks.length = 0; g.sim.next = 0;
  const p = g.sim.p, x0 = p.x;
  s.pointerDown(g.ctl.left.x, g.ctl.left.y); s.run(0.5); s.pointerUp();
  t.check(p.x < x0 - 0.5, `a finger on ◀ did not steer left (band ${bottom})`);
  s.run(5);
  const x1 = p.x;
  s.pointerDown(g.ctl.right.x, g.ctl.right.y); s.run(0.5);
  t.check(p.x > x1 + 0.5, `a finger on ▶ did not steer right (band ${bottom})`);
  s.input.pointers.clear(); s.run(5);
  t.check(Math.abs(p.vx) < 0.3 && Math.abs(p.th) < 0.05, 'a lost finger kept paddling');
}

// ── 8 · reading the water ──
{
  // no tongues before their level, no eddies before theirs; both show up after
  let tongues = 0, eddies = 0;
  for (let level = 1; level <= FINAL_LEVEL; level++) for (let seed = 1; seed <= 3; seed++) {
    const r = G.start({ seed, level }).game.river;
    if (level < TONGUE_FROM) t.check(!r.tongues.length, `river ${level} has a tongue before level ${TONGUE_FROM}`);
    if (level < EDDY_FROM) t.check(!r.eddies.length, `river ${level} has an eddy before level ${EDDY_FROM}`);
    tongues += r.tongues.length; eddies += r.eddies.length;
  }
  t.check(tongues > 20 && eddies > 10, `too little water to read (${tongues} tongues, ${eddies} eddies)`);
}
{
  // a tongue: faster than the river, and it scores while the raft rides it
  const s = G.start({ seed: 4, level: 6 }), g = s.game, r = g.river, tg = r.tongues[0];
  t.check(!!tg, 'river 6 seed 4 has no tongue');
  let fastest = 0, onIt = 0, score0 = 0;
  s.run(120, () => {
    alongLine(s, g);
    const p = g.sim.p;
    if (p.z < tg.z0) score0 = s.score;
    if (p.water?.tongue === tg) { onIt += 1 / 120; fastest = Math.max(fastest, p.v); }
    return p.z > tg.z1 + 1 || s.livesLost > 0;
  });
  s.hold([]);
  t.check(onIt > 0.5, `the safe line did not ride the tongue (${onIt.toFixed(2)} s on it)`);
  t.check(fastest > r.v * 1.12 && fastest <= r.v * TONGUE_K + 1e-6, `on the tongue the raft went ${fastest.toFixed(2)} m/s on a ${r.v.toFixed(2)} m/s river`);
  t.check(s.score > score0, 'riding the tongue did not score');
}
{
  // an eddy: slower, and it draws the raft towards its middle
  let found = null;
  for (let level = EDDY_FROM; level <= FINAL_LEVEL && !found; level++) for (let seed = 1; seed <= 6 && !found; seed++) {
    const r = G.start({ seed, level }).game.river; if (r.eddies.length) found = { r, e: r.eddies[0] };
  }
  t.check(!!found, 'no river has an eddy');
  if (found) {
    const { r, e } = found, z = (e.z0 + e.z1) / 2;
    const w = waterAt(r, e.x + Math.sign(-e.x || 1) * (e.w * 0.8), z), mid = waterAt(r, e.x, z);
    t.check(w.eddy === e && w.k <= EDDY_K + 1e-9, 'inside an eddy the water is not slower');
    const toward = Math.sign(e.x - (e.x + Math.sign(-e.x || 1) * (e.w * 0.8)));
    const bend = waterAt({ ...r, eddies: [] }, e.x + Math.sign(-e.x || 1) * (e.w * 0.8), z).push;
    t.check(Math.sign(w.push - bend) === toward, 'an eddy does not draw the raft in');
    t.check(Math.abs(mid.k - EDDY_K) < 1e-9, 'the middle of an eddy is not slow');
  }
}
{
  // a pillow: just upstream of a rock the water pushes the raft off to the side it is on
  const r = G.start({ seed: 5, level: 5 }).game.river, o = r.rocks[3], plain = { ...r, eddies: [], tongues: [], rocks: [] };
  const left = waterAt({ ...r, eddies: [], tongues: [] }, o.x - 0.6, o.z - o.r - 0.5).push - waterAt(plain, o.x - 0.6, o.z - o.r - 0.5).push;
  const right = waterAt({ ...r, eddies: [], tongues: [] }, o.x + 0.6, o.z - o.r - 0.5).push - waterAt(plain, o.x + 0.6, o.z - o.r - 0.5).push;
  t.check(left < -0.3 && right > 0.3, `a rock's pillow does not push the raft off (left ${left.toFixed(2)}, right ${right.toFixed(2)})`);
}
{
  // a bend pushes to the outside: where the river curves one way the push points the other
  const r = G.start({ seed: 6, level: 9 }).game.river, plain = { ...r, eddies: [], tongues: [], rocks: [] };
  let agree = 0, n = 0;
  for (let z = 20; z < r.len - 20; z += 5) {
    const c = bendAt(r, z + 6) - 2 * bendAt(r, z) + bendAt(r, z - 6), push = waterAt(plain, 0, z).push;
    if (Math.abs(c) > 0.05) { n++; if (Math.sign(push) === -Math.sign(c)) agree++; }
  }
  t.check(n > 5 && agree === n, `a bend did not push the raft to its outside (${agree}/${n})`);
}

t.done();
