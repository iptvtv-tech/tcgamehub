// ─────────────────────────────────────────────────────────────
//  INFERNO VAULT — game test.   Run:  node games/inferno-vault/test.mjs
//
//  Plays the real game.js headless (tools/lib/headless.mjs) and proves that:
//    • every level can be finished after a real mistake: the Iceman walks into a guard's lantern
//      (or, with no guard on his floor, into the lava), and the bot still gets him down to the
//      vault door through the controls only
//    • the expert bot gets through every level unseen (the Ghost bonus is always possible)
//    • the rules hold after every step: inside the vault, never inside rock, size and health
//      agree, guards stay on their patrols, no more fireballs than allowed, nothing NaN
//    • sharper guards from level 3 (5 Dec 2026): they see further, throw sooner and harder, and every
//      level's guards are at least as sharp as the level before's; levels 1–2 as they always were
//    • the stealth rules: a lantern melts him and the guard shouts and throws; an alcove hides him
//      (not seen, not burned, even as a guard walks through it); a hunting guard gives up and
//      patrols again once he has hidden; a slash from behind puts a guard out, from the front it
//      bounces off and the guard sees him; the blade smashes fireballs; lava burns; shards heal
//    • the freeze (levels 6+): it costs ice and needs enough of it; a lava pool becomes an ice
//      bridge he can walk on, which cracks and melts back after a while (and burns him if he is
//      still on it); a frozen guard is a statue (no light, no flame) that one slash shatters from
//      any side, and thaws back on patrol; a flame jet burns only while it roars and stops when
//      frozen; a heat lamp melts him in its light, not in an alcove, and ↑ + FREEZE puts it out
//    • the deep vault (11–15): the vault door stays locked until he has the ember key, which also
//      opens every gate and hatch; a cold vent freezes him back up; from level 11 a guard that sees
//      him rings the alarm (its floor's other guards turn on him, and the heat melts him, even in an
//      alcove: 6 Dec 2026, the deep vault toughened); the blade bounces off a brute even from behind, but a frozen brute shatters; a
//      sentinel stands its ground and turns round
//    • the crown lock (puzzles, 6 Dec 2026): the door stays sealed until every crown jewel is set;
//      a jewel is picked up by touch; walking past its socket does nothing, slashing it sets the
//      jewel (or, without the jewel, only says which is needed); from ORDER_FROM a jewel set out of
//      turn flares (a burst of heat that never takes his last ice) and every jewel set so far comes
//      back to him; set in the runes' order, the door opens; a lost heart puts the jewels back
//    • freeze-and-switch (section 2): a lever, slashed, opens its Z gates and shuts its z gates (and
//      back); a gate never shuts on him; a pressure plate holds its H gates open while he or a guard
//      stands on it; a guard frozen on it stays frozen and holds it for good; once every guard that
//      crosses it is put out, its gates fall open for good
// ─────────────────────────────────────────────────────────────
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botStep, rulesBroken, fork } from './bot.js';
import BENCH from './bench.mjs';
import { VaultSim, guardsFor, ORDER_FROM, FLARE_DMG, BEAM, TILE, MAX_HP, STAGES, BEAM_DPS, SPOT_T, SEARCH_T, SHARD_HP, GUARD_H, bodyH, LAVA, ROCK, AIR, FREEZE_COST, FREEZE_FROM, ICE_T, STATUE_T, JET_DMG, jetState, LAMP_P, litByLamp, lampAt, ALARM_FROM, ALARM_T, ALARM_DPS, SENTRY_T, GIVE_T, parseMap, tileAtPx, isHidden, ordersFitting, parseClue } from './world.js';
import { mapFor, ALL_MAPS, MAPS } from './levels.js';
import { planMap } from './plan.js';

const G = await loadGame('inferno-vault');
const r = reporter('inferno-vault game test');
const STEP = 1 / 120;

// ── 1. finish every level after a real mistake ──
const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const SEEDS = [1, 2];
let runs = 0, totalT = 0, takedowns = 0;
for (const level of LEVELS) for (const seed of SEEDS) {
  const s = G.start({ seed, level, lives: 3, unlimited: true });
  const b = { skill: 1, rand: (() => { let a = seed * 7 + level; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })(), t: 0, level, mem: {} };
  let t = 0, bad = null, mistakeDone = false;
  while (t < 240 && s.state !== 'over' && !s.cleared) {
    if (s.state === 'playing') {
      if (!mistakeDone && t > 1) mistakeDone = BENCH.mistake(s.game, s, b);
      else botStep(s, b, b.mem);
    } else s.hold([]);
    s.tick(); t += STEP;
    if (s.state === 'playing') { bad = rulesBroken(s); if (bad) break; }
  }
  runs++; totalT += t; takedowns += s.game.sim.takedowns;
  const tag = `level ${level} seed ${seed}`, sim = s.game.sim;
  if (bad) { r.fail(`${tag}: ${bad}`); continue; }
  r.check(b.mem.mistake?.hp != null, `${tag}: the mistake never happened (no guard or lava found)`);
  r.check(s.cleared, `${tag}: not finished after the mistake (${t.toFixed(0)} s, ${s.state}, x ${sim.p.x.toFixed(0)} y ${sim.p.y.toFixed(0)}, hp ${sim.p.hp.toFixed(0)}, lives lost ${s.livesLost})`);
}

// ── 2. unseen: the Ghost bonus is always possible ──
let ghosts = 0;
for (let level = 1; level <= ALL_MAPS().length; level++) {
  const s = G.start({ seed: 5, level, lives: 3, unlimited: true });
  const b = { skill: 1, t: 0, level, mem: {} };
  let t = 0, ghost = false;
  const sim = () => s.game.sim;
  while (t < 200 && !s.cleared && s.state !== 'over') {
    if (s.state === 'playing') botStep(s, b, b.mem); else s.hold([]);
    const before = sim().done;
    s.tick(); t += STEP;
    if (!before && sim().done) ghost = !sim().seen;
  }
  if (r.check(s.cleared, `level ${level}: the expert bot did not finish a clean run (${t.toFixed(0)} s)`)) {
    if (r.check(ghost && s.livesLost === 0, `level ${level}: the expert bot was seen or lost a heart (seen ${sim().seen}, lives lost ${s.livesLost}) — is the Ghost bonus possible?`)) ghosts++;
  }
}

