// node classics/texas-holdem/test.mjs
// Texas Hold'em, rules and computer players (the hand reader is proven in check.mjs):
//  1. the table: button, blinds, who acts first (heads-up too), the minimum raise, an all-in for less
//     than a raise not reopening the betting, folding only when there is something to call;
//  2. the pots, on hands with the cards set: side pots, a split with the odd chip, chips nobody could
//     match going back, two players out in one hand (the bigger stack finishes higher), the blinds rising;
//  3. 300 computer-only tournaments: every action legal, no chips made or lost after any action, nobody
//     out ever acts, every tournament ends with one player holding everything and places 1–6 given once;
//     the same seed plays the same tournament;
//  4. the computer players: they never fold when a check is free, Hard folds rubbish to a big raise and
//     never folds the best hand, short stacks go all in or fold, the hint reads hands right;
//  5. the badges' rules on set hands; the levels: a steady player finishes lower against Easy, then
//     Medium, then Hard.
import { newTable, startHand, legal, act, drain, potTotal, pots, STACK, BLINDS, HANDS_PER_LEVEL, blindsAt, describe, score } from './holdem.js';
import { decide, pickTable, hint, equity, topShare, STYLES, LEVEL_IDS } from './bots.js';
import { potBadges, bountyBadge, endBadges, isLow } from './badges.js';
import { CLASSICS } from '../../assets/js/games.js';
import { mulberry32 } from '../../assets/js/rng.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
const C = (str) => str.split(' ').map((x) => { const r = '23456789TJQKA'.indexOf(x[0]) + 2, s = 'shdc'.indexOf(x[1]); return s * 13 + (r === 14 ? 0 : r - 1); });
const table = (n, stacks, seed = 7) => { const t = newTable({ names: Array.from({ length: n }, (_, i) => `P${i}`), seed }); stacks?.forEach((x, i) => { t.seats[i].stack = x; }); return t; };
/** After startHand: give the seats these cards and lay the board out on the deck (burns in between). */
function rig(t, cards, board) {
  for (const [seat, str] of Object.entries(cards)) t.seats[seat].cards = C(str);
  const b = C(board), d = t.dealt;
  [t.deck[d + 1], t.deck[d + 2], t.deck[d + 3], t.deck[d + 5], t.deck[d + 7]] = b;
}
const chips = (t) => t.seats.reduce((a, s) => a + s.stack, 0) + potTotal(t);
const say = (t, type, to) => act(t, { type, to });

