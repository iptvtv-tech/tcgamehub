// ─────────────────────────────────────────────────────────────
//  SOLITAIRE (Klondike) — the rules and a solver. Pure, no page code: the checker, the tests and the
//  deal bank all run it in Node.
//
//  Cards are numbers 0–51: suit = Math.floor(c / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣ — ♥♦ red), rank = c % 13 + 1
//  (1 = Ace … 13 = King). A game: 7 tableau piles (pile i deals i+1 cards, the top one face up), the
//  rest in the stock; turn 1 (or 3) at a time onto the waste, as many passes through the stock as you
//  like; build the four foundations up by suit from Ace to King; on the tableau build down in
//  alternating colours; only a King (or a run headed by one) goes into an empty pile.
//
//  The solver plays the deal out (depth-first, with the usual safe moves to the foundations first and
//  every position remembered), so a deal it wins is a deal a player can win. deals.js keeps a bank of
//  deals the solver has won, and check.mjs proves every one of them again.
// ─────────────────────────────────────────────────────────────
export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
export const redOf = (c) => suitOf(c) === 1 || suitOf(c) === 2;
export const nameOf = (c) => `${RANKS[rankOf(c)]}${SUITS[suitOf(c)]}`;

/** A seeded shuffle (mulberry32), so a deal number always gives the same deal. */
export function shuffled(seed) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

/**
 * A new game from a deal number. State: { draw, tab: [[cards]×7], down: [n face-down per pile],
 * found: [top rank per suit], stock: [cards, next to turn last], waste: [cards, top last], passes }.
 */
export function deal(seed, draw = 1) {
  const d = shuffled(seed), tab = [], down = [];
  let k = 0;
  for (let i = 0; i < 7; i++) { tab.push(d.slice(k, k + i + 1)); k += i + 1; down.push(i); }
  return { seed, draw, tab, down, found: [0, 0, 0, 0], stock: d.slice(k).reverse(), waste: [], passes: 0 };
}
export const clone = (s) => ({ ...s, tab: s.tab.map((p) => p.slice()), down: s.down.slice(), found: s.found.slice(), stock: s.stock.slice(), waste: s.waste.slice() });
export const won = (s) => s.found.every((r) => r === 13);

/** Can card c go on the foundations? */
export const toFound = (s, c) => s.found[suitOf(c)] === rankOf(c) - 1;
/** Can card c go on top of tableau pile p? */
export function toPile(s, c, p) {
  const pile = s.tab[p];
  if (!pile.length) return rankOf(c) === 13;
  const t = pile[pile.length - 1];
  return s.down[p] < pile.length && rankOf(t) === rankOf(c) + 1 && redOf(t) !== redOf(c);
}
/** After a move, turn the newly exposed card of pile p face up. Returns true if one was turned. */
function flip(s, p) { if (s.tab[p].length && s.down[p] >= s.tab[p].length) { s.down[p] = s.tab[p].length - 1; return true; } return false; }

/**
 * Every legal move, as { kind, from, to, n } — kinds: 'draw' (turn the stock, or put the waste back
 * when the stock is empty), 'wf' waste→foundation, 'wt' waste→pile, 'tf' pile→foundation,
 * 'tt' n cards pile→pile, 'ft' foundation→pile.
 */
export function moves(s) {
  const out = [];
  if (s.stock.length || s.waste.length) out.push({ kind: 'draw' });
  const w = s.waste[s.waste.length - 1];
  if (w !== undefined) {
    if (toFound(s, w)) out.push({ kind: 'wf' });
    for (let p = 0; p < 7; p++) if (toPile(s, w, p)) out.push({ kind: 'wt', to: p });
  }
  for (let p = 0; p < 7; p++) {
    const pile = s.tab[p];
    if (!pile.length) continue;
    if (toFound(s, pile[pile.length - 1])) out.push({ kind: 'tf', from: p });
    for (let i = s.down[p]; i < pile.length; i++) for (let q = 0; q < 7; q++) if (q !== p && toPile(s, pile[i], q)) out.push({ kind: 'tt', from: p, to: q, n: pile.length - i });
  }
  for (let su = 0; su < 4; su++) if (s.found[su]) { const c = su * 13 + s.found[su] - 1; for (let p = 0; p < 7; p++) if (toPile(s, c, p)) out.push({ kind: 'ft', from: su, to: p }); }
  return out;
}