// ── 3. the stealth rules (on the rules alone, world.js) ──
const NONE = { dir: 0, jumpPress: false, jumpHeld: false, up: false, down: false, slashPress: false, freezePress: false };
const run = (sim, secs, inp = NONE) => { const ev = []; for (let i = 0; i < Math.round(secs / STEP); i++) ev.push(...sim.step(typeof inp === 'function' ? inp(i) : inp)); return ev; };
const guardHall = () => {
  const sim = new VaultSim(mapFor(2), 2), g = sim.guards[0];
  return { sim, g, p: sim.p, floorY: g.y };
};
{ // a lantern melts him; the guard shouts, then throws
  const { sim, g, p, floorY } = guardHall();
  g.x = 9 * TILE + 12; g.face = 1; g.state = 'patrol';
  p.x = g.x + 90; p.y = floorY; p.vy = 0; p.ground = true;
  const ev = run(sim, 0.3);
  r.check(ev.some((e) => e.type === 'spotted'), 'standing in a lantern beam did not get him seen');
  r.check(p.hp < MAX_HP && p.hp > MAX_HP - BEAM_DPS * 0.3 - 1, `a lantern should melt him slowly (hp ${p.hp.toFixed(1)})`);
  const ev2 = run(sim, SPOT_T + 0.1);
  r.check(ev2.some((e) => e.type === 'throw') || ev.some((e) => e.type === 'throw'), 'a guard that saw him never threw a fireball');
}
{ // sharper guards from level 3 (owner's choice, 5 Dec 2026): they see further, throw sooner and
  // harder, walk faster and pause less; levels 1–2 keep the guards as they were
  const g2 = guardsFor(2);
  r.check(JSON.stringify(guardsFor(1)) === JSON.stringify(g2) && g2.spotT === SPOT_T && g2.beam === BEAM && g2.walk === 1 && g2.turnK === 1, 'levels 1–2 should keep the guards as they always were');
  for (let L = 2; L < 15; L++) {
    const a = guardsFor(L), b = guardsFor(L + 1);
    if (!(b.spotT <= a.spotT && b.throwEvery <= a.throwEvery && b.shotDmg >= a.shotDmg && b.beam >= a.beam && b.walk >= a.walk && b.turnK <= a.turnK)) r.check(false, `level ${L + 1}'s guards are not at least as sharp as level ${L}'s`);
  }
  const stand = (level, dx, col = 3) => {           // a guard standing still (gv 0) at col, facing him dx px away
    const sim = new VaultSim(mapFor(2), level), g = sim.guards[0], p = sim.p;
    g.x = col * TILE + 12; g.face = 1; g.state = 'patrol'; sim.gv = 0;
    p.x = g.x + dx; p.y = g.y; p.vy = 0; p.ground = true;
    return { sim, p };
  };
  const seenAt = (level) => { const { sim } = stand(level, 12 + BEAM + 6); return run(sim, 0.3).some((e) => e.type === 'spotted'); };
  r.check(!seenAt(2) && seenAt(9), `just past ${BEAM} px a level-2 lantern should miss him and a level-9 one find him (seen: ${seenAt(2)}, ${seenAt(9)})`);
  const g9 = guardsFor(9), { sim: s9 } = stand(9, 90, 9);      // (he stands at col 13, out of the alcoves)
  r.check(run(s9, g9.spotT + 0.05).some((e) => e.type === 'throw') && g9.spotT < SPOT_T - 0.1, `a level-9 guard should throw ${g9.spotT.toFixed(2)} s after seeing him (level 2: ${SPOT_T})`);
  r.check(new VaultSim(mapFor(9), 9).shotDmg === g9.shotDmg && g9.shotDmg > g2.shotDmg, `a level-9 fireball should melt more than a level-2 one (${g9.shotDmg} vs ${g2.shotDmg})`);
}
{ // an alcove hides him, even as the guard walks through it
  const { sim, g, p, floorY } = guardHall();
  const ax = 6 * TILE + TILE;                        // between the two shadow columns (6 and 7)
  p.x = ax; p.y = floorY; p.ground = true; p.vy = 0;
  g.x = 12 * TILE; g.face = -1; g.state = 'patrol';
  let passed = false;
  const ev = run(sim, 8, () => { if (g.x < ax - 30) passed = true; return NONE; });
  r.check(p.hidden, 'standing in the alcove should hide him');
  r.check(passed, 'the guard never walked past the alcove');
  r.check(!ev.some((e) => e.type === 'spotted' || e.type === 'hurt' || e.type === 'heat'), `hidden in an alcove he was still ${ev.find((e) => ['spotted', 'hurt', 'heat'].includes(e.type))?.type}`);
  r.check(p.hp === MAX_HP, `hidden in an alcove he still melted (hp ${p.hp})`);
}
{ // a hunting guard gives up once he hides, and patrols again
  const { sim, g, p, floorY } = guardHall();
  g.x = 13 * TILE; g.face = -1; g.state = 'patrol';
  p.x = g.x - 100; p.y = floorY; p.ground = true; p.inv = 99;
  run(sim, 0.2);
  r.check(g.state === 'alert' || g.state === 'hunt', `the guard did not see him (state ${g.state})`);
  p.x = 6 * TILE + TILE;                             // into the alcove
  run(sim, SPOT_T + SEARCH_T + 0.5);
  r.check(g.state === 'patrol', `a guard that lost him should patrol again after ${SEARCH_T} s (state ${g.state})`);
}
{ // a slash from behind puts a guard out
  const { sim, g, p, floorY } = guardHall();
  g.x = 12 * TILE; g.face = 1; g.state = 'patrol';
  p.x = g.x - 50; p.y = floorY; p.ground = true; p.face = 1;
  const ev = run(sim, 0.3, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(g.state === 'down' && ev.some((e) => e.type === 'takedown'), `a slash from behind should put the guard out (state ${g.state})`);
  r.check(sim.takedowns === 1, 'the takedown was not counted');
  const ev2 = run(sim, 3, (i) => ({ ...NONE, dir: i < 60 ? 1 : 0 }));
  r.check(!ev2.some((e) => e.type === 'hurt' || e.type === 'spotted'), 'a guard that was put out still burned or saw him');
}
{ // from the front the blade bounces off, and the guard knows he is there
  const { sim, g, p, floorY } = guardHall();
  g.x = 12 * TILE; g.face = 1; g.state = 'patrol';
  p.x = g.x + 50; p.y = floorY; p.ground = true; p.face = -1; p.inv = 99;
  const ev = run(sim, 0.3, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(ev.some((e) => e.type === 'parry') && g.state !== 'down', `a slash at a guard's face should bounce off (state ${g.state})`);
  r.check(g.state === 'alert' || g.state === 'hunt', `after the blade bounced off, the guard should be after him (state ${g.state})`);
}
{ // the blade smashes a fireball
  const { sim, p, floorY } = guardHall();
  p.x = 4 * TILE; p.y = floorY; p.ground = true; p.face = 1;
  sim.shots.push({ id: 99, x: p.x + 30, y: p.y - 25, vx: 0, vy: 0, t: 0, dead: false, r: 7 });
  const ev = run(sim, 0.1, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(ev.some((e) => e.type === 'smash'), 'a slash should smash a fireball in front of him');
}
{ // lava burns; a frost shard freezes him back up a size
  const sim = new VaultSim(mapFor(1), 1), p = sim.p, m = sim.m;
  let lx = -1;
  for (let c = 0; c < m.C && lx < 0; c++) if (m.t[15 * m.C + c] === 3) lx = c * TILE + 12;
  p.x = lx; p.y = 15 * TILE - 2; p.vy = 200; p.ground = false;
  const ev = run(sim, 0.1);
  r.check(ev.some((e) => e.type === 'burn') && p.hp < MAX_HP, 'stepping into the lava did not burn him');
  const sh = sim.shards[0], before = p.hp;
  p.x = sh.x; p.y = Math.ceil(sh.y / TILE) * TILE; p.vy = 0; p.ground = true; p.inv = 0;
  run(sim, 0.05);
  r.check(sh.got && p.hp === Math.min(MAX_HP, before + SHARD_HP), `a frost shard should heal ${SHARD_HP} (hp ${before} → ${p.hp})`);
}
{ // a guard walking into him burns him and sees him
  const { sim, g, p, floorY } = guardHall();
  g.x = 12 * TILE; g.face = -1; g.state = 'patrol';
  p.x = g.x - 14; p.y = floorY; p.ground = true; p.face = 1;
  const ev = run(sim, 0.1);
  r.check(ev.some((e) => e.type === 'hurt'), 'touching a fire guard should burn him');
  r.check(sim.seen, 'touching a fire guard should get him seen');
}
// ── 4. the freeze (section 2) ──
const level = (n) => { const sim = new VaultSim(mapFor(n), n); return { sim, p: sim.p, m: sim.m }; };
const stand = (p, x, y) => { p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.ground = true; };
const poolOf = (m) => {                                  // the first lava pool on the map: [row, first col, last col]
  for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) if (m.t[r * m.C + c] === LAVA) { let e = c; while (m.t[r * m.C + e + 1] === LAVA) e++; return [r, c, e]; }
  return null;
};
{ // no freeze before level 6; it costs ice; too little ice, no freeze
  const a = level(FREEZE_FROM - 1);
  const ev = run(a.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0 }));
  r.check(!ev.some((e) => e.type === 'freeze') && a.p.hp === MAX_HP, `he should not be able to freeze before level ${FREEZE_FROM}`);
  const b = level(FREEZE_FROM);
  const ev2 = run(b.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0 }));
  r.check(ev2.some((e) => e.type === 'freeze') && b.p.hp === MAX_HP - FREEZE_COST, `a freeze should cost ${FREEZE_COST} ice (hp ${b.p.hp})`);
  b.p.hp = FREEZE_COST; b.p.k = STAGES[0].k; b.p.frzCD = 0;
  const ev3 = run(b.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0 }));
  r.check(ev3.some((e) => e.type === 'cold') && !ev3.some((e) => e.type === 'freeze') && b.p.hp === FREEZE_COST, 'with too little ice left, a freeze should fail (and cost nothing)');
}
{ // a lava pool → an ice bridge he can walk across; it melts back; still on it, he burns
  const { sim, p, m } = level(6);
  const [row, c0, c1] = poolOf(m);
  stand(p, c0 * TILE - 14, row * TILE); p.face = 1;
  const ev = run(sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, dir: 1 }));
  const iced = ev.find((e) => e.type === 'ice');
  r.check(iced && iced.tiles.length === c1 - c0 + 1, `freezing should turn the whole pool (${c1 - c0 + 1} tiles) to ice (got ${iced?.tiles.length})`);
  r.check(m.t[row * m.C + c0] === ROCK && mapFor(6).t[row * m.C + c0] === LAVA, 'the ice should be in the level\'s own tiles, not the map');
  run(sim, 0.4, () => ({ ...NONE, dir: 1 }));
  r.check(!ev.some((e) => e.type === 'burn') && p.ground && p.hp === MAX_HP - 5, `he should walk out on the ice without burning (hp ${p.hp})`);
  stand(p, ((c0 + c1) / 2) * TILE + 12, row * TILE);
  const ev2 = run(sim, ICE_T + 0.3);
  r.check(ev2.some((e) => e.type === 'crack') && ev2.some((e) => e.type === 'thaw'), 'an ice bridge should crack, then melt');
  r.check(m.t[row * m.C + c0] === LAVA, 'after melting, the pool should be lava again');
  r.check(ev2.some((e) => e.type === 'burn'), 'standing on an ice bridge as it melts should burn him');
  sim.reset();
  r.check(sim.m.t[row * m.C + c0] === LAVA && sim.ice.length === 0, 'a fresh start should bring back the lava');
}
{ // a frozen guard: an ice statue — no light, no flame; one slash from the front shatters it; it thaws
  const { sim, p } = level(7), g = sim.guards[0];
  g.x = 7 * TILE; g.face = 1; g.state = 'patrol';
  stand(p, g.x + 60, g.y); p.face = -1; p.inv = 0;
  const ev = run(sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, dir: -1 }));
  r.check(g.state === 'frozen' && ev.some((e) => e.type === 'statue'), `freezing a guard should make it a statue (state ${g.state})`);
  const hp = p.hp;
  stand(p, g.x + 14, g.y);
  const ev2 = run(sim, 1);
  r.check(!ev2.some((e) => ['hurt', 'heat', 'spotted'].includes(e.type)) && p.hp === hp, 'an ice statue should neither burn nor see him');
  stand(p, g.x + 40, g.y); p.face = -1;
  const ev3 = run(sim, 0.3, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(g.state === 'down' && ev3.some((e) => e.type === 'shatter'), `a slash at a statue, even from the front, should shatter it (state ${g.state})`);
  const b = level(7), g2 = b.sim.guards[0];
  g2.state = 'frozen'; g2.t = STATUE_T;
  run(b.sim, STATUE_T + 0.1);
  r.check(g2.state === 'patrol', `a statue should thaw back on patrol after ${STATUE_T} s (state ${g2.state})`);
}
{ // a flame jet burns only while it roars; a freeze stops it
  const { sim, p } = level(7), j = sim.jets[0];
  stand(p, j.x, j.y); p.inv = 0;
  let burnedOn = false, burnedOff = false;
  for (let i = 0; i < 3.2 * 120; i++) {
    const before = p.hp, st = jetState(j, sim.t + 1 / 120);
    sim.step(NONE);
    if (p.hp < before) { if (st === 'on') burnedOn = true; else burnedOff = true; }
    stand(p, j.x, j.y); p.inv = 0;
  }
  r.check(burnedOn && !burnedOff, `a flame jet should burn only while it roars (on ${burnedOn}, off ${burnedOff})`);
  const f = level(7), fj = f.sim.jets[0];
  stand(f.p, fj.x - 40, fj.y); f.p.face = 1;
  run(f.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, dir: 1 }));
  r.check(fj.frozen > 0, 'a freeze should stop a flame jet');
  stand(f.p, fj.x, fj.y); const hp = f.p.hp;
  for (let i = 0; i < 3 * 120; i++) { f.sim.step(NONE); stand(f.p, fj.x, fj.y); f.p.inv = 0; }
  r.check(f.p.hp === hp, 'a frozen flame jet should not burn him');
}
{ // a heat lamp melts him in its light (not in an alcove); ↑ + FREEZE puts it out
  const { sim, p, m } = level(8), l = sim.lamps[1];
  let lit = 0;
  for (let t = 0; t < LAMP_P; t += 0.05) { const { hx } = lampAt(l, t); if (litByLamp(m, l, t, { x: hx, y: Math.ceil((l.y + 40) / TILE) * TILE, k: 1, dead: false })) lit++; }
  r.check(lit > 0, 'a heat lamp\'s light never reaches the floor under it');
  let melted = false;
  for (let i = 0; i < LAMP_P * 120; i++) {
    const { hx } = lampAt(l, sim.t);
    p.x = hx; p.y = 15 * TILE; p.ground = true; p.vy = 0; p.inv = 0;
    const before = p.hp; sim.step(NONE); if (p.hp < before) melted = true;
  }
  r.check(melted, 'standing in a heat lamp\'s light should melt him');
  const u = level(8), l0 = u.sim.lamps[0];
  stand(u.p, l0.x, 7 * TILE);
  run(u.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, up: true }));
  r.check(l0.out > 0, '↑ + FREEZE under a heat lamp should put it out');
}
{ // a freeze puts out a fireball in front of him
  const { sim, p } = level(6);
  sim.shots.push({ id: 99, x: p.x + 40, y: p.y - 25, vx: 0, vy: 0, t: 0, dead: false, r: 7 }); p.face = 1;
  const ev = run(sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, dir: 1 }));
  r.check(ev.some((e) => e.type === 'fizz'), 'a freeze should put out a fireball in front of him');
}