// ── 1. the table ──
{
  const t = table(6); startHand(t);
  check(t.button === 0 && t.sbSeat === 1 && t.bbSeat === 2 && t.toAct === 3, `six-handed: button 0, blinds 1 and 2, seat 3 first (got ${t.button}, ${t.sbSeat}, ${t.bbSeat}, ${t.toAct})`);
  check(t.seats[1].bet === 10 && t.seats[2].bet === 20 && legal(t).toCall === 20, 'the blinds are 10 and 20 and the first player owes 20');
  check(throws(() => say(t, 'check')), 'a check when 20 is owed is refused');
  check(throws(() => say(t, 'raise', 30)), 'a raise to 30 (less than a full raise) is refused');
  say(t, 'raise', 60);
  check(legal(t).minTo === 100, `after a raise to 60 the next raise is to at least 100 (got ${legal(t).minTo})`);
  check(throws(() => say(t, 'raise', 90)), 'a re-raise to 90 is refused');
  say(t, 'fold'); say(t, 'fold'); say(t, 'call');        // seats 4, 5 fold; the button calls
  say(t, 'fold'); say(t, 'call');                         // the small blind folds; the big blind calls
  check(t.street === 'flop' && t.board.length === 3 && t.toAct === 2, `three see the flop and the big blind acts first there (street ${t.street}, to act ${t.toAct})`);
  check(legal(t).canCheck && throws(() => say(t, 'fold')), 'nobody folds when a check is free');
  check(potTotal(t) === 190, `the pot is 60 × 3 + the small blind's 10 = 190 (got ${potTotal(t)})`);
  say(t, 'check'); say(t, 'check'); say(t, 'check');
  check(t.street === 'turn' && t.board.length === 4, 'three checks deal the turn');
  startHandAgain();
  function startHandAgain() {
    while (t.phase === 'betting') say(t, legal(t).canCheck ? 'check' : 'fold');
    startHand(t);
    check(t.button === 1 && t.sbSeat === 2 && t.bbSeat === 3, 'the button moves on one seat each hand');
  }
}
{
  const t = table(2); startHand(t);
  check(t.button === 0 && t.sbSeat === 0 && t.bbSeat === 1 && t.toAct === 0, 'heads-up: the button posts the small blind and acts first before the flop');
  say(t, 'call'); say(t, 'check');
  check(t.street === 'flop' && t.toAct === 1, 'heads-up: the big blind acts first after the flop');
}
{
  // an all-in for less than a full raise: those who have acted may only call or fold; those who have not may raise
  const t = table(5, [1500, 1500, 1500, 1500, 130]); startHand(t);   // button 0, blinds 1 and 2, seat 3 first
  say(t, 'raise', 100);                                    // seat 3 raises to 100 (by 80)
  say(t, 'allin');                                         // seat 4: 130 in all, 30 more — less than a full raise
  check(t.toAct === 0 && legal(t).canRaise, 'the button has not acted yet, so it may re-raise');
  say(t, 'call'); say(t, 'fold'); say(t, 'fold');          // the button calls 130, the blinds fold
  check(t.toAct === 3 && !legal(t).canRaise && legal(t).toCall === 30, `the first raiser, facing only the short all in, may call the extra 30 or fold (to act ${t.toAct}, may raise: ${legal(t)?.canRaise})`);
}

// ── 2. the pots ──
{
  // three all in for different amounts: a main pot and two side pots, won by different hands
  const t = table(4, [1500, 100, 300, 500]); startHand(t);  // button 0, SB 1 (100), BB 2 (300), seat 3 (500) first
  rig(t, { 0: '2c 7d', 1: 'As Ah', 2: 'Ks Kh', 3: 'Qs Qh' }, '2h 5d 9c Jd 3s');
  say(t, 'allin'); say(t, 'call'); say(t, 'allin'); say(t, 'allin');   // seat 3 shoves 500, seat 0 calls, the blinds shove
  check(t.phase === 'done', 'everyone all in: the board runs out and the hand ends');
  const won = Object.fromEntries(t.seats.map((s) => [s.i, s.stack]));
  // main 4×100 = 400 → Aces; side 3×200 = 600 → Kings; side 2×200 = 400 → Queens; seat 0 keeps 1000
  check(won[1] === 400 && won[2] === 600 && won[3] === 400 && won[0] === 1000, `side pots: Aces 400, Kings 600, Queens 400, the caller keeps 1000 (got ${JSON.stringify(won)})`);
  check(chips(t) === 2400, 'no chips made or lost in the side pots');
  check(t.seats.filter((s) => s.out).length === 0, 'nobody is out: everyone who went all in won a pot');
}
{
  // a split pot with an odd chip: the first winner left of the button gets it
  const t = table(3, [1500, 1500, 1500]); startHand(t);   // button 0, SB 1, BB 2
  rig(t, { 0: '2c 3d', 1: 'Ah 4c', 2: 'Ad 4s' }, 'Ks Qs Jh 9c 7d');
  say(t, 'fold'); say(t, 'raise', 55); say(t, 'call');    // pot: 55 + 55 = 110… plus nothing else
  t.seats[0].total += 1; t.seats[0].stack -= 1;           // a stray odd chip in the pot from the folded button
  while (t.phase === 'betting') say(t, 'check');
  check(t.seats[1].stack === 1500 - 55 + 56 && t.seats[2].stack === 1500 - 55 + 55, `a tie splits 111 as 56 to the small blind (left of the button) and 55 (got ${t.seats[1].stack}, ${t.seats[2].stack})`);
}
{
  // the small blind folds to a big blind all in for less: the extra 5 goes back
  const t = table(3, [1500, 1500, 5]); startHand(t);       // button 0, SB 1 (10), BB 2 (all in for 5)
  say(t, 'fold'); say(t, 'fold');
  check(t.seats[1].stack === 1495 && t.seats[2].stack === 10, `the big blind wins 5 + 5 and the small blind gets 5 back (got ${t.seats[1].stack}, ${t.seats[2].stack})`);
}
{
  // two out in one hand: the bigger stack at the start of it finishes higher
  const t = table(4, [1500, 200, 300, 1500]); startHand(t);
  rig(t, { 0: '2c 7d', 1: 'Qs Qh', 2: 'Ks Kh', 3: 'As Ah' }, '2h 5d 9c Jd 3s');
  say(t, 'allin'); say(t, 'fold'); say(t, 'allin'); say(t, 'allin');
  check(t.seats[1].out && t.seats[2].out && t.seats[1].place === 4 && t.seats[2].place === 3, `200 goes out 4th and 300 3rd (got ${t.seats[1].place}, ${t.seats[2].place})`);
}
{
  const t = table(6);
  for (let h = 1; h <= HANDS_PER_LEVEL * BLINDS.length + 10; h++) {
    for (const s of t.seats) { s.stack = STACK; s.out = false; }
    t.phase = 'done'; startHand(t);
    const want = blindsAt(Math.floor((h - 1) / HANDS_PER_LEVEL));
    if (!check(t.sb === want[0] && t.bb === want[1], `hand ${h}: blinds ${t.sb}/${t.bb}, should be ${want.join('/')}`)) break;
  }
  check(blindsAt(99)[1] === BLINDS[BLINDS.length - 1][1], 'past the last level the blinds stay at the top');
}

