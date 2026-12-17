// ─────────────────────────────────────────────────────────────
//  BACKGAMMON — the rules (no DOM: the page, the engine and the tests share them).
//  Fifteen checkers each on 24 points. Roll two dice and move checkers that many points (a double is
//  played four times); a point with two or more of the other side's checkers is closed; landing on a lone
//  checker (a blot) hits it to the bar, and a checker on the bar must come back in before anything else
//  moves. Once all fifteen are in your home board, bear them off; the first side to bear off all fifteen
//  wins. You must use both dice if you can (all four of a double), and if only one can be played, the
//  larger one when it can. No doubling cube: one game, one result (a gammon is shown, not scored).
//
//  Points: index 0–23. Side 0 moves from index 23 down to 0 and bears off below 0 (its point p is index
//  p − 1, home 0–5); side 1 moves from 0 up to 23 and bears off above 23 (its point p is index 24 − p,
//  home 18–23). pts[i] > 0: side 0's checkers; < 0: side 1's.
//  A step moves one checker: { from, to, die } with from 'bar' or a point index and to 'off' or an index.
//  Online it is written from the mover's side, as on a printed score sheet: "13-7", "b-20" (in from the
//  bar), "6-o" (borne off with a 6) or "3-o5" (borne off from the 3 with a 5); a turn with no move is
//  "pass". The dice are rolled by the server (online) or this device: needsDice and setDice.
// ─────────────────────────────────────────────────────────────
export const CHECKERS = 15;
const DIR = [-1, 1];

export function start() {
  const pts = new Array(24).fill(0);
  pts[23] = 2; pts[12] = 5; pts[7] = 3; pts[5] = 5;
  pts[0] = -2; pts[11] = -5; pts[16] = -3; pts[18] = -5;
  return { pts, bar: [0, 0], off: [0, 0], turn: 0, dice: [], rolled: null, plies: 0, winner: -1 };
}
export const clone = (s) => ({ pts: s.pts.slice(), bar: s.bar.slice(), off: s.off.slice(), turn: s.turn, dice: s.dice.slice(), rolled: s.rolled && s.rolled.slice(), plies: s.plies, winner: s.winner });
export const needsDice = (s) => s.winner < 0 && !s.rolled;
export function setDice(s, [a, b]) {
  s.rolled = [a, b];
  s.dice = a === b ? [a, a, a, a] : [Math.max(a, b), Math.min(a, b)];
}
/** Side `side`'s point number (1–24) for index i, and back. */
export const pointOf = (side, i) => (side === 0 ? i + 1 : 24 - i);
export const indexOf = (side, p) => (side === 0 ? p - 1 : 24 - p);
const mine = (s, side, i) => (side === 0 ? s.pts[i] > 0 : s.pts[i] < 0);
const count = (s, side, i) => (side === 0 ? Math.max(0, s.pts[i]) : Math.max(0, -s.pts[i]));
const theirs = (s, side, i) => (side === 0 ? Math.max(0, -s.pts[i]) : Math.max(0, s.pts[i]));
export const home = (side, i) => (side === 0 ? i <= 5 : i >= 18);
function allHome(s, side) {
  if (s.bar[side]) return false;
  for (let i = 0; i < 24; i++) if (mine(s, side, i) && !home(side, i)) return false;
  return true;
}
/** Every single checker move with one die (no look at the other dice). */
function singles(s, side, die) {
  const out = [];
  if (s.bar[side]) {
    const to = side === 0 ? 24 - die : die - 1;
    if (theirs(s, side, to) < 2) out.push({ from: 'bar', to, die, side });
    return out;
  }
  const bearing = allHome(s, side);
  for (let i = 0; i < 24; i++) {
    if (!mine(s, side, i)) continue;
    const to = i + DIR[side] * die;
    if (to >= 0 && to < 24) { if (theirs(s, side, to) < 2) out.push({ from: i, to, die, side }); continue; }
    if (!bearing) continue;
    const need = side === 0 ? i + 1 : 24 - i;          // the die that bears this checker off exactly
    if (die === need) { out.push({ from: i, to: 'off', die, side }); continue; }
    // a bigger die bears off the checker furthest from home, if none is further back
    let further = false;
    for (let j = 0; j < 24; j++) if (mine(s, side, j) && (side === 0 ? j > i : j < i)) { further = true; break; }
    if (!further) out.push({ from: i, to: 'off', die, side });
  }
  return out;
}
/** Move one checker (no checks beyond the board). Returns whether it hit. */
function apply(s, side, m) {
  const sg = side === 0 ? 1 : -1;
  if (m.from === 'bar') s.bar[side]--; else s.pts[m.from] -= sg;
  let hit = false;
  if (m.to === 'off') s.off[side]++;
  else {
    if (theirs(s, side, m.to) === 1) { s.pts[m.to] = 0; s.bar[1 - side]++; hit = true; }
    s.pts[m.to] += sg;
  }
  const k = s.dice.indexOf(m.die); s.dice.splice(k, 1);
  return hit;
}
/** All ways to play the dice left, as step lists, kept to the longest (the rules' "use all you can"). */
export function sequences(s) {
  const side = s.turn, out = [];
  let best = 0;
  const seen = new Set();
  (function go(t, path) {
    const tried = new Set();
    let any = false;
    for (const d of t.dice) {
      if (tried.has(d)) continue;
      tried.add(d);
      for (const m of singles(t, side, d)) {
        const u = clone(t); apply(u, side, m);
        any = true;
        go(u, [...path, m]);
      }
    }
    if (!any) {
      if (path.length > best) { best = path.length; out.length = 0; seen.clear(); }
      if (path.length === best) {
        const key = path.map(enc1).join(' ');
        if (!seen.has(key)) { seen.add(key); out.push({ steps: path, end: t }); }
      }
    }
  })(clone(s), []);
  // only one die can be played: the larger one, if it can be
  if (best === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) {
    const big = out.filter((q) => q.steps[0].die === Math.max(...s.dice));
    if (big.length) return big;
  }
  return best ? out : [];
}
const enc1 = (m) => `${m.from}>${m.to}:${m.die}`;
export function moves(s) {
  if (s.winner >= 0 || !s.rolled) return [];
  const seqs = sequences(s);
  if (!seqs.length) return [{ pass: true, side: s.turn }];
  const firsts = new Map();
  for (const q of seqs) { const m = q.steps[0]; firsts.set(enc1(m), m); }
  return [...firsts.values()];
}
/** Play a step. Returns { from, to, die, hit, pass }. The turn ends when the dice are used up or no
 *  more can be played. */
