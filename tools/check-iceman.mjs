#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ICEMAN EXTRAS CHECK — the cosmetic Iceman scenes (owner's go-ahead 12 Dec 2026).
//    node tools/check-iceman.mjs
//  Proves, for the jewel cutscene (assets/js/cutscene.js):
//    • every Legends zone's stone has a place on its crown (Frost Crown Zones 1–4 sit in the band: none),
//      and the counter shows exactly the stones of that chapter the player holds after the win
//    • it is cosmetic: no Math.random, no seeded rng, no score, token, badge or saved-progress calls
//    • it can be skipped (tap, Enter, Space, Escape) and with reduced motion shows its end frame at once
//    • the engine plays it after a Legends finale and only then shows the crystal panel; the Journal replays it
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear(), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const { legendZones, chapterOf, CHAPTER_ZONES } = await import('../assets/js/games.js');
const { crownSpot } = await import('../assets/js/eggs.js');
const { cutsceneText, CUTSCENE_MS, CEREMONY_MS, ceremoniesDue, ceremonyKey } = await import('../assets/js/cutscene.js');
const { Legends } = await import('../assets/js/legends.js');
const { Store } = await import('../assets/js/storage.js');

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

// ── where each stone goes, and the counter ──
for (const z of legendZones()) {
  const spot = crownSpot(z.n);
  if (z.n <= 4) check(spot === null, `Zone ${z.n}: the Frost Crown's band holds this crystal (no star socket)`);
  else check(Array.isArray(spot) && spot.length === 3 && spot.every(Number.isFinite), `Zone ${z.n}: no socket on its crown`);
}
for (let n = 7; n <= 12; n++) check(Array.isArray(crownSpot(n)), `Zone ${n}: no socket on the second crown`);
// the counter: the stones of this chapter held after the win, never another chapter's
{
  const t = cutsceneText(7, [1, 2, 3, 4, 5, 6, 7]);
  check(t.have === 1 && t.count === `1 of ${CHAPTER_ZONES}` && t.countWord === 'jewels', `Zone 7 after the Frost Crown: counter says "${t.count} ${t.countWord}", want "1 of 6 jewels"`);
  const u = cutsceneText(6, [1, 2, 3, 4, 5, 6]);
  check(u.have === 6 && /Every stone/.test(u.done) && u.countWord === 'crystals', `Zone 6 completing the Frost Crown: "${u.count} ${u.countWord}", "${u.done}"`);
  const v = cutsceneText(3, [3]);
  check(v.have === 1 && /5 still/.test(v.done), `a first crystal: "${v.count}", "${v.done}"`);
  check(chapterOf(7) === 2 && /jewel/i.test(cutsceneText(7, [7]).lift), 'Chapter 2 calls its stones jewels');
}
check(CUTSCENE_MS >= 5000 && CUTSCENE_MS <= 8000, `the cutscene runs about 6 s (${CUTSCENE_MS} ms)`);

