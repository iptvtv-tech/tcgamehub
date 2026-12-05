#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  E2E RETRO VAULT — /retro-vault/ in real Chromium, on a computer and a phone:
//    • the numbers (ready to play, free to download, systems) match the catalogue; filters add up;
//      every picture, ROM, source file and manual the page links to is there;
//    • each hosted game starts in the emulator, with its address, WhatsApp link and highlighted card,
//      and the page scrolls the screen into view below the header; 3 games → Time Traveller badge;
//    • a key held down reaches the game; Big screen, its exit button and the Back button; Stop;
//    • "Load your own ROM": the system is worked out from the file (and from the names inside a .zip),
//      a .bin keeps the system already picked, an unknown file says which system it will use or asks,
//      a file too big is refused, and a zipped NES ROM really plays; save states stay in the browser;
//    • Continue: Save / Load, a game left part-way says Continue on its card and on the "Insert a game"
//      screen, carries on from where it was, and Start over plays it from the beginning;
//    • tokens (+5 the first go on each game, once) and the Time Traveller, Cartridge Collector and
//      Home Brewer badges; two players on one keyboard (and back to one);
//    • ?play=<id> links; phone touch controls work and stay 26 px from the edges in Big screen;
//      nothing runs off the screen; no page errors.
//  Run by hand (needs Playwright): python3 -m http.server 8765 & node tools/e2e-retro.mjs [--url=http://localhost:8765]
// ─────────────────────────────────────────────────────────────
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(`${process.env.NODE_PATH || ''}/playwright`)); }
const BASE = (process.argv.find((a) => a.startsWith('--url=')) || '--url=http://localhost:8765').slice(6);
const ROMS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'retro-vault', 'roms');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'retro-e2e-'));

let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.error('✗', msg); } else if (process.argv.includes('--verbose')) console.log('✓', msg); };

// ── test files: a tiny "stored" zip writer, so no zip library is needed ──
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(file, entries) {
  const parts = [], dir = []; let off = 0;
  for (const [name, data] of entries) {
    const n = Buffer.from(name), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, n, data); dir.push(c, n); off += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  fs.writeFileSync(path.join(TMP, file), Buffer.concat([...parts, cd, e]));
}
const rnd = (n) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255));
zip('zipped-nes.zip', [['Thwaite/thwaite.nes', fs.readFileSync(path.join(ROMS, 'thwaite.nes'))], ['readme.txt', Buffer.from('hello')]]);
zip('arcade-set.zip', [['a-1.1a', rnd(2048)], ['a-2.2a', rnd(2048)], ['a-3.3a', rnd(2048)], ['prom.bin', rnd(256)]]);
zip('one-bin.zip', [['game.bin', rnd(4096)], ['readme.txt', Buffer.from('x')]]);
fs.writeFileSync(path.join(TMP, 'halo.bin'), Buffer.alloc(4096));
fs.writeFileSync(path.join(TMP, 'mystery.rom'), Buffer.alloc(1024));
fs.writeFileSync(path.join(TMP, 'other.rom'), Buffer.alloc(2048));
fs.closeSync(fs.openSync(path.join(TMP, 'huge.nes'), 'w')); fs.truncateSync(path.join(TMP, 'huge.nes'), 65 * 1024 * 1024);

// headless Chromium blocks sound without a tap, and the emulator waits for sound; real players tap first
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(mobile, url = '/retro-vault/') {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', (e) => { if (!/Wake Lock/.test(e.message)) p.errs.push(e.message); });
  p.on('console', (m) => { if (m.type() === 'error') p.errs.push('console: ' + m.text()); });
  await p.goto(BASE + url);
  await p.waitForTimeout(1200);
  return p;
}
const played = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('arcade:retro-played') || '[]'));
async function started(p, n, ms = 25000) {
  for (const t = Date.now(); Date.now() - t < ms; await p.waitForTimeout(300)) if ((await played(p)).length >= n) return true;
  return false;
}
const playerFrame = (p) => p.frames().find((f) => f.url().includes('player.html'));
const pick = async (p, file, system = '') => { await p.selectOption('#system', system); await p.setInputFiles('#rom-file', path.join(TMP, file)); await p.waitForTimeout(400); };
const byor = (p) => p.evaluate(() => ({ sys: document.getElementById('system').value, off: document.getElementById('byor-play').disabled, hint: document.getElementById('byor-hint').hidden ? '' : document.getElementById('byor-hint').textContent, title: document.getElementById('drop-title').textContent }));