// ── 5. the deep vault (section 3) ──
{ // the door is locked until the ember key; the key opens every gate and hatch
  const { sim, p, m } = level(11);
  stand(p, m.exit.x, m.exit.y);
  const ev = run(sim, 0.3);
  r.check(!sim.done && ev.some((e) => e.type === 'locked'), 'the vault door should stay locked without the ember key');
  r.check(m.gates.every((i) => m.t[i] === ROCK), 'the gates should be shut before the key');
  p.x = m.key.x; p.y = m.key.y + 20; p.vy = 0;
  const ev2 = run(sim, 0.05);
  r.check(sim.keyGot && ev2.some((e) => e.type === 'key'), 'touching the ember key should take it');
  r.check(m.gates.every((i) => m.t[i] === AIR) && mapFor(11).t[m.gates[0]] === ROCK, 'the key should open the level\'s gates (in its own tiles, not the map)');
  for (const j of sim.jewels) j.set = true; sim.setN = sim.jewels.length; sim.sealed = false;   // (the crown lock open: this is about the key)
  stand(p, m.exit.x, m.exit.y);
  const ev3 = run(sim, 0.1);
  r.check(sim.done && ev3.some((e) => e.type === 'exit'), 'with the key (and the crown lock open), the vault door should open');
  sim.reset();
  r.check(!sim.keyGot && sim.m.gates.every((i) => sim.m.t[i] === ROCK), 'a fresh start should shut the gates and take the key back');
}
{ // a cold vent freezes him back up
  const { sim, p, m } = level(11), v = m.vents[0];
  stand(p, v.x, v.y); sim.damage(60, 'hurt', 0); stand(p, v.x, v.y); p.inv = 0;
  const hp = p.hp, k = p.k;
  run(sim, 2.5, () => { p.vx = 0; return NONE; });
  r.check(p.hp > hp + 25 && p.k > k, `standing in a cold vent should freeze him back up (hp ${hp.toFixed(0)} → ${p.hp.toFixed(0)}, size ${k} → ${p.k})`);
}
{ // the alarm: from level 11, one guard's sighting turns its floor on him, and the vault heats up
  const { sim, p } = level(14);
  const g = sim.guards.find((q) => q.kind === 'guard');
  // (since the puzzles, 6 Dec 2026, no deep-vault floor has two guards: a second one on its floor, for the rule)
  sim.guards.push({ ...g, id: 99, kind: 'sentinel', x: 16 * TILE, x0: 16 * TILE, x1: 16 * TILE, face: -1, state: 'patrol', t: 0, speed: 0, turnT: 99 });
  const others = sim.guards.filter((q) => q !== g && Math.abs(q.y - g.y) < 4);
  g.x = 8 * TILE; g.face = 1; g.state = 'patrol';
  stand(p, g.x + 90, g.y); p.inv = 99;
  const ev = run(sim, 0.1);
  r.check(ev.some((e) => e.type === 'alarm') && sim.alarmT > ALARM_T - 1, 'a guard seeing him should ring the alarm from level 11');
  r.check(others.length > 0 && others.every((q) => q.state === 'alert' || q.state === 'hunt' || q.state === 'down'), `the alarm should turn every guard on that floor on him (${others.map((q) => q.state).join(', ')})`);
  const quiet = level(ALARM_FROM - 1), qg = quiet.sim.guards[0];
  qg.face = 1; qg.state = 'patrol'; stand(quiet.p, qg.x + 90, qg.y); quiet.p.inv = 99;
  r.check(!run(quiet.sim, 0.1).some((e) => e.type === 'alarm'), `there should be no alarm before level ${ALARM_FROM}`);
  // the alarm's heat reaches into the alcoves (and stops when it ends)
  { const { sim: a, p: q } = level(14); a.guards.forEach((o) => { o.state = 'down'; }); a.alarmT = ALARM_T;
    const al = (() => { for (let c = 1; c < a.m.C - 1; c++) for (let rr = 1; rr < a.m.R - 1; rr++) { const x = c * TILE + TILE / 2, y = (rr + 1) * TILE; if (tileAtPx(a.m, x, y + 2) === ROCK && isHidden(a.m, { x, y, k: q.k })) return { x, y }; } return null; })();
    stand(q, al.x, al.y); const hp0 = q.hp; run(a, 2, () => { q.vx = 0; return NONE; });
    r.check(q.hidden && q.hp < hp0 - ALARM_DPS * 1.5, `the alarm's heat should reach him in an alcove (hp ${hp0.toFixed(0)} → ${q.hp.toFixed(0)}, hidden ${q.hidden})`);
    a.alarmT = 0; const hp1 = q.hp; run(a, 1, () => { q.vx = 0; return NONE; });
    r.check(q.hp >= hp1 - 0.01, 'the heat should stop with the alarm'); }
}
{ // a brute: the blade bounces off it even from behind; frozen, it shatters
  const { sim, p } = level(13), b = sim.guards.find((q) => q.kind === 'brute');
  b.x = 9 * TILE; b.face = 1; b.state = 'patrol';
  stand(p, b.x - 54, b.y); p.face = 1; p.inv = 99;
  const ev = run(sim, 0.3, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(b.state !== 'down' && ev.some((e) => e.type === 'parry'), `a slash from behind should bounce off a brute (state ${b.state})`);
  const f = level(13), fb = f.sim.guards.find((q) => q.kind === 'brute');
  fb.x = 9 * TILE; fb.face = 1; fb.state = 'patrol';
  stand(f.p, fb.x - 60, fb.y); f.p.face = 1;
  run(f.sim, 0.05, (i) => ({ ...NONE, freezePress: i === 0, dir: 1 }));
  r.check(fb.state === 'frozen', `freezing a brute from behind should make it a statue (state ${fb.state})`);
  stand(f.p, fb.x - 50, fb.y); f.p.face = 1;
  const ev2 = run(f.sim, 0.3, (i) => ({ ...NONE, slashPress: i === 0 }));
  r.check(fb.state === 'down' && ev2.some((e) => e.type === 'shatter' && e.kind === 'brute'), `a frozen brute should shatter (state ${fb.state})`);
}
{ // a sentinel stands its ground and turns round
  const { sim } = level(12), w = sim.guards.find((q) => q.kind === 'sentinel');
  const x = w.x, faces = new Set([w.face]);
  for (let i = 0; i < (SENTRY_T * 2 + 0.5) * 120; i++) { sim.step(NONE); faces.add(w.face); }
  r.check(w.x === x && faces.size === 2, `a sentinel should stay put and turn round (x ${x} → ${w.x}, faces ${[...faces]})`);
}

// ── 6. Legends: the secret level 16 and the Inferno Crystal ──
{
  r.check(G.def.secretLevel === 16 && G.def.finalLevel === 15 && G.def.legendBadge === 'crystal', 'the secret level should be 16, after 15 levels, with the crystal badge');
  r.check(mapFor(16).heart && !mapFor(16).key && mapFor(16) !== mapFor(15), 'level 16 should be its own map, The Heart of the Vault');
  const s = G.start({ seed: 3, level: 16, lives: 3 });
  const b = { skill: 1, t: 0, level: 16, mem: {} };
  let t = 0;
  while (t < 200 && !s.legend && s.state !== 'over') { if (s.state === 'playing') botStep(s, b, b.mem); else s.hold([]); s.tick(); t += STEP; }
  r.check(s.legend, `taking the crystal at the heart of the vault should be the Legends ending (legendFound) (${t.toFixed(0)} s)`);
  r.check(s.game.finale, 'the crystal finale should start');
}

// ── 8. the crown lock (puzzles, section 1) ──
{
  const at = (sim, x, y) => Object.assign(sim.p, { x, y, vx: 0, vy: 0, ground: true, inv: 0, kbT: 0, atk: null, atkCD: 0 });
  const run = (sim, inp, n = 1) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...sim.step({ ...NONE, ...inp })); return ev; };
  for (const L of [1, 4, 5]) {
    const m = mapFor(L), sim = new VaultSim(m, L);
    sim.guards.length = 0;                                       // (this is about the lock, not the guards)
    // sealed: at the door with nothing set, the door stays shut
    at(sim, m.exit.x, m.exit.y);
    let ev = run(sim, {}, 10);
    r.check(!sim.done && ev.some((e) => e.type === 'locked' && e.sealed), `level ${L}: the sealed door let him out (or said nothing)`);
    // a socket slashed without its jewel only says which jewel it needs
    const s0 = m.sockets.find((q) => q.id === m.order[0]);
    at(sim, s0.x, s0.y); ev = run(sim, { slashPress: true }, 2);
    r.check(ev.some((e) => e.type === 'needJewel' && e.id === s0.id) && !sim.jewels.some((j) => j.set), `level ${L}: slashing an empty socket did something`);
    // jewels are picked up by touch
    for (const j of m.jewels) { at(sim, j.x, j.y + 20); ev = run(sim, {}, 2); r.check(ev.some((e) => e.type === 'jewel' && e.id === j.id), `level ${L}: touching the ${j.id === 1 ? 'ruby' : j.id === 2 ? 'sapphire' : 'emerald'} did not pick it up`); }
    r.check(sim.jewels.every((j) => j.held), `level ${L}: not every jewel held after touching them all`);
    // walking past a socket does nothing
    at(sim, s0.x - 30, s0.y); run(sim, { dir: 1 }, 30);
    r.check(!sim.jewels.some((j) => j.set), `level ${L}: walking past a socket set its jewel`);
    if (m.jewels.length > 1 && L >= ORDER_FROM) {
      // out of turn: the lock flares, a burst of heat, and the set jewels come back
      const sFirst = m.sockets.find((q) => q.id === m.order[0]), sSecond = m.sockets.find((q) => q.id === m.order[1]);
      at(sim, sFirst.x, sFirst.y); ev = run(sim, { slashPress: true }, 2);
      r.check(ev.some((e) => e.type === 'set') && sim.setN === 1, `level ${L}: the first jewel in the runes' order would not set`);
      // a jewel set out of turn (the second before the first): the lock flares, and the set ones come back
      const sim2 = new VaultSim(m, L); sim2.guards.length = 0;
      for (const j of sim2.jewels) j.held = true;
      sim2.p.hp = 60; at(sim2, sSecond.x, sSecond.y); ev = run(sim2, { slashPress: true }, 2);
      r.check(ev.some((e) => e.type === 'flare') && sim2.setN === 0 && sim2.jewels.every((j) => j.held && !j.set), `level ${L}: a jewel set out of turn did not flare (or kept jewels set)`);
      r.check(sim2.p.hp <= 60 - FLARE_DMG + 1e-9 && sim2.p.hp > 0, `level ${L}: a flare melted him ${(60 - sim2.p.hp).toFixed(1)} (want ${FLARE_DMG})`);
      // a flare never takes his last ice
      const sim3 = new VaultSim(m, L); sim3.guards.length = 0; for (const j of sim3.jewels) j.held = true;
      sim3.p.hp = 8; at(sim3, sSecond.x, sSecond.y); run(sim3, { slashPress: true }, 2);
      r.check(!sim3.p.dead && sim3.p.hp > 0, `level ${L}: a flare melted him away`);
      // one set, then a socket already set slashed again: nothing happens
      run(sim, {}, 60); at(sim, sFirst.x, sFirst.y); ev = run(sim, { slashPress: true }, 2);
      r.check(!ev.some((e) => e.type === 'flare') && sim.setN === 1, `level ${L}: slashing a socket already set did something`);
    }
    // set in the runes' order: the door opens
    const sim5 = new VaultSim(m, L); sim5.guards.length = 0; for (const j of sim5.jewels) j.held = true;
    for (const id of m.order) { const q = m.sockets.find((o) => o.id === id); at(sim5, q.x, q.y); run(sim5, { slashPress: true }, 2); run(sim5, {}, 50); }
    r.check(!sim5.sealed && sim5.jewels.every((j) => j.set), `level ${L}: the jewels set in the runes' order did not unseal the door`);
    at(sim5, m.exit.x, m.exit.y); run(sim5, {}, 4);
    r.check(sim5.done, `level ${L}: the unsealed door did not let him out`);
    // a lost heart puts the jewels back where they were
    sim5.reset();
    r.check(sim5.sealed && sim5.jewels.every((j) => !j.held && !j.set), `level ${L}: after a lost heart the jewels were not back in place`);
  }
}