export function play(s, m) {
  const side = s.turn;
  if (s.winner >= 0 || !s.rolled) throw new Error('roll first');
  let hit = false;
  if (m.pass) { s.dice = []; }
  else {
    const legal = moves(s);
    if (!legal.some((x) => x.from === m.from && x.to === m.to && x.die === m.die)) throw new Error(`not a legal move: ${enc(m, side)}`);
    hit = apply(s, side, m);
    if (s.off[side] === CHECKERS) s.winner = side;
  }
  s.plies++;
  if (s.winner < 0 && (!s.dice.length || !sequences(s).length)) { s.dice = []; s.rolled = null; s.turn = 1 - side; }
  return { ...m, hit, side, pass: !!m.pass };
}
export function result(s) {
  return s.winner >= 0 ? `win${s.winner}` : null;
}
/** gammon: the loser bore nothing off; backgammon: and still has a checker on the bar or in the winner's home. */
export function margin(s) {
  if (s.winner < 0) return '';
  const l = 1 - s.winner;
  if (s.off[l]) return 'single';
  let deep = s.bar[l] > 0;
  for (let i = 0; i < 24; i++) if (mine(s, l, i) && home(s.winner, i)) deep = true;
  return deep ? 'backgammon' : 'gammon';
}
export function enc(m, side) {
  if (m.pass) return 'pass';
  const sd = side ?? m.side ?? 0;
  const f = m.from === 'bar' ? 'b' : pointOf(sd, m.from);
  if (m.to === 'off') { const need = pointOf(sd, m.from); return `${f}-o${m.die === need ? '' : m.die}`; }
  return `${f}-${pointOf(sd, m.to)}`;
}
/** Pips each side still has to travel. */
export function pips(s, side) {
  let n = s.bar[side] * 25;
  for (let i = 0; i < 24; i++) n += count(s, side, i) * pointOf(side, i);
  return n;
}
export { count, theirs, allHome };
