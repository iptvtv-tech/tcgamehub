// node games/sunken-tomb/test.mjs
// Plays the real Sunken Tomb headless (tools/lib/headless.mjs) and proves:
//   1 · every chamber can be escaped after a real mistake: the benchmark's player takes a few wrong
//       steps (shoving stones about) and presses RESTART, or walks into a trap (one life), then
//       escapes, with the rules checked after every step; and an average player who takes wrong
//       steps and UNDOes them escapes too. Nothing in chambers 1–5 costs a life
//   2 · walking and pushing: a wall stops him (a bump, not a move); a push moves a stone one tile;
//       never two stones at once, never a stone into a wall, onto the stairs or into a shut door
//   3 · plates and doors: a stone (or he) on the plate opens its door, off it the door shuts again,
//       every plate of the letter is needed, and a door never shuts on him or on a stone
//   4 · water and ice: water next to him freezes when he arrives (also while he slides); he can never
//       walk into water; he and the stones slide on ice until a wall, a stone or dry floor stops them;
//       a stone pushed (or sliding) into water sinks and the tile becomes floor, which never slides
//   5 · UNDO and RESTART: UNDO takes back one move exactly (ice and sunk stones too), as many as you
//       like; RESTART puts the chamber back as it began; both are free (no life, the counter goes
//       back); Z and R on the keyboard do the same
//   6 · moves: a move shows tile by tile; moves pressed while one is showing wait their turn (at most
//       two); a bump never counts
//   7 · points and stars: at par three stars and the bonus; a third over par two; more, one
//   8 · the picture: a frame draws without an error at the start, mid-push, mid-slide, while a stone
//       sinks, and after the escape, on desktop and on a phone
//   9 · phone controls: the D-pad, UNDO and RESTART sit inside the picture, below the chamber and
//       clear of the screen's side edges, each tap hits its own button; a swipe or a tap on the tile
//       beside him steps him there; a finger that slides off a D-pad button moves him once only
//  10 · TRAPS (section 2) on the beat, every third move: spikes are up only then, and catch him only
//       then; a dart flies along its row to the first wall, closed door, stone or boulder, and a stone
//       shields him; a boulder set going by a flagstone rolls from the next move, one tile a move,
//       stops against anything solid, sinks into water, presses a plate it stops on, and crushes him
//       if it rolls into him; a pushed boulder rolls on that way; a rolling one cannot be pushed; a
//       spring floods the open floor next to its water, never his tile or a stone's, and ice holds it
//       back. Caught, he loses exactly one life and steps back to just before that move (it does not
//       count); UNDO takes back trips, rolls and floods
//  11 · LIGHT (section 3): a sun window's beam crosses open floor and water, lights a crystal, and
//       stops at walls, stones and the Iceman (his shadow); a light door is open only while the crystal
//       is lit, and never shuts on him; '/' and '\' turn the beam the right ways; pushing against a
//       mirror turns it (it never moves, nor does he, and it counts as a move); a stone can't be pushed
//       into a mirror; sunlight melts ice at once, so water in the beam can't stay frozen, except in
//       his shadow; UNDO turns a mirror back
//  12 · POLISH (section 4): the badges (Under Par, Tomb Master for three stars on five chambers in
//       one game, No Going Back for a clean escape from chamber 6 on, Out of the Tomb and Shadow Walker
//       for the Sun Gate); each part of the tomb has its own tune; a game can start from any chamber
//       reached
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { ROOMS, FINAL_ROOM } from './rooms.js';
import { parseRoom, startState, move, solve, doorOpen, dartPath, spikesUp, traceBeams, WATER, ICE, SUNK, FLOOR } from './rules.js';

// capture the game's own keyboard listener (Z undo, R restart)
const keyListeners = [];
globalThis.addEventListener = (type, fn) => { if (type === 'keydown') keyListeners.push(fn); };
globalThis.HTMLInputElement ??= class {};
const G = await loadGame('sunken-tomb');
const B = (await import('./bench.mjs')).default;
const t = reporter('sunken-tomb');
const at = (R, x, y) => y * R.w + x;
const same = (a, b) => a.p === b.p && a.blocks.join() === b.blocks.join() && a.tiles.join('') === b.tiles.join('');
const settle = (s) => s.run(3, () => !s.game.anim && !s.game.queue.length);
const go = (s, ...dirs) => { for (const d of dirs) { s.keyDown(d); s.keyUp(d); settle(s); } };
const key = (code) => { const e = { code, target: null, preventDefault() {} }; keyListeners[keyListeners.length - 1](e); };

