#!/usr/bin/env node
// The Classics shelf's sections: every CLASSICS entry names a section from CLASSIC_SHELVES, section ids are
// unique, and /classics/ shows every section that has a game, in order (tools/build-pages.mjs groups by `shelf`).
import { readFileSync } from 'node:fs';
import { CLASSICS, CLASSIC_SHELVES } from '../assets/js/games.js';

let fails = 0;
const fail = (msg) => { fails++; console.log('  ✗ ' + msg); };
const ids = CLASSIC_SHELVES.map((s) => s.id);
if (new Set(ids).size !== ids.length) fail('CLASSIC_SHELVES ids repeat');
for (const s of CLASSIC_SHELVES) if (!s.title || !s.icon || !s.blurb) fail(`shelf ${s.id} needs a title, icon and blurb`);
for (const c of CLASSICS) if (!ids.includes(c.shelf)) fail(`${c.id}: shelf '${c.shelf}' is not one of ${ids.join(', ')}`);
const page = readFileSync(new URL('../classics/index.html', import.meta.url), 'utf8');
let at = -1;
for (const s of CLASSIC_SHELVES) {
  const games = CLASSICS.filter((c) => c.shelf === s.id);
  const i = page.indexOf(`<section class="classics-shelf" id="${s.id}">`);
  if (!games.length) { if (i >= 0) fail(`/classics/ shows the empty ${s.id} section`); continue; }
  if (i < 0) { fail(`/classics/ has no ${s.id} section (rebuild with node tools/build-pages.mjs)`); continue; }
  if (i < at) fail(`/classics/ shows ${s.id} out of order`);
  at = i;
  const end = page.indexOf('</section>', i);
  for (const c of games) if (!page.slice(i, end).includes(`classics/${c.id}/`) && !c.soon) fail(`${c.id} is not in the ${s.id} section of /classics/`);
}
console.log(fails ? `classic shelves: ${fails} problem(s)` : `classic shelves: ${CLASSICS.length} classics in ${new Set(CLASSICS.map((c) => c.shelf)).size} sections ✓`);
process.exit(fails ? 1 : 0);
