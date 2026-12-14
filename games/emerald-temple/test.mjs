// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — game test.   Run:  node games/emerald-temple/test.mjs
//
//  Plays the real game.js headless (tools/lib/headless.mjs) and proves that:
//    1 · every level can be finished after a real mistake (the Iceman walks onto the spikes or into the
//        darts on his floor, or bakes in a sunbeam), by the bot through the controls only, with the rules
//        holding after every step (inside the temple, never inside stone, plates pressed only in order)
//    2 · the expert bot reaches every Emerald Door without a scratch (the bonus is always possible)
//    3 · the heat: the open air melts him at the level's heat, a sunbeam SUN_K times faster, the shade not
//        at all; a cool spring freezes him back up; a dew lily gives back a size; melted away = a lost heart
//    4 · spike traps shiver (warn) before they rise and hurt only while up; dart walls fire on their beat,
//        a dart hurts once and stops at the stone
//    5 · the glyph plates: in the door's order they stay down; out of turn they all spring back up and the
//        steam never takes his last size (once, as he steps on: standing there does nothing more); the door is
//        locked until every plate is down, then finishes it
//    6 · on a phone ◀ ▶ walk and JUMP jumps, and the buttons keep 26 px clear of the side edges
// ─────────────────────────────────────────────────────────────
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botStep, rulesBroken } from './bot.js';
import BENCH from './bench.mjs';
import { TempleSim, parseMap, heatOf, SUN_K, SPRING_HP, LILY_HP, MAX_HP, STAGES, sizeIdx, spikeState, SPIKE_P, SPIKE_DMG, DART_P, DART_DMG, TILE } from './world.js';
import { LEVELS } from './levels.js';

const G = await loadGame('emerald-temple');
const r = reporter('emerald-temple game test');
const STEP = 1 / 120;
const dice = (seed) => { let a = seed * 7 + 3; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };

// ── 1 · finish every level after a real mistake ──
for (let level = 1; level <= LEVELS; level++) for (const seed of [1, 2]) {
  const s = G.start({ seed, level, lives: 3, unlimited: true });
  const b = { skill: 1, rand: dice(seed * 31 + level), t: 0, level, mem: {} };
  let t = 0, bad = null, mistakeDone = false;
  while (t < 240 && s.state !== 'over' && !s.cleared) {
    if (s.state === 'playing') {
      b.t = t;
      if (!mistakeDone && t > 1) mistakeDone = BENCH.mistake(s.game, s, b);
      else botStep(s, b, b.mem);
    } else s.hold([]);
    s.tick(); t += STEP;
    if (s.state === 'playing') { bad = rulesBroken(s); if (bad) break; }
  }
  const tag = `level ${level} seed ${seed}`, sim = s.game.sim;
  if (bad) { r.fail(`${tag}: ${bad}`); continue; }
  r.check(b.mem.mistake?.hits != null, `${tag}: the mistake never happened`);
  r.check(s.cleared, `${tag}: not finished after the mistake (${t.toFixed(0)} s, x ${sim.p.x.toFixed(0)} y ${sim.p.y.toFixed(0)}, hp ${sim.p.hp.toFixed(0)}, lives lost ${s.livesLost})`);
}

// ── 2 · not a scratch: the expert reaches every door untouched ──
for (let level = 1; level <= LEVELS; level++) {
  const s = G.start({ seed: 5, level, lives: 3, unlimited: true });
  const b = { skill: 1, rand: dice(level), t: 0, level, mem: {} };
  let t = 0, hits = 0;
  while (t < 200 && !s.cleared && s.state !== 'over') {
    b.t = t;
    if (s.state === 'playing') botStep(s, b, b.mem); else s.hold([]);
    s.tick(); t += STEP;
    hits = Math.max(hits, s.game.sim.hits);
  }
  r.check(s.cleared && hits === 0 && s.livesLost === 0, `level ${level}: the expert bot did not reach the door untouched (cleared ${s.cleared}, hits ${hits}, lives lost ${s.livesLost})`);
}

// ── the rules, on small made-up halls ──
const NONE = { dir: 0, jumpPress: false, jumpHeld: false, up: false, down: false, slashPress: false };
const run = (sim, secs, inp = NONE) => { const ev = []; for (let i = 0; i < Math.round(secs / STEP); i++) ev.push(...sim.step(inp)); return ev; };
const ROW = (mid) => `#${mid}#`;
const hall = (floorRow, opts = {}, top = '..................') => parseMap([
  '####################', ROW('..................'), ROW('..................'), ROW(top), ROW('..................'), ROW('..................'), ROW(floorRow), '####################',
], 'test hall', opts);