// ── 1 · every chamber, after a real mistake ──
let runs = 0;
for (let level = 1; level <= FINAL_ROOM; level++) {
  for (const seed of [1, 2, 3]) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `chamber ${level} seed ${seed}: not escaped after a real mistake (${why(r)})`);
    t.check(!r.broken, `chamber ${level} seed ${seed}: rule broken: ${r.broken}`);
    t.check(r.mistakeMade, `chamber ${level} seed ${seed}: the mistake was never made`);
    const most = ROOMS[level].beat || ROOMS[level].boulders.length ? 1 : 0;
    t.check(r.shell.livesLost <= most, `chamber ${level} seed ${seed}: ${r.shell.livesLost} lives lost (at most ${most})`);
  }
  const avg = botPlay(G, B, { level, seed: 9, skill: 0.3 });
  t.check(avg.cleared && !avg.broken, `chamber ${level}: a less careful player did not escape (${why(avg)})`);
}

// ── 2 · walking and pushing ──
{
  const R = parseRoom(['#######', '#@$.$S#', '#.$...#', '#######']);
  let s = startState(R);
  t.check(move(R, s, 'up') === null, 'he walked into a wall');
  let r = move(R, s, 'right');
  t.check(r && r.push && r.state.p === at(R, 2, 1) && r.state.blocks.includes(at(R, 3, 1)) && !r.state.blocks.includes(at(R, 2, 1)), 'a push did not move the stone one tile');
  s = r.state;
  t.check(move(R, s, 'right') === null, 'he pushed two stones at once');
  const R2 = parseRoom(['#####', '#@$S#', '#####']);
  t.check(move(R2, startState(R2), 'right') === null, 'a stone went onto the stairs');
  const R3 = parseRoom(['#####', '#@$##', '#####']);
  t.check(move(R3, startState(R3), 'right') === null, 'a stone went into a wall');
  const R4 = parseRoom(['######', '#@$A.#', '#a...#', '######']);
  t.check(move(R4, startState(R4), 'right') === null, 'a stone went into a shut door');
  // the game: a bump is not a move
  const sh = G.start({ level: 1 }), g = sh.game;
  go(sh, 'up');
  t.check(g.moves === 0 && g.state.p === ROOMS[1].start, `a bump into the wall counted (${g.moves} moves)`);
}

// ── 3 · plates and doors ──
{
  const R = parseRoom(['########', '#@.A.S.#', '#..#####', '#a.b..B#', '########']);
  const s = startState(R), door = at(R, 3, 1), plateA = at(R, 1, 3);
  t.check(!doorOpen(R, s, door) && move(R, s, 'right') && move(R, move(R, s, 'right').state, 'right') === null, 'a door with nothing on its plate let him through');
  const on = { ...s, blocks: [plateA] };
  t.check(doorOpen(R, on, door), 'a stone on the plate did not open the door');
  const him = { ...s, p: plateA };
  t.check(doorOpen(R, him, door), 'standing on the plate did not open the door');
  const inDoor = { ...s, p: door };
  t.check(doorOpen(R, inDoor, door), 'the door shut on him');
  const stoneIn = { ...s, blocks: [door] };
  t.check(doorOpen(R, stoneIn, door), 'the door shut on a stone');
  // door B needs its plate b; door A's plate does nothing for it
  const doorB = at(R, 6, 3), plateB = at(R, 3, 3);
  t.check(!doorOpen(R, on, doorB) && doorOpen(R, { ...s, blocks: [plateB] }, doorB), 'a plate opened the wrong door');
  // two plates of one letter: both are needed (chamber 2)
  const R2 = ROOMS[2], s2 = startState(R2), plates = R2.tiles.map((q, i) => (q === 'a' ? i : -1)).filter((i) => i >= 0), d2 = R2.tiles.indexOf('A');
  t.check(plates.length === 2 && !doorOpen(R2, { ...s2, blocks: [plates[0]] }, d2) && doorOpen(R2, { ...s2, blocks: plates }, d2), 'with two plates, one stone opened the door (or two did not)');
  // in play (chamber 1): push the stone onto the plate, the door opens; push it off, it shuts
  const sh = G.start({ level: 1 }), g = sh.game, R1 = ROOMS[1], d1 = R1.tiles.indexOf('A');
  go(sh, 'right', 'down');                                // stone (2,2) → (2,3)
  t.check(!doorOpen(R1, g.state, d1), 'chamber 1: the door opened too soon');
  go(sh, 'down');                                         // stone → (2,4): the plate
  t.check(g.state.blocks.includes(at(R1, 2, 4)) && doorOpen(R1, g.state, d1), 'chamber 1: the stone on the plate did not open the door');
  go(sh, 'left', 'down', 'right');                        // round it to (1,4), push it off the plate to (3,4)
  t.check(g.state.p === at(R1, 2, 4) && doorOpen(R1, g.state, d1), 'chamber 1: standing on the plate did not hold the door open');
  go(sh, 'up');                                           // and step off it
  t.check(g.state.blocks.includes(at(R1, 3, 4)) && !doorOpen(R1, g.state, d1), `chamber 1: the door stayed open with the stone off the plate (stone at ${g.state.blocks})`);
}

