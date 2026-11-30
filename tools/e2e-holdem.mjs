#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  TEXAS HOLD'EM IN A REAL BROWSER — node tools/e2e-holdem.mjs (run by hand; needs Playwright and a
//  local server: python3 -m http.server 8765 from the repo root, or --url=…)
//  On a desktop and a phone: a tournament starts and your turn comes; Fold only shows when there is
//  something to call; the hint names your hand and a chance; ½ pot and Pot set the raise and the seat
//  says what you did; on a phone Raise first opens the sizes and every control fits on the screen; a
//  reload carries on at the same hand with the same chips; and whole tournaments played through the
//  buttons (your seat steered by a computer player's choices) end with the record kept, the saved game
//  cleared, and — once you win on Easy — its badge. No page errors anywhere.
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const browser = await chromium.launch({ args: ['--no-proxy-server'] });

/** Your seat plays the way a careful Medium computer player would, through the page's own buttons. */
async function playMyTurn(page) {
  return page.evaluate(async () => {
    const { decide } = await import('/classics/texas-holdem/bots.js');
    const g = window.holdem.game, q = (s) => document.querySelector(s);
    const a = decide(g.t, { style: 'careful', level: 'medium' });
    if (a.type === 'fold') { if (q('[data-act="fold"]').hidden) return 'fold-hidden'; q('[data-act="fold"]').click(); return 'fold'; }
    if (a.type === 'raise' && !q('[data-act="raise"]').hidden) {
      const ctl = q('[data-controls]');
      if (matchMedia('(max-width: 600px)').matches && !ctl.dataset.open) q('[data-act="raise"]').click();
      const s = q('[data-slider]');
      s.value = a.to; s.dispatchEvent(new Event('input'));
      q('[data-act="raise"]').click();
      return 'raise';
    }
    q('[data-act="call"]').click();
    return 'call';
  });
}
/** Play on until the tournament ends (or `until` says stop). */
async function playOut(page, until = async () => false, cap = 4000) {
  for (let k = 0; k < cap; k++) {
    const st = await page.evaluate(() => ({ turn: window.holdem.yourTurn, over: window.holdem.game.over }));
    if (st.over || await until()) return true;
    if (st.turn) { const r = await playMyTurn(page); if (r === 'fold-hidden') { fails.push('a fold was asked for when a check was free'); return false; } }
    else await page.waitForTimeout(15);
  }
  return false;
}

