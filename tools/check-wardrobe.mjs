#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  WARDROBE CHECK — the Iceman's Shop outfits (WARDROBE in assets/js/tokens.js).
//    node tools/check-wardrobe.mjs
//  Proves:
//    • every outfit is sold for tokens, has a picture (assets/img/wardrobe/<id>.png, 300 px wide, as tall
//      as its `h`) and is drawn by tools/brand/outfits.js, and every drawn outfit is on sale
//    • no outfit is gold or golden, and none is won by a crown or a crystal (golden characters are
//      crystal-only, never sold); item ids are unique across the whole Shop
//    • wearing one: Tokens.setOutfit only works for an outfit you own, setOutfit(null) takes it off, and the
//      Iceman's picture (keeper.js icemanImg) shows it, except crowned, where the Frost Crown stays on
//    • buying one costs exactly its price and never touches the tokens earned
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// a browser-like localStorage, so the site's own code runs as it does on a page
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear(), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Tokens, WARDROBE } = await import('../assets/js/tokens.js');
const { icemanImg } = await import('../assets/js/keeper.js');
const { Store } = await import('../assets/js/storage.js');
const src = fs.readFileSync(path.join(ROOT, 'tools/brand/outfits.js'), 'utf8');
const drawn = [...src.matchAll(/^\s*'(o-[a-z-]+)'\(ctx\)/gm)].map((m) => m[1]);

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

check(WARDROBE.length > 0, 'the wardrobe is empty');
const ids = Tokens.CATALOG.map((i) => i.id);
check(new Set(ids).size === ids.length, `Shop item ids must be unique (${ids.filter((x, i) => ids.indexOf(x) !== i).join(', ')})`);
for (const o of WARDROBE) {
  check(/^o-[a-z-]+$/.test(o.id), `${o.id}: outfit ids start with o-`);
  if (o.bonus) check(o.price === undefined && !Tokens.canBuy(o.id), `${o.id}: a set bonus has no price and can't be bought`);
  else check(Number.isInteger(o.price) && o.price > 0, `${o.id}: an outfit is sold for tokens (price ${o.price})`);
  check(!o.crown && !o.egg, `${o.id}: outfits are sold, never won by a crown or crystal`);
  check(!/gold/i.test(`${o.id} ${o.name} ${o.desc}`), `${o.id}: no gold outfits (golden characters are crystal-only)`);
  check(drawn.includes(o.id), `${o.id}: not drawn in tools/brand/outfits.js`);
  const png = path.join(ROOT, `assets/img/wardrobe/${o.id}.png`);
  if (check(fs.existsSync(png), `${o.id}: no picture (run node tools/brand/wardrobe.mjs)`)) {
    const b = fs.readFileSync(png), w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    check(w === 300 && h === o.h, `${o.id}: picture is ${w}×${h}, expected 300×${o.h} (re-run wardrobe.mjs and update h)`);
  }
}
for (const id of drawn) check(WARDROBE.some((o) => o.id === id), `${id}: drawn in outfits.js but not on sale in WARDROBE`);
for (const f of fs.readdirSync(path.join(ROOT, 'assets/img/wardrobe'))) check(WARDROBE.some((o) => `${o.id}.png` === f), `assets/img/wardrobe/${f}: no outfit uses it`);

// wearing and buying
const o = WARDROBE.find((x) => !x.bonus);
check(Tokens.outfit() === null && !icemanImg().includes('wardrobe/'), 'with no outfit the Iceman is plain');
check(!Tokens.setOutfit(o.id) && Tokens.outfit() === null, 'an outfit you don\'t own can\'t be worn');
check(!Tokens.buy(o.id), 'an outfit can\'t be bought without the tokens');
Store.addTokens(o.price);
const earned = Tokens.earned();
check(Tokens.buy(o.id) && Tokens.owns(o.id), 'buying an outfit with enough tokens works');
check(Tokens.balance() === 0 && Tokens.earned() === earned, 'buying costs exactly the price and leaves tokens earned alone');
check(!Tokens.buy(o.id), 'an outfit is bought only once');
check(Tokens.setOutfit(o.id) && Tokens.outfit()?.id === o.id, 'an owned outfit can be worn');
check(icemanImg().includes(`wardrobe/${o.id}.png`) && icemanImg().includes(`height="${o.h}"`), 'the Iceman\'s picture shows the outfit');
check(icemanImg('', true).includes('crowned-iceman.png'), 'the crowned Iceman keeps the Frost Crown on');
check(Tokens.setOutfit(null) && Tokens.outfit() === null && Tokens.owns(o.id), 'taking it off keeps it owned');

if (fails.length) { console.error(`✗ wardrobe: ${fails.length} problem(s)\n  ${fails.join('\n  ')}`); process.exit(1); }
console.log(`✓ wardrobe: ${WARDROBE.length} outfits (🪙 ${WARDROBE.reduce((n, x) => n + (x.price || 0), 0).toLocaleString('en-GB')} for the lot), each drawn, pictured and wearable`);
