// node games/ember-siege/test.mjs
// Plays the real game.js headless (tools/lib/headless.mjs) and checks its rules:
//   1. every level can be finished by the benchmark bot after a real mistake (walking into imps
//      until it costs a life), with the contract's rules holding at every step (botPlay);
//   2. a snowball at a visible imp in a straight corridor hits it; an imp freezes after `hp` hits,
//      stands frozen FREEZE_T, then shatters; the lift opens only when every imp is frozen, and
//      walking into the open lift clears the level;
//   3. a charged bolt (hold fire CHARGE_T, let go) goes through two imps in a line, freezing both;
//      a hold shorter than a full charge fires no bolt;
//   4. an ember lands where it was aimed, burns a player standing there (one shield pip), and a
//      player who walks off the ring is not burnt; the last pip costs a life and the shield refills;
//   5. after QUIET_T seconds with no imp frozen, the rest hunt you; with LAST_IMPS left, they do too;
//   6. power-ups: picking one up starts its POWER_T timer; rapid fire shortens the wait between
//      snowballs, triple shot throws three, bouncing snowballs come back off a wall once;
//   7. a cinder brute throws a fan of three embers and takes bruteHp hits;
//   8. the Ember Warden: boss levels are his hall with him alone in it; he takes his spec's hits,
//      his called sparks count towards the lift, and freezing him freezes them too and opens the lift.
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import B from './bench.mjs';
import { FINAL_LEVEL, SHIELD, FREEZE_T, CHARGE_T, QUIET_T, LAST_IMPS, POWER_T, SHOT_COOL, RAPID_COOL, BOSS_LEVELS, levelSpec, bossSpec, canSee } from './world.js';

const G = await loadGame('ember-siege');
const t = reporter('ember-siege');
const STEP = 1 / 120;

// 1. finishable after a mistake
let played = 0;
for (const level of [1, 2, 3, 4, 5, 6, 9, 10, 12, 16, 20]) for (const seed of [1, 2]) {
  const r = botPlay(G, B, { level, seed });
  played++;
  t.check(r.cleared && !r.broken, `level ${level} seed ${seed}: ${why(r)}`);
  t.check(r.mistakeCost >= 1 || r.deaths >= 1, `level ${level} seed ${seed}: the mistake cost nothing`);
}

/** A level with the player alone in a straight open run along the top row, and one imp placed by hand. */
function corridor(level, impXs) {
  const s = G.start({ seed: 5, level }), g = s.game;
  const W = 15;
  g.map = Array.from({ length: 3 }, (_, y) => Array.from({ length: W }, (_, x) => (y === 1 && x > 0 && x < W - 1 ? 0 : 1)));
  g.gw = W; g.gh = 3; g.seen = Array.from({ length: 3 }, () => new Array(W).fill(false));
  g.items = []; g.exit = { x: W - 2, y: 1 }; g.embers = []; g.shots = [];
  g.p = { x: 1.5, y: 1.5, a: 0, walk: 0 }; g.start = { x: 1.5, y: 1.5, a: 0 };
  g.imps = impXs.map((x) => { const q = g.newImp({ x, y: 1, kind: 'imp' }); q.stun = 999; return q; });
  g.impsTotal = g.imps.length; g.spec = { ...g.spec, throws: false, spread: 0 };   // aimed true, so the landing spots are known
  g.setupLight();
  return { s, g };
}
const run = (s, secs, keys = []) => { for (let i = 0; i < Math.round(secs / STEP); i++) { s.hold(keys); s.tick(); } };

// 2. snowballs freeze an imp after hp hits, it shatters, the lift opens, the level clears
{
  const level = 6, hp = levelSpec(level).hp;
  const { s, g } = corridor(level, [8]);
  const q = g.imps[0];
  t.check(canSee(g.map, g.p.x, g.p.y, q.x, q.y), 'the imp should be in sight down the corridor');
  for (let k = 0; k < hp; k++) { s.keyDown('action'); s.tick(); s.keyUp('action'); run(s, 0.9); }
  t.check(q.frozen > 0 || q.gone, `after ${hp} snowballs the imp is not frozen (hp ${q.hp})`);
  t.check(g.liftOpen, 'the lift did not open with every imp frozen');
  run(s, FREEZE_T + 0.1);
  t.check(q.gone, 'a frozen imp did not shatter');
  g.p.x = g.exit.x + 0.5; g.p.y = 1.5;
  run(s, 0.05);
  t.check(s.cleared === 1, 'walking into the open lift did not clear the level');
}
{
  const { s, g } = corridor(6, [6, 10]);
  s.keyDown('action'); s.tick(); s.keyUp('action'); run(s, 1);
  g.p.x = g.exit.x + 0.5;
  run(s, 0.2);
  t.check(!s.cleared && !g.liftOpen, 'the lift let the player out with imps left');
}