/** Make a move in place. Returns the state (or null if it isn't legal). */
export function play(s, m) {
  switch (m.kind) {
    case 'draw':
      if (s.stock.length) { for (let i = 0; i < s.draw && s.stock.length; i++) s.waste.push(s.stock.pop()); }
      else if (s.waste.length) { s.stock = s.waste.reverse(); s.waste = []; s.passes++; }
      else return null;
      return s;
    case 'wf': { const c = s.waste[s.waste.length - 1]; if (c === undefined || !toFound(s, c)) return null; s.waste.pop(); s.found[suitOf(c)]++; return s; }
    case 'wt': { const c = s.waste[s.waste.length - 1]; if (c === undefined || !toPile(s, c, m.to)) return null; s.waste.pop(); s.tab[m.to].push(c); return s; }
    case 'tf': { const pile = s.tab[m.from], c = pile[pile.length - 1]; if (c === undefined || s.down[m.from] >= pile.length || !toFound(s, c)) return null; pile.pop(); s.found[suitOf(c)]++; flip(s, m.from); return s; }
    case 'tt': {
      const pile = s.tab[m.from], i = pile.length - m.n;
      if (m.n < 1 || i < s.down[m.from] || !toPile(s, pile[i], m.to)) return null;
      for (let k = i; k < pile.length - 1; k++) if (rankOf(pile[k]) !== rankOf(pile[k + 1]) + 1 || redOf(pile[k]) === redOf(pile[k + 1])) return null;
      s.tab[m.to].push(...pile.splice(i)); flip(s, m.from); return s;
    }
    case 'ft': { if (!s.found[m.from]) return null; const c = m.from * 13 + s.found[m.from] - 1; if (!toPile(s, c, m.to)) return null; s.found[m.from]--; s.tab[m.to].push(c); return s; }
    default: return null;
  }
}

/** A card is safe to put up when no card that could still need it as a place to build is waiting:
 *  both cards of the other colour one rank lower are already up (and Aces and Twos always are). */
function safe(s, c) {
  const r = rankOf(c);
  if (r <= 2) return true;
  const other = redOf(c) ? [0, 3] : [1, 2];
  return other.every((su) => s.found[su] >= r - 1);
}

// ── the solver ──
// The talon (stock + waste) is treated as one list in turning order; with any number of passes, the
// cards reachable next are those the turning can bring to the top: every card (draw 1), or every third
// from where the turning stands and from a fresh pass (draw 3). Playing one makes the card under it
// the waste's top.
function talonOf(s) { return { cards: [...s.waste, ...s.stock.slice().reverse()], at: s.waste.length - 1 }; }
function reachable(t, draw) {
  const n = t.cards.length, idx = new Set();
  if (!n) return [];
  if (draw === 1) { for (let i = 0; i < n; i++) idx.add(i); return [...idx]; }
  if (t.at >= 0) idx.add(t.at);
  for (let i = t.at + 3; ; i += 3) { if (i >= n - 1) { idx.add(n - 1); break; } idx.add(i); }
  for (let i = 2; ; i += 3) { if (i >= n - 1) { idx.add(n - 1); break; } idx.add(i); }
  return [...idx];
}

/**
 * Try to win a deal. Returns { won, nodes, path } (won: the solver found a way through; nodes:
 * positions looked at; path: its moves, for replay()). budget: give up after this many positions
 * (then won is false — not proof it can't be won).
 */
