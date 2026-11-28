#!/usr/bin/env node
// Builds classics/solitaire/deals.js: deal numbers the solver has won AND whose winning moves replay
// as a real win under the game's rules. Run again only to grow the bank (it keeps existing deals first).
//   node classics/solitaire/make-deals.mjs [--draw1=730] [--draw3=400]
import { writeFileSync } from 'node:fs';
import { deal, solve, replay, won } from './klondike.js';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1]) || d;
const want = { 1: arg('draw1', 730), 3: arg('draw3', 400) };
const bank = { 1: [], 3: [] };
for (const draw of [1, 3]) {
  for (let seed = 1; bank[draw].length < want[draw]; seed++) {
    const d = deal(seed, draw), r = solve(d, { budget: 100000 });
    if (r.won && won(replay(d, r.path).state)) bank[draw].push(seed);
  }
  console.log(`draw ${draw}: ${bank[draw].length} deals (up to #${bank[draw][bank[draw].length - 1]})`);
}
const line = (a) => a.join(',').replace(/((?:\d+,){24})/g, '$1\n  ');
writeFileSync(new URL('./deals.js', import.meta.url), `// Solitaire deals the solver has won, each replayed as a real win (made by make-deals.mjs; proven again by check.mjs).
// A deal number gives the same shuffle everywhere (klondike.js shuffled()). Deal of the day: DRAW1 in order from Solitaire #1.
export const DRAW1 = [
  ${line(bank[1])},
];
export const DRAW3 = [
  ${line(bank[3])},
];
`);
