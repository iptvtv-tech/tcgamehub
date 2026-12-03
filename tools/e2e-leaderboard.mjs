#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  E2E LEADERBOARD — /leaderboard/ in real Chromium with made-up scores (the Supabase calls are answered
//  here, nothing reaches the real boards), on a phone and a desktop:
//    • a game page's link (#<id>) and ?game=<id> open that game's board, in its zone, with its picture;
//    • the top three stand on the podium (1st in the middle), the rest have bars, best first;
//    • the Classics show times (score 30,000 less 10 a second → m:ss), the arcade games points and levels;
//    • your own row is marked, with what it takes to pass the player above;
//    • zone chips and game pictures switch the board; nothing runs off the screen; no page errors.
//  Run by hand (needs Playwright): python3 -m http.server 8765 & node tools/e2e-leaderboard.mjs [--url=http://localhost:8765]
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${process.env.NODE_PATH || ''}/playwright`)); }
const BASE = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://localhost:8765').slice(6);

let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.error('✗', msg); } };
const NAMES = ['FrostByte', 'Kyla', 'TheoTC', 'NeonNinja', 'Maverick', 'PixelPete', 'Aoife', 'Dara', 'Snowcat', 'Ruby_R', 'Zed', 'Moonpie', 'Cian', 'Lunafox', 'Bex', 'GrumpyYeti', 'Ola', 'Iceman99', 'Nia', 'Tomo', 'Jules', 'Ash'];
const SECS = NAMES.map((_, i) => 128 + i * 11);   // classic times: 2:08, 2:19, …
const rowsFor = (game) => NAMES.map((name, i) => ({
  name, flair: null, created_at: new Date(Date.now() - (i + 1) * 3600e3).toISOString(),
  score: game === 'solitaire' ? 30000 - SECS[i] * 10 : 50000 - i * 1500, level: game === 'solitaire' ? 90 + i : 15 - Math.floor(i / 2),
}));

const browser = await chromium.launch();
for (const [label, vp, mobile] of [['desktop', { width: 1280, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]]) {
  const page = await browser.newPage({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*.supabase.co/**', (r) => {
    const url = r.request().url(), body = JSON.parse(r.request().postData() || '{}');
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(url.includes('/rpc/top_scores') ? rowsFor(body.p_game) : []) });
  });
  await page.goto(`${BASE}/`);
  await page.evaluate(async () => { localStorage.clear(); const { Store } = await import('/assets/js/storage.js'); Store.setName('Cian'); });
  const read = () => page.evaluate(() => ({
    title: document.getElementById('head-title').textContent,
    img: document.getElementById('head-img').getAttribute('src'),
    zone: document.querySelector('#zone-tabs [aria-selected="true"]')?.textContent,
    picked: document.querySelector('#game-grid [aria-selected="true"]')?.dataset.game,
    pods: [...document.querySelectorAll('.pod-wrap')].map((w) => ({ name: w.querySelector('.pod-name').textContent.replace(/^\S+: /, '').trim(), score: w.querySelector('.pod-score').textContent, x: w.getBoundingClientRect().x })),
    rows: [...document.querySelectorAll('.board tbody tr:not(.gap)')].map((tr) => ({ rank: tr.querySelector('th').textContent, name: tr.querySelector('.who').textContent.trim(), value: tr.querySelector('.score').textContent, bar: parseFloat(tr.querySelector('.bar').style.width), me: tr.classList.contains('me') })),
    head: [...document.querySelectorAll('.board thead th')].map((th) => th.textContent.trim()),
    note: document.querySelector('.board-me')?.textContent.trim() || '',
    over: document.documentElement.scrollWidth - innerWidth,
    play: document.getElementById('play-btn').getAttribute('href'),
  }));

  // a game page's link: leaderboard/#magma-escape
  await page.goto(`${BASE}/leaderboard/#magma-escape`);
  await page.waitForSelector('.pod-wrap');
  let s = await read();
  check(s.title === 'Magma Escape' && s.picked === 'magma-escape' && s.zone === 'Zone 6', `${label}: #magma-escape should open Magma Escape in Zone 6 (got ${s.title}, ${s.zone})`);
  check(s.img.endsWith('games/magma-escape/thumb.svg') && s.play.endsWith('games/magma-escape/'), `${label}: the banner's picture and Play should be Magma Escape's`);
  check(s.pods.map((p) => p.name).join() === 'FrostByte,Kyla,TheoTC' && s.pods[0].x > s.pods[1].x && s.pods[0].x < s.pods[2].x, `${label}: the podium should be 1st in the middle, 2nd left, 3rd right`);
  check(s.rows[0]?.rank === '#4' && s.rows[0].name === 'NeonNinja' && s.rows.every((r, i) => i === 0 || r.bar <= s.rows[i - 1].bar), `${label}: the list should start at #4 with bars shrinking`);
  check(s.head.includes('Score') && s.head.includes('Level') && s.rows[0].value === '45,500', `${label}: an arcade game shows scores and levels`);
  const cian = s.rows.find((r) => r.name === 'Cian');
  check(cian?.me && s.note === '1,501 more points to pass Moonpie (#12).', `${label}: your row is marked with what it takes to pass the player above (got "${s.note}")`);
  check(s.over <= 0, `${label}: the page runs ${s.over}px off the screen`);

  // a Classic: times, fastest first
  await page.goto(`${BASE}/leaderboard/?game=solitaire&period=week`);
  await page.waitForSelector('.pod-wrap');
  s = await read();
  check(s.zone === 'Classics' && s.picked === 'solitaire' && s.img.endsWith('classics/solitaire/thumb.svg') && s.play.endsWith('classics/solitaire/'), `${label}: ?game=solitaire should open Solitaire under Classics`);
  check(s.pods[0].score === '2:08' && s.rows[0].value === '2:41' && s.head.includes('Time') && !s.head.includes('Level'), `${label}: a Classic shows times, not points or levels (got ${s.pods[0].score}, ${s.rows[0]?.value})`);
  check(s.note === 'Beat 4:09 to pass Moonpie (#12).', `${label}: the note for a Classic gives the time to beat (got "${s.note}")`);
  check(s.over <= 0, `${label}: the Classic board runs ${s.over}px off the screen`);

  // switching: a zone chip picks its first game; a picture picks that game
  await page.click('#zone-tabs [data-group="z2"]');
  await page.waitForFunction(() => document.getElementById('head-title').textContent === 'Snake Escape Puzzle');
  await page.click('#game-grid [data-game="hyper-hex"]');
  await page.waitForFunction(() => document.getElementById('head-title').textContent === 'Hyper Hex' && location.search.includes('game=hyper-hex') && document.querySelectorAll('.pod-wrap').length === 3);
  s = await read();
  check(s.zone === 'Zone 2' && s.picked === 'hyper-hex' && s.pods.length === 3, `${label}: the zone chip and game picture should switch the board`);
  check(!errors.length, `${label}: page errors: ${errors.join('; ')}`);
  await page.close();
}
await browser.close();
if (fails) { console.error(`✗ leaderboard in the browser — ${fails} problem(s)`); process.exit(1); }
console.log('✓ leaderboard in the browser — game links and ?game open the right board; podium, bars, your row and the note to pass; Classics in times; zone and game switching; phone and desktop');
