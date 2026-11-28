#!/usr/bin/env node
// Builds classics/freecell/deals.js: Microsoft deal numbers the solver wins (within 50,000 positions)
// and whose winning moves replay as a real win. node classics/freecell/make-deals.mjs [--count=730]
import { writeFileSync } from 'node:fs';
import { deal, solve, replay, won } from './freecell.js';
const want = Number(process.argv.find((a) => a.startsWith('--count='))?.split('=')[1]) || 730;
const bank = [];
for (let n = 1; bank.length < want; n++) { const d = deal(n), r = solve(d, { budget: 50000 }); if (r.won && won(replay(d, r.path))) bank.push(n); }
console.log(`freecell: ${bank.length} deals (up to #${bank[bank.length - 1]})`);
writeFileSync(new URL('./deals.js', import.meta.url), `// FreeCell deals (Microsoft deal numbers) the solver has won within 50,000 positions, each replayed as a real
// win (made by make-deals.mjs; proven again by check.mjs). The deal of the day walks through them in a fixed shuffled order.
export const DEALS = [
  ${bank.join(',').replace(/((?:\d+,){24})/g, '$1\n  ')},
];
`);