for (const [name, vp] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 664 }]]) {
  const phone = name === 'phone';
  const ctx = await browser.newContext({ viewport: vp, hasTouch: phone, isMobile: phone });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${url}/classics/texas-holdem/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.holdem?.game, null, { timeout: 15000 });
  await page.evaluate(() => { localStorage.clear(); window.holdem.setPrefs({ level: 'easy', speed: 'instant', hint: false }); window.holdem.newTournament(); });
  await page.waitForFunction(() => window.holdem.yourTurn, null, { timeout: 20000 });

  // the controls on your turn
  const c = await page.evaluate(() => {
    const L = window.holdem.game.t, me = L.seats[0], q = (s) => document.querySelector(s);
    const owe = L.currentBet - me.bet;
    return { owe, fold: !q('[data-act="fold"]').hidden, call: q('[data-act="call"]').textContent, controls: !q('[data-controls]').hidden };
  });
  check(c.controls, `${name}: no controls on your turn`);
  check(c.owe > 0 ? c.fold && /^Call/.test(c.call) : !c.fold && c.call === 'Check', `${name}: Fold/Check/Call wrong (owe ${c.owe}, fold shown ${c.fold}, "${c.call}")`);

  // the hint
  await page.click('[data-act="hint"]');
  check(await page.evaluate(() => /about .*\d+%.* to win against \d+ player/.test(document.querySelector('[data-hint]').textContent) && !document.querySelector('[data-hint]').hidden), `${name}: the hint did not show a hand and a chance`);

  // sizing a raise: Pot, then the seat says what you did
  if (await page.evaluate(() => !document.querySelector('[data-act="raise"]').hidden)) {
    if (phone) {
      check(await page.evaluate(() => getComputedStyle(document.querySelector('[data-sizer]')).display === 'none'), 'phone: the sizes show before Raise is tapped');
      await page.tap('[data-act="raise"]');
      check(await page.evaluate(() => getComputedStyle(document.querySelector('[data-sizer]')).display !== 'none'), 'phone: Raise did not open the sizes');
      const boxes = await page.evaluate(() => [...document.querySelectorAll('[data-controls] .btn, [data-slider]')].map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
      check(boxes.every(([l, r]) => l >= 0 && r <= 390), `phone: a control runs off the screen: ${JSON.stringify(boxes)}`);
    }
    const before = await page.evaluate(() => document.querySelector('[data-act="raise"]').textContent);
    await page.click('[data-size="pot"]');
    const label = await page.evaluate(() => document.querySelector('[data-act="raise"]').textContent);
    check(label !== before || /All in/.test(label), `${name}: Pot did not change the raise ("${before}" → "${label}")`);
    const want = +label.replace(/[^\d]/g, '');
    await page.click('[data-act="raise"]');
    const said = await page.evaluate(() => document.querySelector('.he-seat.me .he-say').textContent);
    check(+said.replace(/[^\d]/g, '') === want && /(Raise to|Bet|All in)/.test(said), `${name}: after raising to ${want} the seat says "${said}"`);
  }

  // a reload carries on
  await playOut(page, async () => page.evaluate(() => window.holdem.game.t.handNo >= 4 && window.holdem.yourTurn));
  const was = await page.evaluate(() => { const t = window.holdem.game.t; return { hand: t.handNo, chips: t.seats.map((s) => s.stack).join(), over: window.holdem.game.over }; });
  if (!was.over) {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.holdem?.game, null, { timeout: 15000 });
    const now = await page.evaluate(() => { const t = window.holdem.game.t; return { hand: t.handNo, chips: t.seats.map((s) => s.stack).join() }; });
    check(now.hand === was.hand && now.chips === was.chips, `${name}: the reload did not carry on (hand ${was.hand} → ${now.hand}, chips ${was.chips} → ${now.chips})`);
    check(await page.evaluate(() => document.querySelector('[data-status]').textContent.includes('Welcome back')), `${name}: no "welcome back" after the reload`);
  }

  // whole tournaments on Easy until you win one (a careful player wins about a quarter)
  let won = false, played = 0;
  for (let n = 0; n < 14 && !won; n++) {
    if (n > 0) await page.evaluate(() => window.holdem.newTournament());
    if (!check(await playOut(page), `${name}: tournament ${n + 1} did not end`)) break;
    played++;
    const end = await page.evaluate(() => ({ place: window.holdem.game.t.seats[0].place, panel: document.querySelector('[data-result]').innerText, saved: localStorage.getItem('arcade:holdem-game'), rec: JSON.parse(localStorage.getItem('arcade:classic-texas-holdem')) }));
    check(end.saved === null, `${name}: the finished tournament is still saved`);
    check(end.rec?.vs?.easy?.played === played, `${name}: the record says ${end.rec?.vs?.easy?.played} played, should be ${played}`);
    check(end.place === 1 ? /You won the tournament/.test(end.panel) : new RegExp(`You finished ${end.place}`).test(end.panel), `${name}: the result panel does not match place ${end.place}`);
    if (end.place === 1) {
      won = true;
      const ach = await page.evaluate(() => JSON.stringify(localStorage));
      check(/texas-holdem:beat-easy/.test(ach), `${name}: winning on Easy did not unlock Ice Breaker`);
    }
  }
  check(won, `${name}: no win in ${played} Easy tournaments (a careful player wins about a quarter)`);
  check(errors.length === 0, `${name}: page errors: ${errors.slice(0, 5).join('; ')}`);
  console.log(`  ${name}: ${played} tournament(s) played to the end${won ? ', won one' : ''}`);
  await ctx.close();
}
await browser.close();
if (fails.length) { console.log(`✗ texas hold'em in the browser: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log("✓ texas hold'em in the browser — your turn, fold only when facing a bet, the hint, raise sizes, the phone's sizes and fit, a reload carrying on, whole tournaments to the end with the record and the Easy badge, on a desktop and a phone");
