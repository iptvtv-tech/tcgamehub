// ─────────────────────────────────────────────────────────────
//  SNOOKER — the rules, judged from what happened on the table (physics.js events). Pure and
//  deterministic, like rules.js: both browsers of an online game judge every shot the same way.
//
//  Balls: 0 the cue ball; 1–15 the reds (one point each); 16–21 the colours: yellow 2, green 3,
//  brown 4, blue 5, pink 6, black 7. Variants: 'snooker' (15 reds), 'snooker6' (Six-Red: 6 reds).
//
//  While reds are left you are "on" a red; pot one (or more) and you are on a colour (any colour: the
//  one you hit first is the one you're playing), then a red again. Colours potted while reds remain
//  come back to their spots. With the reds gone, the colours go down in order, yellow to black, and
//  stay down. Every foul gives the opponent at least 4 points (or the value of the ball on, the ball
//  hit first or a ball potted, if higher), and they play from where the balls lie; the cue ball in a
//  pocket gives them ball in hand in the D. When only the black is left, the first score or foul ends
//  the frame; level scores then bring a re-spotted black (ball in hand in the D, a toss for who plays).
//
//  Kept simple on purpose: the colour you hit first counts as the one you named, and there is no free
//  ball, no "miss" rule (the balls are never put back) and no choosing to make the fouler play again.
// ─────────────────────────────────────────────────────────────
import { Sim, freeSpot, cloneBalls, ball, SNOOKER } from './physics.js';
import { seeded, seedOf, encodeShot, decodeShot } from './rules.js';
export { seeded, seedOf, encodeShot, decodeShot };

const T = SNOOKER, { R, H } = T;
export const COLOURS = [16, 17, 18, 19, 20, 21];
export const COLOUR_NAME = { 16: 'yellow', 17: 'green', 18: 'brown', 19: 'blue', 20: 'pink', 21: 'black' };
export const isRed = (n) => n >= 1 && n <= 15;
export const valueOf = (n) => (isRed(n) ? 1 : n >= 16 && n <= 21 ? n - 14 : 0);
export const nameOf = (n) => (isRed(n) ? 'red' : COLOUR_NAME[n] || 'cue ball');
export const spotOf = (n) => T.SPOTS[COLOUR_NAME[n]];
export const POCKET_NAMES = ['top-left corner', 'top middle', 'top-right corner', 'bottom-left corner', 'bottom middle', 'bottom-right corner'];

/** The balls set up: the colours on their spots, the reds in a triangle just behind the pink. */
export function setup(reds = 15, seed = 1) {
  const balls = [ball(0, T.SPOTS.brown.x - 90, H / 2 + 140)];
  const gap = 2 * R + 1.2, rowDx = gap * 0.8660254037844386;
  let r32 = (seed >>> 0) || 1;
  const wobble = () => { r32 ^= r32 << 13; r32 >>>= 0; r32 ^= r32 >>> 17; r32 ^= r32 << 5; r32 >>>= 0; return (r32 % 1001) / 1000 - 0.5; };
  const rows = reds === 6 ? [1, 2, 3] : [1, 2, 3, 4, 5];
  const apex = T.SPOTS.pink.x + 2 * R + 1.5;
  let n = 1;
  rows.forEach((count, r) => {
    for (let k = 0; k < count; k++) balls.push(ball(n++, apex + r * rowDx + wobble() * 0.8, H / 2 + (k - (count - 1) / 2) * gap + wobble() * 0.8));
  });
  for (const c of COLOURS) { const s = spotOf(c); balls.push(ball(c, s.x, s.y)); }
  return balls;
}

/** A new frame. breaker: 0 or 1 (who breaks off). */
export function newGame(variant = 'snooker', seed = 1, breaker = 0) {
  return {
    variant, seed,
    balls: setup(variant === 'snooker6' ? 6 : 15, seed),
    turn: breaker, breaker,
    on: 'red',                 // 'red' | 'colour' (after a red) | a colour's number (the colours in order)
    inHand: 'd',               // null | 'd' (the cue ball goes anywhere in the D)
    isBreak: true,
    score: [0, 0], brk: 0,     // the frame's scores; the break (points this visit) of the player at the table
    best: [0, 0],              // each player's highest break of the frame
    visitBalls: 0,             // balls potted this visit (for the clearance badge)
    respotted: false,          // playing a re-spotted black
    shots: 0, visit: 0,
    potted: [[], []],
    over: null,                // { winner, why, by, text }
  };
}
export const cloneState = (g) => ({ ...g, balls: cloneBalls(g.balls), score: g.score.slice(), best: g.best.slice(), potted: g.potted.map((p) => p.slice()) });