// ── 3. computer-only tournaments ──
const styles = Object.keys(STYLES);
function tournament(seed, prof, until = () => false) {
  const t = newTable({ names: prof.map((p, i) => `${p.level}${i}`), seed });
  const total = STACK * prof.length;
  let broken = null;
  while (t.phase !== 'over' && !until(t) && !broken) {
    startHand(t);
    while (t.phase === 'betting' && !broken) {
      const who = t.seats[t.toAct];
      if (who.out || who.folded || who.allIn) broken = `hand ${t.handNo}: ${who.name} acts while out, folded or all in`;
      const a = decide(t, prof[t.toAct]);
      try { act(t, a); } catch (e) { broken = `hand ${t.handNo}: ${who.name} (${prof[who.i].style}/${prof[who.i].level}) chose ${JSON.stringify(a)}: ${e.message}`; break; }
      if (chips(t) !== total) broken = `hand ${t.handNo}: ${chips(t)} chips on the table, should be ${total}`;
      if (t.seats.some((s) => s.stack < 0 || !Number.isInteger(s.stack))) broken = `hand ${t.handNo}: a stack went negative or fractional`;
    }
    drain(t);
    if (t.handNo > 600) broken = 'a tournament ran past 600 hands';
  }
  return { t, broken };
}
let played = 0, handsTotal = 0;
for (let g = 0; g < 300 && fails.length < 5; g++) {
  const prof = Array.from({ length: 6 }, (_, i) => ({ style: styles[(i + g) % 5], level: LEVEL_IDS[(i + g) % 3] }));
  const { t, broken } = tournament(9000 + g, prof);
  if (!check(!broken, `tournament ${g}: ${broken}`)) continue;
  played++; handsTotal += t.handNo;
  const places = t.seats.map((s) => s.place).sort();
  check(places.join() === '1,2,3,4,5,6', `tournament ${g}: places ${places.join()}`);
  check(t.seats.filter((s) => !s.out).length === 1 && t.seats.find((s) => s.place === 1).stack === STACK * 6, `tournament ${g}: the winner should hold every chip`);
}
{
  const prof = Array.from({ length: 6 }, (_, i) => ({ style: styles[i % 5], level: LEVEL_IDS[i % 3] }));
  const a = tournament(4242, prof).t, b = tournament(4242, prof).t;
  check(a.handNo === b.handNo && a.finished.join() === b.finished.join(), 'the same seed plays the same tournament');
}