// ── 4 · water and ice ──
{
  const R = parseRoom(['#######', '#@.~~.#', '#######']);
  let s = startState(R);
  t.check(s.tiles[at(R, 3, 1)] === WATER, 'water froze before he came near');
  let r = move(R, s, 'right');
  t.check(r.froze.includes(at(R, 3, 1)) && r.state.tiles[at(R, 3, 1)] === ICE && r.state.tiles[at(R, 4, 1)] === WATER, 'arriving next to water did not freeze it (or froze too much)');
  r = move(R, r.state, 'right');
  t.check(r.state.p === at(R, 5, 1) && r.path.length === 3 && r.state.tiles[at(R, 4, 1)] === ICE, `he did not slide across the ice to the dry floor (at ${r.state.p}, path ${r.path})`);
  // he can never walk into water
  const wet = { ...startState(R), tiles: [...startState(R).tiles] }; wet.tiles[at(R, 2, 1)] = WATER;
  t.check(move(R, wet, 'right') === null, 'he walked into water');
  // water beside his slide freezes as he passes
  const R2 = parseRoom(['#######', '#..~..#', '#@____#', '#######']);
  r = move(R2, startState(R2), 'right');
  t.check(r.state.p === at(R2, 5, 2) && r.state.tiles[at(R2, 3, 1)] === ICE, 'water beside his slide did not freeze');
  // he stops against a stone on the ice
  const R3 = parseRoom(['#######', '#@__$.#', '#######']);
  r = move(R3, startState(R3), 'right');
  t.check(r.state.p === at(R3, 3, 1), `sliding, he did not stop against the stone (at ${r.state.p})`);
  // stones slide: to dry floor, against a wall, against a stone
  const R4 = parseRoom(['########', '#@$___.#', '########']);
  r = move(R4, startState(R4), 'right');
  t.check(r.state.blocks[0] === at(R4, 6, 1) && r.push.path.length === 5, 'a stone on ice did not slide to the dry floor');
  const R5 = parseRoom(['#######', '#@$___#', '#######']);
  t.check(move(R5, startState(R5), 'right').state.blocks[0] === at(R5, 5, 1), 'a stone on ice did not slide to the wall');
  const R6 = parseRoom(['########', '#@$___$#', '########']);
  t.check(move(R6, startState(R6), 'right').state.blocks.includes(at(R6, 5, 1)), 'a stone on ice did not stop against another stone');
  // stones sink: pushed straight in, or sliding in; the tile becomes floor that never slides
  const R7 = parseRoom(['#######', '#@$~..#', '#######']);
  r = move(R7, startState(R7), 'right');
  t.check(r.push.sank && r.state.blocks.length === 0 && r.state.tiles[at(R7, 3, 1)] === SUNK, 'a stone pushed into water did not sink and fill it');
  r = move(R7, r.state, 'right');
  t.check(r.state.p === at(R7, 3, 1) && r.path.length === 1, 'the sunk stone was slippery');
  const R8 = parseRoom(['########', '#@$__~.#', '########']);
  r = move(R8, startState(R8), 'right');
  t.check(r.push.sank && r.push.to === at(R8, 5, 1) && r.state.tiles[at(R8, 5, 1)] === SUNK, 'a stone sliding into water did not sink there');
  // a stone count holds through every move of every chamber's way out
  for (let n = 1; n <= FINAL_ROOM; n++) {
    const Rn = ROOMS[n]; let sn = startState(Rn);
    for (const d of solve(Rn).moves) {
      sn = move(Rn, sn, d).state;
      if (sn.blocks.length + sn.tiles.filter((q) => q === SUNK).length !== Rn.blocks.length) { t.fail(`chamber ${n}: a stone appeared or vanished`); break; }
    }
  }
}

// ── 5 · UNDO and RESTART ──
{
  const sh = G.start({ level: 3 }), g = sh.game, start = startState(ROOMS[3]), route = solve(ROOMS[3]).moves;
  const seen = [g.state];
  for (const d of route.slice(0, 10)) { go(sh, d); seen.push(g.state); }
  t.check(g.moves === 10 && g.state.tiles.includes(ICE), `chamber 3: ${g.moves} moves made, ice ${g.state.tiles.includes(ICE)}`);
  let ok = true;
  for (let k = 9; k >= 0; k--) { g.undo(); if (!same(g.state, seen[k]) || g.moves !== k) ok = false; }
  t.check(ok && same(g.state, start), 'UNDO did not take each move back exactly');
  g.undo();
  t.check(g.moves === 0 && same(g.state, start), 'UNDO with nothing to undo changed something');
  for (const d of route.slice(0, 6)) go(sh, d);
  g.restart();
  t.check(g.moves === 0 && same(g.state, start) && sh.livesLost === 0, 'RESTART did not put the chamber back as it began (for free)');
  // the keyboard: Z undo, R restart
  for (const d of route.slice(0, 3)) go(sh, d);
  key('KeyZ');
  t.check(g.moves === 2, `Z did not undo (${g.moves} moves)`);
  key('KeyR');
  t.check(g.moves === 0 && same(g.state, start), 'R did not restart');
  // sinking and undo (chamber 4): the stone comes back out of the water
  const s4 = G.start({ level: 4 }), g4 = s4.game, R4 = ROOMS[4];
  for (const d of solve(R4).moves.slice(0, 12)) go(s4, d);
  t.check(g4.state.tiles.includes(SUNK), 'chamber 4: no stone sank on the way');
  g4.undo();
  t.check(!g4.state.tiles.includes(SUNK) && g4.state.blocks.length === R4.blocks.length, 'UNDO did not bring the sunk stone back');
}

