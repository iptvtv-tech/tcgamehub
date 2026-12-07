// node games/turbo-rush/test.mjs
// Regression test (found by the benchmark, 30 Oct 2026): from level 9 a police car overtakes you.
// Once it was 70 segments ahead the traffic step dropped it from the road, but the game still
// held on to it as "the police car", frozen in place: no new police car came for the rest of that
// life, and driving past the spot later showed the "MOVE!" warning and the siren with no car there.
// Drives real levels headless (tools/lib/headless.mjs) with the benchmark's bot.
// Section 2 pins the eased roads (difficulty standard, 7 Dec 2026): the fog draws 100 segments of
// road (was 70: cars came out of it too late to react to; never more than the phone's LOW road),
// traffic from level 5 starts a little lighter and reaches the old busiest only by level 16, and
// fewer cars change lanes.
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';

const G = await loadGame('turbo-rush');
const B = (await import('./bench.mjs')).default;
const t = reporter('turbo-rush');

let runs = 0, policeSeen = 0;
for (const level of [9, 13, 17]) {
  for (const seed of [1, 2, 3]) {
    const s = G.start({ seed, level, unlimited: true }), g = s.game;
    const b = { skill: 1, rand: () => 0.5, t: 0, level, mem: {} };
    const seen = new Set();
    let ghost = 0;
    for (let i = 0; i < 120 * 90 && !s.cleared; i++) {
      if (s.state === 'playing') { b.t = i * STEP; B.bot(g, s, b); }
      s.tick();
      if (g.police) { seen.add(g.police); if (s.state === 'playing' && !g.cars.includes(g.police)) ghost++; }
    }
    runs++; policeSeen += seen.size;
    t.check(ghost === 0, `level ${level} seed ${seed}: the police car stayed "on duty" for ${(ghost * STEP).toFixed(1)} s after leaving the road (a frozen ghost)`);
    t.check(seen.size >= 2, `level ${level} seed ${seed}: only ${seen.size} police car(s) in ${s.time.toFixed(0)} s (one should come every ~9–16 s)`);
  }
}
// ── 2 · the eased roads ──
for (const level of [11, 14, 17]) {
  const s = G.start({ seed: 1, level, unlimited: true }), g = s.game;
  t.check(g.themeId === 'fog', `level ${level} is not a fog race (${g.themeId})`);
  t.check(g.drawDist === 100, `level ${level}: the fog draws ${g.drawDist} segments of road, not 100`);
  s.lowDetail = true; s.coarse = true; g.applyDetail();
  t.check(g.drawDist === 75, `level ${level} on a phone on LOW: the fog draws ${g.drawDist} segments, more than the phone's own road (75)`);
}
for (const [level, least] of [[6, 30.4], [9, 25.6], [16, 15], [19, 15]]) {
  let groups = 0, span = 0, changers = 0, cars = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const g = G.start({ seed, level, unlimited: true }).game;
    const zs = [...new Set(g.cars.filter((c) => !c.police && !c.rival).map((c) => Math.round(c.z / 200 / 2)))].sort((a, b) => a - b);
    groups += zs.length - 1; span += (zs[zs.length - 1] - zs[0]) * 2;
    for (const c of g.cars) if (!c.truck && !c.police && !c.rival) { cars++; if (c.changer) changers++; }
  }
  const mean = span / groups;
  t.check(mean >= least * 0.9, `level ${level}: cars come every ${mean.toFixed(1)} segments on average (want about ${least} or more)`);
  const share = changers / cars, most = Math.min(0.3, 0.08 + (level - 7) * 0.025);
  t.check(share <= most + 0.08, `level ${level}: ${(share * 100).toFixed(0)}% of cars change lanes (want about ${(most * 100).toFixed(0)}%)`);
}
t.done(`${runs} runs, ${policeSeen} police cars, none left behind as a ghost; the fog and traffic are as eased`);