// ── Computer ──
let p = await open(false);
const c = await p.evaluate(() => ({
  hosted: document.querySelectorAll('#hosted-grid .game-card').length, dl: document.querySelectorAll('#download-grid .dl-card').length,
  paid: document.querySelectorAll('#paid-grid .dl-card').length, credits: document.querySelectorAll('#credit-rows tr').length,
  nums: ['count-hosted', 'count-download', 'count-systems'].map((id) => document.getElementById(id).textContent),
  chips: [...document.querySelectorAll('#filters .tab')].map((t) => t.dataset.filter), options: document.querySelectorAll('#system option').length - 1,
}));
check(c.nums[0] === String(c.hosted) && c.hosted === c.credits && c.hosted > 0, `"ready to play" ${c.nums[0]} = ${c.hosted} cards = ${c.credits} credit rows`);
check(c.nums[1] === String(c.dl) && c.dl > 0, `"free to download" ${c.nums[1]} = ${c.dl} cards`);
check(c.nums[2] === String(c.options), `"systems" ${c.nums[2]} = ${c.options} in the ROM menu`);
check(c.paid > 0, 'paid homebrew listed');
let sum = 0;
for (const f of c.chips.slice(1)) {
  await p.click(`#filters [data-filter="${f}"]`);
  const r = await p.evaluate((f) => ({ n: document.querySelectorAll('#download-grid .dl-card').length, wrong: document.querySelectorAll(`#download-grid .dl-card:not([data-system="${f}"])`).length, sel: document.querySelector('#filters [aria-selected="true"]').dataset.filter }), f);
  check(r.n > 0 && r.wrong === 0 && r.sel === f, `filter ${f}: ${r.n} cards, all ${f}`);
  sum += r.n;
}
check(sum === c.dl, `filters add up to ${c.dl} (${sum})`);
await p.click('#filters [data-filter="all"]');
const links = await p.evaluate(() => [...document.querySelectorAll('#credit-rows a[download], #credit-rows a[href$=".pdf"], #hosted-grid img, .rh-keeper, .insert img')].map((a) => a.href || a.src));
const roms = await p.evaluate(async () => (await import('/assets/js/retro-catalogue.js')).GAMES.filter((g) => g.host === 'hosted').map((g) => new URL(g.rom, location.href).href));
for (const u of [...links, ...roms]) { const r = await p.request.get(u); check(r.ok(), `${u.replace(/.*retro-vault\//, '')} → ${r.status()}`); }

// "Load it" picks the system, explains, and scrolls the ROM box clear of the header; a .bin keeps that system
await p.click('[data-load="halo-2600"]'); await p.waitForTimeout(900);
let r = await p.evaluate(() => ({ sys: document.getElementById('system').value, hint: document.getElementById('byor-hint').textContent, top: Math.round(document.getElementById('byor').getBoundingClientRect().top) }));
check(r.sys === 'atari2600' && /Halo 2600/.test(r.hint) && r.top >= 60 && r.top <= 100, `"Load it" → Atari 2600, a hint, ROM box below the header (top ${r.top})`);
await p.setInputFiles('#rom-file', path.join(TMP, 'halo.bin')); await p.waitForTimeout(300);
check((await byor(p)).sys === 'atari2600', '.bin after "Load it" keeps Atari 2600');

