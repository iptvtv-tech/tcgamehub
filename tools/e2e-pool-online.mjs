#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ONLINE POOL IN REAL BROWSERS — node tools/e2e-pool-online.mjs (run by hand; needs Playwright and a local
//  server: python3 -m http.server 8765 from the repo root, or --url=…). PW_CHROME=/path/to/chrome uses that
//  browser instead of Playwright's own. Same fakes as the Chess and Checkers tests (tools/lib/online-browser.mjs).
//  For 8-Ball and 9-Ball: a desktop makes a link and breaks; a phone joins; the two play a whole rack with the
//  computer's Medium shots sent through the page, one visit per online move. After every visit both tables must
//  hold exactly the same balls, and the game must end the same on both and on the server. Then a rematch (the
//  other player breaks), a watcher who sees the same table, and a game played by polling (no WebSockets).
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'module';
import { fakeOnlineServer } from './lib/fake-online.mjs';
import { device as deviceIn, phoenix } from './lib/online-browser.mjs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/x.js` : import.meta.url);
const { chromium } = require('playwright');
const shots = (process.argv.find((a) => a.startsWith('--shots=')) || '').slice(8);
const shot = (p, n) => (shots ? p.screenshot({ path: `${shots}/${n}.png` }).catch(() => {}) : null);
const url = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://127.0.0.1:8765').slice(6);
const only = (process.argv.find((a) => a.startsWith('--games=')) || '--games=8-ball,9-ball,snooker,six-red,billiards').slice(8).split(',');
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); if (!ok) console.log(`  ✗ ${msg}`); };
const browser = await chromium.launch({ args: ['--no-proxy-server'], ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}) });
const device = (...a) => deviceIn(browser, ...a);

const ready = (p) => p.waitForFunction(() => window.pool?.online, null, { timeout: 15000 });
const table = (p) => p.evaluate(() => { const g = window.pool.game; return g && JSON.stringify([g.turn, g.shots, g.over?.winner ?? null, g.balls.map((b) => [b.n, b.x, b.y])]); });
const idle = (p, ms = 20000) => p.waitForFunction(() => !window.pool.busy, null, { timeout: ms }).then(() => true, () => false);
const until = async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (f()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };
const myTurn = (p) => p.evaluate(() => { const r = window.pool.online.room, g = window.pool.game; return !!g && !g.over && r?.seat != null && g.turn === r.seat && !window.pool.busy; });

async function makeLink(p, id, name, side = 'w') {
  await p.goto(`${url}/classics/${id}/`, { waitUntil: 'load' }); await ready(p);
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' }); await ready(p);
  await p.waitForFunction(() => !document.querySelector('[data-online-chip]').hidden, null, { timeout: 5000 });
  await p.evaluate(() => { document.querySelector('[data-vs-panel]').open = true; });
  await p.click('[data-online-chip]');
  await p.click(`[data-pref="side"][data-v="${side}"]`);
  await p.fill('[data-ol-create] input[name=n]', name);
  await p.click('[data-ol-create] button');
  await p.waitForSelector('[data-ol-link]', { timeout: 5000 });
  await p.evaluate(() => window.pool.fast(true));
  return p.inputValue('[data-ol-link]');
}
async function join(p, link, name) {
  await p.goto(link, { waitUntil: 'load' }); await ready(p);
  await p.evaluate(() => window.pool.fast(true));
  await p.waitForSelector('[data-ol-join]', { timeout: 5000 });
  await p.fill('[data-ol-join] input[name=n]', name);
  await p.click('[data-ol-join] button');
  await p.waitForFunction(() => window.pool.online.room?.seat != null, null, { timeout: 5000 }).catch(() => check(false, `${name} could not join`));
}
/** Both tables racked and the room playing (by polling this can take a few seconds). */
const playing = (ps, ms = 15000) => Promise.all(ps.map((p) => p.waitForFunction(() => window.pool.online.room?.view?.status === 'playing' && window.pool.game && !window.pool.busy, null, { timeout: ms }).then(() => true, () => false)));

