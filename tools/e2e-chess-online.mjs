#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ONLINE CHESS IN REAL BROWSERS — node tools/e2e-chess-online.mjs (run by hand; needs Playwright and a
//  local server: python3 -m http.server 8765 from the repo root, or --url=…). PW_CHROME=/path/to/chrome
//  uses that browser instead of Playwright's own.
//  Supabase is played by tools/lib/fake-online.mjs (online.sql's rules) through Playwright's network
//  routes, and Realtime by a small Phoenix server on the WebSocket route, so nothing leaves the machine.
//  A desktop makes a link; a phone opens it and joins; moves arrive live; the phone's board is turned;
//  a reaction pops up; a reload carries on; a draw offer is declined; Scholar's mate ends it on both;
//  a rematch swaps sides; a resignation; a third browser only watches; with WebSockets blocked the moves
//  still arrive (polling); and without online.sql the Online chip stays hidden.
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
import { fakeOnlineServer } from './lib/fake-online.mjs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);   // a folder for screenshots
const shot = (p, n) => (shots ? p.screenshot({ path: `${shots}/${n}.png` }).catch(() => {}) : null);
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
const browser = await chromium.launch({ args: ['--no-proxy-server'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) });

/** A browser (context) wired to the fake Supabase; `ws: false` refuses WebSockets. */
async function device(S, hub, { phone = false, ws = true, sqlRun = true } = {}) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 900 } });
  await ctx.route(/\/rest\/v1\/rpc\//, async (route) => {
    const fn = new URL(route.request().url()).pathname.split('/').pop();
    if (!fn.startsWith('online_') || !sqlRun) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ message: `Could not find the function public.${fn}` }) });
    try { route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(await S.rpc(fn, route.request().postDataJSON() || {})) }); }
    catch (e) { route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: e.message }) }); }
  });
  await ctx.route(/goatcounter|gc\.zgo\.at/, (r) => r.abort());
  await ctx.routeWebSocket(/\/realtime\/v1\/websocket/, (sock) => { if (!ws) { sock.close(); return; } hub.add(sock); });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  return page;
}
/** A tiny Realtime (Phoenix v1) server: joins, presence, broadcast to the others on the topic, heartbeats. */
function phoenix() {
  const socks = new Set();
  const send = (s, m) => { try { s.send(JSON.stringify(m)); } catch { /* closed */ } };
  const others = (s) => [...socks].filter((o) => o !== s && o.topic === s.topic && o.key);
  return {
    add(sock) {
      const s = { sock, send: (m) => sock.send(m) };
      socks.add(s);
      sock.onMessage((raw) => {
        const m = JSON.parse(raw);
        if (m.topic === 'phoenix') { send(s, { topic: 'phoenix', event: 'phx_reply', ref: m.ref, payload: { status: 'ok', response: {} } }); return; }
        if (m.event === 'phx_join') {
          s.topic = m.topic; s.key = m.payload.config.presence.key;
          send(s, { topic: m.topic, event: 'phx_reply', ref: m.ref, join_ref: m.ref, payload: { status: 'ok', response: {} } });
          send(s, { topic: m.topic, event: 'presence_state', payload: Object.fromEntries([s, ...others(s)].map((o) => [o.key, { metas: [{}] }])) });
          for (const o of others(s)) send(o, { topic: m.topic, event: 'presence_diff', payload: { joins: { [s.key]: { metas: [{}] } }, leaves: {} } });
        } else if (m.event === 'broadcast') {
          for (const o of others(s)) send(o, { topic: m.topic, event: 'broadcast', payload: m.payload });
        }
      });
      sock.onClose(() => {
        socks.delete(s);
        for (const o of others(s)) send(o, { topic: s.topic, event: 'presence_diff', payload: { joins: {}, leaves: { [s.key]: { metas: [{}] } } } });
      });
    },
  };
}
const ready = (p) => p.waitForFunction(() => window.chess?.online, null, { timeout: 15000 });
const moveOn = (p, from, to) => p.evaluate(([f, t]) => { window.chess.choose(f); window.chess.choose(t); }, [from, to]);
const plies = (p, n, ms = 3000) => p.waitForFunction((k) => window.chess.history.length === k, n, { timeout: ms }).then(() => true, () => false);
const text = (p, sel) => p.evaluate((s) => document.querySelector(s)?.textContent || '', sel);
const sq = { e2: 0x64, e4: 0x44, e7: 0x14, e5: 0x34, f1: 0x75, c4: 0x42, b8: 0x01, c6: 0x22, d1: 0x73, h5: 0x37, g8: 0x06, f6: 0x25, f7: 0x15, d2: 0x63, d4: 0x43 };

