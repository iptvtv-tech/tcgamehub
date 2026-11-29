// node games/obsidian-bridge/test.mjs
// Plays the real Obsidian Bridge headless (tools/lib/headless.mjs) and proves:
//   1 · every bridge can be finished after a real mistake: the benchmark's builder lays only the
//       road and presses GO (it snaps: a life lost), then builds the rest and gets across, with the
//       rules checked after every step
//   2 · the building rules: a beam starts from a joint or an anchor, is at most MAX_LEN long, never
//       goes into or through the rock, never takes the bridge over budget; the same two points with
//       another material swap it; ERASE and UNDO; tap-then-tap building; carrying on from the end
//   3 · the physics: with no bridge, or a road on its own, the cart ends in the lava (the road
//       snaps); the level's own bridge gets across with nothing snapping, and with a cart a quarter
//       heavier too; anchors never move; a snapped beam stays snapped
//   4 · lives: a failed crossing costs exactly one life and puts you back in the workshop with the
//       bridge as it was; STOP goes back without losing one; GO with nothing built does nothing
//   5 · points and stars: at par three stars and the bonus; well over par one star
//   6 · the picture: a frame draws without an error while building, crossing, falling and across
//   7 · phone buttons: inside the picture, clear of the screen's side edges, and each tap hits its
//       own button
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { Design, cross, BridgeSim, MAX_LEN, MATS, beamCost } from './physics.js';

const G = await loadGame('obsidian-bridge');
const B = (await import('./bench.mjs')).default;
const t = reporter('obsidian-bridge');
const S = 30, TOP = 40, sx = (x) => x * S, sy = (y) => TOP + y * S;
const drag = (s, a, b) => { s.pointerDown(sx(a[0]), sy(a[1])); s.pointerMove(sx(b[0]), sy(b[1])); s.pointerUp(sx(b[0]), sy(b[1])); };
const tapBtn = (s, k) => { const q = s.game.btn[k]; s.tap(q.x + q.w / 2, q.y + q.h / 2); };
/** Lay a level's own bridge straight into the design (in an order where each beam starts at a joint). */
const buildOurs = (d, L, only = () => true) => {
  const todo = L.ours.filter(only);
  for (let guard = 0; todo.length && guard < 999; guard++) {
    const i = todo.findIndex((b) => d.hasJoint(b.a) || d.hasJoint(b.b));
    if (i < 0) break;
    const b = todo.splice(i, 1)[0]; d.place(b.a, b.b, b.mat);
  }
  return d;
};
const run = (s, secs, until) => { for (let i = 0; i < secs / STEP; i++) { s.tick(); if (until?.(s)) return true; } return false; };

// ── 1 · every bridge, after a real mistake ──
let runs = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  for (const seed of [1, 2]) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `bridge ${level} seed ${seed}: not finished after a real mistake (${why(r)})`);
    t.check(!r.broken, `bridge ${level} seed ${seed}: rule broken: ${r.broken}`);
    t.check(r.shell.livesLost === 1, `bridge ${level} seed ${seed}: the road-only mistake cost ${r.shell.livesLost} lives (it should cost one)`);
  }
}

