#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECK SEEDED — gameplay randomness comes only from the seeded dice.
//
//  The Daily Challenge gives every player the same game because all gameplay randomness comes
//  from the seeded s.rng (or dice seeded from it); Math.random is for looks and sound only
//  (smoke, sparks, starfields, notes). A game that rolls Math.random for gameplay plays a
//  different Daily Challenge for each player, and its benchmark fails at random (Neon Drift's
//  rivals did, found 30 Nov 2026).
//
//  For every game with a benchmark bot (games/<id>/bench.mjs), the expert bot plays three of
//  its levels (the second, the middle one and the last) for 30 s, one real mistake included,
//  twice: once with Math.random always 0 and once always 0.9999. Its progress, score and lives
//  must match second by second; any difference means Math.random changed the game.
//
//    node tools/check-seeded.mjs               every game with a bot
//    node tools/check-seeded.mjs --games=a,b   only these
//
//  Run by tools/test-all.mjs (every tools/check-*.mjs is).
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadGame, ROOT } from './lib/headless.mjs';
import { botPlay } from './lib/bot-play.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const only = args.games ? String(args.games).split(',') : null;
const SECS = 30, LOW = 0, HIGH = 0.9999;

const realRandom = Math.random;
const quiet = { warn: console.warn, error: console.error };

/** One level played by the expert bot with Math.random fixed at `value`: a line per second. */
function playWith(G, B, level, value) {
  Math.random = () => value;
  console.warn = console.error = () => {};      // a missing WebGL in Node says so; not this check's business
  try {
    const trace = [];
    let n = 0;
    const r = botPlay(G, B, { level, seed: 1, mistake: true, limit: SECS, each(g, s) {
      if (++n % 120 === 0) trace.push(`${JSON.stringify(B.progress ? B.progress(g, s) : null)}|${s.score}|${s.livesLost}`);
      return null;
    } });
    trace.push(`end ${r.cleared}/${r.deaths}/${r.secs.toFixed(3)}`);
    return trace;
  } finally {
    Math.random = realRandom;
    Object.assign(console, quiet);
  }
}

const ids = fs.readdirSync(path.join(ROOT, 'games')).sort()
  .filter((id) => !id.startsWith('_') && (!only || only.includes(id)) && fs.existsSync(path.join(ROOT, 'games', id, 'bench.mjs')));
const fails = [], skipped = [];
let played = 0;
for (const id of ids) {
  const B = (await import(pathToFileURL(path.join(ROOT, 'games', id, 'bench.mjs')).href)).default;
  if (B.wip && !only) { skipped.push(id); continue; }
  const G = await loadGame(id);
  const top = B.levels ?? G.def.finalLevel ?? 20;
  for (const level of [...new Set([Math.min(2, top), Math.ceil(top / 2), top])]) {
    let low, high;
    try { low = playWith(G, B, level, LOW); high = playWith(G, B, level, HIGH); }
    catch (e) { fails.push(`${id} level ${level}: crashed — ${String(e.message || e).split('\n')[0].slice(0, 140)}`); continue; }
    played++;
    const at = low.findIndex((line, i) => line !== high[i]);
    if (at >= 0) fails.push(`${id} level ${level}: the game plays differently when Math.random changes (${at < low.length - 1 ? `from about ${at + 1} s in` : 'at the end'}) — gameplay must roll the seeded s.rng (or dice seeded from it); Math.random is for looks and sound only`);
  }
}

if (fails.length) {
  console.log(`✗ check-seeded: ${fails.length} problem(s)`);
  for (const f of fails) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ check-seeded — ${played} levels of ${ids.length - skipped.length} games play the same whatever Math.random says${skipped.length ? ` (bot in progress: ${skipped.join(', ')})` : ''}`);