const onTable = (g, n) => g.balls.some((b) => b.n === n && b.on);
export const redsLeft = (g) => g.balls.filter((b) => b.on && isRed(b.n)).length;
/** The balls the player may hit first. */
export function targets(g) {
  if (g.over) return [];
  if (g.on === 'red') return g.balls.filter((b) => b.on && isRed(b.n)).map((b) => b.n);
  if (g.on === 'colour') return COLOURS.filter((n) => onTable(g, n));
  return [g.on];
}
/** Points still on the table for the player at it. */
export function remaining(g) {
  const reds = redsLeft(g);
  if (g.on === 'red') return reds * 8 + 27;
  if (g.on === 'colour') return 7 + reds * 8 + 27;
  let s = 0; for (let n = g.on; n <= 21; n++) s += valueOf(n);
  return s;
}
/** Does this player need snookers (behind by more than is left on the table)? */
export const needsSnookers = (g, who) => g.score[1 - who] - g.score[who] > remaining(g);
export const onTheEight = () => false;   // (8-Ball's pocket call; never in snooker)

/** Is the cue ball allowed here (ball in hand: inside the D)? */
export function canPlace(g, x, y) {
  if (!g.inHand) return false;
  const dx = x - T.HEAD_X, dy = y - H / 2;
  if (x > T.HEAD_X || dx * dx + dy * dy > T.D * T.D) return false;
  return freeSpot(g.balls, x, y, 0, T);
}
export function validShot(g, s) {
  if (!s || g.over) return false;
  if (g.inHand) { if (!s.place || !canPlace(g, s.place.x, s.place.y)) return false; }
  else if (s.place) return false;
  return true;
}
export function prepare(g, shot) {
  const s = cloneState(g);
  if (s.inHand && shot.place) Object.assign(s.balls.find((b) => b.n === 0), { x: shot.place.x, y: shot.place.y, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0, on: true });
  return s;
}
export function playShot(g, shot) {
  const start = prepare(g, shot);
  const sim = new Sim(start.balls, shot, T).run();
  return { sim, ...judge(start, shot, sim) };
}

/** A colour back on the table: its own spot, else the highest free spot, else as near its own as it will go towards the top cushion. */
export function respot(balls, n) {
  const b = balls.find((x) => x.n === n);
  const put = (p) => { Object.assign(b, ball(n, p.x, p.y)); return b; };
  const free = (p) => freeSpot(balls, p.x, p.y, n, T);
  if (free(spotOf(n))) return put(spotOf(n));
  for (let c = 21; c >= 16; c--) if (free(spotOf(c))) return put(spotOf(c));
  const s = spotOf(n);
  for (let k = 1; k < 400; k++) { const p = { x: s.x + k * 2, y: s.y }; if (p.x > T.W - R) break; if (free(p)) return put(p); }
  for (let k = 1; k < 1400; k++) { const p = { x: s.x - k * 2, y: s.y }; if (p.x < R) break; if (free(p)) return put(p); }
  return put(s);
}

/**
 * Judge a finished shot (start: the state after prepare; sim: the finished Sim). Returns { next, report }:
 * report = { foul, foulPts, why, firstBall, potted, points, keep, text, scratch, banked, facts }.
 */
