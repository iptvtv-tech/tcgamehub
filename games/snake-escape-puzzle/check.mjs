// node games/snake-escape-puzzle/check.mjs
// The board checker. For every hand-checked board (puzzles.js) it proves:
//   1 · it can be cleared, and its `opt` (par, the move limit's base) is the fewest taps that clear it
//   2 · (11 Dec 2026) the curve (measure.mjs): from board 2 on no board is free — random tapping clears
//       it at most 60% of the time within its move limit — and from board 6 (one spare move) at most 20%
import { PUZZLES } from './puzzles.js';
import { board, measure } from './measure.mjs';

const problems = [];
for (const L of Object.keys(PUZZLES).map(Number).sort((a, b) => a - b)) {
  const b = board(PUZZLES[L], L, 1);
  if (!Number.isFinite(b.fewest)) problems.push(`board ${L}: it cannot be cleared`);
  else if (b.fewest !== PUZZLES[L].opt) problems.push(`board ${L}: opt is ${PUZZLES[L].opt} but the fewest taps that clear it is ${b.fewest}`);
}
const M = measure();
problems.push(...M.notes);
if (problems.length) { console.log(`✗ snake-escape-puzzle boards: ${problems.length} problem(s)`); for (const p of problems) console.log(`    ${p}`); process.exit(1); }
const r = M.levels.map((x) => x.random);
console.log(`✓ snake-escape-puzzle boards — ${M.levels.length} boards, each cleared in exactly its opt taps; random tapping clears ${Math.round(Math.min(...r) * 100)}–${Math.round(Math.max(...r) * 100)}% of them within the move limit (board 1 ${M.levels[0].show}, none over 60% from board 2, none over 20% from board 6)`);
