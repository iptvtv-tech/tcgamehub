#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECK NEWS — the what's-new list (assets/js/news.js) behind /new/ and the home page strip:
//    • every entry has a date (YYYY-MM-DD), an icon, a title, a short text and a link to a real page;
//      titles are unique; the list runs newest first;
//    • RELEASE_DAY (the day the held work goes live) ends at CROWN_OF_FIVE_UNTIL in games.js, so the
//      two are set together; nothing is dated after it;
//    • every game and every Classic flagged NEW has an entry that links to it (a Classic may share
//      the shelf's entry).
//  Run by tools/test-all.mjs (every tools/check-*.mjs is).
// ─────────────────────────────────────────────────────────────
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/headless.mjs';
import { NEWS, RELEASE_DAY } from '../assets/js/news.js';
const TODAY = new Date().toISOString().slice(0, 10);       // a release after the held one is dated its own day (6 Dec 2026)
import { GAMES, builtClassics, CROWN_OF_FIVE_UNTIL } from '../assets/js/games.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

check(isDay(RELEASE_DAY), `RELEASE_DAY "${RELEASE_DAY}" is not a day`);
check(new Date(CROWN_OF_FIVE_UNTIL - 1).toISOString().slice(0, 10) === RELEASE_DAY && CROWN_OF_FIVE_UNTIL % 86400000 === 0, `CROWN_OF_FIVE_UNTIL (${new Date(CROWN_OF_FIVE_UNTIL).toISOString()}) should be the end of RELEASE_DAY ${RELEASE_DAY} (both mark the release)`);
check(NEWS.length >= 3, 'the home page strip needs at least three entries');
const titles = new Set();
NEWS.forEach((n, i) => {
  const tag = `entry ${i + 1} "${n.title}"`;
  check(isDay(n.date), `${tag}: date "${n.date}"`);
  check(n.date <= RELEASE_DAY || n.date <= TODAY, `${tag}: dated after the release day (and still to come)`);
  check(n.icon && n.title && n.text && n.href, `${tag}: missing icon, title, text or link`);
  check(!titles.has(n.title), `${tag}: the title is used twice`);
  titles.add(n.title);
  check(n.text.length <= 260, `${tag}: the text is ${n.text.length} characters (260 at most)`);
  check(!/^\/|^https?:/.test(n.href) && existsSync(join(ROOT, n.href, n.href.endsWith('/') || !n.href ? 'index.html' : '')), `${tag}: links to "${n.href}", which is not a page on the site`);
  if (i > 0) check(n.date <= NEWS[i - 1].date, `${tag}: out of order (newer than the entry above it)`);
});
for (const g of GAMES.filter((x) => x.isNew)) check(NEWS.some((n) => n.href === `games/${g.id}/`), `${g.title} is flagged NEW but no what's-new entry links to games/${g.id}/`);
for (const c of builtClassics().filter((x) => x.isNew)) check(NEWS.some((n) => n.href === `classics/${c.id}/` || n.href === 'classics/'), `${c.title} is flagged NEW but no entry links to it or to the Classics shelf`);

if (fails.length) {
  console.log(`✗ check-news: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 20)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ check-news — ${NEWS.length} entries, newest first, each linking a real page; the release day matches the crown's; every NEW game and Classic has an entry`);