// ── 6 · moves show one at a time, and wait their turn ──
{
  const sh = G.start({ level: 5 }), g = sh.game, R = ROOMS[5];
  const route = solve(R).moves;
  sh.keyDown(route[0]); sh.keyUp(route[0]);
  t.check(!!g.anim && g.moves === 1, 'a move did not start showing');
  for (const d of route.slice(1, 4)) { sh.keyDown(d); sh.keyUp(d); }
  t.check(g.queue.length === 2, `moves pressed while one shows: ${g.queue.length} waiting (at most two)`);
  settle(sh);
  t.check(g.moves === 3, `after the queue: ${g.moves} moves (three: one showing and two waiting)`);
  // a slide takes longer to show than a step
  const sl = G.start({ level: 5 }), gs = sl.game; let longest = 0;
  for (const d of route) { sl.keyDown(d); sl.keyUp(d); longest = Math.max(longest, gs.anim?.dur || 0); settle(sl); }
  t.check(longest > 0.2, `the longest slide showed in ${longest.toFixed(2)} s`);
}

// ── 7 · points and stars ──
{
  const play = (level, extra = []) => {
    const sh = G.start({ level }), g = sh.game;
    go(sh, ...extra, ...solve(ROOMS[level]).moves);
    sh.run(3, () => sh.cleared);
    return { sh, g };
  };
  const par = play(1);
  t.check(par.sh.cleared === 1 && par.g.stars === 3 && par.sh.score === (300 + 20 * 8) + 100, `chamber 1 at par: ${par.g.stars} stars, ${par.sh.score} points`);
  const two = play(1, ['down', 'up']);
  t.check(two.sh.cleared === 1 && two.g.stars === 2 && two.sh.score === 300 + 20 * 6, `chamber 1 two over par: ${two.g.stars} stars, ${two.sh.score} points`);
  const one = play(1, ['down', 'up', 'down', 'up', 'down', 'up']);
  t.check(one.sh.cleared === 1 && one.g.stars === 1 && one.sh.score === 300 + 20 * 2, `chamber 1 six over par: ${one.g.stars} stars, ${one.sh.score} points`);
  const p3 = play(3);
  t.check(p3.sh.score === (300 + 20 * 16) * 3 + 300, `chamber 3 at par: ${p3.sh.score} points`);
  // nothing moves after the escape
  const after = play(1), before = after.g.moves;
  go(after.sh, 'left');
  t.check(after.g.moves === before, 'he moved after the escape');
}

// ── 8 · the picture ──
{
  let frames = 0;
  const CTX = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : CTX), apply: () => CTX, set: () => true });
  const draw = (g, what) => { try { g.render(CTX); frames++; } catch (e) { t.check(false, `drawing ${what} failed: ${e.message}`); } };
  for (const phone of [false, true]) for (let level = 1; level <= FINAL_ROOM; level++) {
    const sh = G.start({ level }), g = sh.game;
    if (phone) { sh.coarse = true; sh.bands = { top: 0, bottom: 180 }; g.onBandsChange(); }
    sh.gold = level % 2 === 0;
    draw(g, `chamber ${level} at the start`);
    for (const d of solve(ROOMS[level]).moves) {
      sh.keyDown(d); sh.keyUp(d);
      for (let k = 0; k < 40 && (g.anim || g.queue.length); k++) { sh.run(0.02); draw(g, `chamber ${level} mid-move`); }
    }
    for (let k = 0; k < 10; k++) { sh.run(0.1); draw(g, `chamber ${level} after the escape`); }
    go(sh, 'up'); draw(g, `chamber ${level} bump`);
  }
  t.check(frames > 400, `only ${frames} frames drawn`);
}

