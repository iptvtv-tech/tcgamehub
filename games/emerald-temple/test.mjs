// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — game test.   Run:  node games/emerald-temple/test.mjs
//
//  Plays the real game.js headless (tools/lib/headless.mjs) and proves that:
//    1 · every level can be finished after a real mistake (the Iceman walks onto the spikes or into the
//        darts on his floor, or bakes in a sunbeam), by the bot through the controls only, with the rules
//        holding after every step (inside the temple, never inside stone, plates pressed only in order)
//    2 · the expert bot reaches every Emerald Door without a scratch (the bonus is always possible)
//    3 · the heat: the open air melts him at the level's heat, a sunbeam SUN_K times faster, the shade not
//        at all; a cool spring freezes him back up until its water (SPRING_CAP a tile, each try) is spent; a dew
//        lily gives back a size; melted away = a lost heart
//    4 · spike traps shiver (warn) before they rise and hurt only while up; dart walls fire on their beat,
//        a dart hurts once and stops at the stone
//    5 · the glyph plates: in the door's order they stay down; out of turn they all spring back up and the
//        steam never takes his last size (once, as he steps on: standing there does nothing more); the door is
//        locked until every plate is down, then finishes it
//    6 · on a phone ◀ ▶ walk and JUMP jumps, and the buttons keep 26 px clear of the side edges (FREEZE too,
//        from level 6, and a finger on it makes a statue)
//    7 · the freeze (from FREEZE_FROM): an ice statue costs FREEZE_COST ice and needs more than that; on the
//        statue plate it holds the h gates open until it melts (ICE_T s), then they shut, but never on him;
//        a statue stops darts and rolling stones
//    8 · levers: a slash swings the G gates open, the g gates shut and the vine bridges down (a floor), and
//        back again; a gate never shuts on him
//    9 · rolling stones: one out of each mouth every STONE_P s, rolling away from the wall, falling off edges
//        and smashing at the next wall; one hurts once
//   10 · stone guardians walk their beat (GUARD_BEAT either side) and turn at its ends and at ice statues; one
//        hurts once; a slash stops it a moment and turns it away from him; a full jump clears one
//   11 · false floors: air to the planner, a ledge in play; under his weight they hold FALSE_T s, then drop
//        him and stay gone (a new try puts them back); his weight on the stone beside one doesn't count
//   13 · Legends: level 16, The Emerald Heart, is its own map with every trap and the altar; the altar stays sealed
//        until the glyphs are stood on; the expert takes the jewel, which is the Legends ending (legendFound)
//   12 · crumbling steps: they hold him CRUMBLE_T s, fall, and grow back after CRUMBLE_BACK s, never into him;
//        a step once stood on falls even if he steps off
// ─────────────────────────────────────────────────────────────
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botStep, rulesBroken } from './bot.js';
import BENCH from './bench.mjs';
import { TempleSim, parseMap, heatOf, SUN_K, SPRING_HP, LILY_HP, MAX_HP, STAGES, sizeIdx, spikeState, SPIKE_P, SPIKE_DMG, DART_P, DART_DMG, TILE, ROCK, LEDGE, AIR, tileAt, FREEZE_FROM, FREEZE_COST, ICE_T, STONE_P, STONE_DMG, playerBox, overlap, SPRING_CAP, GUARD_V, GUARD_DMG, GUARD_STUN, GUARD_BEAT, FALSE_T, CRUMBLE_T, CRUMBLE_BACK } from './world.js';
import { LEVELS, SECRET, mapFor } from './levels.js';

const G = await loadGame('emerald-temple');
const r = reporter('emerald-temple game test');
const STEP = 1 / 120;
const dice = (seed) => { let a = seed * 7 + 3; return () => ((a = (a * 16807) % 2147483647) / 2147483647); };