export function judge(start, shot, sim) {
  const g = cloneState(start), me = g.turn, opp = 1 - me, ev = sim.events;
  g.balls = cloneBalls(sim.balls);
  const first = ev.find((e) => e.type === 'hit' && (e.a === 0 || e.b === 0));
  const firstBall = first ? (first.a === 0 ? first.b : first.a) : 0;
  const contactT = first ? first.t : Infinity;
  const pots = ev.filter((e) => e.type === 'pot');
  const potted = pots.map((e) => e.n).filter((n) => n > 0);
  const scratch = pots.some((e) => e.n === 0);
  const banked = pots.filter((p) => p.n > 0 && ev.some((e) => e.type === 'rail' && e.n === p.n && e.t >= contactT && e.t < p.t)).map((p) => p.n);
  const legal = targets(start);
  const wasOn = start.on, finalBlack = wasOn === 21;
  // the ball the player was on, for the foul's value: a red, the colour hit first, or the colour in order
  const onValue = wasOn === 'red' ? 1 : wasOn === 'colour' ? (firstBall >= 16 ? valueOf(firstBall) : 0) : valueOf(wasOn);
  let foul = null;
  if (!first) foul = 'miss';
  else if (!legal.includes(firstBall)) foul = 'wrong';
  else if (wasOn === 'red' && potted.some((n) => !isRed(n))) foul = 'pot';
  else if (wasOn !== 'red' && potted.some((n) => n !== firstBall)) foul = 'pot';
  if (scratch && !foul) foul = 'in-off';
  const foulPts = foul ? Math.max(4, onValue, valueOf(firstBall), ...potted.map(valueOf)) : 0;
  let text = '', keep = false, points = 0, over = null;
  const say = (t) => { text += (text ? ' ' : '') + t; };

  if (foul) {
    g.score[opp] += foulPts;
    const what = { miss: 'the cue ball hit nothing', wrong: `the ${nameOf(firstBall)} was hit first`, pot: 'the wrong ball went down', 'in-off': 'the cue ball went in off' }[foul];
    say(`Foul — ${what}: ${foulPts} away.`);
    // colours come back (reds stay down); in the colours' clearance, the ball on comes back too
    for (const n of potted) if (!isRed(n)) respot(g.balls, n);
  } else if (potted.length) {
    keep = true;
    if (wasOn === 'red') { points = potted.length; say(potted.length === 1 ? 'A red.' : `${potted.length} reds.`); }
    else {
      points = valueOf(firstBall);
      say(`The ${nameOf(firstBall)}.`);
      if (wasOn === 'colour') respot(g.balls, firstBall);   // while reds remain (and after the last red), the colour comes back
    }
    g.score[me] += points; g.brk += points; g.visitBalls += potted.length;
    if (g.brk > g.best[me]) g.best[me] = g.brk;
    g.potted[me].push(...potted);
  }
  // what's on next
  const reds = redsLeft(g);
  if (keep) {
    if (wasOn === 'red') g.on = 'colour';
    else if (wasOn === 'colour') g.on = reds ? 'red' : 16;
    else g.on = wasOn + 1;
  } else {
    if (reds) g.on = 'red';
    else if (wasOn === 'red' || wasOn === 'colour') g.on = 16;   // the last red gone: the colours in order
    // in the clearance the next player stays on the same colour
  }
  // the end of the frame: the black potted in order, or any foul or score with only the black left
  const blackGone = finalBlack && (keep || foul);
  if (blackGone) {
    if (g.score[0] === g.score[1]) {
      // level: the black comes back, ball in hand in the D, a toss (from the frame's seed) for who plays
      respot(g.balls, 21); g.on = 21; g.respotted = true;
      g.turn = seeded((g.seed ^ (g.shots * 2654435761)) >>> 0)() < 0.5 ? 0 : 1;
      g.inHand = 'd'; keep = false; say('Level — a re-spotted black.');
      Object.assign(g.balls.find((b) => b.n === 0), { on: true, x: T.HEAD_X - 120, y: H / 2 + 60, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0 });
      g.shots++; g.isBreak = false; g.visit++; g.brk = 0; g.visitBalls = 0;
      return { next: g, report: { foul, foulPts, firstBall, potted, points, keep: false, text, scratch, banked, facts: { respot: true } } };
    }
    const winner = g.score[0] > g.score[1] ? 0 : 1;
    over = { winner, why: g.respotted ? 'respotted' : foul ? 'black-foul' : 'black', by: me };
  }
  g.shots++; g.isBreak = false;
  g.over = over;
  if (keep && !over) g.inHand = null;
  else if (!over) {
    g.turn = opp; g.visit++; g.brk = 0; g.visitBalls = 0;
    g.inHand = scratch ? 'd' : null;
  }
  const cue = g.balls.find((b) => b.n === 0);
  if (scratch && !over) {
    Object.assign(cue, { on: true, x: T.HEAD_X - 120, y: H / 2 + 60, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0 });
    if (!freeSpot(g.balls, cue.x, cue.y, 0, T)) cue.y = H / 2 - 60;
  }
  if (!cue.on && !over) cue.on = true;
  if (over) {
    const [a, b] = [g.score[over.winner], g.score[1 - over.winner]];
    over.text = `won the frame ${a}–${b}`;
  }
  return { next: g, report: { foul, foulPts, firstBall, potted, points, keep, text, scratch, banked, facts: {} } };
}

/** Give up the frame (the player at the table, or either player in a game between two people). */
export function concede(g, who) {
  const n = cloneState(g);
  n.over = { winner: 1 - who, why: 'concede', by: who, text: 'conceded the frame' };
  return n;
}