// ── 4. the computer players ──
{
  // nobody folds for free: put every style and level in the big blind with rubbish after limps
  for (const style of styles) for (const level of LEVEL_IDS) {
    const t = table(3); startHand(t); rig(t, { 0: '2c 7d', 1: '3h 8s', 2: '2s 7h' }, 'Kd Qc 9s 4h 5c');
    say(t, 'call'); say(t, 'call');                       // button and small blind limp: the big blind can check
    const a = decide(t, { style, level });
    check(a.type !== 'fold', `${style}/${level} folds in the big blind when it could check`);
  }
}
{
  // Hard folds 7-2 to a big raise, and calls an all in with Aces
  for (const style of styles) {
    const t = table(3); startHand(t); rig(t, { 0: 'As Kd', 1: '7c 2d', 2: 'Jh Jd' }, 'Kd Qc 9s 4h 5c');
    say(t, 'raise', 200);
    check(decide(t, { style, level: 'hard' }).type === 'fold', `${style}/hard calls a big raise with 7-2 offsuit`);
    const u = table(3); startHand(u); rig(u, { 0: 'Kc Qd', 1: 'Ad Ah', 2: '9h 9d' }, 'Kd Qc 9s 4h 5c');
    say(u, 'allin');
    const a = decide(u, { style, level: 'hard' });
    check(a.type === 'call' || a.type === 'raise', `${style}/hard folds Aces to an all in`);
  }
}
{
  // never fold the best possible hand on the river
  for (const style of styles) for (const level of ['medium', 'hard']) {
    const t = table(2); startHand(t); rig(t, { 0: 'Ts 9s', 1: 'Ah Ad' }, 'Ks Qs Js 2h 3d');
    say(t, 'call'); say(t, 'check');
    while (t.street !== 'river') { say(t, 'check'); say(t, 'check'); }
    // the big blind (seat 1) acts first on the river: let it bet, then the royal flush must not fold
    if (t.toAct === 1) say(t, 'raise', 200);
    const a = decide(t, { style, level });
    check(a.type !== 'fold', `${style}/${level} folds a straight flush on the river`);
  }
}
{
  // short of chips (under 10 big blinds): all in or out, never a small raise
  for (const style of styles) for (const level of ['medium', 'hard']) {
    for (const hand of ['As Ad', 'Ks Qs', '7c 2d', 'Ts 9s', '5h 5d']) {
      const t = table(4, [1500, 1500, 1500, 150]); startHand(t);   // seat 3 acts first, with 7.5 big blinds
      rig(t, { 3: hand, 0: '2c 3c', 1: '4d 6h', 2: '8c 9d' }, 'Kd Qc 9s 4h 5c');
      const a = decide(t, { style, level });
      check(a.type === 'fold' || (a.type === 'raise' && a.to === 150), `${style}/${level} with ${hand} and 7.5 big blinds: ${JSON.stringify(a)} (all in or fold)`);
    }
  }
}
{
  // the hint
  const t = table(2); startHand(t); rig(t, { 0: 'As Ah', 1: '7c 2d' }, 'Ad Kc 9s 4h 5c');
  let h = hint(t, 0);
  check(h.made === 'Pair of Aces' && Math.abs(h.eq - 0.85) < 0.02 && h.opponents === 1, `hint before the flop: ${JSON.stringify(h)}`);
  say(t, 'call'); say(t, 'check');
  h = hint(t, 0);
  check(h.made === 'Three Aces' && h.eq > 0.9, `hint on the flop: ${JSON.stringify(h)}`);
  const r = mulberry32(5);
  check(Math.abs(equity(C('Kh Kd'), [], 1, 4000, r) - 0.82) < 0.025, 'Kings win about 82% against one random hand');
  check(topShare(C('As Ah')) < 0.005 && topShare(C('7c 2d')) > 0.9, 'Aces are the best start, 7-2 offsuit near the worst');
  check(describe(score(C('As Ah Ad 9s 4h 5c Kd'))) === 'Three Aces', 'describe three of a kind');
}