// ── 1 · finish every level after a real mistake (the secret level 16 too) ──
for (let level = 1; level <= SECRET; level++) for (const seed of [1, 2]) {
  const s = G.start({ seed, level, lives: 3, unlimited: true });
  const b = { skill: 1, rand: dice(seed * 31 + level), t: 0, level, mem: {} };
  let t = 0, bad = null, mistakeDone = false;
  while (t < 240 && s.state !== 'over' && !s.cleared && !s.legend) {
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
  r.check(s.cleared || s.legend, `${tag}: not finished after the mistake (${t.toFixed(0)} s, x ${sim.p.x.toFixed(0)} y ${sim.p.y.toFixed(0)}, hp ${sim.p.hp.toFixed(0)}, lives lost ${s.livesLost})`);
}

// ── 2 · not a scratch: the expert reaches every door (and the altar) untouched ──
for (let level = 1; level <= SECRET; level++) {
  const s = G.start({ seed: 5, level, lives: 3, unlimited: true });
  const b = { skill: 1, rand: dice(level), t: 0, level, mem: {} };
  let t = 0, hits = 0;
  while (t < 200 && !s.cleared && !s.legend && s.state !== 'over') {
    b.t = t;
    if (s.state === 'playing') botStep(s, b, b.mem); else s.hold([]);
    s.tick(); t += STEP;
    hits = Math.max(hits, s.game.sim.hits);
  }
  r.check((s.cleared || s.legend) && hits === 0 && s.livesLost === 0, `level ${level}: the expert bot did not reach the door untouched (cleared ${s.cleared}, hits ${hits}, lives lost ${s.livesLost})`);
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
  let most = 0;
  for (let i = 0; i < 4 * 120; i++) { spring.step(NONE); most = Math.max(most, spring.p.hp); }
  r.check(Math.abs(most - (40 + SPRING_CAP)) < 0.5 && sizeIdx(spring.p) > 1, `a spring tile should give back SPRING_CAP (${SPRING_CAP}) and no more (most hp ${most.toFixed(1)}, size ${sizeIdx(spring.p)})`);
  r.check(!spring.p.cool, 'a spent spring should not cool him any more');
  const fresh = new TempleSim(hall('S................D'), L);
  fresh.m.t[6 * 20 + 1] = 6; fresh.p.hp = 90;
  run(fresh, 2);
  r.check(fresh.p.hp > MAX_HP - 1 && fresh.waterAt(6 * 20 + 1) > SPRING_CAP - 11, `a spring should top him up to full and keep the rest (hp ${fresh.p.hp.toFixed(1)}, left ${fresh.waterAt(6 * 20 + 1).toFixed(1)})`);
  fresh.reset();
  r.check(fresh.waterAt(6 * 20 + 1) === SPRING_CAP, 'a new try should fill the springs again');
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

// ── 7 · the freeze ──
{
  const rows = ['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#.S..H...h......D..#', '####################'];
  const early = new TempleSim(parseMap(rows, 'freeze early'), FREEZE_FROM - 1);
  const e0 = early.step({ ...NONE, freezePress: true });
  r.check(!early.statues.length && !e0.some((e) => e.type === 'statue'), `no freeze before level ${FREEZE_FROM}`);
  const m = parseMap(rows, 'freeze'), sim = new TempleSim(m, FREEZE_FROM), p = sim.p, gate = [9, 6];
  r.check(tileAt(sim.m, ...gate) === ROCK, 'the statue gate should start shut');
  p.x = m.holds[0].x; run(sim, 0.05);
  const hp0 = p.hp, ev = sim.step({ ...NONE, freezePress: true });
  r.check(ev.some((e) => e.type === 'statue' && e.hold) && sim.statues.length === 1, 'FREEZE on the statue plate should leave a statue there');
  r.check(Math.abs(hp0 - p.hp - FREEZE_COST) < 0.2, `a statue should cost ${FREEZE_COST} ice (cost ${(hp0 - p.hp).toFixed(1)})`);
  r.check(sim.held && tileAt(sim.m, ...gate) === AIR, 'a statue on the plate should hold its gate open');
  // walk through the gate and stand in it as the statue melts: it waits for him
  for (let i = 0; i < 1200 && Math.abs(p.x - (gate[0] * TILE + 12)) > 3; i++) sim.step({ ...NONE, dir: 1 });
  run(sim, ICE_T + 0.5);
  r.check(!sim.statues.length, `the statue should melt after ${ICE_T} s`);
  r.check(tileAt(sim.m, ...gate) === AIR && sim.pending, 'a gate should never shut on him');
  for (let i = 0; i < 120; i++) sim.step({ ...NONE, dir: 1 });
  run(sim, 0.1);
  r.check(tileAt(sim.m, ...gate) === ROCK, 'once he is clear the gate should shut');
  // too melted: no statue
  const low = new TempleSim(parseMap(rows, 'low'), FREEZE_FROM);
  low.p.hp = FREEZE_COST; low.p.k = STAGES[0].k;
  const ev2 = low.step({ ...NONE, freezePress: true });
  r.check(!low.statues.length && ev2.some((e) => e.type === 'nofreeze'), 'too melted, he should not be able to freeze');
  // a statue stops a dart
  const dm = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#>.....S.........D.#', '####################'], 'dart statue', { dartPh: [DART_P - 0.3] });
  const ds = new TempleSim(dm, FREEZE_FROM);
  ds.step({ ...NONE, freezePress: true });
  for (let i = 0; i < 40; i++) ds.step({ ...NONE, dir: 1 });
  const dev = run(ds, 1.5);
  r.check(ds.hits === 0 && dev.some((e) => e.type === 'thunk' && e.ice), `a statue should stop a dart (hits ${ds.hits})`);
}

// ── 8 · levers ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#.......G..........#', '#.......G..........#', '#.S.L...G...g...D..#', '#########bbb########', '#..................#', '####################'], 'lever');
  const sim = new TempleSim(m, 7), p = sim.p, lv = m.levers[0];
  const G = [8, 6], g = [12, 6], b = [10, 7];
  r.check(tileAt(sim.m, ...G) === ROCK && tileAt(sim.m, ...g) === AIR && tileAt(sim.m, ...b) === AIR, 'lever up: G shut, g open, bridge up');
  p.x = lv.x - 20; p.face = 1; run(sim, 0.05);
  let ev = [...sim.step({ ...NONE, slashPress: true }), ...run(sim, 0.3)];
  r.check(ev.some((e) => e.type === 'lever' && e.on) && sim.lever, 'a slash should throw the lever');
  r.check(tileAt(sim.m, ...G) === AIR && tileAt(sim.m, ...g) === ROCK && tileAt(sim.m, ...b) === LEDGE, 'lever thrown: G open, g shut, bridge down');
  run(sim, 0.5);
  ev = [...sim.step({ ...NONE, slashPress: true }), ...run(sim, 0.3)];
  r.check(!sim.lever && tileAt(sim.m, ...G) === ROCK && tileAt(sim.m, ...b) === AIR, 'a second slash should swing them back');
  // never on him: stand in the g gate's spot and throw (from close by, via the rule directly)
  const s2 = new TempleSim(m, 7);
  s2.p.x = g[0] * TILE + 12; run(s2, 0.05);
  s2.throwLever();
  r.check(tileAt(s2.m, ...g) === AIR && s2.pending && overlap(playerBox(s2.p), [g[0] * TILE, g[1] * TILE, (g[0] + 1) * TILE, (g[1] + 1) * TILE]), 'a lever should not shut a gate on him');
}

// ── 9 · rolling stones ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#R.................#', '########....####...#', '#..................#', '#..................#', '#..................#', '#.S.............D..#', '####################'], 'stones');
  const sim = new TempleSim(m, 8);
  sim.p.x = 3 * TILE; sim.p.dead = false;
  let rolls = 0, crumbles = 0, fell = false;
  for (let i = 0; i < (STONE_P * 2 + 0.2) * 120; i++) {
    const ev = sim.step(NONE);
    rolls += ev.filter((e) => e.type === 'roll').length; crumbles += ev.filter((e) => e.type === 'crumble').length;
    if (sim.stones.some((st) => st.y > 7 * TILE)) fell = true;
    for (const st of sim.stones) r.check(st.vx > 0, 'a stone should roll away from the wall it came out of');
  }
  r.check(rolls === 2, `a stone mouth should roll a stone every ${STONE_P} s (rolled ${rolls})`);
  r.check(fell, 'a stone should fall off the edge of a floor');
  r.check(crumbles >= 1, 'a stone should smash at the next wall');
  const hit = new TempleSim({ ...m, mouths: m.mouths.map((q) => ({ ...q, ph: STONE_P - 0.05 })) }, 8);
  hit.p.x = 6 * TILE; hit.p.y = 6 * TILE;
  const hev = run(hit, 1.5);
  r.check(hev.filter((e) => e.type === 'hurt' && e.kind === 'stone').length === 1, 'a rolling stone should hurt him once');
  r.check(MAX_HP - hit.p.hp >= STONE_DMG, `a stone should take ${STONE_DMG} ice`);
}

