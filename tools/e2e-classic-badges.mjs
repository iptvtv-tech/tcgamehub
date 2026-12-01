#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  THE CLASSICS' SKILL BADGES IN A REAL BROWSER — node tools/e2e-classic-badges.mjs (run by hand;
//  needs Playwright and a local server: python3 -m http.server 8765 from the repo root, or --url=…)
//  Wins real games through each page's own code and checks the badges that unlock, and only those:
//  Minesweeper Beginner fast (Lightning Sweep) and Intermediate without a flag (Mine Hunter, No Flags
//  Needed); a Hard Sudoku with no notes or hints (Hard Nut, In Ink); a Hard Word Search with no misses,
//  fast (Eagle Eye, Dead Eye, Speed Reader); the Mini Crossword of the day in seconds (Quick Fill, Lightning
//  Grid, and No Peeking — the page opens on the mini of the day); a four-suit Spider deal won with its
//  stored line (Full Web, No Loose Threads). Each badge shows its toast. All eight pages load and play a little with no
//  page errors (Video Poker deals and draws; the card games take an undo).
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const browser = await chromium.launch({ args: ['--no-proxy-server'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
const errors = [];

async function open(path, ready) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  await page.goto(`${url}/classics/${path}`, { waitUntil: 'load' });
  await page.waitForFunction(ready, null, { timeout: 15000 });
  return page;
}
/** The badges of a Classic unlocked on this device so far. */
const badgesOf = (page, id) => page.evaluate((id) => { const all = JSON.stringify(localStorage); return [...all.matchAll(new RegExp(`${id}:([a-z0-9-]+)`, 'g'))].map((m) => m[1]); }, id);
async function expect(page, id, want, what) {
  const got = [...new Set(await badgesOf(page, id))].sort().join(',');
  check(got === [...want].sort().join(','), `${what}: badges "${got}", should be "${[...want].sort().join(',')}"`);
  if (want.length) check(await page.evaluate(() => document.querySelectorAll('.classic-toast').length > 0), `${what}: no badge toast`);
}

// a fresh device
{ const p = await open('minesweeper/', () => window.minesweeper); await p.evaluate(() => localStorage.clear()); await p.close(); }

// ── Minesweeper ──
for (const [level, want] of [['beginner', ['quick']], ['intermediate', ['quick', 'intermediate', 'no-flags']]]) {
  const page = await open(`minesweeper/?level=${level}`, () => window.minesweeper?.board);
  await page.evaluate(() => {
    const m = window.minesweeper, b = m.board;
    m.act(b.start);
    for (let i = 0; i < b.mine.length; i++) if (!b.mine[i] && !m.state.open[i]) m.act(i);
  });
  check(await page.evaluate(() => window.minesweeper.over), `minesweeper ${level}: not won`);
  await expect(page, 'minesweeper', want, `minesweeper ${level}`);
  await page.close();
}

// ── Sudoku: Hard, every digit straight in ──
{
  const page = await open('sudoku/?level=hard', () => window.sudoku?.puzzle);
  await page.evaluate(() => { const s = window.sudoku, P = s.puzzle; for (let i = 0; i < 81; i++) if (!P.puzzle[i]) { s.select(i); s.enter(P.answer[i]); } });
  check(await page.evaluate(() => window.sudoku.done), 'sudoku hard: not solved');
  await expect(page, 'sudoku', ['hard', 'in-ink'], 'sudoku hard, no notes or hints');
  await page.close();
}

// ── Word Search: Hard, every word first time ──
{
  const page = await open('word-search/?level=hard', () => window.wordsearch?.puzzle);
  await page.evaluate(() => {
    const w = window.wordsearch, P = w.puzzle;
    for (const p of P.words) { const L = p.word.length; w.tryLine(p.y * P.size + p.x, (p.y + p.dy * (L - 1)) * P.size + p.x + p.dx * (L - 1)); }
  });
  check(await page.evaluate(() => window.wordsearch.done), 'word search hard: not finished');
  await expect(page, 'word-search', ['hard', 'no-misses', 'quick'], 'word search hard, no misses');
  await page.close();
}

// ── Mini Crossword: the mini of the day, typed straight in ──
{
  const page = await open('mini-crossword/', () => window.mini?.puzzle);
  await page.evaluate(() => {
    const m = window.mini, P = m.puzzle;
    for (let i = 0; i < P.grid.length; i++) if (P.grid[i] !== '#') { m.select(i, 'a'); m.type(P.grid[i]); }
  });
  const daily = await page.evaluate(() => /of the day/.test(document.querySelector('[data-label]')?.textContent || ''));
  check(await page.evaluate(() => window.mini.done), 'mini crossword: not solved');
  await expect(page, 'mini-crossword', daily ? ['quick', 'lightning', 'no-peeking'] : ['quick', 'lightning'], `the ${daily ? 'mini of the day' : 'practice mini'} in seconds`);
  check(daily, 'the mini crossword page should open on the mini of the day');
  await page.close();
}

// ── Spider Solitaire, four suits: a banked deal won with its stored line, no undo ──
{
  const { FOUR_SUITS } = await import('../classics/spider-solitaire/deals.js');
  const LINES = await import('../classics/spider-solitaire/solutions.js');
  const line = LINES.FOUR_SUITS[0], moves = [];
  for (let i = 0; i < line.length; i += 3) { const t = line.slice(i, i + 3); moves.push(t === '---' ? { kind: 'deal' } : { kind: 'move', from: +t[0], to: +t[1], n: parseInt(t[2], 36) }); }
  const page = await open(`spider-solitaire/?suits=4&deal=${FOUR_SUITS[0]}`, () => window.spider?.state);
  check(await page.evaluate(() => /4 suits/.test(document.querySelector('[data-label]').textContent) && /4 suits/.test(document.querySelector('[data-act="suits"]').textContent)), 'spider: ?suits=4 should open a four-suit deal');
  const refused = await page.evaluate((ms) => ms.findIndex((m) => !window.spider.doMove(m, { sound: false })), moves);
  check(refused < 0, `spider four suits: move ${refused} of the stored line was refused on the page`);
  check(await page.evaluate(() => window.spider.done), 'spider four suits: not won');
  await expect(page, 'spider-solitaire', ['four-suits', 'no-undo'], 'spider four suits, no undo');
  check(await page.evaluate(() => document.querySelector('[data-best]').textContent !== '–'), 'spider four suits: the bar should show the four-suit best time');
  await page.close();
}

// ── the other pages load and play a little ──
{
  const page = await open('video-poker/', () => window.videopoker);
  for (let k = 0; k < 5; k++) await page.evaluate(() => { const v = window.videopoker; v.deal(); v.drawCards(); });
  await page.close();
}
for (const [path, hook] of [['solitaire/', 'solitaire'], ['spider-solitaire/', 'spider'], ['freecell/', 'freecell']]) {
  const page = await open(path, new Function(`return window.${hook}?.state`));
  await page.evaluate(() => document.querySelector('[data-act="undo"]')?.click());
  await page.close();
}
check(errors.length === 0, `page errors: ${errors.slice(0, 5).join('; ')}`);
await browser.close();
if (fails.length) { console.log(`✗ classic badges in the browser: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log("✓ classic badges in the browser — Minesweeper, Sudoku, Word Search, Mini Crossword and four-suit Spider won for real unlock exactly their badges with a toast; all eight pages play with no errors");