/** Play one whole rack between two pages; returns { visits, desync, end }. */
async function playRack(players, S, code, label, watcher) {
  let visits = 0, desync = 0, stuck = 0;
  for (let guard = 0; guard < 400; guard++) {
    for (const p of players) await idle(p);
    const over = await players[0].evaluate(() => !!window.pool.game?.over || window.pool.online.room?.view?.status === 'over');
    if (over) break;
    const mover = (await myTurn(players[0])) ? players[0] : (await myTurn(players[1])) ? players[1] : null;
    if (!mover) { if (++stuck > 40) { check(false, `${label}: nobody could shoot (visit ${visits})`); break; } await players[0].waitForTimeout(150); continue; }
    stuck = 0;
    const turnBefore = await mover.evaluate(() => window.pool.game.turn);
    const sent = S.rooms.get(code).moves.length;
    // the visit: shoot until the turn passes or the game ends
    for (let n = 0; n < 20; n++) {
      await mover.evaluate(() => window.pool.shoot(window.pool.plan('medium')));
      await idle(mover);
      const still = await mover.evaluate((t) => { const g = window.pool.game; return !g.over && g.turn === t; }, turnBefore);
      if (!still) break;
    }
    visits++;
    // the visit reaches the server as one move, and the other table plays it out
    const reached = await until(() => S.rooms.get(code).moves.length === sent + 1, 5000);
    if (!reached) { check(false, `${label}: visit ${visits} never reached the server (${S.rooms.get(code).moves.length} moves)`); break; }
    const other = mover === players[0] ? players[1] : players[0];
    const caught = await other.waitForFunction((k) => window.pool.applied === k && !window.pool.busy, sent + 1, { timeout: 30000 }).then(() => true, () => false);
    if (!caught) { check(false, `${label}: visit ${visits} was not played on the other table`); break; }
    const [ta, tb] = [await table(players[0]), await table(players[1])];
    if (ta !== tb) { desync++; if (desync === 1) console.log(`  first difference after visit ${visits}:\n   ${ta.slice(0, 200)}\n   ${tb.slice(0, 200)}`); }
    if (watcher && visits % 3 === 0) {
      await watcher.waitForFunction((k) => window.pool.applied === k && !window.pool.busy, sent + 1, { timeout: 30000 }).catch(() => {});
      if ((await table(watcher)) !== ta) { desync++; check(false, `${label}: the watcher's table differs after visit ${visits}`); }
    }
    if (visits === 2) await shot(players[1], `${label}-phone`);
  }
  for (const p of players) await p.waitForFunction(() => window.pool.online.room?.view?.status === 'over', null, { timeout: 8000 }).catch(() => {});
  return { visits, desync };
}

