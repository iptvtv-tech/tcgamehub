#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BENCHMARK — a bot plays every level of every game headless (tools/lib/headless.mjs) and
//  scores it on the same scorecard. Each game describes how to play it in games/<id>/bench.mjs
//  (the "contract" below); games without one are listed as "no bot yet".
//
//    node tools/bench.mjs                      every game with a bench.mjs
//    node tools/bench.mjs --games=a,b          only these
//    node tools/bench.mjs --zone=3             one zone's games (GitHub runs the zones side by side)
//    node tools/bench.mjs --seeds=5            expert runs per level (default 3); the average-bot
//                                              curve uses --curve-seeds (default 6)
//    node tools/bench.mjs --skills=0.3,0.8     the other skills the curve is also played at
//                                              (default 0.3,0.8; --skills=none for a quick run),
//                                              --sweep-seeds runs each (default 4)
//    node tools/bench.mjs --summary=FILE       also write the scorecard as markdown tables
//                                              (GitHub: --summary="$GITHUB_STEP_SUMMARY")
//
//  HARD RULES — the same for every game and every zone, now and in future. Any failure exits 1.
//    finishable   an expert bot that makes one real mistake (a crash, a fall, a lost ball)
//                 still finishes the level, started straight from that level (as a checkpoint
//                 or a repeat does), with unlimited lives
//    rules hold   the game's own invariants (in bounds, speed caps, counts add up) hold after
//                 every engine step, and nothing is NaN
//    never stuck  while in play, progress() moves at least once every `stuck` seconds
//    no crash     no exception from the game's code
//
//  DIFFICULTY STANDARD (zoneBand and CURVE in assets/js/games.js; judged in tools/lib/standard.mjs).
//  The band is ENFORCED (owner's choice, 11 Dec 2026): a game out of its band exits 1 too. The
//  curve rules, the sweep and the Legends rates are reported only.
//    share        the share of the game an average bot (skill 0.55) clears in one run: from level 1
//                 with 3 lives, adding up the lives it loses level by level (an unfinished level
//                 counts as 3 more); bonus rounds cost nothing. Compared with the zone's band, or
//                 with an owner-approved exception: `band: { lo?, hi?, why }` in the game's bench.mjs.
//    curve rules  level 1 ≤ CURVE.firstLevel lives; no level more than CURVE.wallStep above the
//                 average of the two before it (levels in `bosses` excepted); the last three levels
//                 at least CURVE.climb above the first three; no level over CURVE.ceiling.
//    sweep        the curve is also played at --skills (0.3 and 0.8), to see whether the game or
//                 the bot is the cause: a bot whose lives a level barely move with skill (the weakest
//                 bot losing no more than 1.25 × the strongest's + 0.1) can't measure yet,
//                 and neither can one whose expert loses lives of its own (more than 0.5 a level
//                 besides its one mistake). Bots use the shared player model, tools/lib/player.mjs.
//    Legends      the crystal run: how often levels 1–15 come out flawless for the expert (wanted:
//                 at least half its runs) and for the average bot (wanted: at most 1 in 10).
//
//  CONTRACT — games/<id>/bench.mjs:
//    export default {
//      levels: 20,                       // levels to play (default: the game's finalLevel, else 20)
//      limit: (level) => 240,            // seconds a level may take the expert bot (default 300)
//      stuck: 60,                        // seconds without progress() moving = stuck (default 60)
//      progress: (g, s) => number,       // rises as the player gets somewhere (docked, eaten, x…)
//      invariants: (g, s) => string|null,// a broken rule, described; null when all is well
//      bot: (g, s, b) => void,           // called before every engine step while in play: steer
//                                        //   with s.hold([...]), s.keyDown/keyUp, s.pointerDown/
//                                        //   Move/Up, s.tap, or the game's own methods.
//                                        //   b.skill 0..1 (1 = expert), b.rand() its own dice,
//                                        //   b.t seconds into the level, b.mem a scratch object.
//                                        //   Turn skill into play with the shared player model
//                                        //   (tools/lib/player.mjs: reaction, attention, look-ahead,
//                                        //   aim, slips, noticing) so 0.55 is the same player in
//                                        //   every game
//      mistake: (g, s, b) => boolean,    // make one REAL mistake now (crash into something, fall);
//                                        //   return true once it is under way (optional)
//      bosses: [5, 10, 15],              // (optional) boss levels: may rise up to the ceiling
//      puzzle: 'why',                    // (optional) undo/restart makes slips free, so lives can't
//                                        //   measure it: the band verdict reads "puzzle"
//      measure: () => ({ name, levels: [{ L, show }], notes: [], hard: (row) => 0..1 }),
//                                        // (optional, for a puzzle) how hard each level is by the
//                                        //   game's own yardstick (Sunken Tomb: moves on the way out
//                                        //   that ruin it; Obsidian Bridge: budget room), its notes
//                                        //   (the game's own curve rules) among the curve notes
//      wip: 'why',                       // (optional) the bot isn't good enough yet: skipped and
//                                        //   listed as "bot in progress" unless named with --games
//      curveSeeds: 24,                   // (optional) runs per level for the average bot's curve,
//                                        //   when the game's levels differ a lot from run to run
//                                        //   (at least --curve-seeds)
//    };
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadGame, ROOT, STEP } from './lib/headless.mjs';
import { bandFor, verdictFor, outOfBand, livesPerLevel, respondsToSkill } from './lib/standard.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const SEEDS = +(args.seeds || 3);
const CURVE_SEEDS = Math.max(SEEDS, +(args['curve-seeds'] || 6));   // the difficulty curve needs more runs to be steady
const SWEEP_SEEDS = +(args['sweep-seeds'] || 4);
const SWEEP = args.skills === 'none' ? [] : String(args.skills || '0.3,0.8').split(',').map(Number).filter((x) => x > 0 && x < 1);
const { SLOTS, zoneBand, CURVE } = await import(pathToFileURL(path.join(ROOT, 'assets/js/games.js')).href);
let ids = SLOTS.filter((s) => s.game && (!args.zone || s.zone.n === +args.zone)).map((s) => ({ id: s.game.id, zone: s.zone.n, title: s.game.title, legend: s.legendSlot }));
if (args.games) {
  const want = String(args.games).split(',');
  // a game still being built (not in games.js yet, or the template) can be benched by name
  const extra = want.filter((w) => !ids.some((g) => g.id === w) && fs.existsSync(path.join(ROOT, 'games', w, 'game.js'))).map((id) => ({ id, zone: '–', title: id, legend: false }));
  ids = [...ids.filter((g) => want.includes(g.id)), ...extra];
}