// ── 3 · the heat ──
{
  const L = 4, open = new TempleSim(hall('S................D'), L);
  run(open, 2);
  const lost = MAX_HP - open.p.hp, want = heatOf(L) * 2;
  r.check(Math.abs(lost - want) < 0.1, `the open air should melt ${want.toFixed(2)} in 2 s at level ${L} (melted ${lost.toFixed(2)})`);
  const shade = new TempleSim(hall('S................D', {}, '..................'), L);
  for (let c = 1; c <= 3; c++) for (let rr = 4; rr <= 6; rr++) shade.m.t[rr * 20 + c] = 4;   // shade over the way in
  run(shade, 3);
  r.check(shade.p.hp === MAX_HP, `the shade should stop the melting (hp ${shade.p.hp.toFixed(2)})`);
  const sun = new TempleSim(hall('S................D'), L);
  for (let c = 1; c <= 3; c++) for (let rr = 1; rr <= 6; rr++) sun.m.t[rr * 20 + c] = 5;     // a sunbeam on the way in
  run(sun, 1);
  const sl = MAX_HP - sun.p.hp;
  r.check(Math.abs(sl - heatOf(L) * SUN_K) < 0.2, `a sunbeam should melt ${SUN_K}× faster (${sl.toFixed(2)} in 1 s, want ${(heatOf(L) * SUN_K).toFixed(2)})`);
  const spring = new TempleSim(hall('S................D'), L);
  spring.m.t[6 * 20 + 1] = spring.m.t[6 * 20 + 2] = spring.m.t[6 * 20 + 3] = 6;
  spring.p.hp = 40; spring.p.k = STAGES[sizeIdx({ k: STAGES[1].k })].k;
  run(spring, 1);
  r.check(spring.p.hp > 40 + SPRING_HP * 0.9, `a cool spring should freeze him back up (hp ${spring.p.hp.toFixed(1)})`);
  run(spring, 4);
  r.check(sizeIdx(spring.p) === STAGES.length - 1 && spring.p.hp > MAX_HP - 1, `a spring should bring him back to full size (hp ${spring.p.hp.toFixed(1)}, size ${sizeIdx(spring.p)})`);
  const lily = new TempleSim(hall('S*...............D'), L);
  lily.p.hp = 30; lily.p.k = STAGES[1].k;
  run(lily, 0.6, { ...NONE, dir: 1 });
  r.check(lily.lilies[0].got && lily.p.hp > 30 + LILY_HP - 3, `a dew lily should give back a size (hp ${lily.p.hp.toFixed(1)})`);
  // melted away in the game: a lost heart, and the level starts again
  const s = G.start({ seed: 3, level: 2, lives: 3 });
  s.game.sim.p.hp = 0.5;
  s.run(3, () => s.livesLost > 0);
  r.check(s.livesLost === 1, 'melting away should cost a heart');
  s.run(4, () => s.state === 'playing');
  r.check(s.game.sim.p.hp > MAX_HP - 1 && sizeIdx(s.game.sim.p) === STAGES.length - 1 && !s.game.sim.p.dead && s.game.sim.resets === 2, `after a lost heart he should start again at full size (hp ${s.game.sim.p.hp.toFixed(1)})`);
}