// ── 9 · phone controls ──
for (const band of [0, 180]) for (let level = 1; level <= FINAL_ROOM; level++) {
  const sh = G.start({ level }), g = sh.game, R = ROOMS[level];
  sh.coarse = band > 0; sh.bands = { top: 0, bottom: band }; g.layout();
  t.check(g.padY >= g.oy + R.h * g.tile + 4, `chamber ${level} (band ${band}): the controls cover the chamber`);
  for (const [k, b] of Object.entries(g.btn)) {
    const l = b.rect ? b.x - b.w / 2 : b.x - b.r, r = b.rect ? b.x + b.w / 2 : b.x + b.r, top = b.rect ? b.y - b.h / 2 : b.y - b.r, bot = b.rect ? b.y + b.h / 2 : b.y + b.r;
    t.check(l >= 26 && r <= 480 - 26, `chamber ${level} (band ${band}): the ${k} button is within 26 px of the side edge`);
    t.check(top >= g.padY && bot <= 720 + band, `chamber ${level} (band ${band}): the ${k} button is off the control panel`);
    t.check(g.hitBtn(b.x, b.y) === k, `chamber ${level} (band ${band}): a tap on ${k} hit ${g.hitBtn(b.x, b.y)}`);
  }
}
{
  const R = ROOMS[1], sh = G.start({ level: 1 }), g = sh.game;
  sh.coarse = true; sh.bands = { top: 0, bottom: 180 }; g.layout();
  const b = g.btn.down;
  sh.tap(b.x, b.y); settle(sh);
  t.check(g.moves === 1 && g.state.p === at(R, 1, 2), 'the D-pad did not move him');
  // a finger that slides off the button: the engine sends a swipe too, which must not move him again
  sh.pointerDown(b.x, b.y); g.onAction('down'); sh.pointerUp(b.x, b.y + 40); settle(sh);
  t.check(g.moves === 2, `pressing the D-pad and sliding off moved him ${g.moves - 1} times`);
  // a swipe in the chamber steps him
  const cx = g.ox + 4 * g.tile, cy = g.oy + 2 * g.tile;
  sh.pointerDown(cx, cy); g.onAction('up'); sh.pointerUp(cx, cy - 60); settle(sh);
  t.check(g.moves === 3 && g.state.p === at(R, 1, 2), `a swipe up did not step him (${g.moves} moves)`);
  // a tap on the tile beside him steps him there
  sh.tap(g.ox + 2.5 * g.tile, g.oy + 2.5 * g.tile); settle(sh);
  t.check(g.moves === 4 && g.state.p === at(R, 2, 2) && g.state.blocks.includes(at(R, 3, 2)), 'a tap on the next tile did not step (and push)');
  // UNDO and RESTART buttons
  sh.tap(g.btn.undo.x, g.btn.undo.y);
  t.check(g.moves === 3, 'the UNDO button did not undo');
  sh.tap(g.btn.restart.x, g.btn.restart.y);
  t.check(g.moves === 0 && same(g.state, startState(R)), 'the RESTART button did not restart');
}

