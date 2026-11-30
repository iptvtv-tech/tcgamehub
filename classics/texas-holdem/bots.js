// ─────────────────────────────────────────────────────────────
//  TEXAS HOLD'EM — the computer players. Pure, runs in Node too.
//
//  Each player has a STYLE you can learn to read (careful, loose, aggressive, bluffer, tricky) and the
//  table has a LEVEL (easy, medium, hard) that sets how well they all play:
//    • Easy plays too many hands, calls too much, ignores the price of a call now and then and makes
//      the odd careless move.
//    • Medium weighs the price of every call and plays push-or-fold when short of chips.
//    • Hard also puts opponents on hands — a raiser holds better cards than a caller, and it watches
//      how often each player (you too) plays, raises and shows down a bluff — and sizes its bets.
//  Before the flop they read the starting-hand table (preflop.js); after it they deal out the rest
//  hundreds of times to see how often they win (equity()). Every choice comes from dice seeded by the
//  tournament, the hand and the action, so a tournament plays the same way twice.
// ─────────────────────────────────────────────────────────────
import { legal, score, category, describe, handClass, rankOf, suitOf, HIGH, PAIR } from './holdem.js';
import { PREFLOP } from './preflop.js';
import { mulberry32, hashString } from '../../assets/js/rng.js';

export const LEVEL_IDS = ['easy', 'medium', 'hard'];
/** sims: deals to judge a hand; noise: error in that judgement; slip: careless moves; ranges: puts
 *  opponents on hands; short: push-or-fold when short; reads: watches habits; wide: plays more hands;
 *  payoff: calls any bet with a pair or better; cbet: bets the flop after raising before it; steal:
 *  raises more from the last seats; thin: bets smaller edges against players who call a lot. */
export const LEVELS = {
  easy: { sims: 150, noise: 0.14, slip: 0.14, ranges: false, short: false, reads: false, wide: 0.15, payoff: 0.6, cbet: 0, steal: 0, thin: false },
  medium: { sims: 350, noise: 0.04, slip: 0.02, ranges: false, short: true, reads: false, wide: 0.03, payoff: 0.1, cbet: 0.45, steal: 0.02, thin: false },
  hard: { sims: 700, noise: 0.01, slip: 0, ranges: true, short: true, reads: true, wide: 0, payoff: 0, cbet: 0.65, steal: 0.07, thin: true },
};
/** open: hands raised first in (a share of all hands), late: more from the last seats, call: hands
 *  that call one raise, three: hands that re-raise, aggr: how often a strong hand bets rather than
 *  checks, bluff: how often a weak one bets, margin: extra win chance wanted over the price of a call,
 *  size: bet size (share of the pot), slow: how often a monster is played quietly, limp: calls in. */
