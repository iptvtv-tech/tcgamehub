#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  THE TWO-PLAYER CLASSICS ONLINE, IN REAL BROWSERS — node tools/e2e-duels-online.mjs [--games=a,b] (run by
//  hand; needs Playwright and a local server: python3 -m http.server 8765 from the repo root, or --url=…).
//  PW_CHROME=/path/to/chrome uses that browser. Same fakes as the Chess and Checkers tests
//  (tools/lib/online-browser.mjs): nothing leaves the machine.
//  For every game on assets/js/duel.js: a desktop makes a link and goes first, a phone joins; the two play a
//  whole game through window.duel (a seeded choice of legal steps, a turn of several steps step by step),
//  with both boards and the room compared after every turn, until the rules end it; the result on both
//  screens and in the room; tokens and badges once; a rematch with the sides swapped; a resignation; and a
//  watcher who sees the same board.
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
import { fakeOnlineServer } from './lib/fake-online.mjs';
import { device as deviceIn, phoenix } from './lib/online-browser.mjs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).slice(k.length + 3);
const url = arg('url', 'http://127.0.0.1:8765');
const shots = arg('shots', '');
const ALL = ['four-in-a-row', 'flip-discs', 'dots-and-boxes', 'mancala', 'five-in-a-row', 'battle-fleet', 'nine-mens-morris', 'backgammon'];
const games = arg('games', '') ? arg('games', '').split(',') : ALL.filter((g) => require('fs').existsSync(`classics/${g}/game.js`));
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const browser = await chromium.launch({ args: ['--no-proxy-server'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) });
const device = (...a) => deviceIn(browser, ...a);
const shot = (p, n) => (shots ? p.screenshot({ path: `${shots}/${n}.png` }).catch(() => {}) : null);

const ready = (p) => p.waitForFunction(() => window.duel?.online, null, { timeout: 15000 });
async function makeLink(p, id, name) {
  await p.goto(`${url}/classics/${id}/`, { waitUntil: 'load' }); await ready(p);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' }); await ready(p);
  await p.waitForFunction(() => !document.querySelector('[data-online-chip]').hidden, null, { timeout: 5000 });
  await p.evaluate(() => { document.querySelector('[data-vs-panel]').open = true; });
  await p.click('[data-online-chip]');
  await p.click('[data-pref="side"][data-v="0"]');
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
  await p.waitForFunction(() => window.duel.online.room?.seat != null, null, { timeout: 5000 }).catch(() => check(false, `${name} could not join`));
}
const snap = (p) => p.evaluate(() => JSON.stringify(window.duel.shared));   // (hidden pieces stay on their own device)
const turnsOf = (p) => p.evaluate(() => window.duel.turns.length);
/** Play this page's whole turn: a seeded pick among the legal steps, step by step. Returns the steps played. */
async function playTurn(p, seed) {
  return p.evaluate(async (k) => {
    const d = window.duel, me = d.state.turn, out = [];
    let x = k;
    for (let i = 0; i < 40; i++) {
      if (d.over || d.state.turn !== me) break;
      const l = d.legal;
      if (!l.length && d.state.phase === 'setup') { document.querySelector('.bf-dock .primary')?.click(); out.push('(ready)'); await new Promise((r) => setTimeout(r, 100)); continue; }
      if (!l.length) { await new Promise((r) => setTimeout(r, 100)); continue; }
      x = (x * 1103515245 + 12345) % 2147483648;
      const s = l[x % l.length];
      out.push(d.enc(s));
      if (!d.tapStep(s)) { await new Promise((r) => setTimeout(r, 100)); }
      await new Promise((r) => setTimeout(r, 20));
    }
    return out;
  }, seed);
}

