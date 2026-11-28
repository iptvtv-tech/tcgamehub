#!/usr/bin/env node
// Builds classics/spider-solitaire/deals.js (deal numbers the solver has won, 1 suit and 2 suits) and
// solutions.js (each winning line, 3 characters a move: from, to, cards — "---" deals the stock), used
// only by check.mjs, which replays every line under the rules. node classics/spider-solitaire/make-deals.mjs
import { writeFileSync } from 'node:fs';
import { deal, solve, replay, won } from './spider.js';
const want = { 1: 365, 2: 200 }, bank = { 1: [], 2: [] }, sols = { 1: [], 2: [] };
const enc = (m) => (m.kind === 'deal' ? '---' : `${m.from}${m.to}${m.n.toString(36)}`);
for (const suits of [1, 2]) {
  for (let n = 1; bank[suits].length < want[suits]; n++) {
    const d = deal(n, suits), r = solve(d, { budget: 60000 });
    if (r.won && won(replay(d, r.path))) { bank[suits].push(n); sols[suits].push(r.path.map(enc).join('')); }
  }
  console.log(`spider ${suits} suit(s): ${bank[suits].length} deals (up to #${bank[suits][bank[suits].length - 1]})`);
}
const list = (a) => a.join(',').replace(/((?:\d+,){24})/g, '$1\n  ');
writeFileSync(new URL('./deals.js', import.meta.url), `// Spider Solitaire deals the solver has won, each replayed as a real win (made by make-deals.mjs; their winning
// lines are in solutions.js, replayed again by check.mjs). The deal of the day: ONE_SUIT in order.
export const ONE_SUIT = [
  ${list(bank[1])},
];
export const TWO_SUITS = [
  ${list(bank[2])},
];
`);
writeFileSync(new URL('./solutions.js', import.meta.url), `// The winning line for every deal in deals.js (same order), 3 characters a move — from column, to column,
// cards (base 36); "---" deals the stock. Only check.mjs loads this; the game never does.
export const ONE_SUIT = ${JSON.stringify(sols[1], null, 0).replace(/","/g, '",\n  "')};
export const TWO_SUITS = ${JSON.stringify(sols[2], null, 0).replace(/","/g, '",\n  "')};
`);
