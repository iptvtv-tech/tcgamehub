#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHESS VS THE COMPUTER, IN A REAL BROWSER — node tools/e2e-chess-vs.mjs (run by hand; needs
//  Playwright and a local server: python3 -m http.server 8765 from the repo root, or --url=…)
//  On a desktop and a phone: the computer answers a move (in its worker); Hint lights a good move;
//  Take back undoes your move and its reply; as Black the board turns and the computer opens;
//  Resign records a loss; a checkmate records a win, pays tokens and unlocks the level's badge; and
//  two players on one screen still work as before (no computer, Draw, no Hint).
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
const browser = await chromium.launch({ args: ['--no-proxy-server'] });
for (const [name, vp] of [['desktop', { width: 1100, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp, hasTouch: name === 'phone', isMobile: name === 'phone' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url}/classics/chess/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.chess, null, { timeout: 15000 });
  await page.evaluate(() => { localStorage.clear(); window.chess.setPrefs({ mode: 'ai', level: 'medium', side: 'w' }); });
  await page.evaluate(() => { window.chess.choose(0x64); window.chess.choose(0x44); });   // e2-e4
  check(await page.evaluate(() => window.chess.thinking), `${name}: the computer did not start thinking`);
  await page.waitForFunction(() => window.chess.history.length === 2 && !window.chess.thinking, null, { timeout: 20000 });
  if (name === 'phone') check(!(await page.evaluate(() => document.querySelector('[data-vs-panel]').open)), 'phone: the picker did not fold away');
  await page.evaluate(() => document.querySelector('[data-act="hint"]').click());
  await page.waitForFunction(() => window.chess.hint, null, { timeout: 20000 });
  check(await page.evaluate(() => document.querySelectorAll('.ch-sq.hint').length === 2), `${name}: the hint did not light two squares`);
  await page.evaluate(() => document.querySelector('[data-act="undo"]').click());
  check(await page.evaluate(() => window.chess.history.length === 0), `${name}: Take back did not undo the move and the reply`);
  await page.evaluate(() => window.chess.setPrefs({ level: 'easy', side: 'b' }));
  await page.waitForFunction(() => window.chess.history.length === 1 && !window.chess.thinking, null, { timeout: 20000 });
  check(await page.evaluate(() => document.querySelector('.ch-boardwrap').classList.contains('flipped')), `${name}: as Black the board did not turn`);
  await page.evaluate(() => { const b = document.querySelector('[data-act="resign"]'); b.click(); b.click(); });
  check(await page.evaluate(() => /resign/.test(window.chess.ended?.text || '') && JSON.parse(localStorage.getItem('arcade:classic-chess')).vs.easy.l === 1), `${name}: resigning did not record a loss`);
  // a win: White to mate in one (Qxf7#) against Easy
  await page.evaluate(() => { window.chess.setPrefs({ level: 'easy', side: 'w' }); window.chess.load('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'); window.chess.choose(0x37); window.chess.choose(0x15); });
  check(await page.evaluate(() => window.chess.ended?.winner === 1 && JSON.parse(localStorage.getItem('arcade:classic-chess')).vs.easy.w === 1), `${name}: a checkmate did not record a win`);
  check(await page.evaluate(() => !!document.querySelector('.classic-toast')), `${name}: no badge toast for beating Easy`);
  // two players: no computer, Draw back, no Hint
  await page.evaluate(() => { window.chess.setPrefs({ mode: 'two' }); window.chess.choose(0x64); window.chess.choose(0x44); });
  await page.waitForTimeout(800);
  check(await page.evaluate(() => window.chess.history.length === 1 && !window.chess.thinking && !document.querySelector('[data-act="draw"]').hidden && document.querySelector('[data-act="hint"]').hidden), `${name}: two-player mode is not as it was`);
  check(errors.length === 0, `${name}: page errors: ${errors.join('; ')}`);
  await page.close();
}
await browser.close();
if (fails.length) { console.log(`✗ chess vs computer: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log('✓ chess vs computer — replies, hint, take back, playing Black, resign, a win with its badge, and two players, on a desktop and a phone');