// ── 10 · traps ──
{
  const play = (R, s, ...dirs) => { let r = null; for (const d of dirs) { r = move(R, s, d); if (!r) return null; s = r.state; } return r; };
  // spikes: down on moves 1 and 2, up on move 3 (and they catch him only then)
  const S = parseRoom(['#######', '#@^...#', '#######']);
  let r = play(S, startState(S), 'right');
  t.check(r && !r.caught && !spikesUp(r.state), 'the spikes were up on move 1');
  r = play(S, startState(S), 'right', 'right', 'left');
  t.check(r.state.t === 3 && spikesUp(r.state) && r.caught?.kind === 'spikes', `onto the spikes on move 3: ${r.caught?.kind || 'not caught'}`);
  // darts: along the row to the first solid thing, and a stone shields him
  const D = parseRoom(['########', '>.....@#', '#......#', '########']);
  t.check(dartPath(D, startState(D), at(D, 0, 1)).length === 6, 'a dart did not fly the whole row');
  r = play(D, startState(D), 'left', 'down', 'up');
  t.check(r.beat && r.caught?.kind === 'dart', 'in the row on the beat, the dart missed him');
  const D2 = parseRoom(['########', '>.$...@#', '#......#', '########']);
  r = play(D2, startState(D2), 'left', 'down', 'up');
  t.check(r.beat && !r.caught && r.darts[0].path.length === 1, 'a stone in the row did not stop the dart');
  // a boulder: the flagstone sets it going from the next move; one tile a move; it stops against the wall
  const B = parseRoom(['#########', '#6....a.#', '#.......#', '#@!.....#', '#########']);
  r = play(B, startState(B), 'right');
  t.check(r.tripped && r.state.boulders[0].roll && r.state.boulders[0].i === at(B, 1, 1), 'the flagstone did not set the boulder going (or it moved at once)');
  r = play(B, startState(B), 'right', 'left');
  t.check(r.state.boulders[0].i === at(B, 2, 1), 'the boulder did not roll one tile on the next move');
  r = play(B, startState(B), 'right', 'left', 'right', 'left', 'right');
  t.check(r.state.boulders[0].i === at(B, 5, 1), `the boulder did not roll one tile a move (at ${r.state.boulders[0].i})`);
  r = play(B, startState(B), 'right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right');
  t.check(r.state.boulders[0].i === at(B, 7, 1) && !r.state.boulders[0].roll, 'the boulder did not stop against the wall (past the plate)');
  const B2 = parseRoom(['########', '#6...a##', '#......#', '#@!....#', '########']);
  r = play(B2, startState(B2), 'right', 'left', 'right', 'left', 'right', 'left', 'right');
  t.check(r.state.boulders[0].i === at(B2, 5, 1) && !r.state.boulders[0].roll && doorOpen({ ...B2, tiles: [...B2.tiles, 'A'] }, { ...r.state, tiles: [...r.state.tiles, 'A'] }, B2.tiles.length), 'a boulder stopped on the plate does not press it');
  // it crushes him if it rolls into the tile he steps into
  const K = parseRoom(['########', '#6.!...#', '#..@...#', '########']);
  r = play(K, startState(K), 'up', 'down', 'up');
  t.check(r?.caught?.kind === 'boulder' && r.caught.at === at(K, 3, 1), `the boulder rolled into him and did not crush him (${r?.caught?.kind})`);
  r = play(K, startState(K), 'up', 'down', 'right');
  t.check(r && !r.caught && r.state.boulders[0].i === at(K, 3, 1), 'out of its way, he was caught anyway');
  r = play(K, startState(K), 'up', 'down', 'right', 'up');      // stepping into its lane just ahead of it
  t.check(r?.caught?.kind === 'boulder' && r.caught.at === at(K, 4, 1), 'stepping into its path just ahead of it did not get him crushed');
  // it sinks into water and fills it
  const Wt = parseRoom(['########', '#6!..~.#', '#.@....#', '########']);
  r = play(Wt, startState(Wt), 'up', 'down', 'left', 'right', 'left');
  t.check(r.rolled.some((q) => q.sank) && r.state.boulders.length === 0 && r.state.tiles[at(Wt, 5, 1)] === SUNK, 'a boulder rolling into water did not sink and fill it');
  // a pushed boulder moves one tile and rolls on that way; while it rolls it can't be pushed
  const P = parseRoom(['#########', '#@6.....#', '#########']);
  r = play(P, startState(P), 'right');
  t.check(r.push?.boulder && r.state.boulders[0].i === at(P, 3, 1) && r.state.boulders[0].roll, 'a pushed boulder did not move and set off');
  t.check(move(P, r.state, 'right') === null, 'a rolling boulder was pushed');
  t.check(move(P, r.state, 'left').state.boulders[0].i === at(P, 4, 1), 'a pushed boulder did not roll on');
  // the flood: the spring's neighbours on the beat, one tile further each beat
  const F = parseRoom(['########', '#w.....#', '#......#', '#....@.#', '########']);
  r = play(F, startState(F), 'up', 'down', 'up');
  t.check(r.beat && r.flooded.length === 2 && r.state.tiles[at(F, 2, 1)] === WATER && r.state.tiles[at(F, 1, 2)] === WATER, `the spring did not flood its neighbours on the beat (${r.flooded})`);
  r = play(F, startState(F), 'up', 'down', 'up', 'down', 'up', 'down');
  t.check(r.state.tiles[at(F, 3, 1)] === WATER && r.state.tiles[at(F, 1, 3)] === WATER && r.state.tiles[at(F, 3, 3)] === FLOOR, 'the flood did not spread one tile a beat');
  // never onto his tile or a stone's; and ice holds it back
  const F1 = parseRoom(['######', '#w@..#', '#$...#', '######']);
  r = play(F1, startState(F1), 'right', 'left', 'right');
  t.check(r.state.tiles[at(F1, 1, 2)] === FLOOR && r.state.tiles[at(F1, 2, 1)] === WATER, 'the flood covered a stone (or missed the open floor)');
  const F2 = parseRoom(['#######', '#w_...#', '###.###', '###@..#', '#######']), F3 = parseRoom(['#######', '#w....#', '###.###', '###@..#', '#######']);
  const nine = ['right', 'left', 'right', 'left', 'right', 'left', 'right', 'left', 'right'];
  t.check(play(F2, startState(F2), ...nine).state.tiles[at(F2, 3, 1)] === FLOOR, 'the flood got past the ice');
  t.check(play(F3, startState(F3), ...nine).state.tiles[at(F3, 3, 1)] === WATER, 'without the ice the flood did not come');
}
{
  // caught in play: one life, and back to just before that move, which never counts
  const sh = G.start({ level: 6 }), g = sh.game, R6 = ROOMS[6];
  // the shortest way to get caught (breadth-first over real moves)
  const queue = [{ s: startState(R6), path: [] }], seen = new Set();
  let bad = null;
  for (let k = 0; k < queue.length && !bad; k++) for (const d of ['up', 'down', 'left', 'right']) {
    const r = move(R6, queue[k].s, d);
    if (!r) continue;
    if (r.caught) { bad = [...queue[k].path, d]; break; }
    const key = `${r.state.p}|${r.state.blocks}|${r.state.t % 3}`;
    if (!seen.has(key)) { seen.add(key); queue.push({ s: r.state, path: [...queue[k].path, d] }); }
  }
  t.check(!!bad, 'chamber 6: no way to be caught by the spikes');
  if (bad) {
    go(sh, ...bad.slice(0, -1));
    const before = g.state, moves = g.moves;
    sh.keyDown(bad.at(-1)); sh.keyUp(bad.at(-1));
    sh.run(3, () => sh.state !== 'playing');
    t.check(sh.livesLost === 1 && g.caught, `caught on the spikes: ${sh.livesLost} lives lost`);
    sh.run(3, () => sh.state === 'playing');
    t.check(sh.state === 'playing' && !g.caught && g.moves === moves && same(g.state, before) && g.state.t === before.t, 'after the life was lost he was not back just before that move');
    go(sh, ...solve(R6, g.state).moves); sh.run(3, () => sh.cleared);
    t.check(sh.cleared === 1, 'after being caught the chamber could not be finished');
  }
  // UNDO takes back a trip, a roll and a flood
  const s8 = G.start({ level: 8 }), g8 = s8.game, r8 = solve(ROOMS[8]).moves;
  go(s8, ...r8.slice(0, 6));
  const mid = g8.state; go(s8, r8[6]); g8.undo();
  t.check(same(g8.state, mid) && JSON.stringify(g8.state.boulders) === JSON.stringify(mid.boulders) && g8.state.t === mid.t, 'UNDO did not put the boulder back');
  const s9 = G.start({ level: 9 }), g9 = s9.game; go(s9, 'up', 'up');
  const pre = g9.state; go(s9, 'down');
  t.check(g9.state.tiles.includes(WATER), 'chamber 9: the spring did not flood on move 3');
  g9.undo();
  t.check(g9.state.tiles.join('') === pre.tiles.join(''), 'UNDO did not take the flood back');
}