// 3. a full charge fires a bolt that goes through two imps (3 damage each)
{
  const { s, g } = corridor(4, [6, 8]);
  g.imps.forEach((q) => { q.hp = 3; });
  run(s, CHARGE_T + 0.05, ['action']); run(s, 1.2, []);
  t.check(g.imps.every((q) => q.frozen > 0 || q.gone), `a frost bolt did not freeze both imps in a line (hp ${g.imps.map((q) => q.hp)})`);
  t.check(g.frozenCount === 2, `${g.frozenCount} imps counted frozen, want 2`);
}
{
  const { s, g } = corridor(4, [8]);
  g.imps[0].hp = 3;
  run(s, CHARGE_T * 0.6, ['action']); run(s, 1, []);
  t.check(g.imps[0].hp === 2, `a short hold should fire one snowball only (imp hp ${g.imps[0].hp}, want 2)`);
}

// 4. embers: a burn where it lands, none if you walk off the ring; the last pip costs a life
{
  const { s, g } = corridor(8, [10]);
  const q = g.imps[0];
  g.p.x = 4.5;                                           // room to back off the ring
  g.lob(q, g.p, Math.hypot(q.x - g.p.x, q.y - g.p.y));
  const e = g.embers[0];
  t.check(Math.hypot(e.tx - g.p.x, e.ty - g.p.y) < 0.4, 'an ember thrown at a player standing still should land on them');
  run(s, e.T + 0.05);
  t.check(g.shield === SHIELD - 1, `standing on the ring cost ${SHIELD - g.shield} pips, want 1`);
  run(s, 1.2);
  g.lob(q, g.p, Math.hypot(q.x - g.p.x, q.y - g.p.y));
  const e2 = g.embers[0];
  run(s, e2.T + 0.05, ['down']);
  t.check(g.shield === SHIELD - 1, 'walking off the ring still got the player burnt');
  run(s, 1.2);
  g.p.x = 4.5; const lives = s.lives;
  g.lob(q, g.p, Math.hypot(q.x - g.p.x, q.y - g.p.y));
  run(s, g.embers[0].T + 0.05);
  run(s, 3);
  t.check(s.lives === lives - 1, `the last shield pip should cost a life (${lives} → ${s.lives})`);
  t.check(g.shield === SHIELD, `the shield should be full after a lost life (${g.shield})`);
}