// ── 9. freeze-and-switch (puzzles, section 2) ──
{
  const at = (sim, x, y) => Object.assign(sim.p, { x, y, vx: 0, vy: 0, ground: true, inv: 0, kbT: 0, atk: null, atkCD: 0 });
  const run = (sim, inp, n = 1) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...sim.step({ ...NONE, ...inp })); return ev; };
  const open = (sim, i) => sim.m.t[i] !== ROCK;
  // a lever: slashed, Z opens and z shuts; again, back
  { const m = mapFor(6), sim = new VaultSim(m, 6); sim.guards.length = 0;
    const q = m.levers[0], Z = m.leverOn[0], z = m.leverOff[0];
    r.check(!open(sim, Z) && open(sim, z), 'level 6: the lever gates do not start shut (Z) and open (z)');
    at(sim, q.x, q.y); let ev = run(sim, { slashPress: true }, 2);
    r.check(ev.some((e) => e.type === 'lever') && sim.lever === 1 && open(sim, Z) && !open(sim, z), 'level 6: slashing the lever did not swing its gates');
    run(sim, {}, 40); at(sim, q.x, q.y); run(sim, { slashPress: true }, 2);
    r.check(sim.lever === 0 && !open(sim, Z) && open(sim, z), 'level 6: slashing the lever again did not swing them back');
    // a gate never shuts on him: stand in a z gate, the lever swings, the gate waits for him to go
    const zc = z % m.C, zr = Math.floor(z / m.C);
    at(sim, zc * TILE + TILE / 2, (zr + 1) * TILE); sim.p.ground = false;
    sim.lever = 1; sim.step(NONE);
    r.check(open(sim, z) || sim.p.y > (zr + 1) * TILE, 'level 6: a gate shut on him');
  }
  // a pressure plate: open while he stands on it; a guard walking over it opens it; frozen on it, the guard holds it for good
  { const m = mapFor(9), sim = new VaultSim(m, 9), q = m.plates[0], H = m.plateGates[0];
    const g = sim.guards.find((o) => Math.abs(o.y - q.y) < 3 && o.x0 <= q.x && o.x1 >= q.x);
    sim.guards = sim.guards.filter((o) => o === g);
    r.check(!open(sim, H), 'level 9: the plate gate does not start shut');
    // he stands on it (the guard parked far away)
    Object.assign(g, { x: g.x0, state: 'turn', t: 99 });
    at(sim, q.x, q.y); run(sim, {}, 3);
    r.check(sim.pressed && open(sim, H), 'level 9: standing on the plate did not open its gate');
    at(sim, q.x - 4 * TILE, q.y); run(sim, {}, 3);
    r.check(!sim.pressed && !open(sim, H), 'level 9: stepping off the plate left its gate open');
    // a guard walking over it opens it, and it shuts after
    sim.p.x = 2 * TILE; Object.assign(g, { x: q.x - 2, face: 1, state: 'patrol' }); run(sim, {}, 2);
    r.check(open(sim, H), 'level 9: a guard on the plate did not open its gate');
    Object.assign(g, { x: q.x + 3 * TILE, state: 'turn', t: 99 }); run(sim, {}, 3);
    r.check(!open(sim, H), 'level 9: the gate stayed open with the guard gone');
    // frozen on it: the statue stays (well past STATUE_T) and the gate stays open
    Object.assign(g, { x: q.x, state: 'frozen', t: STATUE_T }); run(sim, {}, Math.round((STATUE_T + 3) * 120));
    r.check(g.state === 'frozen' && sim.held && open(sim, H), `level 9: a statue on the plate thawed (${g.state}) or let the gate shut`);
  }
  // the plate's guard put out: its gates fall open for good
  { const m = mapFor(9), sim = new VaultSim(m, 9), q = m.plates[0], H = m.plateGates[0];
    const g = sim.guards.find((o) => Math.abs(o.y - q.y) < 3 && o.x0 <= q.x && o.x1 >= q.x);
    Object.assign(g, { x: g.x0, state: 'down' }); at(sim, 2 * TILE, q.y); run(sim, {}, 3);
    r.check(sim.held && open(sim, H), 'level 9: with the plate\'s guard put out, its gate stayed shut (a dead end)');
  }
  r.check([6, 7, 8, 9, 10].every((L) => mapFor(L).levers.length + mapFor(L).plates.length > 0 && mapFor(L).jewels.length >= 2), 'levels 6–10 should each have a lever or a plate, and two jewels');
}

