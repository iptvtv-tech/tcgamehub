// ─────────────────────────────────────────────────────────────
//  TEXAS HOLD'EM — the rules (/classics/texas-holdem/). Pure, runs in Node too.
//
//  Cards 0–51 as in Video Poker: suit = Math.floor(c / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), c % 13 = 0 is the Ace,
//  then 2 … King. A no-limit tournament at a table of up to six: everyone starts with STACK fun chips,
//  the blinds rise every `handsPerLevel` hands, and a player with no chips left is out; the last one
//  with chips wins. Fun chips only — never real money, never arcade tokens.
//
//  The table is a plain object (it can be saved as JSON and picked up again). Every hand's deck comes
//  from the tournament's seed and the hand number, so a tournament can be replayed exactly.
//
//    const t = newTable({ names: ['You', 'Glacier', …], seed });
//    startHand(t);                         // button, blinds, two cards each
//    legal(t)  → { seat, toCall, canCheck, canRaise, minTo, maxTo, pot, … }   (the player to act)
//    act(t, { type: 'fold' | 'check' | 'call' | 'raise' | 'allin', to })      (raise to `to` in all)
//    t.events  — what happened, in order, for the page to show (it empties them)
//    t.phase   — 'betting' | 'done' (hand over: call startHand again) | 'over' (tournament won)
// ─────────────────────────────────────────────────────────────
import { mulberry32, hashString } from '../../assets/js/rng.js';

export const STACK = 1500;
export const HANDS_PER_LEVEL = 8;
/** The blinds by level: [small, big]. The last level repeats. */
export const BLINDS = [
  [10, 20], [15, 30], [25, 50], [40, 80], [60, 120], [80, 160], [100, 200], [150, 300], [200, 400],
  [300, 600], [400, 800], [500, 1000], [700, 1400], [1000, 2000], [1500, 3000], [2000, 4000],
];
export const blindsAt = (level) => BLINDS[Math.min(level, BLINDS.length - 1)];

// ── cards ──
export const suitOf = (c) => Math.floor(c / 13);
/** 2 … 14 (Ace high). */
export const rankOf = (c) => (c % 13 === 0 ? 14 : (c % 13) + 1);
export const RANK_CH = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const SUIT_CH = ['♠', '♥', '♦', '♣'];
export const cardName = (c) => `${RANK_CH[rankOf(c)]}${SUIT_CH[suitOf(c)]}`;

/** A shuffled deck (Fisher–Yates) from a random-number function. */
export function shuffled(rand) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
export const deckFor = (seed, hand) => shuffled(mulberry32(hashString(`holdem:${seed}:${hand}`)));