// ── 2 · building ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game, d = () => g.design;
  drag(s, [8, 6], [8, 7]);
  t.check(d().beams.length === 0, 'a beam started in mid-air (not from a joint)');
  drag(s, [6, 8], [8, 6]);
  t.check(d().beams.length === 0, `a ${Math.hypot(2, 2).toFixed(2)} m beam went in (at most ${MAX_LEN})`);
  drag(s, [6, 8], [5, 9]);
  t.check(d().beams.length === 0, 'a beam went into the rock');
  drag(s, [6, 8], [8, 8]);
  t.check(d().beams.length === 1 && d().beams[0].mat === 'road' && d().cost() === beamCost([6, 8], [8, 8], 'road'), `a 2 m road from an anchor did not go in (${d().beams.length} beams)`);
  t.check(g.sel && g.sel[0] === 8 && g.sel[1] === 8, 'after a beam, building does not carry on from its end');
  // tap the end: carries on from (8,8)
  s.tap(sx(10), sy(8));
  t.check(d().beams.length === 2, 'tapping a point after a beam did not lay the next one from its end');
  // the same two points with BEAM swap the material
  tapBtn(s, 'beam'); drag(s, [8, 8], [10, 8]);
  t.check(d().beams.length === 2 && d().beams.find((b) => b.a[0] === 8 && b.b[0] === 10)?.mat === 'beam', 'building over a road with BEAM did not swap it');
  tapBtn(s, 'undo');
  t.check(d().beams.find((b) => b.a[0] === 8 && b.b[0] === 10)?.mat === 'road', 'UNDO did not bring the road back');
  // tap one joint, then another
  tapBtn(s, 'beam'); s.tap(sx(6), sy(10)); s.tap(sx(7), sy(9));
  t.check(d().find([6, 10], [7, 9]) >= 0, 'tap a joint, then a point: no beam');
  // erase
  tapBtn(s, 'erase'); s.tap(sx(6.5), sy(9.5));
  t.check(d().find([6, 10], [7, 9]) < 0, 'ERASE did not take the beam away');
  // through the rock (level 3's pillar), and over the budget
  const s3 = G.start({ seed: 1, level: 3 }), d3 = s3.game.design;
  t.check(!d3.check([8, 10], [8, 12], 'beam').ok && d3.check([8, 10], [8, 12], 'beam').why === 'in the rock', 'a beam down into the pillar was not refused');
  d3.beams.push({ a: [6, 11], b: [7, 11], mat: 'beam' });
  t.check(d3.check([7, 11], [9, 11], 'beam').why === 'through the rock', `a beam straight through the pillar was not refused (${d3.check([7, 11], [9, 11], 'beam').why})`);
  const tight = new Design({ ...LEVELS[1], budget: 300 });
  t.check(tight.place([6, 8], [8, 8], 'road') && !tight.place([8, 8], [10, 8], 'road') && tight.cost() <= 300, 'a beam went in over the budget');
  t.check(!new Design(LEVELS[1]).check([6, 8], [8, 7], 'ice').ok, 'a material the level does not have went in');
}

// ── 3 · the physics ──
let crossings = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  const L = LEVELS[level];
  const none = cross(L, new Design(L));
  t.check(!none.ok && none.why === 'splash', `bridge ${level}: with no bridge the cart did not end in the lava (${none.why})`);
  const road = cross(L, buildOurs(new Design(L), L, (b) => b.mat === 'road'));
  t.check(!road.ok && road.snapped > 0, `bridge ${level}: a road on its own ${road.ok ? 'held' : 'failed without snapping'}`);
  const ours = cross(L, buildOurs(new Design(L), L));
  t.check(ours.ok && ours.snapped === 0, `bridge ${level}: its own bridge ${ours.ok ? `snapped ${ours.snapped} beams` : `failed (${ours.why})`}`);
  const heavy = cross(L, buildOurs(new Design(L), L), { cartMass: L.cart.mass * 1.25 });
  t.check(heavy.ok, `bridge ${level}: its own bridge failed under a cart a quarter heavier (${heavy.why})`);
  // anchors never move, and a snapped beam stays snapped
  const sim = new BridgeSim(L, buildOurs(new Design(L), L, (b) => b.mat === 'road')), at = sim.joints.filter((q) => q.anchor).map((q) => [q.x, q.y]);
  let snapped = null, back = false;
  for (let i = 0; i < 20 * 120 && sim.state !== 'fail'; i++) {
    for (const e of sim.step(1 / 120)) if (e.type === 'snap' && !snapped) snapped = e.b;
    if (snapped && !snapped.broken) back = true;
  }
  t.check(sim.joints.filter((q) => q.anchor).every((q, i) => q.x === at[i][0] && q.y === at[i][1]), `bridge ${level}: an anchor moved`);
  t.check(snapped && !back, `bridge ${level}: a snapped beam came back`);
  crossings++;
}

// ── 4 · lives ──
{
  const s = G.start({ seed: 1, level: 2 }), g = s.game;
  tapBtn(s, 'go');
  t.check(g.mode === 'build', 'GO with nothing built started a crossing');
  buildOurs(g.design, g.L, (b) => b.mat === 'road');
  const before = g.design.beams.length;
  tapBtn(s, 'go');
  t.check(g.mode === 'run', 'GO did not start the crossing');
  run(s, 25, () => s.state === 'playing' && g.mode === 'build' && s.livesLost > 0);
  t.check(s.livesLost === 1 && g.mode === 'build' && g.design.beams.length === before, `a failed crossing: ${s.livesLost} lives lost, back "${g.mode}" with ${g.design.beams.length} beams (built ${before})`);
  // STOP
  tapBtn(s, 'go'); run(s, 0.5); tapBtn(s, 'go');
  t.check(g.mode === 'build' && s.livesLost === 1 && !g.sim, `STOP: "${g.mode}", ${s.livesLost} lives lost`);
}