// ── 12. round 2 (6 Dec 2026): levers of their own, combination gates, timed levers, rune tablets ──
{
  const rows = ['####################', '#..................#', '#..................#', '#..1..2............#', '#.S.Y.y.m.n.Z.T.45D#', '####################'];
  const m = parseMap(rows, 'round 2 test', { combo: { m: '1.', n: '01' }, tablets: ['2<1'], order: [2, 1], timer: 3 }), sim = new VaultSim(m, 8);
  const at = (x) => Object.assign(sim.p, { x, y: 5 * TILE, vx: 0, vy: 0, ground: true, inv: 0, kbT: 0, atk: null, atkCD: 0 });
  const run = (inp, n = 1) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...sim.step({ ...NONE, ...inp })); return ev; };
  const open = (ch) => { const g = m.combos.find((o) => o.ch === ch); return sim.m.t[g ? g.i : m.leverOn[0]] !== ROCK; };
  const [L1, L2] = m.levers, pull = (q) => { at(q.x); const ev = run({ slashPress: true }, 2); run({}, 40); return ev; };
  r.check(!L1.timed && L2.timed && m.combos.length === 2 && m.cryptic, 'round 2: the test level did not parse (levers, a timed one, two combination gates, a tablet)');
  r.check(!open('m') && !open('n') && !open('Z'), 'round 2: combination gates and Z should start shut');
  pull(L1);
  r.check(sim.lever === 1 && open('Z') && open('m') && !open('n'), `round 2: lever 1 over should open Z and m (lever 1 over), not n (lever 1 back + lever 2 over) (${sim.lever})`);
  let ev = pull(L2);
  r.check(ev.some((e) => e.type === 'lever' && e.id === 2 && e.on && e.timed) && sim.lever === 3 && !open('n') && open('m'), 'round 2: each lever should keep a state of its own');
  ev = run({}, Math.round(3.2 * 120));
  r.check(ev.some((e) => e.type === 'lever' && e.id === 2 && e.back) && sim.lever === 1, 'round 2: a timed lever should swing back by itself after its time');
  pull(L1); pull(L2);
  r.check(sim.lever === 2 && open('n') && !open('m') && !open('Z'), 'round 2: lever 1 back and lever 2 over should open n only');
  run({}, Math.round(3.2 * 120));
  r.check(sim.lever === 0 && !open('n'), 'round 2: the timed lever swinging back should shut its gate');
  // the gate never shuts on him: in n when the timed lever swings back
  pull(L2); const ni = m.combos.find((o) => o.ch === 'n').i; at((ni % m.C) * TILE + TILE / 2);
  run({}, Math.round(3.2 * 120));
  r.check(sim.lever === 0 && open('n'), 'round 2: a timed gate shut on him');
  at(2 * TILE); run({}, 2);
  r.check(!open('n'), 'round 2: a timed gate jammed open by him should shut once he is out of it');
  // a rune tablet: read by standing at it, not by jumping past
  const T = m.tablets[0];
  Object.assign(sim.p, { x: T.x, y: 3 * TILE, vy: 0, ground: false }); run({}, 1);
  r.check(!sim.read.has(1) || sim.p.ground, 'round 2: a tablet was read in mid-air');
  at(T.x); ev = run({}, 2);
  r.check(sim.read.has(1) && ev.some((e) => e.type === 'tablet' && e.clue.kind === 'before' && e.clue.a === 2 && e.clue.b === 1), 'round 2: standing at a tablet should read it');
  // the clues: they must agree with the order, and the parser refuses nonsense
  let threw = 0;
  for (const bad of [{ tablets: ['1<2'], order: [2, 1] }, { tablets: ['1<1'], order: [2, 1] }, { tablets: [], order: [2, 1] }]) { try { parseMap(rows, 'bad', { combo: { m: '1.', n: '01' }, timer: 3, ...bad }); } catch { threw++; } }
  r.check(threw === 3, `round 2: tablets that disagree with the order, nonsense clues and a missing clue should be refused (${threw}/3)`);
  r.check(ordersFitting([1, 2, 3], [parseClue('1<2'), parseClue('3_')]).length === 1 && ordersFitting([1, 2, 3], [parseClue('1<2')]).length === 3, 'round 2: the orders that fit the clues are wrong');
}

