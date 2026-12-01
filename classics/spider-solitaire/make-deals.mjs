#!/usr/bin/env node
// Builds classics/spider-solitaire/deals.js (deal numbers the solver has won: 1, 2 and 4 suits) and
// solutions.js (each winning line, 3 characters a move: from, to, cards — "---" deals the stock), used
// only by check.mjs, which replays every line under the rules.
//
//   node classics/spider-solitaire/make-deals.mjs            all three banks
//   node classics/spider-solitaire/make-deals.mjs --suits=4  only the four-suit bank (the others kept as they are)
//
// One and two suits use spider.js's solve(); four suits need the phased search in deep-solver.js
// (about 10 s a deal, roughly two deals in three won), run on two worker threads. A bank is the first
// deal numbers in order that the solver wins, so the same run always makes the same bank.
import { writeFileSync, readFileSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deal, solve, replay, won } from './spider.js';
import { solvePhased } from './deep-solver.js';

const enc = (m) => (m.kind === 'deal' ? '---' : `${m.from}${m.to}${m.n.toString(36)}`);
const PHASED = { beam: 16, local: 20000, last: 200000 };
const tryDeal = (n, suits) => {
  const d = deal(n, suits), r = suits === 4 ? solvePhased(d, PHASED) : solve(d, { budget: 60000 });
  return r.won && won(replay(d, r.path)) ? r.path.map(enc).join('') : null;
};

if (!isMainThread) {
  parentPort.on('message', (n) => parentPort.postMessage({ n, line: tryDeal(n, workerData.suits) }));
} else {
  const want = { 1: 365, 2: 200, 4: 200 };
  const only = Number((process.argv.find((a) => a.startsWith('--suits=')) || '').split('=')[1]) || 0;
  const old = await import('./deals.js'), oldLines = await import('./solutions.js');
  const NAMES = { 1: 'ONE_SUIT', 2: 'TWO_SUITS', 4: 'FOUR_SUITS' };
  const bank = {}, sols = {};
  for (const s of [1, 2, 4]) { bank[s] = old[NAMES[s]] || []; sols[s] = oldLines[NAMES[s]] || []; }

  /** The first `count` deal numbers (in order) the solver wins, on `workers` threads. Each answer is kept
   *  in a progress file in the system's temp folder, so a run that is stopped picks up where it was. */
  const build = (suits, count, workers) => new Promise((resolve) => {
    const progress = join(tmpdir(), `spider-${suits}-suits-progress.jsonl`);
    const got = new Map(), tried = new Set();
    if (existsSync(progress)) for (const row of readFileSync(progress, 'utf8').split('\n').filter(Boolean)) { const { n, line } = JSON.parse(row); tried.add(n); if (line) got.set(n, line); }
    if (tried.size) console.log(`  ${suits} suits: picking up — ${got.size} won of ${tried.size} tried`);
    let next = 1, busy = 0, finished = false;
    const enough = () => { let w = 0; for (let n = 1; tried.has(n); n++) if (got.has(n) && ++w >= count) return n; return 0; };
    const done = (pool) => { finished = true; pool.forEach((w) => w.terminate()); const last = enough(), ns = [...got.keys()].filter((k) => k <= last).sort((a, b) => a - b); resolve([ns, ns.map((k) => got.get(k))]); };
    const pool = [];
    const answer = (wk, n, line) => {
      busy--; tried.add(n); if (line) got.set(n, line);
      appendFileSync(progress, JSON.stringify({ n, line }) + '\n');
      if (line && got.size % 10 === 0) console.log(`  ${suits} suits: ${got.size} won of ${tried.size} tried`);
      if (enough()) { if (!busy && !finished) done(pool); return; }
      feed(wk);
    };
    const feed = (wk) => { while (tried.has(next)) next++; wk.n = next++; busy++; wk.postMessage(wk.n); };
    const spawn = () => {
      const wk = new Worker(new URL(import.meta.url), { workerData: { suits }, resourceLimits: { maxOldGenerationSizeMb: 2500 } });
      wk.on('message', ({ n, line }) => answer(wk, n, line));
      wk.on('error', () => { if (finished) return; const n = wk.n; pool.splice(pool.indexOf(wk), 1); const fresh = spawn(); answer(fresh, n, null); });   // out of memory: count it lost
      pool.push(wk);
      return wk;
    };
    if (enough()) { done(pool); return; }
    for (let i = 0; i < workers; i++) feed(spawn());
  });

  for (const suits of [1, 2, 4]) {
    if (only && suits !== only) continue;
    const t0 = Date.now();
    if (suits === 4) [bank[4], sols[4]] = await build(4, want[4], 2);
    else {
      bank[suits] = []; sols[suits] = [];
      for (let n = 1; bank[suits].length < want[suits]; n++) { const line = tryDeal(n, suits); if (line) { bank[suits].push(n); sols[suits].push(line); } }
    }
    console.log(`spider ${suits} suit(s): ${bank[suits].length} deals (up to #${bank[suits][bank[suits].length - 1]}) in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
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
export const FOUR_SUITS = [
  ${list(bank[4])},
];
`);
  const lines = (a) => JSON.stringify(a, null, 0).replace(/","/g, '",\n  "');
  writeFileSync(new URL('./solutions.js', import.meta.url), `// The winning line for every deal in deals.js (same order), 3 characters a move — from column, to column,
// cards (base 36); "---" deals the stock. Only check.mjs loads this; the game never does.
export const ONE_SUIT = ${lines(sols[1])};
export const TWO_SUITS = ${lines(sols[2])};
export const FOUR_SUITS = ${lines(sols[4])};
`);
}
