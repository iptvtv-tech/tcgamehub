#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  E2E ICE PATH CLOCK — the timed run on /daily/ and its board, in real Chromium with made-up scores (the
//  Supabase calls are answered here, nothing reaches the real boards), on a phone and a desktop:
//    • today's unsolved puzzle stays under the Start cover (no moves) until Start, which asks for a daily ticket;
//    • a reload keeps the clock running; the solve stops it and shows the time, the board time and the form;
//    • saving posts the time score (30,000 less 10 a second of the board time) with the moves as the level;
//    • after the solve there is no cover and no form (a replay posts nothing);
//    • /leaderboard/?game=ice-path shows today's daily board only, in times, with moves, a picture and Play.
//  Run by hand (needs Playwright): python3 -m http.server 8765 & node tools/e2e-icepath.mjs [--url=http://localhost:8765]
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${process.env.NODE_PATH || ''}/playwright`)); }
const BASE = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://localhost:8765').slice(6);

let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.error('✗', msg); } };
const NAMES = ['FrostByte', 'Kyla', 'TheoTC', 'NeonNinja', 'Maverick', 'Aoife'];

const browser = await chromium.launch();
for (const [label, vp, mobile] of [['desktop', { width: 1280, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
  const page = await browser.newPage({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2 });
  const errors = [], calls = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*.supabase.co/**', (r) => {
    const url = r.request().url(), body = JSON.parse(r.request().postData() || '{}'), fn = url.split('/rpc/')[1] || '';
    calls.push({ fn, body });
    const out = fn === 'start_game' ? '"00000000-0000-4000-8000-000000000001"' : fn.startsWith('submit_score') ? '{"rank":2}'
      : fn === 'top_scores' ? JSON.stringify(NAMES.map((name, i) => ({ name, flair: null, score: 30000 - (40 + i * 9) * 10, level: 7 + i, created_at: new Date().toISOString() }))) : '[]';
    r.fulfill({ status: 200, contentType: 'application/json', body: out });
  });
  await page.goto(`${BASE}/`);
  await page.evaluate(() => localStorage.clear());

  // ── the cover ──
  await page.goto(`${BASE}/daily/`);
  await page.waitForFunction(() => window.icePath);
  let s = await page.evaluate(() => ({ cover: !document.querySelector('[data-cover]').hidden, hidden: document.querySelector('[data-board]').style.visibility === 'hidden', ranked: icePath.ranked }));
  check(s.cover && s.hidden && s.ranked, `${label}: today's unsolved puzzle should open under the Start cover, the lake hidden`);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight');
  check(await page.evaluate(() => icePath.state.moves === 0 && icePath.elapsed() === 0), `${label}: no move and no clock before Start`);
  await page.click('[data-start]');
  check(calls.some((c) => c.fn === 'start_game' && c.body.p_game === 'ice-path' && c.body.p_mode === 'daily'), `${label}: Start should ask for an ice-path daily ticket`);
  check(await page.evaluate(() => document.querySelector('[data-cover]').hidden && !document.querySelector('[data-board]').style.visibility), `${label}: Start should show the lake`);

  // ── a reload keeps the clock ──
  await page.waitForTimeout(1600);
  await page.reload();
  await page.waitForFunction(() => window.icePath);
  s = await page.evaluate(() => ({ cover: !document.querySelector('[data-cover]').hidden, ms: icePath.elapsed(), shown: document.querySelector('[data-time]').textContent }));
  check(!s.cover && s.ms >= 1500, `${label}: a reload should keep the clock running (no cover; got ${s.ms} ms)`);

  // ── solve it: one wasted move first if there is one that keeps par+1 possible is hard to know, so: par ──
  const route = await page.evaluate(() => icePath.pz.route);
  for (const d of route) { await page.evaluate((d) => icePath.go(d), d); await page.waitForTimeout(950); }
  await page.waitForSelector('.ice-board');
  s = await page.evaluate(() => ({ won: icePath.state.won, ms: icePath.elapsed(), h2: document.querySelector('.ice-win h2').textContent, time: document.querySelector('[data-time]').textContent, board: document.querySelector('.ice-board-time').textContent, share: document.querySelector('.ice-share').textContent, link: document.querySelector('.ice-share-btns a[href*="leaderboard"]')?.getAttribute('href') }));
  await page.waitForTimeout(600);
  check(s.won && (await page.evaluate(() => document.querySelector('[data-time]').textContent)) === s.time, `${label}: the clock should stop at the solve`);
  const clock = (ms) => { const t = Math.floor(ms / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
  check(s.h2.includes(`in ${clock(s.ms)}`) && s.board.includes(clock(s.ms)) && s.share.includes(`⏱ ${clock(s.ms)}`), `${label}: the result, the board time and the share text should carry the time (${s.h2} / ${s.board})`);
  check(s.link === '../leaderboard/?game=ice-path&period=daily', `${label}: the result should link to today's board`);
  await page.fill('.ice-board input', 'Cian');
  await page.click('.ice-board button');
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-board-msg]').textContent));
  const sub = calls.find((c) => c.fn.startsWith('submit_score'));
  check(sub && sub.body.p_score === 30000 - Math.floor(s.ms / 1000) * 10 && sub.body.p_level === route.length && sub.body.p_name === 'Cian', `${label}: the save should post the time score with the moves (got ${JSON.stringify(sub?.body)})`);

  // ── after the solve: no cover, no form ──
  await page.reload();
  await page.waitForFunction(() => window.icePath);
  await page.waitForSelector('.ice-win');
  s = await page.evaluate(() => ({ cover: !document.querySelector('[data-cover]').hidden, form: !!document.querySelector('.ice-board'), ranked: icePath.ranked, run: JSON.parse(localStorage.getItem('arcade:icepath')).run, h2: document.querySelector('.ice-win h2').textContent }));
  check(!s.cover && !s.form && !s.ranked && !s.run && /in \d+:\d\d/.test(s.h2), `${label}: a solved day should show its time, with no cover, no form and no run kept`);
  const before = calls.length;
  await page.evaluate(() => icePath.go(icePath.pz.route[0]));
  await page.waitForTimeout(300);
  check(await page.evaluate(() => icePath.elapsed() > 0), `${label}: a replay's clock starts with its first move`);
  check(!calls.slice(before).some((c) => c.fn === 'start_game'), `${label}: a replay should not ask for a ticket`);

  // ── the board ──
  await page.goto(`${BASE}/leaderboard/?game=ice-path`);
  await page.waitForSelector('.pod-wrap');
  s = await page.evaluate(() => ({
    title: document.getElementById('head-title').textContent, img: document.getElementById('head-img').getAttribute('src'), play: document.getElementById('play-btn').getAttribute('href'),
    tabs: [...document.querySelectorAll('[data-period]')].filter((b) => !b.hidden).map((b) => b.dataset.period), zone: document.querySelector('#zone-tabs [aria-selected="true"]')?.textContent,
    pod: document.querySelector('.pod-score').textContent, sub: document.querySelector('.pod-sub').textContent, head: [...document.querySelectorAll('.board thead th')].map((th) => th.textContent.trim()),
    over: document.documentElement.scrollWidth - innerWidth,
  }));
  const top = calls.filter((c) => c.fn === 'top_scores').pop();
  check(s.title === 'Ice Path' && s.zone === '🧊 Ice Path' && s.img === '../daily/thumb.svg' && s.play === '../daily/', `${label}: the Ice Path board should have its tab, picture and Play (${JSON.stringify(s)})`);
  check(s.tabs.join() === 'daily' && top?.body.p_mode === 'daily' && top.body.p_period === 'today', `${label}: only today's daily board`);
  check(s.pod === '0:40' && s.sub.startsWith('7 moves') && s.head.includes('Time') && s.head.includes('Moves'), `${label}: times and moves (got ${s.pod}, ${s.sub}, ${s.head})`);
  check(s.over <= 0, `${label}: nothing should run off the screen`);
  await page.click('[data-group="z1"]');
  check(await page.evaluate(() => [...document.querySelectorAll('[data-period]')].every((b) => !b.hidden)), `${label}: other games get every period back`);
  await page.goto(`${BASE}/daily/`);
  await page.screenshot({ path: `/tmp/icepath-${label}.png` });
  check(!errors.length, `${label}: page errors: ${errors.join(' | ')}`);
  await page.close();
}
await browser.close();
if (fails) { console.error(`\n${fails} failed`); process.exit(1); }
console.log('✓ Ice Path clock and board: all good');
