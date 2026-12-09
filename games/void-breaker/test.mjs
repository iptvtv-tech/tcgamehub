// node games/void-breaker/test.mjs
// Regression test (found by the benchmark bot's author, 30 Oct 2026): on the Daily Challenge every
// enemy spawns round a seeded angle so all players face the same waves, but swarm groups (from
// level 12) still spawned round wherever the player happened to be looking. Builds the real waves
// headless (tools/lib/headless.mjs).
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const warn = console.warn;                                 // headless has no WebGL: the game says so on every start
console.warn = (...a) => { if (!/WebGL/i.test(String(a[0]))) warn(...a); };
const G = await loadGame('void-breaker');
const t = reporter('void-breaker');
const wave = (seed, level, yaw) => {
  const s = G.start({ seed, level, unlimited: true }), g = s.game;
  s.daily = true;
  g.startLevel(level, false);
  g.yaw = yaw; g.maxAlive = 999;
  for (let i = 0; i < 60 && g.spawned < g.total; i++) g.spawnWave(5);
  return g.enemies.map((e) => `${e.kind}@${e.pos.map((v) => v.toFixed(2)).join(',')}`);
};
let swarms = 0;
for (const level of [12, 13, 16, 19]) for (const seed of [1, 2, 3]) {
  const a = wave(seed, level, 0), b = wave(seed, level, 2.4);
  swarms += a.filter((x) => x.startsWith('swarm')).length;
  const diff = a.findIndex((x, i) => x !== b[i]);
  t.check(diff < 0 && a.length === b.length, `Daily, level ${level} seed ${seed}: the wave changes with where you look (enemy ${diff}: ${a[diff]} vs ${b[diff]})`);
}
t.check(swarms > 0, 'no swarms were spawned, so the test checked nothing');

// Difficulty standard (9 Dec 2026): hits land harder as the levels go up. Levels 1-3 as before,
// then +11% a level (a shard's 12 is 24 on level 12), never more than 2.5 times.
const hit = (level, dmg) => { const s = G.start({ seed: 1, level, unlimited: true }), g = s.game; g.invuln = 0; g.hp = 100; g.perks.armour = 0; g.hurtPlayer(dmg); return 100 - g.hp; };
let last = 0;
for (let level = 1; level <= 20; level++) {
  if (G.start({ seed: 1, level }).game.bonus) continue;
  const want = 12 * Math.min(2.5, 1 + Math.max(0, level - 3) * 0.11), got = hit(level, 12);
  t.check(Math.abs(got - want) < 1e-9, `level ${level}: a shard takes ${got.toFixed(2)} off the shield (want ${want.toFixed(2)})`);
  t.check(got >= last - 1e-9, `level ${level}: a hit lands softer (${got.toFixed(2)}) than on an earlier level (${last.toFixed(2)})`);
  last = got;
}
t.check(Math.abs(hit(12, 12) - 23.88) < 1e-9 && hit(2, 12) === 12, 'a shard should take 12 on level 2 and 23.88 on level 12');
t.done(`Daily waves are the same whichever way you look (${swarms} swarm enemies checked); hits land harder later`);