// every hosted game starts
const ids = await p.evaluate(() => [...document.querySelectorAll('#hosted-grid [data-play]')].map((b) => b.dataset.play));
for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  await p.click(`[data-play="${id}"]`);
  const ok = await started(p, i + 1);
  await p.waitForTimeout(1200);
  r = await p.evaluate(() => ({ share: document.getElementById('np-share').href, url: location.search, playing: document.querySelector('.cabinet').classList.contains('playing'), current: document.querySelector('.game-card.current')?.dataset.play, top: Math.round(document.getElementById('player').getBoundingClientRect().top) }));
  check(ok && r.playing, `${id}: emulator started`);
  check(r.url === `?play=${id}` && r.share.includes(encodeURIComponent(`?play=${id}&from=wa`)) && r.current === id, `${id}: address, WhatsApp link, highlighted card`);
  check(r.top >= 60 && r.top < 120, `${id}: screen scrolled into view below the header (top ${r.top})`);
}
const progress = () => p.evaluate(async () => {
  const { Tokens } = await import('/assets/js/tokens.js'); const { Store } = await import('/assets/js/storage.js');
  return { tokens: Tokens.earned(), badges: ['retro3', 'retroall', 'retroown'].filter((b) => Store.hasAch(`g:${b}`)) };
});
r = await progress();
check(r.badges.join() === 'retro3,retroall', `Time Traveller and Cartridge Collector after all ${ids.length} games (${r.badges})`);
check(r.tokens === ids.length * 5 + 2 * 10, `tokens: +5 for each first go and +10 for each badge (${r.tokens})`);
await p.click(`[data-play="${ids[1]}"]`); await p.waitForTimeout(4000);
check((await progress()).tokens === r.tokens, 'no tokens for playing a game a second time');

// a key held down reaches the game (Thwaite: "Press Start Button")
await p.click('[data-play="thwaite"]'); await p.waitForTimeout(6000);
const before = await p.locator('#screen').screenshot();
await p.keyboard.down('Enter'); await p.waitForTimeout(120); await p.keyboard.up('Enter'); await p.waitForTimeout(2500);
check(!before.equals(await p.locator('#screen').screenshot()), 'keyboard: Enter starts Thwaite');

// Save, Load, Continue, Start over
const btns = () => p.evaluate(() => Object.fromEntries(['np-save', 'np-load', 'np-restart'].map((id) => [id.slice(3), !document.getElementById(id).hidden && !document.getElementById(id).disabled])));
await p.click('#np-save'); await p.waitForTimeout(1200);
r = await btns();
check(r.save && r.load && /Saved/.test(await p.textContent('#np-save')), 'Save works and turns Load on');
await p.click('#np-load'); await p.waitForTimeout(1200);
check(/Loaded/.test(await p.textContent('#np-load')), 'Load goes back to the saved place');
await p.click('#np-stop'); await p.waitForTimeout(1500);
r = await p.evaluate(() => ({ cta: document.querySelector('[data-cta="thwaite"]').textContent, cont: document.getElementById('insert-continue').hidden ? '' : document.getElementById('insert-continue').textContent }));
check(/Continue/.test(r.cta) && r.cont === '▶ Continue Thwaite', `a game left part-way says Continue (card "${r.cta}", screen "${r.cont}")`);
await p.click('#insert-continue'); await p.waitForTimeout(6000);
r = await btns();
check(r.restart && (await p.getAttribute('#screen', 'src')).includes('resume=1'), 'Continue carries on from the saved place, with Start over offered');
await p.click('#np-restart'); await p.waitForTimeout(5000);
check(!(await btns()).restart && !(await p.getAttribute('#screen', 'src')).includes('resume'), 'Start over plays from the beginning');