// ── 13. a bot's trial runs on a copy: it never changes the real level (bug, 6 Dec 2026: trials
// counted down the real timed lever, which swung back after a second; a trial could read a real tablet) ──
{
  const rows = ['####################', '#..................#', '#..................#', '#..1..2............#', '#.S.Y.y.m.n.Z.T.45D#', '####################'];
  const m = parseMap(rows, 'fork test', { combo: { m: '1.', n: '01' }, tablets: ['2<1'], order: [2, 1], timer: 3 }), sim = new VaultSim(m, 8);
  sim.lever = 2; sim.leverT[1] = 3;
  const T = m.tablets[0], f = fork(sim);
  Object.assign(f.p, { x: T.x, y: 5 * TILE, vx: 0, vy: 0, ground: true });
  for (let i = 0; i < 120; i++) f.step({ ...NONE });
  r.check(sim.leverT[1] === 3 && sim.lever === 2 && !sim.read.size && f.read.size === 1 && f.leverT[1] < 3, `a trial changed the real level (timer ${sim.leverT[1]}, tablets read ${sim.read.size})`);
}

// ── 11. the route planner: a plan never depends on what was planned before it ──
// (bug, 6 Dec 2026: after one run, the average bot stood by the open hatch on level 13 with every jewel and
// melted away; on its own, the same run went through. The key's "gates open" map shared the "gates shut"
// map's goal plans, so whichever was planned first won.)
{
  const d = MAPS[12], m = parseMap(d.rows, d.name, d.opts), goal = { kind: 'socket', id: m.order[0] };
  const shut = planMap(m, false, goal), open = planMap(m, true, goal);
  r.check(shut !== open && m.gates.every((i) => shut.t[i] === ROCK && open.t[i] === AIR), 'planner: a goal planned with the key found the plan made without it (gates shut)');
}