async function makeLink(p, name, side = 'w') {
  await p.goto(`${url}/classics/chess/`, { waitUntil: 'load' }); await ready(p);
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
  await p.waitForFunction(() => window.chess.online.room?.seat != null, null, { timeout: 5000 }).catch(() => check(false, `${name} could not join`));
}

// ── 1. desktop + phone, live ──
{
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub), B = await device(S, hub, { phone: true });
  const link = await makeLink(A, 'Alice');
  await A.evaluate(() => scrollTo(0, 0)); await shot(A, 'chess-online-link');
  check(/\/classics\/chess\/\?room=[2-9A-HJ-NP-Z]{8}$/.test(link), `the link looks wrong: ${link}`);
  check(new URL(A.url()).searchParams.get('room') === new URL(link).searchParams.get('room'), 'the maker\'s address does not keep the room');
  await B.goto(link, { waitUntil: 'load' }); await ready(B); await B.waitForSelector('[data-ol-join]', { timeout: 5000 }).catch(() => {});
  await B.evaluate(() => document.querySelector('[data-ol-join]')?.scrollIntoView({ block: 'center' })); await shot(B, 'chess-online-invite-phone');
  await join(B, link, 'Bob');
  await A.waitForFunction(() => /Your move/.test(document.querySelector('[data-status]').textContent), null, { timeout: 5000 }).catch(() => check(false, 'the maker never got "Your move" after the join'));
  check(/vs Alice/.test(await text(B, '[data-online-bar]')), 'the phone does not show who it plays');
  await A.waitForSelector('.ol-dot.on', { timeout: 5000 }).catch(() => check(false, 'the maker does not see the friend online'));
  check(await B.evaluate(() => document.querySelector('.ch-boardwrap').classList.contains('flipped')), 'the phone (Black) board is not turned');
  await moveOn(B, sq.e7, sq.e5);
  check(await B.evaluate(() => window.chess.history.length === 0), 'Black could move first');
  await moveOn(A, sq.e2, sq.e4);
  check(await plies(B, 1, 1500), 'the move did not reach the phone live (1.5 s)');
  await moveOn(B, sq.e7, sq.e5);
  check(await plies(A, 2, 1500), 'the reply did not reach the desktop live');
  // a reaction
  await A.click('[data-ol-react="👍"]');
  await B.evaluate(() => document.querySelector('[data-status]').scrollIntoView({ block: 'start' })); await B.waitForTimeout(300); await shot(B, 'chess-online-phone-reaction');
  await B.waitForFunction(() => /Alice: 👍/.test(document.querySelector('[data-ol-bubble]')?.textContent || ''), null, { timeout: 3000 }).catch(() => check(false, 'the reaction did not pop up on the phone'));
  // a reload carries on
  await B.reload({ waitUntil: 'load' }); await ready(B);
  check(await plies(B, 2, 5000), 'after a reload the phone lost the game');
  check(await B.evaluate(() => window.chess.online.room?.seat === 1), 'after a reload the phone is not Black any more');
  // a draw offer, declined
  await A.evaluate(() => { const b = document.querySelector('[data-act="draw"]'); b.click(); b.click(); });
  await B.waitForSelector('[data-ol-draw="decline"]', { timeout: 3000 }).catch(() => check(false, 'the phone never saw the draw offer'));
  await B.evaluate(() => document.querySelector('[data-status]').scrollIntoView({ block: 'start' })); await shot(B, 'chess-online-phone-draw-offer');
  await B.click('[data-ol-draw="decline"]').catch(() => {});
  await A.waitForFunction(() => !/offered a draw/.test(document.querySelector('[data-online-bar]').textContent), null, { timeout: 3000 }).catch(() => check(false, 'the declined offer did not clear on the desktop'));
  // Scholar's mate
  await moveOn(A, sq.f1, sq.c4); await plies(B, 3);
  await moveOn(B, sq.b8, sq.c6); await plies(A, 4);
  await moveOn(A, sq.d1, sq.h5); await plies(B, 5);
  await moveOn(B, sq.g8, sq.f6); await plies(A, 6);
  await moveOn(A, sq.h5, sq.f7);
  await B.waitForFunction(() => window.chess.ended, null, { timeout: 3000 }).catch(() => {});
  check(/you win/i.test(await A.evaluate(() => window.chess.ended?.text || '')), `desktop end text: ${await A.evaluate(() => window.chess.ended?.text)}`);
  check(/Alice wins/.test(await B.evaluate(() => window.chess.ended?.text || '')), `phone end text: ${await B.evaluate(() => window.chess.ended?.text)}`);
  await A.evaluate(() => document.querySelector('[data-status]').scrollIntoView({ block: 'start' })); await shot(A, 'chess-online-mate-desktop');
  const room = new URL(link).searchParams.get('room');
  check(S.rooms.get(room).status === 'over' && S.rooms.get(room).result === '0' && S.rooms.get(room).reason === 'mate', 'the server did not record the mate');
  // rematch from the phone; the desktop follows
  await B.waitForSelector('[data-rematch]:not([disabled])', { timeout: 3000 }).catch(() => {});
  await B.click('[data-rematch]');
  await A.waitForSelector('[data-follow]', { timeout: 4000 }).catch(() => check(false, 'the desktop never heard of the rematch'));
  await A.click('[data-follow]').catch(() => {});
  await A.waitForFunction(() => window.chess.online.room?.seat === 1, null, { timeout: 4000 }).catch(() => check(false, 'the desktop did not become Black in the rematch'));
  check(await A.evaluate(() => document.querySelector('.ch-boardwrap').classList.contains('flipped') && window.chess.history.length === 0), 'the rematch board is not fresh and turned');
  await moveOn(B, sq.d2, sq.d4);
  check(await plies(A, 1, 2000), 'the rematch move did not arrive');
  // a third browser watches
  const C = await device(S, hub);
  await C.goto(B.url(), { waitUntil: 'load' }); await ready(C);
  await C.waitForFunction(() => /Watching/.test(document.querySelector('[data-online-bar]').textContent), null, { timeout: 5000 }).catch(() => check(false, 'the third browser is not watching'));
  check(await C.evaluate(() => !document.querySelector('[data-ol-react]') && document.querySelector('[data-act="resign"]').hidden), 'a watcher can react or resign');
  await moveOn(C, sq.e7, sq.e5);
  check(await C.evaluate(() => window.chess.history.length === 1), 'a watcher could move');
  // resign
  await A.evaluate(() => { const b = document.querySelector('[data-act="resign"]'); b.click(); b.click(); });
  await B.waitForFunction(() => /resigned/.test(window.chess.ended?.text || ''), null, { timeout: 3000 }).catch(() => check(false, 'the resignation did not reach the phone'));
  check(/Alice resigned: you win/.test(await B.evaluate(() => window.chess.ended?.text || '')), `resign text: ${await B.evaluate(() => window.chess.ended?.text)}`);
  await C.waitForFunction(() => window.chess.ended, null, { timeout: 20000 }).catch(() => check(false, 'the watcher never saw the end'));
  for (const [n, p] of [['desktop', A], ['phone', B], ['watcher', C]]) check(p.errors.length === 0, `${n}: page errors: ${p.errors.join('; ')}`);
  await A.screenshot({ path: '/tmp/online-desktop.png' }).catch(() => {});
  await B.screenshot({ path: '/tmp/online-phone.png' }).catch(() => {});
}

