#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  REVEALED SQUARES ARE NOT A WIN — node tools/e2e-classic-reveal.mjs (run by hand; needs Playwright and a
//  local server: python3 -m http.server 8765 from the repo root, or --url=…)
//  The owner's bug (5 Dec 2026): pressing 💡 Reveal square over and over finished the Mini Crossword in
//  16 seconds as "🏆 You won!", with tokens, the daily streak and a best time. Sudoku's 💡 Hint could fill
//  a grid the same way. The rule now: a grid with any square filled by a reveal or a hint ends as
//  "Solved with help" — no trophy, tokens, streak, win count or best time (and, as before, no board).
//  A ✔ Check (Mini Crossword) or a hint that only points at a wrong square (Sudoku) fills nothing:
//  that grid is still a win, off the board.
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); else if (process.argv.includes('--verbose')) console.log('✓', msg); return ok; };
const browser = await chromium.launch({ args: ['--no-proxy-server'] });
const errors = [];

async function open(path, ready) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  await page.goto(`${url}/classics/${path}`, { waitUntil: 'load' });
  await page.waitForFunction(ready, null, { timeout: 15000 });
  return page;
}
/** Tokens earned, wins, best times and daily days kept for a Classic on this device. */
const state = (page, id) => page.evaluate(async (id) => {
  const { records } = await import('/assets/js/classic.js');
  const { Tokens } = await import('/assets/js/tokens.js');
  const r = records(id);
  return { tokens: Tokens.earned(), wins: r.wins, best: Object.keys(r.best).length, days: Object.keys(r.days).length };
}, id);
const result = (page) => page.evaluate(() => { const r = document.querySelector('[data-result]'); return r.hidden ? '' : r.textContent.replace(/\s+/g, ' ').trim(); });

// ── Mini Crossword ──
{
  const page = await open('mini-crossword/', () => window.mini?.puzzle && window.mini.entry);
  const before = await state(page, 'mini-crossword');
  for (let n = 0; n < 30 && !(await page.evaluate(() => window.mini.done)); n++) { await page.click('[data-act="reveal"]'); }
  const text = await result(page), after = await state(page, 'mini-crossword');
  check(await page.evaluate(() => window.mini.done), 'mini: pressing Reveal fills the grid');
  check(text && !/You won/.test(text) && /reveal/i.test(text), `mini: a revealed grid is "solved with help", not a win ("${text.slice(0, 90)}")`);
  check(after.tokens === before.tokens, `mini: no tokens for a revealed grid (${before.tokens} → ${after.tokens})`);
  check(after.wins === before.wins && after.best === before.best && after.days === before.days, `mini: no win, best time or streak day for a revealed grid (${JSON.stringify(after)})`);

  // the same mini of the day, typed in for real: a win, with tokens and the day kept
  await page.click('[data-act="daily"]');
  await page.waitForFunction(() => window.mini.entry && window.mini.entry.every((x) => x === '' || x === '#') && !window.mini.done);
  await page.evaluate(() => { const { puzzle: P } = window.mini; for (let i = 0; i < 25; i++) if (P.grid[i] !== '#' && !window.mini.done) { window.mini.select(i, 'a'); window.mini.type(P.grid[i]); } });
  const clean = await state(page, 'mini-crossword');
  check(/You won/.test(await result(page)) && clean.tokens > after.tokens && clean.wins === after.wins + 1 && clean.days >= 1, `mini: typed in, it's a win with tokens and the day kept (${JSON.stringify(clean)})`);

  // a practice mini with a ✔ Check: still a win (off the board)
  await page.click('[data-act="new"]');
  await page.waitForFunction(() => window.mini.entry && window.mini.entry.every((x) => x === '' || x === '#') && !window.mini.done);
  await page.evaluate(() => { const P = window.mini.puzzle; const i = P.grid.split('').findIndex((c) => c !== '#'); window.mini.select(i, 'a'); window.mini.type(P.grid[i] === 'Z' ? 'Y' : 'Z'); });
  await page.click('[data-act="check"]');
  await page.evaluate(() => { const { puzzle: P } = window.mini; for (let i = 0; i < 25; i++) if (P.grid[i] !== '#' && !window.mini.done) { window.mini.select(i, 'a'); window.mini.type(P.grid[i]); } });
  const checked = await state(page, 'mini-crossword'), checkedText = await result(page);
  check(/You won/.test(checkedText) && /off the board/.test(checkedText) && checked.tokens > clean.tokens, `mini: a ✔ Check still leaves a win, off the board (${checkedText.slice(0, 90)})`);
  await page.context().close();
}

// ── Sudoku ──
{
  const page = await open('sudoku/', () => window.sudoku?.puzzle && window.sudoku.vals);
  const before = await state(page, 'sudoku');
  for (let n = 0; n < 90 && !(await page.evaluate(() => window.sudoku.done)); n++) await page.evaluate(() => window.sudoku.hint());
  const text = await result(page), after = await state(page, 'sudoku');
  check(await page.evaluate(() => window.sudoku.done), 'sudoku: pressing Hint fills the grid');
  check(text && !/You won/.test(text) && /hint/i.test(text), `sudoku: a grid filled by hints is "solved with help", not a win ("${text.slice(0, 90)}")`);
  check(after.tokens === before.tokens && after.wins === before.wins && after.best === before.best && after.days === before.days, `sudoku: no tokens, win, best time or streak day for it (${JSON.stringify(after)})`);

  // a hint that only points at a wrong square fills nothing: solving the rest is still a win
  await page.click('[data-act="new"]');
  await page.waitForFunction(() => window.sudoku.vals && !window.sudoku.done && window.sudoku.vals.some((v) => !v));
  await page.evaluate(() => {
    const s = window.sudoku, P = s.puzzle, i = s.vals.findIndex((v) => !v);
    s.select(i); s.enter(P.answer[i] === 9 ? 1 : P.answer[i] + 1);   // a wrong digit
    s.hint();                                                          // points at it
    s.select(i); s.enter(0);
    for (let k = 0; k < 81; k++) if (!s.vals[k] && !s.done) { s.select(k); s.enter(P.answer[k]); }
  });
  const pointed = await state(page, 'sudoku'), pointedText = await result(page);
  check(/You won/.test(pointedText) && pointed.tokens > after.tokens && pointed.wins === after.wins + 1, `sudoku: a hint that only points at a mistake still leaves a win (${pointedText.slice(0, 90)})`);
  await page.context().close();
}

await browser.close();
if (errors.length) fails.push(...errors.map((e) => `page error: ${e}`));
if (fails.length) { console.error(fails.map((f) => `✗ ${f}`).join('\n')); console.error(`\n✗ reveals: ${fails.length} check(s) failed`); process.exit(1); }
console.log('✓ reveals: a revealed or hinted grid is "solved with help"; typed, checked and pointed-at grids are wins');
