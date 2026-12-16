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
//    • the weekly featured shelf: three different items each week, the same for everyone, never prestige, crown or
//      bonus items; 25% off only in its week and never before the first sale week (so old balances don't change)
//    • weekly challenges: three of different kinds every week, counted from the token events, claimed once, only
//      when done, and paid whole inside the day's cap
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear(), key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Tokens, THEMES, SETS, RANKS, CHALLENGES, CHALLENGES_N, FEATURED_N, FEATURED_FROM, weekOf, weekEnds, salePrice, DAILY_CAP } = await import('../assets/js/tokens.js');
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

// ── seasonal items (Winter Festival) ──
const seasonal = C.filter((i) => i.season);
check(seasonal.length > 0, 'there should be seasonal items');
for (const i of seasonal) {
  check(!inSets.has(i.id), `${i.id}: seasonal items stay out of the collection sets (they can't be finished out of season)`);
  check(i.price > 0 && !i.prestige, `${i.id}: a seasonal item has a price and isn't prestige`);
}
{
  const RD = Date; let t = Date.UTC(2026, 6, 10);
  globalThis.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } };
  Store.addTokens(1000);
  check(seasonal.every((i) => !Tokens.canBuy(i.id)), 'seasonal items can\'t be bought out of season');
  t = Date.UTC(2026, 11, 10);
  check(seasonal.every((i) => Tokens.owns(i.id) || Tokens.canBuy(i.id)), 'seasonal items can be bought in season');
  globalThis.Date = RD;
}

// ── the week ──
for (let w = weekOf(FEATURED_FROM); w < weekOf(FEATURED_FROM) + 300; w++) {
  check(weekEnds(w) - weekEnds(w - 1) === 7 * 86400000 && new Date(weekEnds(w)).getUTCDay() === 1, `week ${w} should end on a Monday`);
  const f = Tokens.featured(w);
  check(f.length === FEATURED_N && new Set(f.map((i) => i.id)).size === FEATURED_N, `week ${w}: ${FEATURED_N} different featured items`);
  check(f.every((i) => i.price > 0 && !i.prestige && !i.crown && !i.bonus && !i.season), `week ${w}: only ordinary shelf items are featured`);
  check(JSON.stringify(Tokens._featured(w).map((i) => i.id)) === JSON.stringify(f.map((i) => i.id)), `week ${w}: the shelf must be the same every time`);
  const ch = Tokens.challenges(w);
  check(ch.length === CHALLENGES_N && new Set(ch.map((c) => c.what)).size === CHALLENGES_N, `week ${w}: ${CHALLENGES_N} challenges of different kinds`);
}
const sw = weekOf(FEATURED_FROM), item = Tokens.featured(sw)[0], mid = weekEnds(sw) - 3 * 86400000;
check(Tokens.pricePaid(item.id, mid) === salePrice(item.price) && salePrice(item.price) < item.price, 'a featured item costs 25% less in its week');
check(Tokens.pricePaid(item.id, FEATURED_FROM - 1) === item.price, 'nothing is on sale before the first sale week');
const other = Tokens.featured(sw + 1).find((i) => !Tokens.featured(sw).some((x) => x.id === i.id));
if (other) check(Tokens.pricePaid(other.id, mid) === other.price, 'an item not featured that week costs full price');
for (const c of CHALLENGES) check(c.n > 0 && c.reward > 0 && c.reward <= 50 && c.what in Tokens.EARN, `challenge ${c.id}: counts a token event and pays 1-50`);

// challenges: count, claim once, inside the cap
mem.clear();
const RealDate = Date;
let fakeNow = null;   // the site reads the day with new Date() and the week with Date.now(): fake both
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fakeNow ?? RealDate.now()])); } static now() { return fakeNow ?? RealDate.now(); } };
const day0 = weekEnds(sw) - 6 * 86400000 + 3600000;   // Monday 01:00 UTC of the first sale week
fakeNow = day0;
const goal = Tokens.challengeProgress()[0];
check(Tokens.claim(goal.id) === 0, 'an unfinished challenge can\'t be claimed');
for (let i = 0; i < goal.n; i++) Tokens.earn(goal.what);
const p0 = Tokens.challengeProgress()[0];
check(p0.done && !p0.claimed, `doing it ${goal.n} times finishes "${goal.text}"`);
fakeNow = day0 + 86400000;   // a fresh day, so the cap has room
const before = Tokens.earned();
check(Tokens.claim(goal.id) === goal.reward && Tokens.earned() === before + goal.reward, 'claiming pays the reward');
check(Tokens.claim(goal.id) === 0, 'a challenge is claimed only once');
const g2 = Tokens.challengeProgress()[1];
for (let i = 0; i < g2.n; i++) Tokens.earn(g2.what);
while (Tokens.leftToday() >= g2.reward) Store.addTokensToday(10);
check(Tokens.claim(g2.id) === 0 && !Tokens.challengeProgress()[1].claimed, 'with too little of the day\'s cap left the reward waits');
fakeNow = day0 + 2 * 86400000;
check(Tokens.claim(g2.id) === g2.reward, '...and can be claimed the next day');
fakeNow = weekEnds(sw) + 3600000;
check(Tokens.challengeProgress().every((c) => c.have === 0 && !c.claimed), 'a new week starts every challenge from zero');
fakeNow = null; globalThis.Date = RealDate;

if (fails.length) { console.error(`✗ shop: ${fails.length} problem(s)\n  ${fails.join('\n  ')}`); process.exit(1); }
const sale = C.filter((i) => !i.crown && !i.bonus && i.price > 0);
console.log(`✓ shop: ${sale.length} items for sale (🪙 ${sale.reduce((n, i) => n + i.price, 0).toLocaleString('en-GB')} for the lot), ${SETS.length} sets with ${SETS.filter((s) => s.bonus).length} bonuses, ${RANKS.length} collector ranks`);