// ── 11 · light ──
{
  const play = (R, s, ...dirs) => { let r = null; for (const d of dirs) { r = move(R, s, d); if (!r) return null; s = r.state; } return r; };
  const L = parseRoom(['########', 'O......x', '#@.....#', '###X####', '###S####', '########']), crystal = at(L, 7, 1), door = at(L, 3, 3);
  let s = startState(L);
  t.check(s.lit.includes(crystal) && s.beam.length === 7 && doorOpen(L, s, door), 'the sunbeam did not cross the row and light the crystal');
  const stone = parseRoom(['########', 'O..$...x', '#@.....#', '########']);
  t.check(startState(stone).lit.length === 0 && traceBeams(stone, startState(stone)).beam.length === 2, 'a stone did not stop the beam');
  let r = play(L, s, 'right', 'up');                       // he steps into the beam at (2,1)
  t.check(r && r.state.lit.length === 0 && !doorOpen(L, r.state, door), 'standing in the beam, he cast no shadow (or the light door stayed open)');
  r = play(L, s, 'right', 'right', 'down');                // through the lit door
  t.check(r && r.state.p === door, 'he could not walk through the lit door');
  t.check(doorOpen(L, { ...s, p: door, lit: [] }, door), 'the light door shut on him');
  // mirrors: '/' turns a beam going right upward, '\' downward; from above, '/' sends it left, '\' right
  const MA = parseRoom(['###x###', '#.....#', '#.....#', 'O../..#', '#.....#', '#.@...#', '###x###']);
  const MB2 = parseRoom(['###x###', '#.....#', '#.....#', 'O..\\..#', '#.....#', '#.@...#', '###x###']);
  t.check(startState(MA).lit[0] === at(MA, 3, 0) && startState(MB2).lit[0] === at(MB2, 3, 6), `a mirror turned a beam going right the wrong way (${startState(MA).lit}, ${startState(MB2).lit})`);
  const MC = parseRoom(['###O###', '#.....#', '#.....#', 'x../..x', '#.....#', '#.@...#', '#######']), MD = parseRoom(['###O###', '#.....#', '#.....#', 'x..\\..x', '#.....#', '#.@...#', '#######']);
  t.check(startState(MC).lit[0] === at(MC, 0, 3) && startState(MD).lit[0] === at(MD, 6, 3), `a mirror turned a beam going down the wrong way (${startState(MC).lit}, ${startState(MD).lit})`);
  // pushing against a mirror turns it; nothing moves; it is a move
  r = play(MA, startState(MA), 'up', 'up', 'right');       // he (2,3), pushing right against the mirror at (3,3)
  t.check(r && r.turned === at(MA, 3, 3) && r.state.tiles[at(MA, 3, 3)] === '\\' && r.state.p === at(MA, 2, 3) && r.path.length === 0 && r.state.t === 3, 'pushing against a mirror did not turn it (or something moved)');
  t.check(r.state.lit.length === 0, 'he stood in the beam and the crystal stayed lit');
  const r2 = move(MA, r.state, 'down');
  t.check(r2.state.lit[0] === at(MA, 3, 6), 'the turned mirror did not send the beam down to the other crystal');
  const SM = parseRoom(['#######', '#@$/..#', '#.....#', '#######']);
  t.check(move(SM, startState(SM), 'right') === null, 'a stone was pushed into a mirror');
  // melting: ice in the beam melts; water in the beam won't stay frozen, unless it is in his shadow
  const IceRoom = parseRoom(['########', 'O.._...x', '#@.....#', '########']);
  t.check(startState(IceRoom).tiles[at(IceRoom, 3, 1)] === WATER, 'ice in the sunlight did not melt');
  const Wr = parseRoom(['########', 'O..~...x', '#@.....#', '########']);
  r = play(Wr, startState(Wr), 'right', 'right');          // he (3,2), next to the water at (3,1)
  t.check(r.froze.includes(at(Wr, 3, 1)) && r.melted.includes(at(Wr, 3, 1)) && r.state.tiles[at(Wr, 3, 1)] === WATER, 'water in the sunlight stayed frozen');
  r = play(Wr, startState(Wr), 'right', 'up');             // he (2,1), in the beam: the water beyond him is in his shadow
  t.check(r.state.tiles[at(Wr, 3, 1)] === ICE && !r.melted.length, 'in his shadow the water did not stay frozen');
  const r3 = move(Wr, r.state, 'right');                   // onto the ice: he slides to (4,1), and the sun melts it behind him
  t.check(r3.state.p === at(Wr, 4, 1) && r3.state.tiles[at(Wr, 3, 1)] === WATER, 'after he slid across, the sun did not melt the ice behind him');
  // UNDO turns a mirror back, and brings melted ice back
  const sh = G.start({ level: 12 }), g = sh.game, route = solve(ROOMS[12]).moves;
  let k = 0;
  while (k < route.length && move(ROOMS[12], g.state, route[k]).turned == null) go(sh, route[k++]);
  const pre = g.state; go(sh, route[k]);
  t.check(g.state.tiles.join('') !== pre.tiles.join(''), 'chamber 12: the route turned no mirror');
  g.undo();
  t.check(g.state.tiles.join('') === pre.tiles.join('') && g.state.lit.join() === pre.lit.join(), 'UNDO did not turn the mirror back');
}

