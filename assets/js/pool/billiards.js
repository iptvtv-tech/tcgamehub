// ─────────────────────────────────────────────────────────────
//  ENGLISH BILLIARDS — the rules, on the snooker table, with three balls: each player's own cue ball
//  (white for the first player, yellow for the second) and the red. Pure and deterministic, like rules.js.
//
//  Ball numbers: 0 is always the cue ball of the player at the table, 2 the other player's, 1 the red.
//  When the turn passes, 0 and 2 swap (each ball keeps its colour in `c`), so the physics, the aiming
//  and the computer player work exactly as in the other games.
//
//  Scoring, all added together on one shot:
//    • pot the red: 3        • in-off the red (your ball goes down after hitting the red first): 3
//    • pot the other ball: 2 • in-off the other ball (after hitting it first): 2
//    • cannon (your ball hits both the other balls): 2
//  Score and you play again. The red always comes back (to the billiard spot, else the pyramid spot,
//  else the centre spot). The other ball potted stays off until its owner comes in: they play from the D.
//  Your own ball down after scoring: you play again from the D. A miss gives the other player 2 (3 if your
//  ball goes in off nothing too). First to 100 wins.
//  Kept simple on purpose: no limit on runs of pots or cannons, and from the D you may play at any ball.
// ─────────────────────────────────────────────────────────────
import { Sim, freeSpot, cloneBalls, ball, SNOOKER } from './physics.js';
import { seeded, seedOf, encodeShot, decodeShot } from './rules.js';
export { seeded, seedOf, encodeShot, decodeShot };

const T = SNOOKER, { R, H } = T;
export const TARGET = 100;
export const BILLIARD_COLORS = { white: '#f3efe2', yellow: '#f2d23a', red: '#b8141f' };
export const valueOf = (n) => (n === 1 ? 3 : n === 2 ? 2 : 0);
export const nameOf = (g, n) => (n === 1 ? 'red' : n === 2 ? `${g.balls.find((b) => b.n === 2)?.c || 'other'} ball` : 'cue ball');
export const colourOf = (seat) => (seat === 0 ? 'white' : 'yellow');
const RED_SPOTS = [T.SPOTS.black, T.SPOTS.pink, T.SPOTS.blue];
const D_START = { x: T.HEAD_X - 90, y: H / 2 + 120 };

/** A new game. breaker: 0 or 1 (who plays first; seat 0 always has the white). */
export function newGame(variant = 'billiards', seed = 1, breaker = 0) {
  const mine = { ...ball(0, D_START.x, D_START.y), c: colourOf(breaker) };
  const theirs = { ...ball(2, T.SPOTS.yellow.x, T.SPOTS.yellow.y), c: colourOf(1 - breaker), on: false };
  const red = { ...ball(1, T.SPOTS.black.x, T.SPOTS.black.y), c: 'red' };
  return {
    variant, seed, target: TARGET,
    balls: [mine, red, theirs],
    turn: breaker, breaker,
    inHand: 'd', isBreak: true,
    score: [0, 0], brk: 0, best: [0, 0],
    shots: 0, visit: 0, potted: [[], []],
    over: null,
  };
}
export const cloneState = (g) => ({ ...g, balls: cloneBalls(g.balls), score: g.score.slice(), best: g.best.slice(), potted: g.potted.map((p) => p.slice()) });

/** The balls to play at (for the guide and the computer): whatever else is on the table. */
export const targets = (g) => (g.over ? [] : g.balls.filter((b) => b.on && b.n !== 0).map((b) => b.n));
export const onTheEight = () => false;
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
function respotRed(balls) {
  const red = balls.find((b) => b.n === 1);
  const spot = RED_SPOTS.find((p) => freeSpot(balls, p.x, p.y, 1, T)) || RED_SPOTS[0];
  Object.assign(red, { ...ball(1, spot.x, spot.y), c: 'red' });
}

