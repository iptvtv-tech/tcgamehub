#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECKERS VS THE COMPUTER, IN A REAL BROWSER — node tools/e2e-checkers-vs.mjs (run by hand; needs
//  Playwright and a local server: python3 -m http.server 8765 from the repo root, or --url=…)
//  On a desktop and a phone: the computer answers a move (in its worker); Hint lights a move; Take
//  back undoes your move and its reply; going second the board turns and the computer opens; taking
//  the last piece records a win, pays tokens and unlocks the level's badge; two players still work.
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
  await page.goto(`${url}/classics/checkers/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.checkers, null, { timeout: 15000 });
  await page.evaluate(() => { localStorage.clear(); window.checkers.setPrefs({ mode: 'ai', level: 'medium', side: '0' }); });
  await page.evaluate(() => { const c = window.checkers, m = c.legal[0]; c.tap(m.from); c.tap(m.path[0]); });
  check(await page.evaluate(() => window.checkers.thinking), `${name}: the computer did not start thinking`);
  await page.waitForFunction(() => window.checkers.undoCount === 2 && !window.checkers.thinking, null, { timeout: 20000 });
  if (name === 'phone') check(!(await page.evaluate(() => document.querySelector('[data-vs-panel]').open)), 'phone: the picker did not fold away');
  await page.evaluate(() => document.querySelector('[data-act="hint"]').click());
  await page.waitForFunction(() => window.checkers.hint, null, { timeout: 20000 });
  check(await page.evaluate(() => document.querySelectorAll('.dr-sq.hint').length >= 2), `${name}: the hint did not light the move`);
  await page.evaluate(() => document.querySelector('[data-act="undo"]').click());
  check(await page.evaluate(() => window.checkers.undoCount === 0), `${name}: Take back did not undo the move and the reply`);
  await page.evaluate(() => window.checkers.setPrefs({ level: 'easy', side: '1' }));
  await page.waitForFunction(() => window.checkers.undoCount === 1 && !window.checkers.thinking, null, { timeout: 20000 });
  check(await page.evaluate(() => document.querySelector('[data-board]').classList.contains('flipped')), `${name}: going second the board did not turn`);
  // a win: take the computer's last piece (Easy, you go first)
  await page.evaluate(() => { const c = window.checkers; c.setPrefs({ level: 'easy', side: '0' }); c.load([[42, 1], [35, -1]], 0); c.tap(42); c.tap(28); });
  check(await page.evaluate(() => window.checkers.over === 'win0' && JSON.parse(localStorage.getItem('arcade:classic-checkers')).vs.easy.w === 1), `${name}: taking the last piece did not record a win`);
  check(await page.evaluate(() => !!document.querySelector('.classic-toast')), `${name}: no badge toast for beating Easy`);
  // two players: no computer, no Hint
  await page.evaluate(() => { const c = window.checkers; c.setPrefs({ mode: 'two' }); const m = c.legal[0]; c.tap(m.from); c.tap(m.path[0]); });
  await page.waitForTimeout(800);
  check(await page.evaluate(() => window.checkers.undoCount === 1 && !window.checkers.thinking && document.querySelector('[data-act="hint"]').hidden), `${name}: two-player mode is not as it was`);
  check(errors.length === 0, `${name}: page errors: ${errors.join('; ')}`);
  await page.close();
}
await browser.close();
if (fails.length) { console.log(`✗ checkers vs computer: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log('✓ checkers vs computer — replies, hint, take back, going second, a win with its badge, and two players, on a desktop and a phone');