// Big screen
await p.click('#np-big'); await p.waitForTimeout(800);
r = await p.evaluate(() => ({ big: document.getElementById('player').classList.contains('big'), h: Math.round(document.getElementById('screen').getBoundingClientRect().height), sign: getComputedStyle(document.querySelector('.cabinet-marquee')).display }));
check(r.big && r.h >= 850 && r.sign === 'none', `Big screen fills the window, no sign (${r.h}px)`);
await p.click('#big-exit'); await p.waitForTimeout(800);
r = await p.evaluate(() => ({ big: document.getElementById('player').classList.contains('big'), html: document.documentElement.classList.contains('big-screen'), url: location.search }));
check(!r.big && !r.html && r.url === '?play=thwaite', 'Exit big screen returns to the page');
await p.click('#np-big'); await p.waitForTimeout(500); await p.goBack(); await p.waitForTimeout(800);
r = await p.evaluate(() => ({ big: document.getElementById('player').classList.contains('big'), path: location.pathname }));
check(!r.big && r.path === '/retro-vault/', 'Back button leaves big screen, stays on the Vault');

// Stop
await p.click('#np-stop'); await p.waitForTimeout(800);
r = await p.evaluate(() => ({ playing: document.querySelector('.cabinet').classList.contains('playing'), url: location.search, insert: getComputedStyle(document.getElementById('insert')).display, cur: !!document.querySelector('.game-card.current') }));
check(!r.playing && r.url === '' && r.insert === 'flex' && !r.cur, 'Stop: back to "Insert a game", address cleared');

// Load your own ROM
await p.setInputFiles('#rom-file', path.join(ROMS, 'concentration-room.nes')); await p.waitForTimeout(300);
r = await byor(p);
check(r.title === 'concentration-room.nes' && r.sys === 'nes' && !r.off && !r.hint, 'own .nes: name shown, NES picked, Play on');
await p.evaluate(() => localStorage.removeItem('arcade:retro-played'));
await p.click('#byor-play');
const ownOk = await started(p, 1); await p.waitForTimeout(1000);
r = await p.evaluate(() => ({ title: document.getElementById('np-title').textContent, share: document.getElementById('np-share').hidden, url: location.search }));
check(ownOk && r.title === 'concentration-room' && r.share && r.url === '', 'own ROM plays, with no share link and no address');
check((await progress()).badges.includes('retroown'), 'Home Brewer badge for playing your own ROM');
// two players on one keyboard: player 1 moves to W A S D, player 2 takes the arrows; and back
const keysOf = () => playerFrame(p).evaluate(() => { const c = window.EJS_emulator.controls; return [c[0][4].value, c[0][8].value, c[1]?.[4]?.value, c[1]?.[8]?.value]; });
await p.click('#two-players'); await p.waitForTimeout(500);
r = { keys: await keysOf(), list: await p.evaluate(() => getComputedStyle(document.querySelector('.keys-2p')).display) };
check(r.keys.join() === '87,71,38,190' && r.list !== 'none', `two players: W/G for player 1, arrows/. for player 2, both key lists shown (${r.keys})`);
await p.click('#two-players'); await p.waitForTimeout(500);
check((await keysOf()).slice(0, 2).join() === '38,90', 'one player again: arrows and Z');
await pick(p, 'mystery.rom');
r = await byor(p);
check(!r.off && r.sys === 'nes' && /Playing it as NES/.test(r.hint), `unknown file: uses the last system and says so ("${r.hint}")`);
await p.evaluate(() => localStorage.removeItem('arcade:retro-system'));
await pick(p, 'other.rom');
r = await byor(p);
check(r.off && /Pick the system/.test(r.hint), 'unknown file, no system yet: asks, Play off');
await p.selectOption('#system', 'gb');
r = await byor(p);
check(!r.off && !r.hint, 'choosing a system turns Play on and clears the hint');
await pick(p, 'other.rom', '');
check(/Pick the system/.test((await byor(p)).hint), 'choosing the same file again still counts');
for (const [f, want, label] of [['zipped-nes.zip', 'nes', 'zip with an NES ROM inside → NES'], ['arcade-set.zip', 'mame', 'zip of chip files → Arcade'], ['one-bin.zip', '', 'zip with one .bin → asks']]) {
  await pick(p, f);
  r = await byor(p);
  check(r.sys === want && r.off === !want, `${label} (got "${r.sys}")`);
}
await pick(p, 'one-bin.zip', 'mame');
check((await byor(p)).sys === 'mame', 'zip with one .bin after choosing Arcade keeps Arcade');
await pick(p, 'zipped-nes.zip');
await p.evaluate(() => localStorage.removeItem('arcade:retro-played'));
await p.click('#byor-play');
check(await started(p, 1), 'a zipped NES ROM plays');
await p.waitForTimeout(1000);
r = await playerFrame(p).evaluate(() => ({ loc: window.EJS_emulator.getSettingValue('save-state-location'), every: String(window.EJS_emulator.getSettingValue('save-save-interval')) }));
check(r.loc === 'browser' && r.every === '30', `save states kept in the browser, in-game saves every 30 s (${JSON.stringify(r)})`);
await pick(p, 'huge.nes');
r = await byor(p);
check(r.off && /too big/.test(r.title), 'a 65 MB file is refused and Play is off');
check(!p.errs.length, 'no page errors on the computer: ' + p.errs.join(' | '));