for (const id of only) {
  console.log(`· ${id}`);
  // ── 1. a whole rack, desktop + phone, live; a watcher ──
  const S = fakeOnlineServer(), hub = phoenix();
  const A = await device(S, hub), B = await device(S, hub, { phone: true });
  const link = await makeLink(A, id, 'Pia');
  check(new RegExp(`/classics/${id}/\\?room=[2-9A-HJ-NP-Z]{8}$`).test(link), `${id}: the link looks wrong: ${link}`);
  await join(B, link, 'Rex');
  const code = new URL(link).searchParams.get('room');
  check((await playing([A, B])).every(Boolean), `${id}: the game never started on both`);
  check(await A.evaluate(() => window.pool.online.room.seat === 0 && window.pool.game?.turn === 0), `${id}: the maker should break`);
  check(!(await myTurn(B)), `${id}: the joiner could shoot first`);
  const W = await device(S, hub);
  await W.goto(link, { waitUntil: 'load' }); await ready(W); await W.evaluate(() => window.pool.fast(true));
  const { visits, desync } = await playRack([A, B], S, code, id, W);
  const g = S.rooms.get(code);
  const [ea, eb] = [await A.evaluate(() => window.pool.game?.over?.winner ?? null), await B.evaluate(() => window.pool.game?.over?.winner ?? null)];
  console.log(`  ${visits} visits, ${g.moves.length} moves, ended ${g.status} ${g.result} ${g.reason}; winner ${ea}/${eb}`);
  check(desync === 0, `${id}: the two tables disagreed after ${desync} visit(s)`);
  check(g.status === 'over' && ea !== null && ea === eb && g.result === String(ea), `${id}: the end differs (server ${g.status} ${g.result}, tables ${ea}/${eb})`);
  const [ha, hb] = [await A.evaluate(() => document.querySelector('[data-result]:not([hidden]) h2')?.textContent || ''), await B.evaluate(() => document.querySelector('[data-result]:not([hidden]) h2')?.textContent || '')];
  check(ha && hb, `${id}: no end card (${ha} / ${hb})`);
  check(/won|win|lost|beat/i.test(ha + hb), `${id}: end words look odd: "${ha}" / "${hb}"`);
  await W.waitForFunction(() => window.pool.online.room?.view?.status === 'over' && !window.pool.busy, null, { timeout: 30000 }).catch(() => {});
  check((await table(W)) === (await table(A)), `${id}: the watcher's final table differs`);
  check(!(await W.evaluate(() => document.querySelector('[data-rematch]'))), `${id}: the watcher was offered a rematch`);
  await shot(A, `${id}-end-desktop`);

  // ── 2. rematch: the other player breaks ──
  await A.click('[data-rematch]');
  await B.waitForSelector('[data-follow]', { timeout: 8000 }).catch(() => check(false, `${id}: the friend never saw the rematch offer`));
  await B.click('[data-follow]').catch(() => {});
  await A.waitForFunction((c) => window.pool.online.room?.code !== c && window.pool.online.room?.view?.status === 'playing', code, { timeout: 8000 }).catch(() => check(false, `${id}: the rematch never started`));
  await B.waitForFunction((c) => window.pool.online.room?.code !== c && window.pool.online.room?.view?.status === 'playing', code, { timeout: 8000 }).catch(() => {});
  await idle(A); await idle(B);
  check(await B.evaluate(() => window.pool.online.room.seat === 0 && window.pool.game?.turn === 0 && window.pool.game?.shots === 0), `${id}: in the rematch the friend should break on a fresh rack`);
  const code2 = await A.evaluate(() => window.pool.online.room.code);
  // a few visits of the rematch, then resign
  for (let i = 0; i < 3; i++) {
    const mover = (await myTurn(B)) ? B : (await myTurn(A)) ? A : null;
    if (!mover) break;
    const sent = S.rooms.get(code2).moves.length;
    const t = await mover.evaluate(() => window.pool.game.turn);
    for (let n = 0; n < 20; n++) { await mover.evaluate(() => window.pool.shoot(window.pool.plan('medium'))); await idle(mover); if (await mover.evaluate((tt) => window.pool.game.over || window.pool.game.turn !== tt, t)) break; }
    const other = mover === A ? B : A;
    await other.waitForFunction((k) => window.pool.applied === k && !window.pool.busy, sent + 1, { timeout: 30000 }).catch(() => {});
    if (await A.evaluate(() => !!window.pool.game.over)) break;
  }
  check((await table(A)) === (await table(B)), `${id}: rematch tables differ`);
  if (id === 'snooker') {
    // conceding online: the other player wins, both see it
    await A.waitForSelector('[data-act="concede"]:not([hidden])', { timeout: 5000 }).catch(() => check(false, 'snooker: no Concede button online'));
    await A.click('[data-act="concede"]'); await A.click('[data-act="concede"]');
    const ok = await until(() => S.rooms.get(code2).status === 'over', 5000);
    check(ok && S.rooms.get(code2).reason === 'resign' && S.rooms.get(code2).result === '0', `snooker: conceding online went wrong (${S.rooms.get(code2).status} ${S.rooms.get(code2).result} ${S.rooms.get(code2).reason})`);
    const hb2 = await B.waitForFunction(() => document.querySelector('[data-result]:not([hidden]) h2')?.textContent, null, { timeout: 8000 }).then((h) => h.jsonValue(), () => '');
    check(/conceded: you win/.test(hb2), `snooker: the winner's end card reads "${hb2}"`);
  }
  for (const p of [A, B, W]) check(!p.errors.length, `${id}: page errors: ${p.errors.join(' | ')}`);
  for (const p of [A, B, W]) await p.context().close();

  // ── 3. polling only (no WebSockets) ──
  const S2 = fakeOnlineServer(), hub2 = phoenix();
  const C = await device(S2, hub2, { ws: false }), D = await device(S2, hub2, { ws: false, phone: true });
  const link2 = await makeLink(C, id, 'Cy');
  await join(D, link2, 'Di');
  const code3 = new URL(link2).searchParams.get('room');
  check((await playing([C, D], 20000)).every(Boolean), `${id}: polling: the game never started on both`);
  let pv = 0, pd = 0;
  for (let i = 0; i < 4; i++) {
    const mover = (await myTurn(C)) ? C : (await myTurn(D)) ? D : null;
    if (!mover) { await C.waitForTimeout(500); continue; }
    const sent = S2.rooms.get(code3).moves.length, t = await mover.evaluate(() => window.pool.game.turn);
    for (let n = 0; n < 20; n++) { await mover.evaluate(() => window.pool.shoot(window.pool.plan('medium'))); await idle(mover); if (await mover.evaluate((tt) => window.pool.game.over || window.pool.game.turn !== tt, t)) break; }
    const other = mover === C ? D : C;
    const ok = await other.waitForFunction((k) => window.pool.applied === k && !window.pool.busy, sent + 1, { timeout: 30000 }).then(() => true, () => false);
    if (!ok) { check(false, `${id}: polling: visit ${pv + 1} never arrived`); break; }
    pv++; if ((await table(C)) !== (await table(D))) pd++;
    if (await C.evaluate(() => !!window.pool.game.over)) break;
  }
  check(pv >= 2 && pd === 0, `${id}: polling play went wrong (${pv} visits, ${pd} differences)`);
  for (const p of [C, D]) check(!p.errors.length, `${id}: page errors: ${p.errors.join(' | ')}`);
  for (const p of [C, D]) await p.context().close();
}
await browser.close();
console.log(fails.length ? `✗ online pool: ${fails.length} problem(s)` : '✓ online pool: all good');
process.exit(fails.length ? 1 : 0);
