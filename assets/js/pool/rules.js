// ─────────────────────────────────────────────────────────────
//  POOL — the rules of 8-Ball and 9-Ball, judged from what happened on the table (physics.js events).
//  Pure and deterministic: both browsers of an online game judge every shot the same way.
//
//  8-Ball: solids 1–7, stripes 9–15, the 8 last. The table stays open after the break; the first ball
//  you pot after it makes that group yours. Hit one of your own first (on an open table, anything but the
//  8), and after contact a ball must drop or touch a cushion. A foul gives your opponent the cue ball in
//  hand anywhere. Pot the 8 into the pocket you called once your group is gone to win; pot it early, in
//  another pocket, or with a foul, and you lose. The 8 on the break comes back to the foot spot.
//
//  9-Ball: hit the lowest ball on the table first; any ball that drops keeps you at the table. Pot the 9
//  on a legal shot (even off another ball, even on the break) to win. Same fouls; the 9 potted on a foul
//  comes back. Three fouls in a row lose the game.
//
//  A break that scratches gives the opponent the cue ball behind the head string.
// ─────────────────────────────────────────────────────────────
import { rack, Sim, freeSpot, spotBall, cloneBalls, POOL } from './physics.js';

export const SOLIDS = [1, 2, 3, 4, 5, 6, 7], STRIPES = [9, 10, 11, 12, 13, 14, 15];
export const groupOf = (n) => (n >= 1 && n <= 7 ? 'solids' : n >= 9 && n <= 15 ? 'stripes' : null);
export const POCKET_NAMES = ['top-left corner', 'top side', 'top-right corner', 'bottom-left corner', 'bottom side', 'bottom-right corner'];