// links
const q = await open(false, '/retro-vault/?play=ucity');
check(await started(q, 1) && (await q.textContent('#np-title')) === 'µCity', '?play=ucity opens straight into µCity');
await q.goto(BASE + '/retro-vault/?play=nope'); await q.waitForTimeout(1500);
check(!(await q.evaluate(() => document.querySelector('.cabinet').classList.contains('playing'))), 'a bad ?play= link shows the normal page');
check(!q.errs.length, 'no page errors on links: ' + q.errs.join(' | '));

// ── Phone ──
const m = await open(true, '/retro-vault/?play=tobu-tobu-girl');
const pad = await (async () => { await started(m, 1); await m.waitForTimeout(2500); return m.frameLocator('#screen').locator('#pad').boundingBox(); })();
check(pad && pad.height > 200, `phone: touch controls under the picture (${pad && Math.round(pad.height)}px)`);
const s1 = await m.locator('#screen').screenshot();
for (let i = 0; i < 3; i++) { await m.frameLocator('#screen').locator('.tc-small', { hasText: 'START' }).tap(); await m.waitForTimeout(900); }
check(!s1.equals(await m.locator('#screen').screenshot()), 'phone: tapping START reaches the game');
check(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth) === 0, 'phone: nothing wider than the screen');
await m.click('#np-big'); await m.waitForTimeout(1000);
r = await m.evaluate(() => ({ h: Math.round(document.getElementById('screen').getBoundingClientRect().height), vh: innerHeight }));
check(r.h >= r.vh - 60, `phone Big screen fills the screen (${r.h} of ${r.vh})`);
const fr = m.frameLocator('#screen');
const gap = await fr.locator('.tc-dpad, .tc-btn, .tc-small').evaluateAll((els) => Math.round(Math.min(...els.map((e) => e.getBoundingClientRect()).map((b) => Math.min(b.left, innerWidth - b.right)))));
check(gap >= 26, `phone Big screen: buttons ${gap}px from the side edges (26 needed)`);
const stage = await fr.locator('#stage').boundingBox();
check(stage && Math.abs(stage.width / stage.height - 10 / 9) < 0.03, `phone Big screen: the picture keeps the Game Boy's shape (${stage && Math.round(stage.width)}×${stage && Math.round(stage.height)})`);
check(!m.errs.length, 'no page errors on the phone: ' + m.errs.join(' | '));

await browser.close();
fs.rmSync(TMP, { recursive: true, force: true });
if (fails) { console.error(`\n✗ Retro Vault: ${fails} check(s) failed`); process.exit(1); }
console.log('✓ Retro Vault: every check passed (computer + phone)');
