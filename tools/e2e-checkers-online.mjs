#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ONLINE CHECKERS IN REAL BROWSERS — node tools/e2e-checkers-online.mjs (run by hand; needs Playwright and
//  a local server: python3 -m http.server 8765 from the repo root, or --url=…). PW_CHROME=/path/to/chrome
//  uses that browser instead of Playwright's own. Same fakes as the Chess test (tools/lib/online-browser.mjs).
//  A desktop makes a link and goes first; a phone joins (board turned); the two play a whole game through the
//  board (every jump tapped square by square) until the rules end it, checked on both screens and on the
//  server after every move; a rematch swaps sides; a draw offer is accepted; a resignation; a watcher; polling
//  without WebSockets.
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
import { fakeOnlineServer } from './lib/fake-online.mjs';
import { device as deviceIn, phoenix } from './lib/online-browser.mjs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const shot = (p, n) => (shots ? p.screenshot({ path: `${shots}/${n}.png` }).catch(() => {}) : null);
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
const browser = await chromium.launch({ args: ['--no-proxy-server'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) });
const device = (...a) => deviceIn(browser, ...a);

const ready = (p) => p.waitForFunction(() => window.checkers?.online, null, { timeout: 15000 });
const plies = (p, n, ms = 3000) => p.waitForFunction((k) => window.checkers.state.plies === k, n, { timeout: ms }).then(() => true, () => false);
/** Play the first legal move through the board: tap the piece, then each square of the move. */
const playFirst = (p) => p.evaluate(() => { const m = window.checkers.legal[0]; window.checkers.tap(m.from); for (const q of m.path) window.checkers.tap(q); return m.captures.length; });
const board = (p) => p.evaluate(() => [...window.checkers.state.board].join(','));

async function makeLink(p, name, side = '0') {
  await p.goto(`${url}/classics/checkers/`, { waitUntil: 'load' }); await ready(p);
  await p.evaluate(() => localStorage.clear());
  await p.waitForFunction(() => !document.querySelector('[data-online-chip]').hidden, null, { timeout: 5000 });
  await p.evaluate(() => { document.querySelector('[data-vs-panel]').open = true; });
  await p.click('[data-online-chip]');
  await p.click(`[data-pref="side"][data-v="${side}"]`);
  await p.fill('[data-ol-create] input[name=n]', name);
  await p.click('[data-ol-create] button');
  await p.waitForSelector('[data-ol-link]', { timeout: 5000 });
  return p.inputValue('[data-ol-link]');
}
async function join(p, link, name) {
  await p.goto(link, { waitUntil: 'load' }); await ready(p);
  await p.waitForSelector('[data-ol-join]', { timeout: 5000 });
  await p.fill('[data-ol-join] input[name=n]', name);
  await p.click('[data-ol-join] button');
  await p.waitForFunction(() => window.checkers.online.room?.seat != null, null, { timeout: 5000 }).catch(() => check(false, `${name} could not join`));
}