// ── cosmetic only ──
const cs = read('assets/js/cutscene.js').replace(/\/\/.*$/gm, '');
for (const [re, what] of [[/Math\.random/, 'Math.random'], [/\brng\b|makeRng/, 'a seeded rng'], [/\bscore\b|Scores\./, 'the score'], [/Tokens\./, 'tokens'], [/Store\./, 'saved settings'], [/Legends\.(grant|claim|sync)/, 'Legends progress'], [/unlock\(/, 'badges'], [/localStorage/, 'localStorage']]) {
  check(!re.test(cs), `cutscene.js must not touch ${what}`);
}
// ── skippable, and reduced motion ──
check(/addEventListener\('keydown'/.test(cs) && /'Enter'/.test(cs) && /'Space'/.test(cs) && /'Escape'/.test(cs), 'the cutscene can be skipped with Enter, Space or Escape');
check(/el\.addEventListener\('click', finish\)/.test(cs) && /cs-skip/.test(cs), 'the cutscene can be skipped with a tap, and has a Skip button');
check(/if \(reduced\(\)\) \{[^}]*endFrame\(\)/.test(cs), 'reduced motion shows the end frame straight away');

// ── wired in ──
const eng = read('assets/js/engine.js');
check(/eggsBefore = Legends\.eggs\(\)[\s\S]*?Legends\.grant\(this\.id\)/.test(eng), 'engine: the stones held are read before the new one is granted');
check(/this\.after\(this\.def\.legendRevealDelay \?\? 6, \(\) => this\.playCutscene\(eggsBefore\)\)/.test(eng), 'engine: a Legends finale plays the cutscene');
check(/playJewelCutscene\([\s\S]*?\.then\(\(\) => this\.showLegendPanel\(\)\)/.test(eng), 'engine: the crystal panel comes after the cutscene');
check(/data-replay/.test(read('assets/js/crown.js')) && /playJewelCutscene/.test(read('assets/js/crown.js')), 'the Legend\'s Journal replays the cutscene');

// ── the crown ceremony ──
check(CEREMONY_MS >= 15000 && CEREMONY_MS <= 20000, `the ceremony runs 15–20 s (${CEREMONY_MS} ms)`);
// a test chapter: crowns 1 and 2 held (Chapter 2 can't be won until Zone 12 exists), only 1 seen
{
  const seen = new Set([1]);
  const due = ceremoniesDue([2, 1], (c) => seen.has(c));
  check(due.length === 1 && due[0] === 2, `ceremoniesDue: want [2], got [${due}]`);
  check(ceremoniesDue([1, 2, 3], () => false).join() === '1,2,3', 'ceremoniesDue: oldest crown first');
  check(ceremoniesDue([], () => false).length === 0, 'no crown, no ceremony');
}
// it fires once per crown per player: the mark is a hidden badge, so it travels with the Legend code (ach max-merges)
check(!Legends.ceremonySeen(2), 'a fresh player has not seen the ceremony');
Legends.markCeremony(2);
check(Legends.ceremonySeen(2) && Store.hasAch(ceremonyKey(2)) && !Legends.ceremonySeen(1), 'markCeremony marks just that crown');
check(/const SYNC = \[[^\]]*'ach'/.test(read('assets/js/legends.js')), 'the badges list (and so the ceremony mark) travels with the Legend code');
check(/if \(!ch \|\| Legends\.ceremonySeen\(ch\)\) return;\s*Legends\.markCeremony\(ch\);\s*return playCrownCeremony/.test(read('assets/js/engine.js')), 'engine: the ceremony plays after the cutscene of the stone that completed a crown, once');
check(/ceremoniesDue\(held/.test(read('assets/js/crown.js')) && /data-ceremony/.test(read('assets/js/crown.js')), 'the Crown Room plays an unseen ceremony once and replays it from each shelf');
check(/if \(reduced\(\)\) \{ endFrame\(\); return done; \}/.test(cs), 'the ceremony: reduced motion shows its end frame');

// ── zone-tile cameos ──
const { ZONES } = await import('../assets/js/games.js');
const { CAMEO_IDS } = await import('./brand/cameos.js');
const home = read('index.html');
for (const z of ZONES.filter((x) => x.slots.some(Boolean))) {
  if (check(!!z.cameo, `Zone ${z.n} has no cameo (the plain Iceman stands in; give it one in ZONES)`)) {
    check(CAMEO_IDS.includes(z.cameo), `Zone ${z.n}: cameo '${z.cameo}' isn't drawn in tools/brand/cameos.js`);
    check(fs.existsSync(path.join(ROOT, `assets/img/cameos/${z.cameo}.png`)), `Zone ${z.n}: assets/img/cameos/${z.cameo}.png is missing (run node tools/brand/cameos.mjs)`);
    check(new RegExp(`id="zone-${z.n}"[\\s\\S]*?<img class="zone-cameo" src="assets/img/cameos/${z.cameo}\\.png"`).test(home), `Zone ${z.n}: the home page doesn't show its cameo (node tools/build-pages.mjs)`);
  }
}
check(/\.zone-cameo[^{]*\{[^}]*animation: none/.test(read('assets/css/site.css')), 'the cameos stand still under reduced motion');

// ── reactions on the end-of-run panel ──
const { LINES, pickLine, reactionHTML } = await import('../assets/js/reactions.js');
check(LINES.best.length >= 20 && LINES.over.length >= 20, `about 20 lines a screen (best ${LINES.best.length}, over ${LINES.over.length})`);
check(pickLine('over', { score: 1234, level: 3 }) === pickLine('over', { score: 1234, level: 3 }), 'the same run always gets the same line (no randomness)');
check(new Set([0, 10, 25, 70, 130, 999].map((sc) => pickLine('best', { score: sc, level: 2 }))).size > 3, 'different runs get different lines');
check([...Array(30).keys()].some((sc) => pickLine('over', { score: sc, tip: 'TIP' }) === 'TIP'), 'a game over sometimes names the next thing to try');
check(![...Array(30).keys()].some((sc) => pickLine('best', { score: sc, tip: 'TIP' }) === 'TIP'), 'a personal best is all cheering');
check(reactionHTML({ on: false }) === '', 'the Shop setting turns him off');
check(/NEW BEST!/.test(reactionHTML({ kind: 'best' })) && /ir-puddle/.test(reactionHTML({ kind: 'over' })), 'a best gets his sign, a game over his puddle');
check(/golden-iceman/.test(reactionHTML({ golden: true })), 'golden-character holders see the Golden Iceman');
const rx = read('assets/js/reactions.js').replace(/\/\/.*$/gm, '');
check(!/Math\.random|\brng\b|Scores\.|Tokens\.|Store\.|localStorage/.test(rx), 'reactions.js is cosmetic only');
// it sits in the panel's text, above the leaderboard box and every button, so it can never cover one
check(/\$\{pbLine\}\s*\$\{react\}\s*<div class="rank-box" data-rank>/.test(eng), 'engine: the reaction sits between the score lines and the leaderboard box, above the buttons');
check(/on: Store\.setting\('reactions'\) !== false/.test(eng) && /data-reactions/.test(read('assets/js/shop.js')), 'the off switch lives in the Shop, by the wardrobe');
check(/prefers-reduced-motion[^}]*\.iceman-react/.test(read('assets/css/game.css')), 'reactions stand still under reduced motion');

// ── the crown on the avatar (owner's choice, 15 Dec 2026: over any avatar, plus a crowned one in each crown's set) ──
const { Tokens, AVATARS } = await import('../assets/js/tokens.js');
check(!/avatar-crown/.test(Tokens.avatarHTML()), 'no crown on the avatar before a crown is won');
for (const g of ['the-vault-job', 'heist-planner', 'crypt-of-crowns', 'crown-heist', 'vault-of-stars', 'inferno-vault']) Legends.grant(g);
check(Legends.crownsHeld().includes(1) && /avatar-crown/.test(Tokens.avatarHTML()), 'a Frost Crown holder\'s avatar wears a small crown, whatever the avatar');
Tokens.setAvatar('a-crowned-iceman');
check(!/avatar-crown/.test(Tokens.avatarHTML()), 'a crown-set avatar already wears its crown: no second one');
for (const n of [1, 2]) {
  const a = AVATARS.filter((x) => x.crown === n && /crowned/.test(x.id));
  check(a.length === 1 && !a[0].price && fs.existsSync(path.join(ROOT, `assets/img/avatars/${a[0].img}.png`)), `crown ${n}'s set has a crowned avatar with its picture, never sold`);
}
check(!Tokens.owns('a-jewel-crowned-iceman'), 'the Jewel-Crowned Iceman is only for Jewel Crown holders');

if (fails.length) { console.error(`✗ Iceman extras: ${fails.length} problem(s)\n  ${fails.join('\n  ')}`); process.exit(1); }
console.log(`✓ Iceman extras: cutscene sockets for ${legendZones().length} Legends zones, counter, cosmetic-only, skip and reduced motion, engine + Journal wiring; crown ceremony once per crown, test chapter, Crown Room replay; zone-tile cameos; game-over and best reactions; crowned avatars`);