// ── the hand reader ──
// score(cards) for 5 to 7 cards: the best five-card hand as one number, higher wins. The category sits
// at bit 20 (0 high card, 1 pair, 2 two pair, 3 three of a kind, 4 straight, 5 flush, 6 full house,
// 7 four of a kind, 8 straight flush) and up to five ranks below it, four bits each, most important first.
export const HIGH = 0, PAIR = 1, TWO_PAIR = 2, TRIPS = 3, STRAIGHT = 4, FLUSH = 5, FULL = 6, QUADS = 7, STRAIGHT_FLUSH = 8;
const RV = new Uint8Array(52), SV = new Uint8Array(52);
for (let c = 0; c < 52; c++) { RV[c] = rankOf(c); SV[c] = suitOf(c); }
const cnt = new Uint8Array(15), sm = new Int32Array(4), sc = new Uint8Array(4);
function straightHigh(mask) {
  if (mask & (1 << 14)) mask |= 2;                         // the Ace also plays low: A-2-3-4-5
  for (let h = 14; h >= 5; h--) { const m = 0x1f << (h - 4); if ((mask & m) === m) return h; }
  return 0;
}
/** The best ranks present (cnt ≥ 1) other than a and b, packed: `k` of them into the top fields after `used`. */
function kickers(k, a, b) {
  let v = 0, got = 0;
  for (let r = 14; r >= 2 && got < k; r--) if (cnt[r] && r !== a && r !== b) { v = (v << 4) | r; got++; }
  return v << (4 * (k - got));
}
export function score(cards, n = cards.length) {
  cnt.fill(0); sm.fill(0); sc.fill(0);
  let all = 0;
  for (let i = 0; i < n; i++) { const c = cards[i], r = RV[c], s = SV[c]; cnt[r]++; sm[s] |= 1 << r; sc[s]++; all |= 1 << r; }
  let fs = -1;
  for (let s = 0; s < 4; s++) if (sc[s] >= 5) fs = s;
  if (fs >= 0) { const h = straightHigh(sm[fs]); if (h) return (STRAIGHT_FLUSH << 20) | (h << 16); }
  let q = 0, t1 = 0, t2 = 0, p1 = 0, p2 = 0;
  for (let r = 14; r >= 2; r--) {
    const k = cnt[r];
    if (k === 4) { if (!q) q = r; }
    else if (k === 3) { if (!t1) t1 = r; else if (!t2) t2 = r; }
    else if (k === 2) { if (!p1) p1 = r; else if (!p2) p2 = r; }
  }
  if (q) return (QUADS << 20) | (q << 16) | (kickers(1, q, 0) << 12);
  if (t1 && (t2 || p1)) return (FULL << 20) | (t1 << 16) | (Math.max(t2, p1) << 12);
  if (fs >= 0) {
    let v = 0, got = 0;
    for (let r = 14; r >= 2 && got < 5; r--) if (sm[fs] & (1 << r)) { v = (v << 4) | r; got++; }
    return (FLUSH << 20) | v;
  }
  const h = straightHigh(all);
  if (h) return (STRAIGHT << 20) | (h << 16);
  if (t1) return (TRIPS << 20) | (t1 << 16) | (kickers(2, t1, 0) << 8);
  if (p1 && p2) return (TWO_PAIR << 20) | (p1 << 16) | (p2 << 12) | (kickers(1, p1, p2) << 8);
  if (p1) return (PAIR << 20) | (p1 << 16) | (kickers(3, p1, 0) << 4);
  return (HIGH << 20) | kickers(5, 0, 0);
}
export const category = (s) => s >> 20;

