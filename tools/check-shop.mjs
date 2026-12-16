#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SHOP CHECK — the Token Shop's rules (assets/js/tokens.js), with the site's own code.
//    node tools/check-shop.mjs
//  Proves:
//    • every item id is unique; everything for sale has a whole-number price; nothing sold is gold or golden
//      (golden characters are crystal-only), nor won by a crown
//    • prestige items cost 750 or more; every theme has its CSS in site.css
//    • the collection book: every set has items, and each set bonus is in no set, has no price, can't be bought,
//      and isn't gold
//    • a set bonus is won the moment the set is finished, is written into `owned` (so it stays when the set
//      grows later or the bonus is carried by a Legend code), and is never won early
//    • collector ranks climb with tokens earned and never drop when tokens are spent
//    • buying never touches the tokens earned, and the balance is earned minus the prices of what you own
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear(), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Tokens, THEMES, SETS, RANKS } = await import('../assets/js/tokens.js');
const { Store } = await import('../assets/js/storage.js');
const css = fs.readFileSync(path.join(ROOT, 'assets/css/site.css'), 'utf8');

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const C = Tokens.CATALOG;

// ── the catalogue ──
const ids = C.map((i) => i.id);
check(new Set(ids).size === ids.length, `item ids must be unique (${ids.filter((x, i) => ids.indexOf(x) !== i).join(', ')})`);
for (const i of C) {
  if (i.crown || i.bonus) continue;
  check(Number.isInteger(i.price) && i.price >= 0, `${i.id}: price must be a whole number (${i.price})`);
  check(!/gold/i.test(`${i.id} ${i.name}`), `${i.id}: nothing gold is sold (golden characters are crystal-only)`);
  if (i.prestige) check(i.price >= 750, `${i.id}: a prestige item should cost 750 or more (${i.price})`);
}
for (const t of THEMES) if (t.id !== 'classic') check(css.includes(`:root[data-theme="${t.id}"]`), `theme ${t.id}: no CSS in site.css`);

// ── the collection book ──
const inSets = new Set(SETS.flatMap((s) => s.items().map((i) => i.id)));
for (const s of SETS) {
  check(s.items().length > 0, `set ${s.id} is empty`);
  if (!s.bonus) continue;
  const b = C.find((i) => i.id === s.bonus);
  if (!check(!!b, `set ${s.id}: bonus ${s.bonus} is not in the catalogue`)) continue;
  check(b.bonus === s.id, `${b.id}: should say bonus: '${s.id}'`);
  check(b.price === undefined && !b.crown && !b.prestige, `${b.id}: a set bonus has no price and is not a crown or prestige item`);
  check(!inSets.has(b.id), `${b.id}: a bonus can't be part of a set`);
  check(!/gold/i.test(`${b.id} ${b.name} ${b.desc || ''}`), `${b.id}: no gold bonuses`);
}
for (const i of C.filter((x) => x.bonus)) check(SETS.some((s) => s.bonus === i.id), `${i.id}: a bonus item no set wins`);

// buy every set but the wardrobe's last outfit: no bonus early; then the last one wins it
const W = SETS.find((s) => s.id === 'wardrobe'), wItems = W.items(), last = wItems.at(-1);
Store.addTokens(wItems.reduce((n, i) => n + i.price, 0));
const earned0 = Tokens.earned(), rank0 = Tokens.rank().rank.name;
check(!Tokens.buy(W.bonus), 'a set bonus can\'t be bought');
for (const i of wItems.slice(0, -1)) check(Tokens.buy(i.id), `couldn't buy ${i.id}`);
check(!Tokens.owns(W.bonus) && !Tokens.setProgress(W).done, 'a bonus is never won before the set is finished');
check(Tokens.buy(last.id), `couldn't buy ${last.id}`);
check(Tokens.owns(W.bonus) && !!Store.owned()[W.bonus], 'finishing the set wins its bonus, written into owned');
check(Tokens.balance() === 0 && Tokens.earned() === earned0, 'buying costs exactly the prices and leaves tokens earned alone');
check(Tokens.rank().rank.name === rank0, 'spending never changes the collector rank');
check(Tokens.grantBonuses().length === 0, 'a bonus is won only once');

// a bonus stays won when the set later grows (owned only ever grows)
const grown = { ...W, items: () => [...wItems, { id: 'o-future', price: 100 }] };
check(Tokens.setProgress(grown).won, 'a won bonus stays won when a new item joins its set');

// ── collector ranks ──
check(RANKS[0].at === 0 && RANKS.every((r, i) => i === 0 || r.at > RANKS[i - 1].at), 'ranks start at 0 and climb');
for (let e = 0; e <= 30000; e += 250) {
  const { rank, next } = Tokens.rank(e);
  check(e >= rank.at && (!next || e < next.at), `rank for ${e} earned is wrong (${rank.name})`);
}

if (fails.length) { console.error(`✗ shop: ${fails.length} problem(s)\n  ${fails.join('\n  ')}`); process.exit(1); }
const sale = C.filter((i) => !i.crown && !i.bonus && i.price > 0);
console.log(`✓ shop: ${sale.length} items for sale (🪙 ${sale.reduce((n, i) => n + i.price, 0).toLocaleString('en-GB')} for the lot), ${SETS.length} sets with ${SETS.filter((s) => s.bonus).length} bonuses, ${RANKS.length} collector ranks`);