for (const id of games) {
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub), B = await device(S, hub, { phone: true });
  const link = await makeLink(A, id, 'Ann');
  check(new RegExp(`/classics/${id}/\\?room=[2-9A-HJ-NP-Z]{8}$`).test(link), `${id}: the link looks wrong: ${link}`);
  await join(B, link, 'Bo');
  await A.waitForFunction(() => window.duel.online.room?.view?.status === 'playing', null, { timeout: 6000 }).catch(() => check(false, `${id}: the maker never saw the game start`));
  const room = () => [...S.rooms.values()].find((g) => g.game === id && g.status !== 'waiting' && !g.next_code) || [...S.rooms.values()].pop();
  let turn = 0, stuck = 0;
  for (; turn < 400; turn++) {
    const g = room();
    if (g.status === 'over') break;
    const n = g.moves.length, P = n % 2 === 0 ? A : B, Q = P === A ? B : A;
    await P.waitForFunction((k) => window.duel.turns.length === k && !window.duel.thinking, n, { timeout: 6000 }).catch(() => {});
    await playTurn(P, turn * 7 + 3);
    const ok = await Q.waitForFunction((k) => window.duel.turns.length >= k || window.duel.over, n + 1, { timeout: 6000 }).then(() => true, () => false);
    if (!ok) { stuck++; if (stuck > 2) { check(false, `${id}: turn ${turn} never reached the other screen`); break; } continue; }
    const [a, b] = [await snap(A), await snap(B)];
    if (!check(a === b, `${id}: after turn ${turn} the two boards differ`)) break;
    check(room().moves.length === await turnsOf(A), `${id}: after turn ${turn} the room has ${room().moves.length} moves, the board ${await turnsOf(A)}`);
  }
  const g = room();
  await A.waitForTimeout(400);
  check(g.status === 'over', `${id}: the game never ended (${turn} turns, ${g.moves.length} moves in the room)`);
  const [oa, ob] = [await A.evaluate(() => window.duel.over), await B.evaluate(() => window.duel.over)];
  const want = g.result === '0' ? 'win0' : g.result === '1' ? 'win1' : 'draw';
  check(oa === want && ob === want, `${id}: the room says ${g.result} (${g.reason}), the screens ${oa} / ${ob}`);
  const shown = await B.evaluate(() => !document.querySelector('[data-result]').hidden && document.querySelector('[data-result] h2').textContent);
  check(!!shown, `${id}: the phone shows no result`);
  await shot(A, `${id}-online-end-desktop`); await shot(B, `${id}-online-end-phone`);
  // rewards: once per room (a reload pays nothing more)
  const tok = await A.evaluate(() => JSON.parse(localStorage.getItem('arcade:tokens') || '{}').earned || 0);
  await A.reload({ waitUntil: 'load' }); await ready(A); await A.waitForTimeout(600);
  const tok2 = await A.evaluate(() => JSON.parse(localStorage.getItem('arcade:tokens') || '{}').earned || 0);
  check(tok2 === tok, `${id}: a reload paid tokens again (${tok} → ${tok2})`);
  // a watcher
  const W = await device(S, hub);
  await W.goto(`${url}/classics/${id}/?room=${g.code}`, { waitUntil: 'load' }); await ready(W);
  await W.waitForFunction(() => window.duel.online.room?.view, null, { timeout: 5000 }).catch(() => {});
  check(await snap(W) === await snap(A), `${id}: the watcher sees another board`);
  check(await W.evaluate(() => window.duel.online.room?.seat === null), `${id}: the watcher got a seat`);
  // rematch: sides swap
  await A.click('[data-rematch]').catch(() => check(false, `${id}: no rematch button`));
  await A.waitForFunction(() => window.duel.online.room?.seat === 1, null, { timeout: 5000 }).catch(() => check(false, `${id}: the rematch did not swap sides`));
  await B.waitForSelector('[data-follow]', { timeout: 6000 }).then(() => B.click('[data-follow]')).catch(() => check(false, `${id}: the phone was not offered the rematch`));
  await B.waitForFunction(() => window.duel.online.room?.seat === 0 && window.duel.turns.length === 0, null, { timeout: 5000 }).catch(() => check(false, `${id}: the phone did not follow into the rematch`));
  // resign in the rematch
  await B.evaluate(() => { document.querySelector('[data-act="resign"]').click(); document.querySelector('[data-act="resign"]').click(); });
  await A.waitForFunction(() => window.duel.over === 'win1', null, { timeout: 5000 }).catch(() => check(false, `${id}: a resignation did not reach the other screen`));
  const errs = [...A.errors, ...B.errors, ...W.errors];
  check(!errs.length, `${id}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  console.log(`  ${id}: ${g.moves.length} turns online, ${g.result === 'draw' ? 'a draw' : `seat ${g.result} won`} (${g.reason})`);
  await Promise.all([A, B, W].map((p) => p.context().close()));
}
await browser.close();
if (fails.length) { console.error(`✗ duels online: ${fails.length} problem(s)\n  ${fails.slice(0, 30).join('\n  ')}`); process.exit(1); }
console.log(`✓ duels online: ${games.join(', ')}`);