// ── 10 · stone guardians ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#..................#', '#.S.......K.....D..#', '####################'], 'guards');
  const sim = new TempleSim(m, 11);
  sim.p.dead = true;                                                     // (watch it walk, out of the way)
  let lo = 1e9, hi = -1e9, turns = 0, dir = sim.guards[0].dir;
  for (let i = 0; i < 12 * 120; i++) { sim.step(NONE); const q = sim.guards[0]; lo = Math.min(lo, q.x); hi = Math.max(hi, q.x); if (q.dir !== dir) { turns++; dir = q.dir; } }
  const x0 = m.guards[0].x;
  r.check(lo >= x0 - GUARD_BEAT - 1 && hi <= x0 + GUARD_BEAT + 1 && hi - lo > GUARD_BEAT * 1.8, `a stone guardian should walk its beat, ${GUARD_BEAT} px either side (walked ${(lo - x0).toFixed(0)} to ${(hi - x0).toFixed(0)})`);
  r.check(turns >= 4, `a stone guardian should turn at the ends of its beat (${turns} turns in 12 s)`);
  // it hurts once on touch, and knocks him away
  const hit = new TempleSim(m, 11);
  hit.p.x = hit.guards[0].x + hit.guards[0].dir * 30;
  const hev = run(hit, 0.8);
  r.check(hev.filter((e) => e.type === 'hurt' && e.kind === 'guard').length === 1, 'a stone guardian should hurt him once (then he is knocked clear)');
  r.check(MAX_HP - hit.p.hp >= GUARD_DMG, `a stone guardian should take ${GUARD_DMG} ice`);
  // the blade: it stops a moment and turns away from him
  const cut = new TempleSim(m, 11), q = cut.guards[0];
  q.dir = -1; cut.p.x = q.x - 40; cut.p.face = 1;
  const cev = [...cut.step({ ...NONE, slashPress: true }), ...run(cut, 0.2)];
  r.check(cev.some((e) => e.type === 'clang'), 'a slash should reach a stone guardian in front of him');
  r.check(q.dir === 1 && q.stun > GUARD_STUN - 0.4, `a slashed guardian should turn away from him and stop a moment (dir ${q.dir}, stun ${q.stun.toFixed(2)})`);
  const xs = q.x; run(cut, 0.3);
  r.check(Math.abs(q.x - xs) < 0.01, 'a slashed guardian should stand still while it reels');
  run(cut, GUARD_STUN);
  r.check(q.x > xs + 5, 'then walk on, away from him');
  // an ice statue in its way turns it too
  const ice = new TempleSim(m, 11), gi = ice.guards[0];
  ice.p.dead = true; gi.dir = 1;
  ice.statues.push({ x: gi.x + 40, y: gi.y, h: 50, k: 1, face: 1, t: 99 });
  run(ice, 1);
  r.check(gi.dir === -1 && gi.x < gi.x0 + 30, 'an ice statue should turn a stone guardian round');
  // a hop over one: the jump clears it
  const hop = new TempleSim(m, 11), g2 = hop.guards[0];
  g2.dir = -1; g2.x = g2.x0; hop.p.x = g2.x - 70;
  const before = hop.hits;
  for (let i = 0; i < 0.9 * 120; i++) hop.step({ dir: 1, jumpPress: i === 0, jumpHeld: i < 40 });
  r.check(hop.hits === before && hop.p.x > g2.x, `a full jump should clear a stone guardian (hits ${hop.hits - before}, x ${hop.p.x.toFixed(0)} vs ${g2.x.toFixed(0)})`);
}