// ── 5 · points and stars ──
{
  const at = (level, extra) => {
    const s = G.start({ seed: 1, level }), g = s.game; buildOurs(g.design, g.L);
    if (extra) for (const [a, b] of extra) g.design.place(a, b, 'beam');
    const cost = g.design.cost(); tapBtn(s, 'go'); run(s, 20, () => s.cleared > 0);
    return { s, g, cost };
  };
  const par = at(2);
  t.check(par.s.cleared === 1 && par.g.stars === 3 && par.s.score === Math.round((200 + (LEVELS[2].budget - par.cost) / 5) * 2) + 200, `bridge 2 at par: ${par.g.stars} stars, ${par.s.score} points`);
  const over = at(1, [[[6, 10], [7, 10]], [[7, 10], [8, 10]], [[8, 10], [9, 10]], [[9, 10], [10, 10]], [[7, 10], [7, 9]], [[8, 10], [8, 8]], [[9, 10], [9, 9]]]);
  t.check(over.s.cleared === 1 && over.g.stars === 1 && over.cost > over.g.par * 1.25, `bridge 1 well over par (${over.cost} for par ${over.g.par}): ${over.g.stars} stars`);
}

// ── 6 · the picture ──
{
  const CTX = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : CTX), apply: () => CTX, set: () => true });
  let frames = 0;
  const draw = (g, what) => { try { g.render(CTX); frames++; } catch (e) { t.check(false, `drawing ${what} failed: ${e.message}`); } };
  for (let level = 1; level <= FINAL_LEVEL; level++) {
    const s = G.start({ seed: 1, level }), g = s.game;
    draw(g, `bridge ${level} empty`);
    buildOurs(g.design, g.L, (b) => b.mat === 'road'); g.sel = g.L.anchors[0]; g.hover = [g.L.anchors[0][0] + 1, g.L.anchors[0][1] + 1]; draw(g, `bridge ${level} building`);
    g.drag = { a: g.L.anchors[0], b: [g.L.anchors[0][0] + 3, g.L.anchors[0][1]], moved: true }; draw(g, `bridge ${level} a refused beam`); g.drag = null;
    tapBtn(s, 'go');
    for (let i = 0; i < 12 * 120 && s.state === 'playing'; i++) { s.tick(); if (i % 30 === 0) draw(g, `bridge ${level} crossing (${g.mode})`); }
    const s2 = G.start({ seed: 1, level }), g2 = s2.game; buildOurs(g2.design, g2.L); tapBtn(s2, 'go');
    for (let i = 0; i < 12 * 120 && s2.state === 'playing'; i++) { s2.tick(); if (i % 60 === 0) draw(g2, `bridge ${level} across (${g2.mode})`); }
  }
  t.check(frames > 100, `only ${frames} frames drawn`);
}

// ── 7 · phone buttons ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game;
  s.coarse = true; s.bands = { top: 0, bottom: 220 }; g.layout();
  for (const [k, b] of Object.entries(g.btn)) {
    t.check(b.x >= 26 && b.x + b.w <= 480 - 26, `phone: the ${k} button is within 26 px of the screen's side edge`);
    t.check(b.y + b.h <= 720 + 220 && b.y > 720 - 104, `phone: the ${k} button is off the picture (y ${b.y})`);
    t.check(g.hit(b.x + b.w / 2, b.y + b.h / 2) === k, `phone: a tap on ${k} hit ${g.hit(b.x + b.w / 2, b.y + b.h / 2)}`);
  }
}

t.done(`${runs} bridges finished after a real mistake (a road on its own, then the rest); beams start from joints, stay short, keep out of the rock and inside the budget; ERASE, UNDO and tap-tap building work; with no bridge or a road alone the cart ends in the lava, every level's own bridge crosses (${crossings} levels, a heavier cart too), anchors never move and snapped beams stay snapped; a failed crossing costs one life and keeps the bridge, STOP costs none; stars and points add up; every frame draws; phone buttons sit clear of the edges`);
