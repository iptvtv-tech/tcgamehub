// node games/prism-breaker/test.mjs [--levels 40] [--seeds 1500]
// Regression test (29 Oct 2026 review): from level 6 some bricks turn to unbreakable steel at
// random. Bricks sit 5 px apart and the ball is 14 px across, so a brick boxed in by steel on all
// four sides can never be hit and the level can never be cleared. Builds thousands of real
// boards (tools/lib/headless.mjs) and checks every breakable brick has an open path to it.
// Also pins the eased ball (difficulty standard, 7 Dec 2026): 2.5% faster a level, at most 1.5 × the
// first level's 330 px/s (was 6%, 1.9 ×; at most 1.4 × from 7 to 11 Dec 2026, when levels 12-19 played
// alike and the last three cost an average player no more than the first: owner, "steepen the finale").
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 40), SEEDS = arg('--seeds', 1500);
const PB = await loadGame('prism-breaker');
const t = reporter('prism-breaker');

// independent check (not the game's own sealedIn): grid flood fill from outside the wall
function sealed(g) {
  const at = new Map();   // bricks are 51+5 px wide and 22+5 px tall, starting at (18.5, 84)
  for (const b of g.bricks) at.set(`${Math.round((b.x - 18.5) / 56)},${Math.round((b.y - 84) / 27)}`, b);
  const C = 8, R = Math.max(0, ...[...at.keys()].map((k) => +k.split(',')[1])) + 1;
  const seen = new Set(), q = [];
  for (let c = -1; c <= C; c++) for (let r = -1; r <= R; r++) if (c < 0 || c === C || r < 0 || r === R) { seen.add(`${c},${r}`); q.push([c, r]); }
  while (q.length) { const [c, r] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${c + a},${r + b}`; if (c + a < -1 || c + a > C || r + b < -1 || r + b > R || seen.has(k) || at.get(k)?.type === 'steel') continue; seen.add(k); q.push([c + a, r + b]); } }
  return [...at.entries()].filter(([k, b]) => b.type !== 'steel' && !seen.has(k)).length;
}

let boards = 0, withSteel = 0;
for (let level = 6; level <= LEVELS; level++) {
  if (level % 5 === 0) continue;
  let bad = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const s = PB.start({ seed: seed * 977 + level, level });
    boards++; if (s.game.bricks.some((b) => b.type === 'steel')) withSteel++;
    const n = sealed(s.game);
    if (n && bad++ < 2) t.fail(`level ${level} seed ${seed}: ${n} brick(s) walled in by steel — the level can never be cleared`);
  }
}
// The last brick (found by the benchmark, 30 Oct 2026): a brick reachable only through one narrow
// opening could take minutes. After 20 s in play with no brick hit, the steel brick nearest an
// unbroken brick must crack into an ordinary one.
let cracks = 0;
for (const level of [8, 12, 16, 19]) {
  const s = PB.start({ seed: level * 5, level }), g = s.game;
  s.run(0.5); g.launch();
  const steel0 = g.bricks.filter((b) => b.alive && b.type === 'steel').length, total0 = g.total;
  if (!steel0) continue;
  g.dryT = 20; s.tick();
  const steel1 = g.bricks.filter((b) => b.alive && b.type === 'steel').length;
  if (!t.check(steel1 === steel0 - 1 && g.total === total0 + 1, `level ${level}: no steel cracked after 20 s without a hit (steel ${steel0} → ${steel1}, total ${total0} → ${g.total})`)) continue;
  cracks++;
  s.run(5);                                       // and the clock keeps running: more cracks follow if needed
  t.check(g.dryT < 20, `level ${level}: the dry-spell clock ran past 20 s`);
}
for (const level of [1, 8, 14, 16, 17, 19, 30]) {
  const g = PB.start({ seed: 1, level, unlimited: true }).game;
  const want = 330 * Math.min(1.5, 1.025 ** (level - 1));
  t.check(Math.abs(g.baseSpeed - want) < 1e-6, `level ${level}: the ball's speed is ${g.baseSpeed.toFixed(1)} px/s, not ${want.toFixed(1)}`);
}
t.done(`${boards} boards from level 6 (${withSteel} with steel), every brick reachable; steel cracks after a 20 s dry spell (${cracks} levels)`);