export const STYLES = {
  careful: { open: 0.12, late: 0.08, call: 0.09, three: 0.035, aggr: 0.8, bluff: 0.03, margin: 0.06, size: 0.65, slow: 0.05, limp: 0 },
  loose: { open: 0.2, late: 0.1, call: 0.36, three: 0.025, aggr: 0.35, bluff: 0.05, margin: -0.07, size: 0.5, slow: 0.15, limp: 0.5 },
  aggressive: { open: 0.3, late: 0.15, call: 0.15, three: 0.09, aggr: 0.95, bluff: 0.15, margin: 0, size: 0.85, slow: 0, limp: 0 },
  bluffer: { open: 0.24, late: 0.14, call: 0.15, three: 0.07, aggr: 0.7, bluff: 0.32, margin: 0.03, size: 0.75, slow: 0.05, limp: 0 },
  tricky: { open: 0.18, late: 0.12, call: 0.16, three: 0.05, aggr: 0.6, bluff: 0.1, margin: 0, size: 0.6, slow: 0.4, limp: 0.2 },
};
export const STYLE_NAMES = { careful: 'careful', loose: 'loose', aggressive: 'aggressive', bluffer: 'bluffer', tricky: 'tricky' };
/** Two characters per style; a table seats one of each style. */
export const CHARACTERS = [
  { name: 'Glacier', style: 'careful', blurb: 'Plays few hands. When Glacier bets, believe it.' },
  { name: 'Flint', style: 'careful', blurb: 'Waits for good cards and folds the rest.' },
  { name: 'Slush', style: 'loose', blurb: 'Plays almost any two cards and calls far too often.' },
  { name: 'Drift', style: 'loose', blurb: 'Hates to fold. Bluffing Drift rarely works.' },
  { name: 'Blizzard', style: 'aggressive', blurb: 'Raises often and bets big.' },
  { name: 'Ember', style: 'aggressive', blurb: 'Pushes hard at every pot it can.' },
  { name: 'Mirage', style: 'bluffer', blurb: 'Loves a bluff, most of all when the board looks scary.' },
  { name: 'Dune', style: 'bluffer', blurb: 'Bets as if it has it. Often it doesn\'t.' },
  { name: 'Sphinx', style: 'tricky', blurb: 'Hides strong hands behind checks and small bets.' },
  { name: 'Frost', style: 'tricky', blurb: 'Quiet until the river, then it springs.' },
];
/** Five characters for a table, one of each style, in a seat order from the seed. */
export function pickTable(seed) {
  const r = mulberry32(hashString(`holdem-table:${seed}`));
  const styles = Object.keys(STYLES);
  const picks = styles.map((st) => { const two = CHARACTERS.filter((c) => c.style === st); return two[Math.floor(r() * two.length)]; });
  for (let i = picks.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [picks[i], picks[j]] = [picks[j], picks[i]]; }
  return picks;
}

// ── how strong a starting hand is ──
/** TOP[a*52+b]: the share of all 1,326 starting hands at least this strong (0.0045 = Aces, 1 = the worst). */
const TOP = new Float32Array(52 * 52);
{
  const combos = (k) => (k.length === 2 ? 6 : k[2] === 's' ? 4 : 12);
  const keys = Object.keys(PREFLOP).sort((x, y) => (PREFLOP[y][1] - PREFLOP[x][1]) || (PREFLOP[y][0] - PREFLOP[x][0]));
  const top = {};
  let acc = 0;
  for (const k of keys) { acc += combos(k); top[k] = acc / 1326; }
  for (let a = 0; a < 52; a++) for (let b = 0; b < 52; b++) if (a !== b) TOP[a * 52 + b] = top[handClass(a, b)];
}
export const topShare = (cards) => TOP[cards[0] * 52 + cards[1]];
/** Win chance before the flop against `opps` random hands (from the table). */
export const preflopEquity = (cards, opps) => PREFLOP[handClass(cards[0], cards[1])][Math.max(1, Math.min(5, opps)) - 1] / 1000;

// ── how often a hand wins from here ──
const used = new Uint8Array(52), seven = new Int32Array(7), oppCards = new Int32Array(10), boardBuf = new Int32Array(5);
/**
 * Deal the rest out `sims` times: how often `hole` wins (ties shared) against `opps` others. ranges: for
 * each opponent, the share of starting hands it holds (0.2 = the top fifth), or 0/undefined for any two.
 */
export function equity(hole, board, opps, sims, rand, ranges = null) {
  if (opps <= 0) return 1;
  let eq = 0;
  for (let n = 0; n < sims; n++) {
    used.fill(0);
    used[hole[0]] = 1; used[hole[1]] = 1;
    for (let i = 0; i < board.length; i++) used[board[i]] = 1;
    const draw = () => { let c; do c = (rand() * 52) | 0; while (used[c]); used[c] = 1; return c; };
    for (let o = 0; o < opps; o++) {
      const r = ranges ? ranges[o] : 0;
      let a = 0, b = 0;
      for (let k = 0; ; k++) {
        a = draw(); b = draw();
        if (!r || k >= 20 || TOP[a * 52 + b] <= r) break;
        used[a] = 0; used[b] = 0;
      }
      oppCards[2 * o] = a; oppCards[2 * o + 1] = b;
    }
    let m = 0;
    for (let i = 0; i < board.length; i++) boardBuf[m++] = board[i];
    while (m < 5) boardBuf[m++] = draw();
    seven[0] = hole[0]; seven[1] = hole[1];
    for (let i = 0; i < 5; i++) seven[2 + i] = boardBuf[i];
    const mine = score(seven, 7);
    let best = 0, ties = 0;
    for (let o = 0; o < opps; o++) {
      seven[0] = oppCards[2 * o]; seven[1] = oppCards[2 * o + 1];
      const s = score(seven, 7);
      if (s > best) best = s;
      if (s === mine) ties++;
    }
    if (mine > best) eq += 1;
    else if (mine === best) eq += 1 / (ties + 1);
  }
  return eq / sims;
}