// ── 2. WebSockets blocked: polling ──
{
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub, { ws: false }), B = await device(S, hub, { ws: false, phone: true });
  const link = await makeLink(A, 'Pat', 'b');
  await join(B, link, 'Sam');
  check(await B.evaluate(() => window.chess.online.room?.seat === 0), 'the joiner is not White when the maker chose Black');
  await moveOn(B, sq.e2, sq.e4);
  check(await plies(A, 1, 6000), 'with WebSockets blocked the move did not arrive within 6 s');
  for (const p of [A, B]) check(p.errors.length === 0, `polling: page errors: ${p.errors.join('; ')}`);
}

// ── 3. online.sql not run yet ──
{
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub, { sqlRun: false });
  await A.goto(`${url}/classics/chess/?room=K7Q2MX9P`, { waitUntil: 'load' }); await ready(A);
  await A.waitForTimeout(800);
  check(await A.evaluate(() => document.querySelector('[data-online-chip]').hidden), 'the Online chip shows before online.sql is run');
  check(/not switched on/.test(await text(A, '[data-status]')), 'a link before online.sql does not say so');
  check(A.errors.length === 0, `no-sql: page errors: ${A.errors.join('; ')}`);
}

await browser.close();
if (fails.length) { console.log(`✗ online chess: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log('✓ online chess: link, join, live moves, turned board, reaction, reload, draw offer, mate, rematch, resign, watcher, polling, and hidden until set up');