// ── 12 · polish ──
{
  const playAt = (sh, level, extra = [], undo = false) => {
    sh.beginLevel(level);
    const route = solve(ROOMS[level]).moves;
    go(sh, ...extra);
    if (undo) { go(sh, route[0]); sh.game.undo(); }
    go(sh, ...route);
    sh.run(3, () => sh.state !== 'playing');
  };
  const got = (sh) => { const list = []; sh.unlock = (id) => list.push(id); return list; };
  const sh = G.start({ level: 1 }), badges = got(sh);
  for (let level = 1; level <= 4; level++) playAt(sh, level);
  t.check(badges.includes('first') && badges.includes('par') && !badges.includes('master'), `after four chambers at par: ${badges}`);
  playAt(sh, 5);
  t.check(badges.includes('master'), 'three stars on five chambers did not win Tomb Master');
  const s2 = G.start({ level: 6 }), b2 = got(s2);
  playAt(s2, 6);
  t.check(b2.includes('clean'), 'a clean escape from chamber 6 did not win No Going Back');
  const s3 = G.start({ level: 6 }), b3 = got(s3);
  playAt(s3, 6, [], true);
  t.check(!b3.includes('clean'), 'No Going Back after an UNDO');
  const s4 = G.start({ level: 5 }), b4 = got(s4);
  playAt(s4, 5);
  t.check(!b4.includes('clean'), 'No Going Back before chamber 6');
  const s5 = G.start({ level: 15 }), b5 = got(s5);
  playAt(s5, 15);
  t.check(b5.includes('escaped') && b5.includes('shadow'), `the Sun Gate at par: ${b5}`);
  const s6 = G.start({ level: 15 }), b6 = got(s6);
  playAt(s6, 15, ['down', 'up']);
  t.check(b6.includes('escaped') && !b6.includes('shadow'), `the Sun Gate over par: ${b6}`);
  // a tune for each part of the tomb
  const tunes = [1, 6, 11].map((level) => { G.start({ level }); return G.def.music.style; });
  t.check(tunes.join() === 'tomb,tombtrap,tombsun', `the tunes: ${tunes}`);
  // start from any chamber reached
  t.check(G.def.checkpoints(0).join() === '1' && G.def.checkpoints(7).length === 7 && G.def.checkpoints(99).length === FINAL_ROOM, 'the chambers to start from are wrong');
}

t.done(`${runs} escapes after a real mistake (chambers 1–${FINAL_ROOM}), the rules of stones, plates, water and ice, the traps on the beat, light and mirrors, UNDO, RESTART, stars and the phone controls`);