// ── 1. a whole game, desktop + phone, live ──
{
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub), B = await device(S, hub, { phone: true });
  const link = await makeLink(A, 'Kit');
  check(/\/classics\/checkers\/\?room=[2-9A-HJ-NP-Z]{8}$/.test(link), `the link looks wrong: ${link}`);
  await join(B, link, 'Lou');
  check(await B.evaluate(() => document.querySelector('[data-board]').classList.contains('flipped')), 'the phone (going second) board is not turned');
  await A.waitForFunction(() => /Your move/.test(document.querySelector('[data-status]').textContent), null, { timeout: 5000 }).catch(() => check(false, 'the maker never got "Your move"'));
  await B.evaluate(() => { const m = window.checkers.legal[0]; window.checkers.tap(m.from); });
  check(await B.evaluate(() => window.checkers.state.plies === 0), 'the second player could move first');
  const code = new URL(link).searchParams.get('room');
  let n = 0, jumps = 0, multi = 0, desync = 0;
  for (; n < 300; n++) {
    const mover = n % 2 ? B : A, other = n % 2 ? A : B;
    if (await mover.evaluate(() => window.checkers.over)) break;
    const caps = await playFirst(mover);
    jumps += caps ? 1 : 0; multi += caps > 1 ? 1 : 0;
    if (!(await plies(other, n + 1, 3000))) { check(false, `move ${n + 1} did not reach the other screen`); break; }
    if ((await board(A)) !== (await board(B)) || S.rooms.get(code).moves.length !== n + 1) desync++;
    if (n === 6) { await B.evaluate(() => document.querySelector('[data-status]').scrollIntoView({ block: 'start' })); await shot(B, 'checkers-online-phone'); }
  }
  check(desync === 0, `the two boards or the server disagreed after ${desync} move(s)`);
  check(jumps > 0, 'no jump was played in the whole game');
  await A.waitForFunction(() => window.checkers.over, null, { timeout: 3000 }).catch(() => {});
  await B.waitForFunction(() => window.checkers.over, null, { timeout: 3000 }).catch(() => {});
  const [oa, ob] = [await A.evaluate(() => window.checkers.over), await B.evaluate(() => window.checkers.over)];
  const g = S.rooms.get(code);
  check(oa && oa === ob, `the game did not end the same on both (${oa} / ${ob}) after ${n} moves`);
  check(g.status === 'over' && (g.result === (oa === 'draw' ? 'draw' : oa === 'win0' ? '0' : '1')), `the server's result (${g.status} ${g.result} ${g.reason}) does not match ${oa}`);
  const ta = await A.evaluate(() => document.querySelector('[data-result] h2')?.textContent || ''), tb = await B.evaluate(() => document.querySelector('[data-result] h2')?.textContent || '');
  check(oa === 'draw' ? /draw/.test(ta) && /draw/.test(tb) : (/you win/.test(ta) !== /you win/.test(tb)), `end texts: "${ta}" / "${tb}"`);
  // rewards: both finished a long game (a badge and tokens each), the winner also the win badge, once only
  const rewards = (p) => p.evaluate(() => { const d = JSON.parse(localStorage.getItem('arcade:v1') || '{}'); return { ach: Object.keys(d.ach || {}).filter((k) => k.startsWith('checkers:online')).sort().join(','), earned: d.tokens?.earned || 0 }; });
  const [ra, rb] = [await rewards(A), await rewards(B)];
  const winA = oa === 'win0', draw = oa === 'draw';
  check(ra.ach === (winA ? 'checkers:online-first,checkers:online-win' : 'checkers:online-first'), `desktop badges: ${ra.ach}`);
  check(rb.ach === (!winA && !draw ? 'checkers:online-first,checkers:online-win' : 'checkers:online-first'), `phone badges: ${rb.ach}`);
  check(ra.earned === 5 + (winA ? 5 : 0) + 10 * ra.ach.split(',').length && rb.earned === 5 + (!winA && !draw ? 5 : 0) + 10 * rb.ach.split(',').length, `tokens: desktop ${ra.earned}, phone ${rb.earned}`);
  check(/\+\d+ 🪙/.test(await A.evaluate(() => document.querySelector('[data-result]').textContent)), 'the end card does not show the tokens');
  await B.reload({ waitUntil: 'load' }); await ready(B); await B.waitForFunction(() => window.checkers.over, null, { timeout: 5000 }).catch(() => {});
  check((await rewards(B)).earned === rb.earned, 'a reload after the end paid the tokens again');
  console.log(`  a whole game: ${n} moves, ${jumps} jumps (${multi} double or more), ended ${oa}: "${ta.trim()}" / "${tb.trim()}"`);
  await A.evaluate(() => document.querySelector('[data-result]').scrollIntoView({ block: 'center' })); await shot(A, 'checkers-online-end-desktop');
  // rematch from the desktop; the phone follows and now goes first
  await A.click('[data-rematch]');
  await B.waitForSelector('[data-follow]', { timeout: 4000 }).catch(() => check(false, 'the phone never heard of the rematch'));
  await B.click('[data-follow]').catch(() => {});
  await B.waitForFunction(() => window.checkers.online.room?.seat === 0 && window.checkers.state.plies === 0, null, { timeout: 4000 }).catch(() => check(false, 'the phone did not go first in the rematch'));
  check(await A.evaluate(() => document.querySelector('[data-board]').classList.contains('flipped')), 'the desktop board is not turned in the rematch');
  await playFirst(B);
  check(await plies(A, 1), 'the rematch move did not arrive');
  // a draw offer, accepted
  await B.evaluate(() => { const b = document.querySelector('[data-act="draw"]'); b.click(); b.click(); });
  await A.waitForSelector('[data-ol-draw="accept"]', { timeout: 3000 }).catch(() => check(false, 'the desktop never saw the draw offer'));
  await A.click('[data-ol-draw="accept"]').catch(() => {});
  await B.waitForFunction(() => /draw by agreement/.test(document.querySelector('[data-result] h2')?.textContent || ''), null, { timeout: 3000 }).catch(() => check(false, 'the accepted draw did not end the game on the phone'));
  // another rematch, then a resignation, and a watcher sees it
  await B.click('[data-rematch]').catch(() => {});
  await A.waitForSelector('[data-follow]', { timeout: 4000 }).catch(() => {});
  await A.click('[data-follow]').catch(() => {});
  await A.waitForFunction(() => window.checkers.online.room?.view.status === 'playing' && window.checkers.state.plies === 0, null, { timeout: 4000 }).catch(() => check(false, 'the second rematch did not start'));
  const C = await device(S, hub);
  await C.goto(A.url(), { waitUntil: 'load' }); await ready(C);
  await C.waitForFunction(() => /Watching/.test(document.querySelector('[data-online-bar]').textContent), null, { timeout: 5000 }).catch(() => check(false, 'the third browser is not watching'));
  check(await C.evaluate(() => document.querySelector('[data-act="resign"]').hidden && document.querySelector('[data-act="undo"]').hidden), 'a watcher sees Resign or Undo');
  await B.evaluate(() => { const b = document.querySelector('[data-act="resign"]'); b.click(); b.click(); });
  await A.waitForFunction(() => /resigned: you win/.test(document.querySelector('[data-result] h2')?.textContent || ''), null, { timeout: 3000 }).catch(() => check(false, 'the resignation did not reach the desktop'));
  await C.waitForFunction(() => window.checkers.over, null, { timeout: 20000 }).catch(() => check(false, 'the watcher never saw the end'));
  for (const [nm, p] of [['desktop', A], ['phone', B], ['watcher', C]]) check(p.errors.length === 0, `${nm}: page errors: ${p.errors.join('; ')}`);
}

// ── 2. WebSockets blocked: polling ──
{
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub, { ws: false }), B = await device(S, hub, { ws: false, phone: true });
  const link = await makeLink(A, 'Pat', '1');
  await join(B, link, 'Sam');
  check(await B.evaluate(() => window.checkers.online.room?.seat === 0), 'the joiner does not go first when the maker chose second');
  await playFirst(B);
  check(await plies(A, 1, 6000), 'with WebSockets blocked the move did not arrive within 6 s');
  for (const p of [A, B]) check(p.errors.length === 0, `polling: page errors: ${p.errors.join('; ')}`);
}

await browser.close();
if (fails.length) { console.log(`✗ online checkers: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log('✓ online checkers: link, join, a whole game in step on both screens and the server, rematch, draw, resign, watcher, polling');
