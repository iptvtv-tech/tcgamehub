#!/usr/bin/env node
// Builds classics/mini-crossword/puzzles.js: one puzzle a day for two years from 1 Dec 2026, filled from our
// bank (clues.js) with a seed from the date; no grid twice. node classics/mini-crossword/make-puzzles.mjs
import { writeFileSync } from 'node:fs';
import { makePuzzle } from './mini.js';
import { hashString } from '../../assets/js/rng.js';
const out = [], grids = new Set();
for (let d = 0; d < 730; d++) {
  const key = new Date(Date.UTC(2026, 11, 1) + d * 86400000).toISOString().slice(0, 10);
  let p = null;
  for (let k = 0; !p || grids.has(p.grid); k++) p = makePuzzle(hashString(`mini:${key}:${k}`));
  grids.add(p.grid); out.push({ p: p.pattern, g: p.grid });
  if (d % 50 === 0) console.error(`day ${d}`);
}
console.log(`mini-crossword: ${out.length} puzzles`);
writeFileSync(new URL('./puzzles.js', import.meta.url), `// The mini crossword of the day: one puzzle a day from 1 Dec 2026 (made by make-puzzles.mjs; proven by check.mjs).
// p = grid pattern (mini.js PATTERNS), g = the 25 squares row by row ('#' black). Clues come from clues.js.
export const PUZZLES = [
${out.map((x) => `  { p: ${x.p}, g: '${x.g}' },`).join('\n')}
];
`);