// ── the badges' rules, on set hands ──
{
  const ids = new Set(CLASSICS.find((c) => c.id === 'texas-holdem').achievements.map((a) => a.id));
  const known = (list) => list.every((x) => ids.has(x));
  // a full house shown down and won
  let t = table(2); startHand(t); rig(t, { 0: '9s 9h', 1: 'Ks Qd' }, '9d 5c 5s Jh 2c');
  say(t, 'call'); while (t.phase === 'betting') say(t, 'check');
  let w = t.results;
  const fh = potBadges({ ...w, showdown: true }, 0, t.seats[0].cards, '');
  check(fh.includes('full-house') && known(fh), `a full house shown down: ${fh}`);
  // nothing at all, a bet on the flop, everyone folds: Poker Face; the same with a pair, or a preflop steal: not
  t = table(2); startHand(t); rig(t, { 0: '7c 2d', 1: 'Ks Qd' }, '9d 5c 4s Jh Ac');
  say(t, 'call'); say(t, 'check'); say(t, 'raise', 60); say(t, 'fold');
  w = t.results;
  check(potBadges({ ...w, showdown: false }, 0, t.seats[0].cards, 'flop').includes('poker-face'), 'a bluff on the flop that everyone folds to is a Poker Face');
  check(!potBadges({ ...w, showdown: false }, 0, t.seats[0].cards, 'preflop').includes('poker-face'), 'a steal before the flop is not a Poker Face');
  check(!potBadges({ ...w, showdown: false }, 0, C('9c 2d'), 'flop').includes('poker-face'), 'a bet with a pair is not a Poker Face');
  check(bountyBadge(2).length === 0 && bountyBadge(3)[0] === 'bounty' && known(bountyBadge(3)), 'the third knockout is a Bounty Hunter');
  check(isLow(199, 20) && !isLow(200, 20), 'under 10 big blinds is low');
  const e = (o) => endBadges({ place: 1, level: 'easy', hintUsed: false, low: false, ...o });
  check(e({}).join() === 'beat-easy', 'winning on Easy: Ice Breaker only');
  check(e({ level: 'hard' }).sort().join() === 'beat-hard,heads-up,own-reads', `winning on Hard without the hint: ${e({ level: 'hard' })}`);
  check(!e({ level: 'medium', hintUsed: true }).includes('own-reads'), 'the hint rules out Own Reads');
  check(e({ place: 2, level: 'hard' }).join() === 'heads-up' && e({ place: 3, level: 'hard' }).length === 0, 'second on Hard is Heads Up; third is nothing');
  check(e({ low: true }).includes('comeback') && !endBadges({ place: 2, level: 'easy', low: true }).includes('comeback'), 'a win after being low is a comeback; second place is not');
  check(known([...e({ level: 'medium' }), ...e({ level: 'hard', low: true })]), 'every badge given is in the list');
}

// ── 5. the levels ──
// One steady player (careful, medium) at a table of five computer players of each level: it should
// finish lower against Easy, then Medium, then Hard (fixed seeds, so the numbers never wobble).
const N = 300, avg = {};
for (const level of LEVEL_IDS) {
  let place = 0;
  for (let g = 0; g < N; g++) {
    const bots = pickTable(500 + g);
    const prof = [{ style: 'careful', level: 'medium' }, ...bots.map((b) => ({ style: b.style, level }))];
    const { t } = tournament(500 + g, prof, (tt) => tt.seats[0].out);
    place += t.seats[0].place || 1;
  }
  avg[level] = place / N;
}
check(avg.easy < avg.medium - 0.25 && avg.medium < avg.hard - 0.15, `a steady player's average place: Easy ${avg.easy.toFixed(2)}, Medium ${avg.medium.toFixed(2)}, Hard ${avg.hard.toFixed(2)} — each level should be clearly harder`);

if (fails.length) {
  console.log(`✗ texas-holdem: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 15)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ texas-holdem — the table, the pots, ${played} computer tournaments (${Math.round(handsTotal / played)} hands each) with every rule holding, the computer players' sense, the hint; a steady player finishes ${avg.easy.toFixed(2)} on average against Easy, ${avg.medium.toFixed(2)} against Medium, ${avg.hard.toFixed(2)} against Hard`);