// ── 4 · spike traps and dart walls ──
{
  const sim = new TempleSim(hall('S.^..............D', { spikePh: [0] }), 3), sp = sim.m.spikes[0];
  const seen = []; for (let t = 0; t < SPIKE_P; t += 0.05) seen.push(spikeState(sp, t));
  const firstUp = seen.indexOf('up');
  r.check(firstUp > 0 && seen[firstUp - 1] === 'warn', 'a spike trap should shiver (warn) right before it rises');
  sim.p.x = sp.x; sim.p.inv = 0;
  let hurt = 0, upT = 0;
  for (let i = 0; i < SPIKE_P / STEP; i++) {
    const up = spikeState(sp, sim.t + STEP) === 'up';
    const ev = sim.step(NONE);
    for (const e of ev) if (e.type === 'hurt') { hurt++; if (!up) r.fail('a spike trap hurt him while it was down'); }
    if (up) upT++;
    sim.p.x = sp.x;
  }
  r.check(hurt >= 1, 'standing on a raised spike trap should hurt');
  r.check(sim.hits === hurt && MAX_HP - sim.p.hp >= SPIKE_DMG, `a spike should take ${SPIKE_DMG} ice`);
  const d = new TempleSim(hall('S................D', {}, '>.................'), 3);
  const ev = run(d, DART_P + 0.1);
  r.check(ev.filter((e) => e.type === 'dart').length === 1, 'a dart wall should fire once every DART_P seconds');
  const dl = new TempleSim(hall('S................D', { dartPh: [DART_P - 0.05] }, '..................'), 3);
  const g2 = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#>.S..............D#', '####################'], 'dart test', { dartPh: [DART_P - 0.05] });
  const ds = new TempleSim(g2, 3);
  const dev = run(ds, 1.5);
  r.check(dev.filter((e) => e.type === 'hurt').length === 1 && ds.hits === 1, `a dart should hurt him once (hits ${ds.hits})`);
  r.check(Math.abs(MAX_HP - ds.p.hp - DART_DMG - heatOf(3) * 1.5) < 1, `a dart should take ${DART_DMG} ice (hp ${ds.p.hp.toFixed(1)})`);
  const far = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#.................D#', '#>....#..S.........#', '####################'], 'dart wall', { dartPh: [DART_P - 0.05] });
  const fs = new TempleSim(far, 3);
  const fev = run(fs, 2);
  r.check(fev.some((e) => e.type === 'thunk') && fs.hits === 0, 'a dart should stop at the stone');
  void dl;
}

// ── 5 · glyph plates and the Emerald Door ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#S...1...2...3...D.#', '####################'], 'plates', { order: [2, 3, 1] });
  const sim = new TempleSim(m, 4), p = sim.p;
  const standAt = (x) => { p.x = x; p.vx = 0; return run(sim, 0.1); };          // he steps onto the spot (a plate counts only underfoot)
  const plate = (id) => m.plates.find((q) => q.id === id).x;
  let ev = standAt(m.exit.x);
  r.check(ev.some((e) => e.type === 'locked') && !sim.done, 'the door should be locked before the plates are down');
  standAt(m.spawn.x);
  ev = standAt(plate(2));
  r.check(sim.pressed.join() === '2' && ev.some((e) => e.type === 'plate'), `the first glyph in the order should stay down (pressed ${sim.pressed.join()})`);
  p.hp = 30; p.k = STAGES[1].k;
  ev = standAt(plate(1));
  const wrong = ev.find((e) => e.type === 'wrong');
  r.check(wrong && sim.pressed.length === 0, 'a plate out of turn should spring them all back up');
  r.check(p.hp >= 26 - heatOf(4) * 0.1 - 1e-6, `the steam should never take his last size (hp ${p.hp.toFixed(1)})`);
  const again = run(sim, 2);
  r.check(!again.some((e) => e.type === 'wrong'), 'standing on a wrong plate should steam him once, not again and again');
  standAt(plate(2)); standAt(plate(3)); standAt(plate(1));
  r.check(sim.pressed.join() === '2,3,1' && sim.doorOpen, `in the door's order the plates should open the door (pressed ${sim.pressed.join()})`);
  ev = [...standAt(plate(3)), ...standAt(plate(2))];
  r.check(!ev.some((e) => e.type === 'wrong') && sim.doorOpen, 'stepping on a plate already down should do nothing');
  ev = standAt(m.exit.x);
  r.check(sim.done && ev.some((e) => e.type === 'door'), 'the open door should finish the level');
}

// ── 6 · phone buttons ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game, W = 480;
  s.coarse = true; g.layout();
  const C = g.ctl;
  for (const k of ['left', 'right', 'jump', 'slash']) r.check(C[k].x - C[k].r >= 26 && C[k].x + C[k].r <= W - 26, `the ${k} button is within 26 px of a side edge`);
  s.run(1.5, () => s.state === 'playing');
  const x0 = g.sim.p.x;
  s.pointerDown(C.right.x, C.right.y); s.run(0.4); s.pointerUp();
  r.check(g.sim.p.x > x0 + 20, `a finger on ▶ did not walk him right (${x0.toFixed(0)} → ${g.sim.p.x.toFixed(0)})`);
  s.run(0.5);
  const y0 = g.sim.p.y;
  s.pointerDown(C.jump.x, C.jump.y);
  let top = y0; for (let i = 0; i < 30; i++) { s.run(1 / 120); top = Math.min(top, g.sim.p.y); }
  r.check(top < y0 - 15, 'a finger on JUMP did not jump');
  s.pointerUp();
}

r.done(`${LEVELS} levels finished after a mistake, the heat, the traps, the plates and the phone buttons`);