const EXPERT = 1, AVERAGE = 0.55, LIVES = 3, CRYSTAL_LEVELS = 15;

function dice(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Play one level with a bot. */
function play(G, B, level, seed, skill, withMistake) {
  const s = G.start({ seed: seed * 7919 + level * 31 + (withMistake ? 1 : 0), level, unlimited: true });
  const g = s.game;
  const b = { skill, rand: dice(seed * 104729 + level), t: 0, level, mem: {} };
  const limit = B.limit ? B.limit(level) : 300;
  const stuckAfter = B.stuck ?? 60;
  let mistakeDone = !withMistake || !B.mistake || s.bonus, livesAtMistake = null;
  let lastProg = safe(() => B.progress(g, s)), lastMove = 0, playT = 0;
  const steps = Math.round(limit / STEP);
  for (let i = 0; i < steps; i++) {
    if (s.state === 'playing') {
      b.t = playT;
      if (!mistakeDone && playT > 2) {
        if (B.mistake(g, s, b)) { mistakeDone = true; livesAtMistake = s.livesLost; }
      } else B.bot(g, s, b);
    } else if (B.letGo) s.hold([]);                     // a lost life or a banner: let go of the controls
    s.tick();
    if (s.cleared) return { cleared: true, secs: s.time, deaths: s.livesLost, mistakeCost: livesAtMistake == null ? null : s.livesLost - livesAtMistake };
    if (s.state === 'over') return { cleared: false, secs: s.time, deaths: s.livesLost, error: 'the run ended (game over) during the level' };
    if (s.state !== 'playing') continue;
    playT += STEP;
    const bad = B.invariants?.(g, s) || (Number.isFinite(s.score) ? null : `score is ${s.score}`);
    if (bad) return { cleared: false, secs: s.time, deaths: s.livesLost, broken: bad };
    if (s.bonus) continue;                                   // bonus rounds end on their own timer
    const p = B.progress(g, s);
    if (p !== lastProg) { lastProg = p; lastMove = playT; }
    else if (playT - lastMove > stuckAfter) return { cleared: false, secs: s.time, deaths: s.livesLost, stuck: `no progress for ${stuckAfter} s (progress stuck at ${fmt(p)})` };
  }
  return { cleared: false, secs: s.time, deaths: s.livesLost, timeout: `not finished after ${limit} s (progress ${fmt(safe(() => B.progress(g, s)))})` };
}
const safe = (f) => { try { return f(); } catch { return NaN; } };
const fmt = (v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v));
const pct = (x) => `${Math.round(x * 100)}%`;