export function solve(start, { budget = 200000 } = {}) {
  const tab = start.tab.map((p) => p.slice()), down = start.down.slice(), found = start.found.slice();
  const t0 = talonOf(start), draw = start.draw;
  let talon = t0.cards, at = t0.at, nodes = 0, path = null;
  const seen = new Set(), trail = [];
  const top = (p) => tab[p][tab[p].length - 1];
  const fits = (c, p) => { const pile = tab[p]; if (!pile.length) return rankOf(c) === 13; const t = pile[pile.length - 1]; return rankOf(t) === rankOf(c) + 1 && redOf(t) !== redOf(c); };
  const key = () => `${found.join('')}|${talon.join(',')}:${draw === 1 ? '' : at}|${tab.map((p, i) => `${down[i]}.${p.join(',')}`).sort().join('|')}`;
  const S = { found };   // for safe()

  function dfs() {
    if (++nodes > budget) return false;
    if (found[0] + found[1] + found[2] + found[3] === 52) { path = trail.slice(); return true; }
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    const tries = [];
    // 1 · to the foundations (safe ones are taken at once, and nothing else is tried)
    for (let p = 0; p < 7; p++) {
      const c = top(p);
      if (c !== undefined && down[p] < tab[p].length && found[suitOf(c)] === rankOf(c) - 1) {
        if (safe(S, c)) return step({ kind: 'tf', p }, true);
        tries.push({ kind: 'tf', p, score: 50 });
      }
    }
    const reach = reachable({ cards: talon, at }, draw);
    for (const i of reach) {
      const c = talon[i];
      if (found[suitOf(c)] === rankOf(c) - 1) { if (safe(S, c)) return step({ kind: 'wf', i }, true); tries.push({ kind: 'wf', i, score: 45 }); }
    }
    // 2 · pile to pile: only moves that turn a card, empty a pile (for a King waiting), or let a card go up
    for (let p = 0; p < 7; p++) {
      const pile = tab[p];
      for (let i = down[p]; i < pile.length; i++) {
        const c = pile[i];
        for (let q = 0; q < 7; q++) {
          if (q === p || !fits(c, q)) continue;
          if (!tab[q].length && i === 0) continue;                         // a King from one empty base to another: pointless
          const turns = i > 0 && i === down[p];                            // uncovers a face-down card
          const empties = i === 0;
          const frees = i > down[p] && found[suitOf(pile[i - 1])] === rankOf(pile[i - 1]) - 1;   // the card under it can go up
          if (!turns && !empties && !frees) continue;
          tries.push({ kind: 'tt', p, q, i, score: turns ? 40 + down[p] : empties ? 20 : 15 });
        }
      }
    }
    // 3 · talon to pile
    for (const i of reach) { const c = talon[i]; for (let q = 0; q < 7; q++) if (fits(c, q)) tries.push({ kind: 'wt', i, q, score: rankOf(c) === 13 ? 12 : 10 }); }
    tries.sort((a, b) => b.score - a.score);
    for (const m of tries) if (step(m, false)) return true;
    return false;
  }
  // make a move, search on, undo it
  function step(m, forced) {
    let c, undo;
    if (m.kind === 'tf') {
      c = tab[m.p].pop(); found[suitOf(c)]++;
      const flipped = down[m.p] > 0 && down[m.p] >= tab[m.p].length; if (flipped) down[m.p]--;
      undo = () => { if (flipped) down[m.p]++; found[suitOf(c)]--; tab[m.p].push(c); };
    } else if (m.kind === 'wf' || m.kind === 'wt') {
      c = talon[m.i]; m.c = c; const oldAt = at; talon = talon.slice(0, m.i).concat(talon.slice(m.i + 1)); at = m.i - 1;
      if (m.kind === 'wf') found[suitOf(c)]++; else tab[m.q].push(c);
      undo = () => { if (m.kind === 'wf') found[suitOf(c)]--; else tab[m.q].pop(); talon = talon.slice(0, m.i).concat([c], talon.slice(m.i)); at = oldAt; };
    } else {
      const moved = tab[m.p].splice(m.i); tab[m.q].push(...moved);
      const flipped = down[m.p] > 0 && down[m.p] >= tab[m.p].length; if (flipped) down[m.p]--;
      undo = () => { if (flipped) down[m.p]++; tab[m.q].splice(tab[m.q].length - moved.length); tab[m.p].push(...moved); };
    }
    trail.push(m);
    const ok = dfs();
    trail.pop();
    undo();
    return ok || false;
  }
  const ok = dfs();
  return { won: ok, nodes, path };
}

/**
 * Play the solver's moves through the real rules (turning the stock as a player would), from the
 * deal. Returns { state, moves } — state is won(state) if the path is a true win.
 */
export function replay(start, path) {
  const s = clone(start);
  let moves = 0;
  const go = (m) => { if (!play(s, m)) throw new Error(`illegal move ${JSON.stringify(m)}`); moves++; };
  for (const m of path) {
    if (m.kind === 'tf') go({ kind: 'tf', from: m.p });
    else if (m.kind === 'tt') go({ kind: 'tt', from: m.p, to: m.q, n: s.tab[m.p].length - m.i });
    else {
      for (let k = 0; s.waste[s.waste.length - 1] !== m.c; k++) { if (k > 200) throw new Error(`card ${nameOf(m.c)} never came up`); go({ kind: 'draw' }); }
      go(m.kind === 'wf' ? { kind: 'wf' } : { kind: 'wt', to: m.q });
    }
  }
  return { state: s, moves };
}