const PLURAL = ['', '', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', 'Jacks', 'Queens', 'Kings', 'Aces'];
const NAME = ['', '', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'];
/** "Pair of 9s", "Two pair, Kings and 4s", "Flush, Ace high", "Royal flush" … */
export function describe(s) {
  const r = (i) => (s >> (16 - 4 * i)) & 15;
  switch (s >> 20) {
    case STRAIGHT_FLUSH: return r(0) === 14 ? 'Royal flush' : `Straight flush, ${NAME[r(0)]} high`;
    case QUADS: return `Four of a kind, ${PLURAL[r(0)]}`;
    case FULL: return `Full house, ${PLURAL[r(0)]} full of ${PLURAL[r(1)]}`;
    case FLUSH: return `Flush, ${NAME[r(0)]} high`;
    case STRAIGHT: return `Straight, ${NAME[r(0)]} high`;
    case TRIPS: return `Three ${PLURAL[r(0)]}`;
    case TWO_PAIR: return `Two pair, ${PLURAL[r(0)]} and ${PLURAL[r(1)]}`;
    case PAIR: return `Pair of ${PLURAL[r(0)]}`;
    default: return `High card, ${NAME[r(0)]}`;
  }
}
/** Short names for the categories (the hint line, the share text). */
export const CATEGORY_NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];

/** The 169 starting hands: 'AA', 'AKs', 'AKo' … '32o' (pairs, suited, offsuit). */
export function handClass(a, b) {
  let r1 = rankOf(a), r2 = rankOf(b);
  if (r2 > r1) [r1, r2] = [r2, r1];
  const ch = (r) => 'xx23456789TJQKA'[r];
  return r1 === r2 ? `${ch(r1)}${ch(r2)}` : `${ch(r1)}${ch(r2)}${suitOf(a) === suitOf(b) ? 's' : 'o'}`;
}

// ── the table ──
/**
 * A new tournament. names: one per seat (seat 0 is usually the player). Seats keep their index for good.
 * opts: { stack, seed, handsPerLevel, bots: [style per seat, null for a person] }
 */
export function newTable({ names, stack = STACK, seed = 1, handsPerLevel = HANDS_PER_LEVEL }) {
  return {
    seed, handsPerLevel, handNo: 0, level: 0, button: -1,
    seats: names.map((name, i) => ({ i, name, stack, start: stack, cards: [], bet: 0, total: 0, folded: false, allIn: false, out: false, acted: false, canRaise: true, place: 0, shown: false,
      pre: '', aggr: 0, habits: { hands: 0, played: 0, raised: 0, bets: 0, calls: 0, shown: 0, bluffs: 0 } })),
    board: [], deck: [], dealt: 0, street: '', phase: 'idle', toAct: -1, currentBet: 0, raiseBy: 0, sb: 0, bb: 0, lastRaiser: -1, raises: 0, actions: 0,
    events: [], results: null, finished: [],      // finished: seat indices in the order they went out
  };
}

const live = (t) => t.seats.filter((s) => !s.out);
/** The next seat after i (clockwise) that passes test. */
function nextSeat(t, i, test) {
  const n = t.seats.length;
  for (let k = 1; k <= n; k++) { const s = t.seats[(i + k) % n]; if (test(s)) return s.i; }
  return -1;
}
const inHand = (s) => !s.out && !s.folded;
const canAct = (s) => inHand(s) && !s.allIn;
/** Everything in the middle: what is in the pots plus the bets in front of the players. */
export const potTotal = (t) => t.seats.reduce((a, s) => a + s.total, 0);

function put(t, s, amount) {
  const x = Math.min(amount, s.stack);
  s.stack -= x; s.bet += x; s.total += x;
  if (s.stack === 0) s.allIn = true;
  return x;
}

/** Start the next hand: move the button, post the blinds, deal two cards each. */
export function startHand(t) {
  if (t.phase === 'over') throw new Error('the tournament is over');
  if (t.phase === 'betting') throw new Error('a hand is still being played');
  t.handNo++;
  const lvl = Math.floor((t.handNo - 1) / t.handsPerLevel);
  if (lvl !== t.level || t.handNo === 1) { t.level = lvl; const [sb, bb] = blindsAt(lvl); t.events.push({ type: 'blinds', level: lvl, sb, bb, hand: t.handNo }); }
  [t.sb, t.bb] = blindsAt(t.level);
  for (const s of t.seats) {
    Object.assign(s, { cards: [], bet: 0, total: 0, folded: s.out, allIn: false, acted: false, canRaise: true, shown: false, start: s.stack, pre: '', aggr: 0 });
    if (!s.out) s.habits.hands++;
  }
  t.board = []; t.results = null; t.street = 'preflop'; t.phase = 'betting'; t.actions = 0; t.lastRaiser = -1; t.raises = 0;
  t.deck = deckFor(t.seed, t.handNo); t.dealt = 0;
  t.button = nextSeat(t, t.button < 0 ? t.seats.length - 1 : t.button, (s) => !s.out);
  const players = live(t);
  let sbSeat, bbSeat, first;
  if (players.length === 2) {                               // heads-up: the button is the small blind and acts first before the flop
    sbSeat = t.button; bbSeat = nextSeat(t, t.button, (s) => !s.out); first = sbSeat;
  } else {
    sbSeat = nextSeat(t, t.button, (s) => !s.out); bbSeat = nextSeat(t, sbSeat, (s) => !s.out); first = nextSeat(t, bbSeat, (s) => !s.out);
  }
  t.sbSeat = sbSeat; t.bbSeat = bbSeat;
  const sbPaid = put(t, t.seats[sbSeat], t.sb), bbPaid = put(t, t.seats[bbSeat], t.bb);
  t.events.push({ type: 'hand', hand: t.handNo, button: t.button, sbSeat, bbSeat, sb: sbPaid, bb: bbPaid });
  t.currentBet = t.bb; t.raiseBy = t.bb;                    // the others call the full big blind, even when it was posted short
  // two cards each, one at a time round the table from the small blind
  for (let round = 0; round < 2; round++) {
    let i = sbSeat;
    for (let k = 0; k < players.length; k++) { t.seats[i].cards.push(t.deck[t.dealt++]); i = nextSeat(t, i, (s) => !s.out); }
  }
  t.events.push({ type: 'deal' });
  t.toAct = first;
  settle(t, first, true);
  return t;
}

/** What the player to act may do. */
export function legal(t) {
  if (t.phase !== 'betting') return null;
  const s = t.seats[t.toAct];
  const owe = t.currentBet - s.bet, toCall = Math.min(Math.max(0, owe), s.stack);
  const others = t.seats.filter((o) => o !== s && canAct(o)).length;
  const maxTo = s.bet + s.stack;
  let minTo = t.currentBet === 0 ? Math.min(t.bb, maxTo) : t.currentBet + t.raiseBy;
  const canRaise = s.canRaise && others > 0 && maxTo > t.currentBet;
  if (minTo > maxTo) minTo = maxTo;                       // only an all-in for less than a full raise
  return { seat: s.i, toCall, canCheck: owe <= 0, canRaise, minTo, maxTo, pot: potTotal(t), currentBet: t.currentBet, bet: s.bet, stack: s.stack, bb: t.bb, street: t.street };
}

/** The player to act does something. Throws on anything the rules don't allow. */
export function act(t, a) {
  const L = legal(t);
  if (!L) throw new Error('nobody is to act');
  const s = t.seats[t.toAct];
  let type = a.type, to = a.to;
  if (type === 'allin') { if (L.canRaise) { type = 'raise'; to = L.maxTo; } else if (!L.canCheck) type = 'call'; else type = 'check'; }
  if (type === 'call' && L.canCheck) type = 'check';
  const ev = { type: 'act', seat: s.i, street: t.street };
  if (type === 'fold') {
    if (L.canCheck) throw new Error('fold when a check is free');        // the page never offers it; bots never do it
    s.folded = true; ev.act = 'fold';
  } else if (type === 'check') {
    if (!L.canCheck) throw new Error(`check when ${L.toCall} is owed`);
    ev.act = 'check';
  } else if (type === 'call') {
    ev.amount = put(t, s, L.toCall); ev.act = s.allIn ? 'call-allin' : 'call';
    s.habits.calls++;
    if (t.street === 'preflop' && !s.pre) { s.pre = 'call'; s.habits.played++; }
  } else if (type === 'raise') {
    if (!L.canRaise) throw new Error('no raise allowed here');
    if (!Number.isInteger(to) || to < L.minTo || to > L.maxTo) throw new Error(`raise to ${to}: must be ${L.minTo}–${L.maxTo}`);
    const by = to - t.currentBet, wasBet = t.currentBet === 0;
    put(t, s, to - s.bet);
    const full = wasBet || by >= t.raiseBy;
    for (const o of t.seats) {
      if (o === s || !canAct(o)) continue;
      if (full) { o.acted = false; o.canRaise = true; }
      else if (o.acted) { o.acted = false; o.canRaise = false; }    // an all-in for less than a full raise: call or fold only
    }
    if (full || wasBet) t.raiseBy = Math.max(by, t.bb);       // an opening bet always reopens; the next raise is at least a big blind
    t.currentBet = to; t.lastRaiser = s.i; t.raises++; s.aggr++;
    if (wasBet) s.habits.bets++; else s.habits.raised++;
    if (t.street === 'preflop') { if (s.pre !== 'raise') { if (!s.pre) s.habits.played++; s.pre = 'raise'; } }
    ev.act = wasBet ? 'bet' : 'raise'; ev.to = to; if (s.allIn) ev.allIn = true;
  } else throw new Error(`unknown action ${type}`);
  s.acted = true;
  t.actions++;
  t.events.push(ev);
  settle(t, s.i, false);
  return t;
}

/** After an action (or a deal): end the hand, close the betting round, or find who acts next. */
function settle(t, from, fresh) {
  const left = t.seats.filter(inHand);
  if (left.length === 1) return finish(t, [left[0]]);
  const needs = (o) => canAct(o) && (!o.acted || o.bet < t.currentBet);
  const next = fresh && needs(t.seats[from]) ? from : nextSeat(t, from, needs);
  if (next >= 0) {
    // a lone player with chips who is not facing a bet has nobody to bet against
    const active = t.seats.filter(canAct);
    if (!(active.length === 1 && t.seats[next].bet >= t.currentBet)) { t.toAct = next; return; }
  }
  nextStreet(t);
}

function nextStreet(t) {
  for (const s of t.seats) { s.bet = 0; s.acted = false; s.canRaise = true; }
  t.currentBet = 0; t.raiseBy = t.bb; t.lastRaiser = -1; t.raises = 0;
  const deal = (n) => { t.dealt++; for (let k = 0; k < n; k++) t.board.push(t.deck[t.dealt++]); };   // burn one, then deal
  if (t.street === 'preflop') { deal(3); t.street = 'flop'; }
  else if (t.street === 'flop') { deal(1); t.street = 'turn'; }
  else if (t.street === 'turn') { deal(1); t.street = 'river'; }
  else return showdown(t);
  t.events.push({ type: 'street', street: t.street, board: t.board.slice() });
  const active = t.seats.filter(canAct);
  if (active.length <= 1) {                                // everyone else is all in: show the cards and run the board out
    if (!t.seats.some((s) => s.shown)) { for (const s of t.seats) if (inHand(s)) s.shown = true; t.events.push({ type: 'reveal', seats: t.seats.filter(inHand).map((s) => s.i) }); }
    return nextStreet(t);
  }
  const first = nextSeat(t, t.button, canAct);
  t.toAct = first;
  settle(t, first, true);
}

/** The pots from what each player put in: layer by layer, each open to those still in who paid that far. */
export function pots(t) {
  const levels = [...new Set(t.seats.filter((s) => s.total > 0).map((s) => s.total))].sort((a, b) => a - b);
  const out = [];
  let prev = 0;
  for (const lv of levels) {
    let amount = 0;
    for (const s of t.seats) amount += Math.max(0, Math.min(s.total, lv) - prev);
    const eligible = t.seats.filter((s) => inHand(s) && s.total >= lv).map((s) => s.i);
    if (amount > 0) {
      const last = out[out.length - 1];
      if (last && last.eligible.join() === eligible.join()) last.amount += amount;
      else out.push({ amount, eligible });
    }
    prev = lv;
  }
  return out;
}

function showdown(t) {
  t.street = 'showdown';
  const left = t.seats.filter(inHand);
  for (const s of left) { s.score = score([...s.cards, ...t.board]); s.shown = true; s.habits.shown++; if (s.aggr && category(s.score) === HIGH) s.habits.bluffs++; }
  return finish(t, left);
}

/** Pay the pots to the best hands among those eligible (ties split, odd chips from the button round). */
function finish(t, left) {
  const awards = [];
  // chips nobody still in the hand could match go back to whoever put them in (a small blind folding to a
  // big blind who was all in for less, a bet nobody called)
  const most = Math.max(...left.map((s) => s.total));
  for (const s of t.seats) if (s.total > most) { const back = s.total - most; s.stack += back; s.total = most; awards.push({ seat: s.i, amount: back, of: back, split: 1, uncalled: true }); }
  const order = (i) => (i - t.button - 1 + t.seats.length) % t.seats.length;   // first seat left of the button first
  for (const p of pots(t)) {
    let winners;
    if (left.length === 1) winners = [left[0].i].filter((i) => p.eligible.includes(i));
    else {
      const best = Math.max(...p.eligible.map((i) => t.seats[i].score));
      winners = p.eligible.filter((i) => t.seats[i].score === best).sort((a, b) => order(a) - order(b));
    }
    const share = Math.floor(p.amount / winners.length);
    let odd = p.amount - share * winners.length;
    for (const w of winners) { const x = share + (odd > 0 ? 1 : 0); if (odd > 0) odd--; t.seats[w].stack += x; awards.push({ seat: w, amount: x, of: p.amount, split: winners.length, uncalled: p.eligible.length === 1 && left.length > 1 }); }
  }
  t.results = { awards, shown: left.length > 1 ? left.map((s) => ({ seat: s.i, score: s.score, name: describe(s.score) })) : [], board: t.board.slice() };
  t.events.push({ type: 'win', ...t.results, showdown: left.length > 1 });
  for (const s of t.seats) { s.bet = 0; s.total = 0; }           // everything in the middle is paid out
  t.toAct = -1;
  // out of chips: out of the tournament (two going out in one hand: the bigger stack at the start of it finishes higher)
  const bust = t.seats.filter((s) => !s.out && s.stack === 0).sort((a, b) => a.start - b.start || order(b.i) - order(a.i));
  let alive = live(t).length;
  for (const s of bust) { s.out = true; s.place = alive--; t.finished.push(s.i); t.events.push({ type: 'out', seat: s.i, place: s.place }); }
  const still = live(t);
  if (still.length === 1) { still[0].place = 1; t.phase = 'over'; t.events.push({ type: 'over', winner: still[0].i }); }
  else t.phase = 'done';
}

/** Hand the events to the page (and forget them here). */
export const drain = (t) => t.events.splice(0, t.events.length);