/** A small seeded random (xorshift) for racking: the same seed racks the same way everywhere. */
export function seeded(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** A seed from text (an online room code), the same in every browser. */
export function seedOf(text) {
  let h = 2166136261;
  for (const ch of String(text)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1;
}

/** The rack: 8-Ball (8 in the middle, a solid and a stripe in the back corners) or 9-Ball (1 at the front, 9 in the middle). */
export function rackOrder(variant, rnd) {
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (variant === '9ball') {
    const rest = shuffle([2, 3, 4, 5, 6, 7, 8]);
    // rows 1,2,3,2,1: index 0 front, 4 the middle
    return [1, rest[0], rest[1], rest[2], 9, rest[3], rest[4], rest[5], rest[6]];
  }
  const s = shuffle(SOLIDS.slice()), t = shuffle(STRIPES.slice());
  const backSolidLeft = rnd() < 0.5;
  // rows 1,2,3,4,5 → 15 places; the 8 is index 4 (middle of row 3); the back corners are 10 and 14
  const slots = new Array(15).fill(0);
  slots[4] = 8;
  slots[10] = backSolidLeft ? s.pop() : t.pop();
  slots[14] = backSolidLeft ? t.pop() : s.pop();
  const rest = shuffle([...s, ...t]);
  for (let i = 0; i < 15; i++) if (!slots[i]) slots[i] = rest.pop();
  return slots;
}

/** A new game. breaker: 0 or 1 (who breaks). seed: the rack. */
export function newGame(variant, seed, breaker = 0) {
  const rnd = seeded(seed);
  return {
    variant, seed,
    balls: rack(rackOrder(variant, rnd), variant === '9ball', POOL, seed),
    turn: breaker, breaker,
    groups: [null, null],                 // 8-Ball: 'solids' | 'stripes' once the table closes
    inHand: 'kitchen',                    // null | 'kitchen' (behind the head string) | 'anywhere'
    isBreak: true,
    fouls: [0, 0],                        // fouls in a row (9-Ball)
    shots: 0, visit: 0,                   // shots played; visits (turns at the table) so far
    visitPots: 0, visitOpp: false,        // balls the player at the table has potted this visit
    potted: [[], []],                     // balls each player has potted (legally)
    over: null,                           // { winner, why }
  };
}
export const cloneState = (g) => ({ ...g, balls: cloneBalls(g.balls), groups: g.groups.slice(), fouls: g.fouls.slice(), potted: g.potted.map((p) => p.slice()) });

const onTable = (g, list) => list.filter((n) => g.balls.some((b) => b.n === n && b.on));
/** The balls the player to shoot may legally hit first. */
export function targets(g, who = g.turn) {
  if (g.variant === '9ball') { const low = lowest(g); return low ? [low] : []; }
  const grp = g.groups[who];
  if (!grp) return onTable(g, [...SOLIDS, ...STRIPES]);   // open table: anything but the 8 (or the 8 if nothing else is left)
  const mine = onTable(g, grp === 'solids' ? SOLIDS : STRIPES);
  return mine.length ? mine : [8];
}
export const lowest = (g) => g.balls.filter((b) => b.on && b.n > 0).reduce((m, b) => (m === 0 || b.n < m ? b.n : m), 0);
/** Is the player shooting at the 8 (and so must call a pocket)? */
export const onTheEight = (g, who = g.turn) => g.variant === '8ball' && !g.isBreak && g.groups[who] && targets(g, who)[0] === 8;

/** Can the cue ball go here (ball in hand)? */
export function canPlace(g, x, y) {
  if (!g.inHand) return false;
  if (g.inHand === 'kitchen' && x > POOL.HEAD_X - POOL.R) return false;
  return freeSpot(g.balls, x, y, 0);
}

/** Is this shot allowed from here (online, a shot from the other browser is checked before it runs)? */
export function validShot(g, s) {
  if (!s || g.over) return false;
  if (g.inHand) { if (!s.place || !canPlace(g, s.place.x, s.place.y)) return false; }
  else if (s.place) return false;
  if (onTheEight(g) && !(Number.isInteger(s.call) && s.call >= 0 && s.call <= 5)) return false;
  return true;
}

/**
 * Play a shot: { dx, dy, power, top, side, place: { x, y } | null, call: pocket | null }.
 * Returns { sim, next, report } — sim has run to the end; see judge().
 */
export function playShot(g, shot) {
  const start = prepare(g, shot);
  const sim = new Sim(start.balls, shot).run();
  return { sim, ...judge(start, shot, sim) };
}
/** The state with the cue ball placed (ball in hand), ready for the shot to run. */
export function prepare(g, shot) {
  const s = cloneState(g);
  if (s.inHand && shot.place) {
    const cue = s.balls.find((b) => b.n === 0);
    Object.assign(cue, { x: shot.place.x, y: shot.place.y, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0, on: true });
  }
  return s;
}

/**
 * Judge a finished shot. start: the state the shot was played from (after prepare); sim: the finished
 * Sim. Returns { next, report } where report = { foul, why, potted, keep, text, facts }.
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
  const railAfter = ev.some((e) => e.type === 'rail' && e.t >= contactT) || potted.length > 0;
  // banks: an object ball that touched a cushion before it dropped
  const banked = pots.filter((p) => p.n > 0 && ev.some((e) => e.type === 'rail' && e.n === p.n && e.t >= contactT && e.t < p.t)).map((p) => p.n);
  const legalFirst = targets(start, me);
  const wasBreak = g.isBreak;
  let foul = null;
  if (scratch) foul = 'scratch';
  else if (!first) foul = 'miss';
  else if (!wasBreak && !legalFirst.includes(firstBall)) foul = 'wrong';
  else if (!wasBreak && !railAfter) foul = 'rail';
  const facts = { banked: banked.length, potted: potted.length, snap: false, combo: false };
  let text = '', keep = false, over = null, took = null;
  const say = (t) => { text += (text ? ' ' : '') + t; };
  const foulWords = { scratch: 'Scratch — the cue ball went down.', miss: 'Foul — the cue ball hit nothing.', wrong: `Foul — the ${firstBall} was hit first.`, rail: 'Foul — no ball reached a cushion.' };

  if (g.variant === '9ball') {
    const nine = potted.includes(9);
    if (nine && !foul) { over = { winner: me, why: wasBreak ? 'snap' : firstBall !== 9 ? 'combo' : 'nine' }; facts.snap = wasBreak; facts.combo = firstBall !== 9; }
    else {
      if (nine) { spotBall(g.balls, 9); say('The 9 comes back to the spot.'); }
      if (foul) {
        g.fouls[me]++;
        say(foulWords[foul]);
        if (g.fouls[me] >= 3) { over = { winner: opp, why: 'three fouls' }; say('Three fouls in a row lose the game.'); }
      } else {
        g.fouls[me] = 0;
        if (potted.length) { keep = true; say(potted.length === 1 ? `The ${potted[0]} drops.` : `${potted.length} balls drop.`); }
      }
    }
  } else {
    const eight = potted.includes(8);
    const mineBefore = start.groups[me];
    const clearedBefore = mineBefore && targets(start, me)[0] === 8;
    if (eight && wasBreak) {
      spotBall(g.balls, 8); say('The 8 on the break comes back to the spot.');
      if (!foul) keep = true;
    } else if (eight) {
      const call = shot.call;
      if (foul) over = { winner: opp, why: 'eight-foul' };
      else if (!clearedBefore) over = { winner: opp, why: 'eight-early' };
      else if (call != null && pots.find((e) => e.n === 8).pocket !== call) over = { winner: opp, why: 'eight-pocket' };
      else over = { winner: me, why: 'eight' };
    }
    if (!over) {
      const objects = potted.filter((n) => n !== 8);
      if (!foul && !wasBreak && !g.groups[me] && objects.length) {
        const grp = groupOf(objects[0]);
        g.groups[me] = grp; g.groups[opp] = grp === 'solids' ? 'stripes' : 'solids';
        took = grp;
      }
      if (foul) say(foulWords[foul]);
      else if (wasBreak) { if (objects.length) keep = true; }
      else {
        const mine = g.groups[me];
        keep = objects.some((n) => groupOf(n) === mine);
        if (objects.some((n) => groupOf(n) !== mine)) g.visitOpp = true;
      }
    }
  }
  // the balls each player potted (for the scoreboard), and the visit's run
  if (!foul) for (const n of potted) {
    if (g.variant === '8ball' && g.groups[me] && groupOf(n) && groupOf(n) !== g.groups[me]) g.potted[opp].push(n);
    else g.potted[me].push(n);
  }
  g.shots++;
  g.isBreak = false;
  g.over = over;
  if (keep && !over) { g.visitPots += potted.length; g.inHand = null; }
  else if (!over) {
    g.turn = opp; g.visit++; g.visitPots = 0; g.visitOpp = false;
    g.inHand = foul ? (wasBreak && scratch ? 'kitchen' : 'anywhere') : null;
  }
  if (over) { g.visitPots += potted.length; g.inHand = null; }
  // the cue ball back on the table for the ball in hand (it's placed before the next shot)
  if (scratch && !over) { const cue = g.balls.find((b) => b.n === 0); Object.assign(cue, { on: true, x: POOL.HEAD_X - 120, y: POOL.H / 2, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0 }); if (!freeSpot(g.balls, cue.x, cue.y, 0)) { cue.y = POOL.H / 4; } }
  if (!g.balls.find((b) => b.n === 0).on && !over) g.balls.find((b) => b.n === 0).on = true;
  if (over) {
    // what the shooter did (over.by), in words for "… — you potted the 8"
    over.by = me;
    over.text = { eight: 'potted the 8', snap: 'potted the 9 on the break', combo: 'potted the 9 off another ball', nine: 'potted the 9', 'eight-foul': 'fouled on the 8', 'eight-early': 'potted the 8 too soon', 'eight-pocket': 'potted the 8 in the wrong pocket', 'three fouls': 'fouled three times in a row' }[over.why] || '';
  }
  return { next: g, report: { foul, firstBall, potted, scratch, keep, text, facts, banked, took } };
}

// ── online: a shot as short text ("visit" = shots joined by spaces) ──
const b36 = (n, w) => Math.max(0, Math.round(n)).toString(36).padStart(w, '0');
/** "dddddd pp tt s" in base 36 → e.g. "1z3k0a2s6ma5" (+ ":xxx,yyy" placement, "=c" call). */
export function encodeShot(s) {
  let t = b36(s.dx + 10000, 3) + b36(s.dy + 10000, 3) + b36(s.power, 2) + b36((s.top || 0) + 10, 1) + b36((s.side || 0) + 10, 1);
  if (s.place) t += `:${b36(s.place.x * 10, 4)},${b36(s.place.y * 10, 4)}`;
  if (s.call != null) t += `=${s.call}`;
  return t;
}
export function decodeShot(t) {
  const m = /^([0-9a-z]{3})([0-9a-z]{3})([0-9a-z]{2})([0-9a-k])([0-9a-k])(?::([0-9a-z]{4}),([0-9a-z]{4}))?(?:=([0-5]))?$/.exec(t);
  if (!m) return null;
  const n = (x) => parseInt(x, 36);
  const s = { dx: n(m[1]) - 10000, dy: n(m[2]) - 10000, power: n(m[3]), top: n(m[4]) - 10, side: n(m[5]) - 10, place: null, call: null };
  if (Math.abs(s.dx) > 10000 || Math.abs(s.dy) > 10000 || (!s.dx && !s.dy) || s.power < 1 || s.power > 100) return null;
  if (m[6]) s.place = { x: n(m[6]) / 10, y: n(m[7]) / 10 };
  if (m[8] != null) s.call = Number(m[8]);
  return s;
}