/** Play one skill's curve: for each level, lives lost on average (+3 for an unfinished level) and how often it was flawless. */
function curve(G, B, levels, skill, seeds, fails) {
  return levels.map(({ L, bonus }) => {
    let lives = 0, flawless = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      let a;
      try { a = play(G, B, L, seed, skill, false); } catch (e) { a = { cleared: false, deaths: 0, error: `crashed: ${String(e.message || e).split('\n')[0].slice(0, 140)}` }; }
      lives += a.deaths + (a.cleared ? 0 : LIVES);              // an unfinished level counts as 3 more lives
      if (a.cleared && !a.deaths) flawless++;
      if (!a.cleared && (a.broken || a.error)) fails.push(`level ${L} seed ${seed} (skill ${skill} bot): ${a.broken ? `rule broken — ${a.broken}` : a.error}`);
    }
    return { L, bonus, lives: lives / seeds, flawless: flawless / seeds };
  });
}

/** The share of the game cleared in one run: levels before the one where the lives lost reach 3. */
function runShare(rows, top) {
  let lost = 0;
  for (const r of rows) {
    if (r.L > top || r.bonus) continue;
    if (lost + r.lives >= LIVES) return (r.L - 1) / top;
    lost += r.lives;
  }
  return 1;
}

/** The curve rules (CURVE in games.js), checked on the average bot's curve. */
function curveBreaks(rows, B) {
  const normal = rows.filter((r) => !r.bonus), out = [], bosses = B.bosses || [];
  if (normal[0] && normal[0].L === 1 && normal[0].lives > CURVE.firstLevel) out.push(`level 1 costs ${normal[0].lives.toFixed(1)}`);
  const walls = [];
  for (let i = 1; i < normal.length; i++) {
    const prev = normal.slice(Math.max(0, i - 2), i), before = prev.reduce((a, r) => a + r.lives, 0) / prev.length;
    if (!bosses.includes(normal[i].L) && normal[i].lives - before > CURVE.wallStep) walls.push(`L${normal[i].L} (${normal[i].lives.toFixed(1)} after ${before.toFixed(1)})`);
  }
  if (walls.length) out.push(`${walls.length > 1 ? 'walls' : 'wall'} at ${walls.join(', ')}`);
  const over = normal.filter((r) => r.lives > CURVE.ceiling);
  if (over.length) out.push(`over the ceiling at ${over.map((r) => `L${r.L} (${r.lives.toFixed(1)})`).join(', ')}`);
  if (!B.puzzle && normal.length >= 6) {
    const avg = (xs) => xs.reduce((a, r) => a + r.lives, 0) / xs.length;
    const climb = avg(normal.slice(-3)) - avg(normal.slice(0, 3));
    if (climb < CURVE.climb) out.push(`no climb (+${climb.toFixed(1)})`);
  }
  return out;
}

/** How often levels 1–15 come out flawless in a row: the product of each level's flawless rate. */
const crystalRate = (rows) => rows.filter((r) => r.L <= CRYSTAL_LEVELS).reduce((p, r) => p * r.flawless, 1);