// ── the hint line for the player ──
const NAME = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'];
const PLURAL = ['', '', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', 'Jacks', 'Queens', 'Kings', 'Aces'];
/** "Pair of 9s", "Ace-King suited", "Queen-7 offsuit". */
export function startName(cards) {
  let [a, b] = cards.map(rankOf);
  if (b > a) [a, b] = [b, a];
  if (a === b) return `Pair of ${PLURAL[a]}`;
  return `${NAME[a]}-${NAME[b]} ${suitOf(cards[0]) === suitOf(cards[1]) ? 'suited' : 'offsuit'}`;
}
/** What the player holds and how often it wins against the others still in (any two cards each). */
export function hint(t, seat, sims = 2000) {
  const me = t.seats[seat];
  const opps = t.seats.filter((o) => o !== me && !o.out && !o.folded).length;
  const rand = mulberry32(hashString(`holdem-hint:${t.seed}:${t.handNo}:${t.street}:${seat}`));
  const made = t.board.length ? describe(score([...me.cards, ...t.board])) : startName(me.cards);
  const eq = t.board.length ? equity(me.cards, t.board, opps, sims, rand) : preflopEquity(me.cards, opps);
  return { made, eq, opponents: opps };
}

// ── choosing an action ──
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const checkOr = (L, other) => (L.canCheck ? { type: 'check' } : other);
const foldOr = (L) => checkOr(L, { type: 'fold' });
const callOr = (L) => checkOr(L, { type: 'call' });
/** Raise (or bet) to about `to` in all: rounded to the small blind, at least the minimum; close to everything means everything. */
function raiseTo(t, L, to) {
  if (!L.canRaise) return callOr(L);
  const unit = Math.max(5, t.sb);
  let x = Math.round(to / unit) * unit;
  x = clamp(x, L.minTo, L.maxTo);
  if (x >= L.maxTo * 0.75 || L.maxTo - x < 2 * t.bb) x = L.maxTo;
  return { type: 'raise', to: x };
}
const shove = (L) => (L.canRaise ? { type: 'raise', to: L.maxTo } : callOr(L));

/** The share of hands a player probably holds, from what it has done this hand (and, for Hard, its habits). */
function rangeOf(o, reads) {
  const h = o.habits, seen = h.hands >= 8;
  const played = seen ? clamp(h.played / h.hands, 0.08, 0.9) : 0.3;
  const raised = seen ? clamp(h.raised / h.hands, 0.04, 0.7) : 0.15;
  if (!reads) return o.pre === 'raise' ? 0.2 : o.pre === 'call' ? 0.4 : 0;
  if (o.pre === 'raise') return clamp(raised * 1.2, 0.04, 0.7) * (o.allIn ? 1.3 : 1);
  if (o.pre === 'call') return clamp(played * 1.1, 0.1, 0.95);
  return 0;
}
/** How often a player's shown-down bets were bluffs (0 … 1); Hard calls lighter against a bluffer. */
const bluffiness = (o) => (o.habits.shown >= 3 ? clamp(o.habits.bluffs / o.habits.shown, 0, 1) : 0);
/** A board that makes a strong hand likely: three of a suit, four in a run, or a pair. */
function scary(board) {
  if (board.length < 3) return false;
  const suits = [0, 0, 0, 0], ranks = new Set();
  let pair = false;
  for (const c of board) { suits[suitOf(c)]++; const r = rankOf(c); if (ranks.has(r)) pair = true; ranks.add(r); }
  if (Math.max(...suits) >= 3 || pair) return true;
  const rs = [...ranks].sort((a, b) => a - b);
  for (let i = 0; i + 3 < rs.length; i++) if (rs[i + 3] - rs[i] <= 4) return true;
  return false;
}

/**
 * The computer player to act chooses. profile: { style, level }. Returns { type, to }.
 */
export function decide(t, profile) {
  const L = legal(t);
  const me = t.seats[L.seat];
  const st = STYLES[profile.style] || STYLES.careful, lv = LEVELS[profile.level] || LEVELS.medium;
  const rand = mulberry32(hashString(`holdem-bot:${t.seed}:${t.handNo}:${t.actions}:${me.i}`));
  const opps = t.seats.filter((o) => o !== me && !o.out && !o.folded);
  if (lv.slip && rand() < lv.slip) return slip(t, L, rand);
  return t.street === 'preflop' ? preflop(t, L, me, opps, st, lv, rand) : postflop(t, L, me, opps, st, lv, rand);
}

/** Easy's careless moves: mostly a call or a check, sometimes a fold or a small raise. */
function slip(t, L, rand) {
  const r = rand();
  if (r < 0.62) return callOr(L);
  if (r < 0.85) return foldOr(L);
  return raiseTo(t, L, L.minTo);
}

function preflop(t, L, me, opps, st, lv, rand) {
  const top = topShare(me.cards), bb = t.bb;
  const behind = opps.filter((o) => !o.allIn && !o.acted).length;
  const late = behind <= 2;
  const eff = Math.min(me.stack + me.bet, Math.max(...opps.map((o) => o.stack + o.bet))) / bb;
  const price = L.toCall / (L.pot + L.toCall);
  const open = st.open + (late ? st.late + lv.steal : 0) + lv.wide;
  const callR = st.call + lv.wide * 1.3;

  // short of chips: all in or out
  if (lv.short && eff <= 12) {
    if (t.raises === 0) {
      const push = clamp(0.06 + (12 - eff) * 0.035 + (late ? 0.12 : 0) + (st.aggr - 0.6) * 0.1, 0.05, 0.75);
      if (top <= push) return shove(L);
      if (L.canCheck) return { type: 'check' };
      return (me.i === t.sbSeat && top <= push * 1.5 && L.toCall <= bb / 2) ? { type: 'call' } : { type: 'fold' };
    }
    const raiser = t.seats[t.lastRaiser];
    const eq = equity(me.cards, [], 1, 300, rand, [rangeOf(raiser, lv.reads) || 0.35]);
    if (eq > price + st.margin * 0.5) return (top <= 0.05 && L.canRaise) ? shove(L) : { type: 'call' };
    return foldOr(L);
  }

  if (t.raises === 0) {
    const limpers = opps.filter((o) => o.pre === 'call').length;
    if (top <= open) {
      if (top <= 0.03 && rand() < st.slow) return callOr(L);              // a quiet monster
      if (st.limp && rand() < st.limp * 0.6 && top > 0.05) return callOr(L);
      return raiseTo(t, L, bb * (2.5 + limpers + (st.aggr > 0.85 ? 0.5 : 0)));
    }
    if (L.canCheck) return { type: 'check' };
    if (me.i === t.sbSeat && top <= open + 0.2 && L.toCall <= bb / 2) return { type: 'call' };
    if (st.limp && top <= open + st.limp * 0.5) return { type: 'call' };
    return { type: 'fold' };
  }

  const raiser = t.seats[t.lastRaiser];
  const size = t.currentBet / bb;
  const big = L.toCall > (me.stack + me.bet) * 0.4;
  if (big) {                                              // a call here puts most of the stack in: worth it?
    const eq = lv.ranges ? equity(me.cards, [], 1, 300, rand, [rangeOf(raiser, true) || 0.3]) : preflopEquity(me.cards, 1) - 0.08;
    if (eq > price + st.margin) return top <= 0.04 ? shove(L) : { type: 'call' };
    return foldOr(L);
  }
  if (t.raises === 1) {
    const three = st.three * (lv.reads && raiser.habits.hands >= 8 && raiser.habits.raised / raiser.habits.hands > 0.25 ? 1.6 : 1);
    if (top <= three || (late && top <= 0.35 && rand() < st.bluff * 0.25)) return raiseTo(t, L, t.currentBet * (late ? 3 : 3.5));
    let c = callR * (size <= 3 ? 1 : size <= 5 ? 0.7 : 0.45);
    if (me.i === t.bbSeat) c *= 1.35;
    if (top <= c) return callOr(L);
    return foldOr(L);
  }
  // re-raised already
  if (top <= 0.02 + (st.aggr > 0.85 ? 0.01 : 0)) return raiseTo(t, L, t.currentBet * 2.3);
  if (top <= 0.045 + lv.wide) return callOr(L);
  return foldOr(L);
}

function postflop(t, L, me, opps, st, lv, rand) {
  const n = opps.length;
  const ranges = lv.ranges ? opps.map((o) => rangeOf(o, true)) : null;
  let eq = equity(me.cards, t.board, n, lv.sims, rand, ranges);
  eq = clamp(eq + (rand() * 2 - 1) * lv.noise, 0, 1);
  const rel = eq * (n + 1);                               // 1 = an average share; heads-up 1.3 is a 65% hand
  const pot = L.pot, river = t.street === 'river';
  const behind = opps.filter((o) => !o.allIn && !o.acted).length;
  const sizeF = clamp(st.size + (rand() - 0.5) * 0.2, 0.35, 1.1);
  const fear = scary(t.board);
  // against players who call a lot, Hard bets thinner and bluffs less
  const callers = lv.thin && opps.every((o) => o.habits.hands >= 8 && o.habits.calls / o.habits.hands > 0.3);
  const valueAt = callers ? 1.15 : 1.3;

  if (L.canCheck) {
    if (rel >= valueAt && rand() < st.aggr + 0.15) {
      if (rel >= 1.75 && !river && rand() < st.slow) return { type: 'check' };
      return raiseTo(t, L, pot * sizeF);
    }
    if (me.pre === 'raise' && t.street === 'flop' && n <= 2 && rand() < lv.cbet * (n === 1 ? 1 : 0.6)) return raiseTo(t, L, pot * 0.55);
    let bluff = st.bluff * (n === 1 ? 1 : n === 2 ? 0.45 : 0.12) * (fear ? 1.6 : 1) * (behind === 0 ? 1.4 : 1) * (callers ? 0.4 : 1);
    if (rel < 1 && rand() < bluff) return raiseTo(t, L, pot * sizeF * 0.8);
    if (!river && rel >= 0.75 && rel < 1.3 && rand() < st.aggr * 0.3) return raiseTo(t, L, pot * 0.5);
    return { type: 'check' };
  }

  const price = L.toCall / (pot + L.toCall);
  const bettor = t.seats[t.lastRaiser] || opps[0];
  let need = price + st.margin;
  if (lv.reads && bettor) need -= 0.12 * bluffiness(bettor);
  if (lv.ranges) need += clamp((L.toCall / Math.max(1, pot - L.toCall) - 0.6) * 0.08, 0, 0.08);   // big bets mean big hands
  if (rel >= 1.7 && L.canRaise && rand() < st.aggr * 0.8) {
    if (!river && rand() < st.slow) return { type: 'call' };
    return raiseTo(t, L, t.currentBet * 2.5 + pot * 0.3);
  }
  if (eq >= need) return { type: 'call' };
  if (lv.payoff && rand() < lv.payoff && category(score([...me.cards, ...t.board])) >= PAIR) return { type: 'call' };   // "I've got a pair…"
  if (river && n === 1 && L.canRaise && rand() < st.bluff * 0.12) return raiseTo(t, L, t.currentBet * 2.5 + pot * 0.3);
  return { type: 'fold' };
}

export { category, HIGH };