/** Judge a finished shot. report = { foul, foulPts, points, keep, text, potted, scratch, facts: { cannon, inoff, pots } }. */
export function judge(start, shot, sim) {
  const g = cloneState(start), me = g.turn, opp = 1 - me, ev = sim.events;
  g.balls = cloneBalls(sim.balls);
  const touched = [];
  for (const e of ev) if (e.type === 'hit' && (e.a === 0 || e.b === 0)) { const o = e.a === 0 ? e.b : e.a; if (!touched.includes(o)) touched.push(o); }
  const firstBall = touched[0] || 0;
  const pots = ev.filter((e) => e.type === 'pot').map((e) => e.n);
  const scratch = pots.includes(0);
  let points = 0, foul = null, foulPts = 0, text = '';
  const facts = { cannon: false, inoff: false, pots: 0 };
  const say = (t) => { text += (text ? ' ' : '') + t; };
  if (!touched.length) {
    foul = 'miss'; foulPts = scratch ? 3 : 2;
    g.score[opp] += foulPts;
    say(scratch ? `A miss, and in off: ${foulPts} away.` : `A miss: ${foulPts} away.`);
  } else {
    const parts = [];
    if (pots.includes(1)) { points += 3; facts.pots++; parts.push('the red pot'); }
    if (pots.includes(2)) { points += 2; facts.pots++; parts.push(`the ${nameOf(start, 2)} pot`); }
    if (scratch) { const v = firstBall === 1 ? 3 : 2; points += v; facts.inoff = true; parts.push(firstBall === 1 ? 'in off the red' : `in off the ${nameOf(start, 2)}`); }
    if (touched.includes(1) && touched.includes(2)) { points += 2; facts.cannon = true; parts.unshift('a cannon'); }
    if (points) {
      g.score[me] += points; g.brk += points;
      if (g.brk > g.best[me]) g.best[me] = g.brk;
      say(`${parts.join(' and ').replace(/^./, (c) => c.toUpperCase())}: ${points}.`);
    }
  }
  if (pots.includes(1)) respotRed(g.balls);
  const keep = points > 0 && !foul;
  g.shots++; g.isBreak = false;
  let over = null;
  if (g.score[me] >= g.target) over = { winner: me, why: 'target', by: me };
  else if (g.score[opp] >= g.target) over = { winner: opp, why: 'target', by: me };
  if (over) { over.text = `reached ${g.target}`; g.over = over; return { next: g, report: { foul, foulPts, firstBall, potted: pots.filter((n) => n), points, keep, text, scratch, facts } }; }
  const own = g.balls.find((b) => b.n === 0);
  if (keep) {
    g.inHand = scratch ? 'd' : null;
    if (scratch) Object.assign(own, { on: true, x: D_START.x, y: D_START.y, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0 });
  } else {
    // the other player comes in: the two cue balls swap numbers; theirs comes on from the D if it's off
    g.turn = opp; g.visit++; g.brk = 0;
    const theirs = g.balls.find((b) => b.n === 2);
    own.n = 2; theirs.n = 0;
    if (scratch) own.on = false;
    if (!theirs.on) { Object.assign(theirs, { on: true, x: D_START.x, y: D_START.y, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0 }); g.inHand = 'd'; }
    else g.inHand = null;
    g.balls.sort((a, b) => a.n - b.n);
  }
  if (g.inHand) {
    const cue = g.balls.find((b) => b.n === 0);
    if (!freeSpot(g.balls, cue.x, cue.y, 0, T)) cue.y = H / 2 - 120;
  }
  return { next: g, report: { foul, foulPts, firstBall, potted: pots.filter((n) => n), points, keep, text, scratch, facts } };
}

/** Give up the game. */
export function concede(g, who) {
  const n = cloneState(g);
  n.over = { winner: 1 - who, why: 'concede', by: who, text: 'conceded the game' };
  return n;
}