const t0 = Date.now();
const card = [];            // one row per game for the summary
let hardFails = 0;
const bandFails = [];       // games out of their band (enforced from 11 Dec 2026)
const missing = [], wip = [];
for (const { id, zone, title, legend } of ids) {
  const file = path.join(ROOT, 'games', id, 'bench.mjs');
  if (!fs.existsSync(file)) { missing.push(id); continue; }
  const g0 = Date.now();
  const B = (await import(pathToFileURL(file).href)).default;
  if (B.wip && !String(args.games || '').split(',').includes(id)) { wip.push(`${id} (${B.wip})`); continue; }
  const G = await loadGame(id);
  const probe = G.start({ level: 1 });
  const top = B.levels ?? G.def.finalLevel ?? 20;
  const levels = Array.from({ length: top }, (_, i) => i + 1);
  if (G.def.secretLevel && !levels.includes(G.def.secretLevel)) levels.push(G.def.secretLevel);
  const fails = [];
  // hard rules: the expert, one real mistake, every level
  const expert = levels.map((L) => {
    const bonus = probe.isBonusLevel(L);
    let ok = 0, secs = 0, extra = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      let r;
      try { r = play(G, B, L, seed, EXPERT, true); } catch (e) { r = { cleared: false, error: `crashed: ${String(e.message || e).split('\n')[0].slice(0, 140)}` }; }
      if (r.cleared) { ok++; secs += r.secs; }
      else fails.push(`level ${L}${bonus ? ' (bonus)' : ''} seed ${seed}: ${r.broken ? `rule broken — ${r.broken}` : r.stuck || r.timeout || r.error}`);
      extra += Math.max(0, (r.deaths || 0) - 1);                // lives the expert loses besides its one mistake
    }
    return { L, bonus, ok, secs: ok ? secs / ok : null, extra: extra / SEEDS };
  });
  // difficulty: the average bot's curve (also played at the sweep skills); bonus rounds and the secret level aside
  const secret = G.def.secretLevel, runTop = secret && secret <= top ? secret - 1 : top;   // a run is the levels before the secret one
  const played = expert.filter((r) => !r.bonus && r.L <= runTop).map(({ L, bonus }) => ({ L, bonus }));
  const avg = curve(G, B, played, AVERAGE, Math.max(CURVE_SEEDS, B.curveSeeds || 0), fails);
  const sweep = SWEEP.map((sk) => { const c = curve(G, B, played, sk, SWEEP_SEEDS, fails); return { skill: sk, share: runShare(c, runTop), lives: livesPerLevel(c) }; });
  const share = runShare(avg, runTop);
  // an owner-approved exception (`band: { lo?, hi?, why }` in the game's bench.mjs) widens its zone's band
  const zb = typeof zone === 'number' ? zoneBand(zone) : null, band = bandFor(zoneBand, zone, B.band);
  const verdict = verdictFor(share, band, B.puzzle), off = outOfBand(verdict);
  const breaks = curveBreaks(avg, B);
  // a puzzle's own yardstick: how hard each level is, and its curve notes
  const M = B.puzzle && B.measure ? await B.measure() : null;
  if (M) breaks.push(...M.notes);
  // the expert should hardly ever lose a life of its own: if it does, the curve measures the bot, not the game
  const expertExtra = expert.filter((r) => !r.bonus).reduce((a, r) => a + r.extra, 0) / Math.max(1, expert.filter((r) => !r.bonus).length);
  if (expertExtra > 0.5) breaks.push(`the expert bot loses ${expertExtra.toFixed(1)} lives a level besides its mistake: strengthen it before trusting the curve`);
  const shares = [...sweep, { skill: AVERAGE, share, lives: livesPerLevel(avg) }].sort((a, b) => a.skill - b.skill);
  const lo = shares[0], hi = shares[shares.length - 1];
  // (lives can't measure an undo puzzle, so neither can a skill sweep of them)
  if (!B.puzzle && sweep.length && lo.share >= 1) breaks.push(`no run ends even at skill ${lo.skill}`);
  else if (!B.puzzle && sweep.length && !respondsToSkill(lo.lives, hi.lives)) breaks.push(`the bot barely responds to skill (${lo.lives.toFixed(2)} lives a level at ${lo.skill}, ${hi.lives.toFixed(2)} at ${hi.skill})`);
  let crystal = null;
  if (legend) {
    const exp = curve(G, B, played.filter((r) => r.L <= CRYSTAL_LEVELS), EXPERT, SEEDS, fails);
    crystal = { expert: crystalRate(exp), average: crystalRate(avg) };
    if (crystal.expert < 0.5) breaks.push(`crystal: expert flawless in ${pct(crystal.expert)} of runs (wanted at least 50%)`);
    if (crystal.average > 0.1) breaks.push(`crystal: average bot flawless in ${pct(crystal.average)} of runs (wanted at most 10%)`);
  }
  const secs = ((Date.now() - g0) / 1000).toFixed(0);
  hardFails += fails.length ? 1 : 0;
  if (off) bandFails.push(`${id} ${verdict}: clears ${pct(share)} in one run, band ${pct(band.lo)}–${pct(band.hi)}`);
  console.log(`${fails.length || off ? '✗' : '✓'} ${id}  zone ${zone}  (${secs}s)  levels ${levels[0]}–${levels[levels.length - 1]} · clears ${pct(share)} in one run${band ? ` (zone band ${pct(zb.lo)}–${pct(zb.hi)}${band.approved ? `, owner-approved ${pct(band.lo)}–${pct(band.hi)}` : ''}: ${verdict})` : ''}${sweep.length ? ` · ${shares.map((x) => `${pct(x.share)} at ${x.skill}`).join(', ')}` : ''}`);
  console.log(`    lives lost per level (average bot): ${avg.map((r) => `${r.L}:${r.lives.toFixed(1)}`).join(' ')}`);
  if (M) console.log(`    ${M.name}: ${M.levels.map((r) => `${r.L}:${r.show}`).join(' ')}`);
  for (const b of breaks) console.log(`    · ${b}`);
  for (const f of fails.slice(0, 10)) console.log(`    ${f}`);
  if (fails.length > 10) console.log(`    … and ${fails.length - 10} more`);
  if (fails.length && process.env.GITHUB_ACTIONS) console.log(`::error title=benchmark ${id}::${fails.slice(0, 6).join('%0A')}`);
  if (off) console.log(`    ✗ out of band (${verdict}): retune the game, or the owner approves an exception (\`band: { lo?, hi?, why }\` in its bench.mjs)`);
  if (off && process.env.GITHUB_ACTIONS) console.log(`::error title=benchmark ${id} out of band::clears ${pct(share)} in one run, band ${pct(band.lo)}–${pct(band.hi)} (${verdict})`);
  card.push({ id, title, zone, ok: !fails.length, fails: fails.length, levels: `${levels[0]}–${levels[levels.length - 1]}`,
    share, shares, band, verdict, breaks, crystal, spark: M ? M.levels.map((r) => M.hard(r) * CURVE.ceiling) : avg.map((r) => r.lives) });
}