// ── 11 · false floors ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#..................#', '#.S.......D........#', '#####fff############', '#..................#', '#..................#', '#..................#', '#..................#', '####################'], 'falses');
  r.check(tileAt(m, 6, 6) === AIR, 'to the planner a false floor is air (never to be stood on)');
  const sim = new TempleSim(m, 12);
  r.check(tileAt(sim.m, 6, 6) === LEDGE, 'in play a false floor holds like a floor (one-way, like a ledge)');
  sim.p.x = 6 * TILE + 12; sim.p.y = 6 * TILE;
  const ev = run(sim, FALSE_T - 0.03);
  r.check(sim.p.ground && !ev.some((e) => e.type === 'trapdoor'), 'a false floor should hold him a moment');
  const ev2 = run(sim, 0.8);
  r.check(ev2.filter((e) => e.type === 'trapdoor').length === 1 && sim.p.y > 9 * TILE, `then give way and drop him (y ${(sim.p.y / TILE).toFixed(1)})`);
  run(sim, 6);
  r.check(tileAt(sim.m, 6, 6) === AIR, 'a false floor that gave way stays gone');
  sim.reset();
  r.check(tileAt(sim.m, 6, 6) === LEDGE && !sim.ff.some((f) => f.gone), 'a new try puts the false floors back');
  // standing with his weight on the stone beside it, a false floor doesn't notice him
  const edge = new TempleSim(m, 12);
  edge.p.x = 4 * TILE + 14; edge.p.y = 6 * TILE;
  run(edge, 1);
  r.check(!edge.ff.some((f) => f.gone), 'a false floor should give way only with his weight over it');
}