// ── 10. hidden routes (puzzles, section 3) ──
{
  const at = (sim, x, y, face = 1) => Object.assign(sim.p, { x, y, vx: 0, vy: 0, ground: true, inv: 0, kbT: 0, atk: null, atkCD: 0, face });
  const run = (sim, inp, n = 1) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...sim.step({ ...NONE, ...inp })); return ev; };
  const solid = (sim, i) => sim.m.t[i] === ROCK;
  // a cracked wall: walking into it does nothing; the blade breaks the whole cracked stretch at once
  { const m = mapFor(11), sim = new VaultSim(m, 11); sim.guards.length = 0;
    const C = m.C, col = m.cracked[0] % C, rows = m.cracked.filter((i) => i % C === col).map((i) => Math.floor(i / C)), rf = Math.max(...rows) + 1;
    const side = m.t[(rf - 1) * C + col - 1] === ROCK ? 1 : -1;                 // the open side he stands on
    const x = (col + side) * TILE + TILE / 2, face = -side;
    r.check(m.cracked.every((i) => solid(sim, i)), 'level 11: a cracked wall does not start solid');
    at(sim, x, rf * TILE, face); run(sim, { dir: face }, 120);
    r.check(m.cracked.every((i) => solid(sim, i)) && Math.abs(sim.p.x - x) < TILE, 'level 11: walking into a cracked wall broke it or let him through');
    at(sim, x - face * 3 * TILE, rf * TILE, face); run(sim, { slashPress: true }, 1); run(sim, {}, 40);
    r.check(m.cracked.every((i) => solid(sim, i)), 'level 11: a slash out of reach broke the cracked wall');
    at(sim, x, rf * TILE, face); let ev = run(sim, { slashPress: true }, 1); ev.push(...run(sim, {}, 40));
    r.check(ev.some((e) => e.type === 'wallBreak') && m.cracked.every((i) => !solid(sim, i)) && sim.secrets === 1, 'level 11: slashing the cracked wall did not break all of it');
    run(sim, { dir: face }, 90);
    r.check(Math.abs(sim.p.x - x) > TILE, 'level 11: he could not walk through the broken wall');
    sim.reset();
    r.check(m.cracked.every((i) => solid(sim, i)) && sim.secrets === 0, 'level 11: a lost heart did not put the cracked wall back');
  }
  // a false floor: it creaks at once, and gives way (the whole stretch) once he has stood on it GIVE_T; stepping off in time saves it
  { const m = mapFor(12), sim = new VaultSim(m, 12); sim.guards.length = 0;
    const C = m.C, i = m.falseFloors[0], c = i % C, rr = Math.floor(i / C);
    const x = c * TILE + TILE / 2, y = rr * TILE;
    const safe = [c - 2, c + 2, c - 3, c + 3].find((k) => m.t[rr * C + k] === ROCK && !m.falseFloors.includes(rr * C + k) && m.t[(rr - 1) * C + k] !== ROCK);
    r.check(m.falseFloors.every((k) => solid(sim, k)), 'level 12: a false floor does not start solid');
    let ev = [];
    for (let n = 0; n < 3; n++) { at(sim, x, y); ev.push(...run(sim, {}, Math.round(GIVE_T * 0.7 * 120))); at(sim, safe * TILE + TILE / 2, y); run(sim, {}, 30); }
    r.check(ev.some((e) => e.type === 'creakFloor') && m.falseFloors.every((k) => solid(sim, k)), 'level 12: stepping off a false floor in time did not save it (or it never creaked)');
    at(sim, x, y); ev = run(sim, {}, Math.round((GIVE_T + 0.1) * 120));
    r.check(ev.some((e) => e.type === 'giveWay') && m.falseFloors.every((k) => !solid(sim, k)) && sim.secrets === 1, 'level 12: standing on a false floor did not open all of it');
    run(sim, {}, 30);
    r.check(sim.p.y > y + TILE, 'level 12: he did not fall through the false floor');
  }
  // a false wall: drawn as stone, but he walks straight through it (and so does nothing else change)
  { const m = mapFor(13), sim = new VaultSim(m, 13); sim.guards.length = 0;
    const C = m.C, col = m.illusions[0] % C, rows = m.illusions.map((i) => Math.floor(i / C)), rf = Math.max(...rows) + 1;
    r.check(m.illusions.every((i) => !solid(sim, i)), 'level 13: a false wall is solid');
    const side = m.t[(rf - 1) * C + col + 1] === ROCK ? -1 : 1, x = (col + side) * TILE + TILE / 2;
    at(sim, x, rf * TILE, -side); const ev = run(sim, { dir: -side }, 100);
    r.check(Math.sign(sim.p.x - col * TILE - TILE / 2) === -side && Math.abs(sim.p.x - x) > 1.5 * TILE, 'level 13: he could not walk through the false wall');
    r.check(ev.filter((e) => e.type === 'falseWall').length === 1 && sim.secrets === 1, 'level 13: walking through the false wall did not find it (once)');
  }
  // every deep-vault level hides a route, with a scratch that gives it away (check.mjs proves a jewel waits behind one)
  for (let L = 11; L <= 15; L++) {
    const m = mapFor(L);
    r.check(m.cracked.length + m.falseFloors.length + m.illusions.length > 0 && m.clues.length > 0, `level ${L}: no hidden route, or no scratch to give it away`);
  }
  // before the deep vault a secret is a bonus nook (an opal), never the way to a jewel or the door (check.mjs proves it)
  r.check([3, 9].every((L) => mapFor(L).cracked.length + mapFor(L).illusions.length > 0 && mapFor(L).clues.length > 0), 'levels 3 and 9 should each hide a bonus nook, with its scratch');
}