const mins = ((Date.now() - t0) / 60000).toFixed(1);
const inBand = card.filter((c) => c.verdict === 'in band').length, judged = card.filter((c) => c.band && c.verdict !== 'puzzle').length;
console.log(`\n${card.length - hardFails}/${card.length} games pass every hard rule in ${mins} min${hardFails ? ` — ${hardFails} need a look` : ''}`);
console.log(`difficulty standard: ${inBand}/${judged} games in their zone's band${bandFails.length ? ` — OUT OF BAND (fails): ${bandFails.join('; ')}` : ''}; ${card.filter((c) => !c.breaks.length).length}/${card.length} with no curve-rule notes (reported only)`);
if (missing.length) console.log(`no bot yet (${missing.length}): ${missing.join(', ')}`);
if (wip.length) console.log(`bot in progress, not run (${wip.length}): ${wip.join('; ')}`);

if (args.summary) {
  const bars = '▁▂▃▄▅▆▇█';
  const spark = (xs) => xs.map((x) => bars[Math.min(7, Math.round((Math.min(x, CURVE.ceiling) / CURVE.ceiling) * 7))]).join('');
  const lines = [
    `## Benchmark scorecard${args.zone ? `, zone ${args.zone}` : ''}`,
    '',
    `Hard rules (finishable after a mistake, rules hold, never stuck, no crash): **${card.length - hardFails}/${card.length} games pass**.`,
    '',
    '| Zone | Game | Hard rules | Levels |',
    '| --- | --- | --- | --- |',
    ...card.map((c) => `| ${c.zone} | ${c.title} | ${c.ok ? '✅ pass' : `❌ ${c.fails} problem(s)`} | ${c.levels} |`),
    '',
    '## Difficulty standard (the band is enforced; curve notes are reported)',
    '',
    `Share of the game an average player (bot skill ${AVERAGE}) clears in one run of ${LIVES} lives, against the zone's band. **${inBand}/${judged} games in band${bandFails.length ? `; ${bandFails.length} out of band (fails)` : ''}.** Curve: lives lost per level, ▁ none to █ the ${CURVE.ceiling}-life ceiling or more (🧩 puzzles: each level by the game's own yardstick, ▁ easy to █ hard).`,
    '',
    `| Zone | Game | Clears in one run${SWEEP.length ? ` (${shares0().join(' · ')})` : ''} | Band | Verdict | Curve | Notes |`,
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...card.map((c) => `| ${c.zone} | ${c.title} | ${c.shares.map((x) => pct(x.share)).join(' · ')} | ${c.band ? `${pct(c.band.lo)}–${pct(c.band.hi)}${c.band.approved ? ' (owner-approved)' : ''}` : '–'} | ${c.verdict === 'in band' ? '✅ in band' : c.verdict === 'puzzle' ? '🧩 puzzle' : c.verdict === '–' ? '–' : `❌ ${c.verdict}`} | ${spark(c.spark)} | ${c.breaks.join('; ') || '—'} |`),
    '',
    missing.length ? `No bot yet (${missing.length}): ${missing.join(', ')}` : 'Every game has a bot.',
    wip.length ? `Bot in progress, not run (${wip.length}): ${wip.join('; ')}` : '',
    '',
  ];
  fs.appendFileSync(args.summary, lines.join('\n'));
}
function shares0() { return [...SWEEP, AVERAGE].sort((a, b) => a - b).map((x) => `skill ${x}`); }
process.exit(hardFails || bandFails.length ? 1 : 0);