// ── 12 · crumbling steps ──
{
  const m = parseMap(['####################', '#..................#', '#..................#', '#..................#', '#.........cc.......#', '#..................#', '#..................#', '#..................#', '#.S.............D..#', '####################'], 'crumbs');
  const sim = new TempleSim(m, 13);
  r.check(tileAt(m, 10, 4) === LEDGE && tileAt(sim.m, 10, 4) === LEDGE, 'a crumbling step is a ledge (to the planner, too: it grows back)');
  sim.p.x = 10 * TILE + 12; sim.p.y = 4 * TILE;
  run(sim, CRUMBLE_T - 0.1);
  r.check(sim.p.ground && Math.abs(sim.p.y - 4 * TILE) < 1, `a crumbling step should hold him ${CRUMBLE_T} s`);
  const ev = run(sim, 1);
  r.check(ev.some((e) => e.type === 'stepfall') && sim.p.y > 6 * TILE, 'then fall, and drop him');
  // it grows back, but never into him
  const back = new TempleSim(m, 13);
  back.p.x = 10 * TILE + 12; back.p.y = 4 * TILE;
  run(back, CRUMBLE_T + 0.05);
  back.p.x = 10 * TILE + 12; back.p.y = 4 * TILE + 30; back.p.vy = 0; back.p.ground = false;
  back.cr.forEach((f) => { f.back = 0.01; });
  let grew = false;
  for (let i = 0; i < 4; i++) { const e = back.step(NONE); if (e.some((x) => x.type === 'regrow')) grew = true; back.p.y = 4 * TILE + 30; back.p.vy = 0; }
  r.check(!grew, 'a crumbling step should never grow back into him');
  const reg = new TempleSim(m, 13);
  reg.p.x = 10 * TILE + 12; reg.p.y = 4 * TILE;
  run(reg, CRUMBLE_T + 0.05); run(reg, CRUMBLE_BACK + 0.2);
  r.check(tileAt(reg.m, 10, 4) === LEDGE && tileAt(reg.m, 11, 4) === LEDGE, `a crumbling step should grow back after ${CRUMBLE_BACK} s`);
  // stepping off in time: it falls behind him anyway, and he stays up if he jumped on
  const off = new TempleSim(m, 13);
  off.p.x = 10 * TILE + 12; off.p.y = 4 * TILE;
  run(off, 0.2); run(off, 0.8, { ...NONE, dir: 1 });
  r.check(off.cr.some((f) => f.gone), 'a crumbling step that was stood on falls even after he steps off');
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
  // FREEZE, from level 6
  const s6 = G.start({ seed: 1, level: FREEZE_FROM }), g6 = s6.game;
  s6.coarse = true; g6.layout();
  r.check(!!g6.ctl.freeze, `there should be a FREEZE button on level ${FREEZE_FROM}`);
  for (const k of ['left', 'right', 'jump', 'slash', 'freeze']) { const b = g6.ctl[k]; r.check(b.x - b.r >= 26 && b.x + b.r <= W - 26, `level ${FREEZE_FROM}: the ${k} button is within 26 px of a side edge`); }
  for (const [a, b] of [['slash', 'freeze'], ['slash', 'jump'], ['freeze', 'jump'], ['right', 'freeze'], ['right', 'slash']]) r.check(Math.hypot(g6.ctl[a].x - g6.ctl[b].x, g6.ctl[a].y - g6.ctl[b].y) >= g6.ctl[a].r + g6.ctl[b].r, `the ${a} and ${b} buttons overlap`);
  s6.run(1.5, () => s6.state === 'playing');
  s6.pointerDown(g6.ctl.freeze.x, g6.ctl.freeze.y); s6.run(0.1); s6.pointerUp();
  r.check(g6.sim.statues.length === 1, 'a finger on FREEZE should leave a statue');
  const s1 = G.start({ seed: 1, level: 1 }); s1.coarse = true; s1.game.layout();
  r.check(!s1.game.ctl.freeze, 'no FREEZE button before level 6');
}

