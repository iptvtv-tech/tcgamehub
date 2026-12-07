// node games/star-strike/test.mjs
// Regression tests for the Hydra boss (sectors 9, 24, …), found by the benchmark, 30 Oct 2026.
// Plays the real game headless (tools/lib/headless.mjs); the sector clock is skipped so the boss
// arrives straight away.
//  1. It crawled in at ~0.23 units/s instead of 14 (the approach was scaled by dt twice), so it
//     never came within firing range: a harmless shooting gallery.
//  2. Its head armour cracked only with 2 of 8 tail segments left, not half.
//  3. A lost life removes everything near the ship (z ≤ 30); a tail segment removed that way
//     would never be counted as broken, so the armour could never crack (the boss unkillable).
//  4. The eased sectors (difficulty standard, 7 Dec 2026): waves no closer than 0.9 s (× 0.8–1.2),
//     enemy bolts no faster than at sector 10, cruisers fire no faster than every 1.6 s, laser gates
//     at least 2.1 × 1.5 wide, interceptors take one hit until sector 8 and come five at most
//     until sector 12.
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const G = await loadGame('star-strike');
const t = reporter('star-strike');

function hydra(level) {
  const s = G.start({ seed: level, level, unlimited: true }), g = s.game;
  g.sectorT = g.sectorLen; g.ents = []; g.waveT = 99;
  s.run(0.1);
  return { s, g };
}

for (const level of [9, 24]) {
  // 1. comes within range and fires
  {
    const { s, g } = hydra(level);
    if (!t.check(g.boss?.kind === 'head', `level ${level}: no Hydra (boss ${g.boss?.kind})`)) continue;
    let shots = 0; const eb = g.enemyShot.bind(g); g.enemyShot = (...a) => { shots++; return eb(...a); };
    s.run(10, () => { g.invuln = 99; return false; });
    t.check(g.boss.z < 42, `level ${level}: after 10 s the Hydra's head is still at z ${g.boss.z.toFixed(1)} (it fires only below 42)`);
    t.check(shots > 0, `level ${level}: the Hydra fired nothing in its first 10 s`);
  }
  // 2. armour cracks at half the tail
  {
    const { s, g } = hydra(level);
    const n = g.ents.filter((e) => e.kind === 'seg').length;
    let broken = 0;
    while (g.boss.armour && broken < n) { g.destroy(g.ents.find((e) => e.kind === 'seg' && !e.dead)); broken++; s.run(1 / 120); }
    t.check(broken === Math.ceil(n / 2) || broken === Math.floor(n / 2), `level ${level}: the armour cracked after ${broken} of ${n} tail segments, not half`);
  }
  // 3. a lost life never removes tail segments
  {
    const { s, g } = hydra(level);
    s.run(8, () => { g.invuln = 99; return false; });
    const before = g.ents.filter((e) => e.kind === 'seg' && !e.dead).length;
    g.invuln = 0; s.hurt(); s.run(3, () => s.state === 'playing');
    const after = g.ents.filter((e) => e.kind === 'seg' && !e.dead).length;
    t.check(after === before && g.hydraSegs === after, `level ${level}: a lost life left ${after} of ${before} tail segments (count says ${g.hydraSegs})`);
  }
}
// ── 4 · the eased sectors ──
function waves(level, n = 400) {
  const s = G.start({ seed: level, level, unlimited: true }), g = s.game;
  const out = { gaps: [], fighters: [], gates: [] };
  for (let i = 0; i < n; i++) {
    g.ents = [];
    g.spawnWave();
    out.gaps.push(g.waveT);
    const f = g.ents.filter((e) => e.kind === 'fighter');
    if (f.length) out.fighters.push({ n: f.length, hp: f[0].hp });
    for (const e of g.ents) if (e.kind === 'gate') out.gates.push(e);
  }
  return { s, g, ...out };
}
for (const level of [6, 9, 14, 30]) {
  const w = waves(level);
  const least = Math.min(...w.gaps);
  t.check(least >= Math.max(0.9, 1.75 - level * 0.06) * 0.8 - 1e-9, `sector ${level}: two waves only ${least.toFixed(2)} s apart`);
  const most = Math.max(...w.fighters.map((f) => f.n)), hp = Math.max(...w.fighters.map((f) => f.hp));
  t.check(most <= Math.min(6, 3 + Math.floor(level / 4)), `sector ${level}: ${most} interceptors in one squadron`);
  t.check(hp === (level >= 8 ? 2 : 1), `sector ${level}: interceptors take ${hp} hits`);
  for (const e of w.gates) if (!(e.gw >= 2.1 && e.gh >= 1.5)) { t.check(false, `sector ${level}: a laser gate only ${e.gw.toFixed(2)} × ${e.gh.toFixed(2)} wide`); break; }
  // enemy bolts: faster each sector up to 10, then no faster
  const g = w.g; g.bolts = [];
  g.enemyShot({ x: 0, y: 0, z: 50 });
  const want = 26 + Math.min(level, 10) * 0.6;
  t.check(Math.abs(-g.bolts[0].vz - want) < 1e-9, `sector ${level}: enemy bolts fly at ${-g.bolts[0].vz}, not ${want}`);
  // a cruiser fires no faster than every 1.6 s
  const s2 = G.start({ seed: level, level, unlimited: true }), g2 = s2.game;
  g2.sectorT = 0; g2.waveT = 99; g2.ents = [];
  const c = { kind: 'cruiser', x: 0, y: 0.5, z: 30, hp: 1e9, hold: 30, holdT: 1e9, fireT: 0, phase: 0 };
  g2.ents.push(c);
  let volleys = 0, last = -1, gap = Infinity;
  for (let i = 0; i < 120 * 10; i++) {
    const before = g2.bolts.length; s2.tick();
    if (g2.bolts.length > before) { volleys++; if (last >= 0) gap = Math.min(gap, g2.t - last); last = g2.t; }
    g2.invuln = 9; g2.ents = g2.ents.filter((e) => e === c); c.z = 30; c.holdT = 1e9;
  }
  t.check(volleys >= 3 && gap >= Math.max(1.6, 2.8 - level * 0.05) - 0.02, `sector ${level}: a cruiser fired ${volleys} volleys, ${gap.toFixed(2)} s apart at the closest`);
}

t.done('the Hydra comes in and fires, its armour cracks at half its tail, a lost life keeps its tail, and the eased sectors hold');