// 5. quiet fortress: the imps come looking; so do the last two
{
  const s = G.start({ seed: 9, level: 11 }), g = s.game;
  g.p.x = 1.5; g.p.y = 1.5;
  run(s, QUIET_T - 0.5);
  t.check(!g.restless || g.frozenCount > 0, 'the imps came looking too early');
  const s2 = G.start({ seed: 9, level: 11 }), g2 = s2.game;
  g2.imps.forEach((q) => { q.stun = 999; });
  run(s2, QUIET_T + 0.1);
  t.check(g2.restless, `after ${QUIET_T} s with nothing frozen the imps should come looking`);
  run(s2, 0.1);
  g2.imps.forEach((q) => { q.stun = 0; });
  run(s2, 0.1);
  t.check(g2.imps.every((q) => q.hunting || q.gone || q.frozen), 'restless imps should all be hunting');
  const s3 = G.start({ seed: 4, level: 7 }), g3 = s3.game;
  g3.imps.slice(LAST_IMPS).forEach((q) => { q.gone = true; });
  g3.frozenCount = g3.imps.length - LAST_IMPS;
  run(s3, 0.2);
  t.check(g3.imps.filter((q) => !q.gone).every((q) => q.hunting || q.stun > 0), 'the last imps should hunt the player');
}
// 6. power-ups
{
  const { s, g } = corridor(9, [12]);
  g.imps[0].hp = 99;
  g.items = [{ kind: 'rapid', x: 2.5, y: 1.5 }];
  run(s, 0.5, ['up']);
  t.check(g.power === 'rapid' && Math.abs(g.powerT - POWER_T) < 0.6, `walking over a power-up should start it (${g.power}, ${g.powerT.toFixed(2)} s)`);
  s.keyDown('action'); s.tick(); s.keyUp('action');
  t.check(Math.abs(g.cool - RAPID_COOL) < 0.02 && RAPID_COOL < SHOT_COOL, `rapid fire should wait ${RAPID_COOL} s between snowballs (${g.cool.toFixed(3)})`);
  run(s, 1);
  g.power = 'spread'; g.powerT = 5; g.shots = [];
  s.keyDown('action'); s.tick(); s.keyUp('action');
  t.check(g.shots.length === 3, `triple shot should throw three snowballs (${g.shots.length})`);
  run(s, 1);
  g.imps[0].gone = true; g.power = 'bounce'; g.powerT = 5; g.shots = [];
  s.keyDown('action'); s.tick(); s.keyUp('action');
  const ball = g.shots[0];
  t.check(ball && ball.bounce === 1, 'a bouncing snowball should have one bounce');
  let back = false;
  for (let i = 0; i < 240 && g.shots.includes(ball); i++) { s.hold([]); s.tick(); if (ball.dx < 0) back = true; }
  t.check(back, 'a bouncing snowball should come back off the end wall');
  run(s, POWER_T + 0.5);
  t.check(!g.power && g.powerT === 0, 'a power-up should wear off after its time');
}

// 7. cinder brutes
{
  const L = 14, sp = levelSpec(L);
  t.check(sp.brutes >= 1 && sp.bruteHp > sp.hp, 'level 14 should have brutes tougher than imps');
  const lv = G.start({ seed: 3, level: L }).game;
  t.check(lv.imps.filter((q) => q.kind === 'brute').length === sp.brutes, 'the level should place its brutes');
  t.check(lv.imps.filter((q) => q.kind === 'brute').every((q) => q.hp === sp.bruteHp), 'brutes start with bruteHp');
  const { s, g } = corridor(L, []);
  const q = g.newImp({ x: 9, y: 1, kind: 'brute' }); q.stun = 0; q.hunting = true; q.throwT = 0.01;
  g.imps = [q]; g.impsTotal = 1; g.spec = { ...g.spec, throws: true };
  for (let i = 0; i < 60 && !g.embers.length; i++) { s.hold([]); s.tick(); }
  t.check(g.embers.length === 3, `a brute should throw three embers at once (${g.embers.length})`);
}

// 8. the Ember Warden
for (const L of BOSS_LEVELS) {
  const s = G.start({ seed: 2, level: L }), g = s.game, B = bossSpec(L);
  const w = g.imps.find((q) => q.kind === 'boss');
  t.check(g.boss && w && g.imps.length === 1, `level ${L} should be the Warden's hall with him alone`);
  t.check(w.hp === B.hp, `the level ${L} Warden should have ${B.hp} hit points (${w.hp})`);
}
{
  const s = G.start({ seed: 2, level: 15 }), g = s.game, w = g.imps.find((q) => q.kind === 'boss');
  g.p.x = 1.5; g.p.y = 1.5;                              // tucked in a corner out of his sight
  run(s, 30);
  const called = g.imps.filter((q) => q.summoned);
  t.check(called.length >= 1 && g.impsTotal === 1 + called.length, `the Warden should call sparks that count (${called.length}, ${g.impsTotal})`);
  t.check(!g.liftOpen, 'the lift should stay shut while the Warden stands');
  w.hp = 1; w.hunting = true;
  g.damage(w, 1, null);
  t.check(w.frozen > 0, 'the Warden should freeze when his hit points run out');
  t.check(called.every((q) => q.frozen > 0 || q.gone), 'freezing the Warden should freeze his sparks');
  t.check(g.liftOpen, 'the lift should open once the Warden is frozen');
}
t.check(FINAL_LEVEL === 20, 'twenty levels');
t.done(`${played} levels finished after a mistake; snowballs, bolts, embers, shield and the lift behave`);