// ── 13 · Legends: the secret level 16 and the Emerald Jewel ──
{
  r.check(G.def.secretLevel === 16 && G.def.finalLevel === 15 && LEVELS === 15 && G.def.legendBadge === 'jewel', 'the secret level should be 16, after 15 levels, with the jewel badge');
  const m = mapFor(16);
  r.check(m.heart && !mapFor(15).heart && m !== mapFor(15), 'level 16 should be its own map, The Emerald Heart, with the altar (and no other level should have one)');
  r.check(m.plates.length === 3 && m.holds.length >= 1 && m.guards.length && m.falses.length && m.crumbs.length && m.darts.length && m.spikes.length,
    'The Emerald Heart should hold the temple\'s traps: three glyphs, the statue plate, a guardian, false floors, crumbling steps, darts and spikes');
  // the altar is sealed until the glyphs are stood on, like a door
  const s = G.start({ seed: 3, level: 16, lives: 3 }), g = s.game;
  s.run(1.5, () => s.state === 'playing');
  Object.assign(g.sim.p, { x: m.exit.x, y: m.exit.y, vx: 0, vy: 0, ground: true });
  s.run(0.3);
  r.check(!s.legend && !g.sim.done, 'standing at the sealed altar should not take the jewel');
  // the expert climbs to it and takes it: the Legends ending, not a level cleared
  const s2 = G.start({ seed: 3, level: 16, lives: 3 }), b = { skill: 1, rand: dice(16), t: 0, level: 16, mem: {} };
  let t = 0;
  while (t < 200 && !s2.legend && s2.state !== 'over') { b.t = t; if (s2.state === 'playing') botStep(s2, b, b.mem); else s2.hold([]); s2.tick(); t += STEP; }
  r.check(s2.legend, `taking the jewel on the altar should be the Legends ending (legendFound) (${t.toFixed(0)} s)`);
  r.check(s2.game.finale, 'the jewel finale should start');
}

r.done(`${LEVELS} levels and the secret one finished after a mistake, the heat, the traps, the plates, the freeze, the levers, the stones, the guardians, the false floors, the crumbling steps, the Emerald Heart and the phone buttons`);
