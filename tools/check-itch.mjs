#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECK ITCH — the itch.io builds (tools/build-itch.mjs) still meet itch.io's HTML5 rules:
//    index.html at the top, ≤ 1,000 files, size limits, short case-safe names, every script,
//    style, picture and import a relative path that is inside the ZIP, and no links out of the game.
//  Built in memory (nothing written). Run by tools/test-all.mjs (every tools/check-*.mjs is).
// ─────────────────────────────────────────────────────────────
import { build } from './build-itch.mjs';

const GAMES = ['neon-snake', 'avalanche-run'];   // the games published on tcarcade.itch.io
let bad = 0;
for (const id of GAMES) {
  const { files, problems } = build(id);
  const html = files.get('index.html').toString();
  if (!/data-build="itch"/.test(html)) problems.push('index.html is not marked data-build="itch"');
  if (problems.length) { bad++; console.error(`✗ ${id}:\n  ${problems.join('\n  ')}`); }
  else console.log(`✓ ${id}: ${files.size} files`);
}
process.exit(bad ? 1 : 0);