// ── 7. every level is a real vault: guards from level 2, more of them deeper ──
r.check(mapFor(1).guards.length === 0 && mapFor(2).guards.length === 1, 'level 1 should have no guard and level 2 one');
r.check(mapFor(7).jets.length > 0 && mapFor(8).lamps.length > 0, 'level 7 should have flame jets and level 8 heat lamps');
r.check([11, 12, 13, 14].every((L) => mapFor(L).key), 'levels 11–14 should each have an ember key');
r.check(mapFor(15).levers.some((q) => q.timed) && mapFor(15).combos.length > 0, 'level 15 should guard its door with levers (a timed one) instead of the key');
r.check([11, 12, 13, 14, 15, 16].every((L) => mapFor(L).tablets.length >= 2), 'levels 11–16 should each give the order on rune tablets');
r.check(mapFor(12).guards.some((g) => g.kind === 'sentinel') && mapFor(13).guards.some((g) => g.kind === 'brute'), 'level 12 should bring sentinels and level 13 brutes');
r.check(mapFor(5).guards.length >= 2, 'level 5 should have at least two guards');   // (half what it had: owner, 6 Dec 2026, "fewer guards, more puzzle")
r.check([1, 2, 3, 4, 5].every((L) => mapFor(L).jewels.length >= (L >= ORDER_FROM ? 2 : 1)), 'levels 1–5 should have their crown jewels (two from level 4)');
r.check(STAGES.length === 4 && bodyH(1) < 3 * TILE, 'the full-size Iceman should fit in a 3-tile alcove');
r.check(GUARD_H < 3 * TILE, 'a guard should fit under a 3-tile ceiling');

r.done(`hidden routes open only as they should (a cracked wall to the blade, a false floor stood on, a false wall walked through; a lost heart seals them again); levers swing their gates and plates hold theirs (a statue for good, never a gate shut on him); the crown lock holds (sealed until every jewel is set, slashed in the runes' order, a flare never his last ice); ${runs} levels finished after a mistake (avg ${(totalT / runs).toFixed(0)} s, ${takedowns} guards put out), ${ghosts}/${ALL_MAPS().length} levels unseen`);
