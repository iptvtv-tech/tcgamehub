// ─────────────────────────────────────────────────────────────
//  DOTS AND BOXES — the computer opponent. A whole turn: the boxes it takes, then one line that closes none.
//    Easy    takes a box it can see most of the time, and often (not always) avoids drawing a box's third side.
//    Medium  takes every box it can, never draws a third side while there is a safe line, and when it has to
//            give boxes away it gives the fewest.
//    Hard    plays the endgame like an expert. Once every line gives something away, the board is a set of
//            chains and loops; it works out exactly which to open (and, when taking a chain, whether to leave
//            the last two boxes for the other side — the "double-cross" that keeps control of the rest).
//            With only a few safe lines left it searches them to make the endgame fall its way.
//  think(state, { level, rng }) → { steps: [{ line }…], score }
// ─────────────────────────────────────────────────────────────
import { boxSides, lineBoxes, moves, play, clone, result } from './rules.js';

export const LEVELS = {
  easy:   { take: 0.75, safe: 0.55 },
  medium: { take: 1, safe: 1 },
  hard:   { take: 1, safe: 1, expert: true, searchSafe: 19, nodes: 2e6, exact: 26, exactNodes: 400000 },
  hint:   { take: 1, safe: 1, expert: true, searchSafe: 16, nodes: 1e6, exact: 22, exactNodes: 200000 },
};

const sidesDrawn = (s, b) => { let k = 0; for (const l of boxSides(s.n)[b]) if (s.lines[l]) k++; return k; };
/** A line that gives nothing away: every box beside it has 0 or 1 sides drawn. */
const isSafe = (s, l) => !s.lines[l] && lineBoxes(s.n)[l].every((b) => sidesDrawn(s, b) < 2);
const closes = (s, l) => !s.lines[l] && lineBoxes(s.n)[l].some((b) => sidesDrawn(s, b) === 3);
export const safeLines = (s) => moves(s).filter((m) => isSafe(s, m.line)).map((m) => m.line);
const freeLines = (s, b) => boxSides(s.n)[b].filter((l) => !s.lines[l]);

/**
 * The chains and loops of an endgame position (no safe line, nothing to take): boxes with two sides left
 * open, joined through their open sides. Returns [{ loop, boxes: [..], lines: [..] }]. Boxes with three or
 * four open sides (rare by then) are left out of the count — they join a chain later.
 */
export function components(s) {
  const n = s.n, LB = lineBoxes(n), seen = new Set(), out = [];
  const open2 = (b) => !s.boxes[b] && sidesDrawn(s, b) === 2;
  for (let b0 = 0; b0 < n * n; b0++) {
    if (seen.has(b0) || !open2(b0)) continue;
    // walk both ways from b0
    const boxes = [b0], lines = new Set(freeLines(s, b0));
    seen.add(b0);
    let loop = false;
    for (const startLine of freeLines(s, b0)) {
      let line = startLine, from = b0;
      for (;;) {
        const next = LB[line].find((x) => x !== from);
        if (next === undefined || !open2(next)) break;
        if (next === b0) { loop = true; break; }
        if (seen.has(next)) break;
        seen.add(next); boxes.push(next);
        const nl = freeLines(s, next).find((l) => l !== line);
        lines.add(nl);
        from = next; line = nl;
      }
      if (loop) break;
    }
    out.push({ loop, boxes, lines: [...lines] });
  }
  return out;
}

/** The endgame's value for the player who must open the next chain or loop: boxes won minus boxes lost. */
const memo = new Map();
export function endValue(chains, loops) {
  if (!chains.length && !loops.length) return 0;
  const key = `${chains.join(',')}|${loops.join(',')}`;
  if (memo.has(key)) return memo.get(key);
  let best = -Infinity;
  const tried = new Set();
  chains.forEach((L, i) => {
    if (tried.has(`c${L}`)) return; tried.add(`c${L}`);
    const rest = endValue(chains.filter((_, j) => j !== i), loops);
    const them = L >= 3 ? Math.max(L + rest, L - 4 - rest) : L + rest;   // they take all, or all but two and pass the move back
    best = Math.max(best, -them);
  });
  loops.forEach((L, i) => {
    if (tried.has(`l${L}`)) return; tried.add(`l${L}`);
    const rest = endValue(chains, loops.filter((_, j) => j !== i));
    const them = Math.max(L + rest, L - 8 - rest);                        // all, or all but four
    best = Math.max(best, -them);
  });
  if (memo.size > 200000) memo.clear();
  memo.set(key, best);
  return best;
}
const valueOf = (comps) => endValue(comps.filter((c) => !c.loop).map((c) => c.boxes.length).sort((a, b) => a - b), comps.filter((c) => c.loop).map((c) => c.boxes.length).sort((a, b) => a - b));

/** Take every box there is to take (following chains), on a copy. Returns [state, lines]. */
function takeAll(s) {
  const t = clone(s), lines = [];
  for (let guard = 0; guard < 200 && !result(t); guard++) {
    const l = t.lines.findIndex((x, i) => !x && closes(t, i));
    if (l < 0) break;
    play(t, { line: l }); lines.push(l);
  }
  return [t, lines];
}

export function think(state, { level = 'medium', rng = Math.random } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const st = clone(state), me = st.turn, steps = [];
  let nodes = 0;
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  for (let guard = 0; guard < 200 && st.turn === me && !result(st); guard++) {
    const line = choose(st);
    steps.push({ line });
    play(st, { line });
  }
  return { steps, score: st.score[me] - st.score[1 - me] };

  function choose(s) {
    const all = moves(s).map((m) => m.line);
    const taking = all.filter((l) => closes(s, l));
    // Hard, late in the game (nothing safe left): play it out exactly
    if (L.exact && all.length <= L.exact && !safeLines(s).length) {
      const best = solveEnd(s);
      if (best !== null) return best;
    }
    if (L.expert && taking.length) {
      const dd = doubleCross(s);
      if (dd !== null) return dd;
    }
    if (taking.length && rng() < L.take) return pick(taking);
    const safe = all.filter((l) => isSafe(s, l));
    if (safe.length && rng() < L.safe) {
      if (L.expert && safe.length <= L.searchSafe && !taking.length) return bestSafe(s, safe);
      return pick(safe);
    }
    if (L.take < 1 || !L.safe) return pick(all.filter((l) => !taking.includes(l)).length ? all.filter((l) => !taking.includes(l)) : all);
    // nothing safe: give away as little as possible
    return L.expert ? bestOpening(s) : fewestGiven(s, all.filter((l) => !taking.includes(l)).length ? all.filter((l) => !taking.includes(l)) : all);
  }
  /** Medium: the line whose handout (what the other side could then take) is smallest. */
  function fewestGiven(s, cands) {
    let best = [], bestN = Infinity;
    for (const l of cands) {
      const t = clone(s); play(t, { line: l });
      t.turn = 1 - me;
      const [, taken] = takeAll(t);
      if (taken.length < bestN) { bestN = taken.length; best = [l]; } else if (taken.length === bestN) best.push(l);
    }
    return pick(best);
  }
  /** Hard, nothing safe and nothing to take: open the chain or loop the endgame value says, the right way. */
  function bestOpening(s) {
    const comps = components(s);
    if (!comps.length) return fewestGiven(s, moves(s).map((m) => m.line));
    let best = null, bestV = -Infinity;
    comps.forEach((c, i) => {
      const rest = comps.filter((_, j) => j !== i);
      const restV = valueOf(rest), Lb = c.boxes.length;
      const them = c.loop ? Math.max(Lb + restV, Lb - 8 - restV) : Lb >= 3 ? Math.max(Lb + restV, Lb - 4 - restV) : Lb + restV;
      const v = -them - (rng() * 0.01);
      if (v > bestV) { bestV = v; best = c; }
    });
    // a chain of two: open the middle line (no double-cross possible); otherwise an end line
    if (!best.loop && best.boxes.length === 2) {
      const [a, b] = best.boxes, mid = best.lines.find((l) => lineBoxes(s.n)[l].includes(a) && lineBoxes(s.n)[l].includes(b));
      if (mid !== undefined) return mid;
    }
    const ends = best.lines.filter((l) => lineBoxes(s.n)[l].length === 1 || lineBoxes(s.n)[l].some((b) => !best.boxes.includes(b)));
    return pick(ends.length ? ends : best.lines);
  }
  /**
   * Hard, with boxes to take: take them all, or take all but the last two of a chain (four of a loop) and
   * leave those with one line, so the other side takes them and has to open the next chain — whichever the
   * endgame value says is worth more. Returns the line to draw now, or null to just take a box.
   */
  function doubleCross(s) {
    const [all, allLines] = takeAll(s);
    if (result(all) || safeLines(all).length) return null;          // plenty of game left: just take them
    const mine = all.score[me] - s.score[me];
    let bestV = mine + valueOf(components(all)), bestLine = null;
    // walk the taking order; where 2 or 4 boxes are still to come, try leaving them
    const t = clone(s);
    for (let k = 0; k < allLines.length; k++) {
      const [, rest] = takeAll(t);
      const left = all.score[me] - t.score[me];
      if ((left === 2 || left === 4) && rest.length) {
        for (let l = 0; l < t.lines.length; l++) {
          if (t.lines[l] || closes(t, l)) continue;
          const u = clone(t); play(u, { line: l });
          if (u.turn === me) continue;
          const [v, given] = takeAll(u);
          const handed = v.score[1 - me] - u.score[1 - me];
          if (handed !== left || given.length < 1) continue;
          if (result(v) || safeLines(v).length) continue;
          const val = (t.score[me] - s.score[me]) - handed - valueOf(components(v));
          if (val > bestV) { bestV = val; bestLine = k === 0 ? l : allLines[0]; }
        }
      }
      play(t, { line: allLines[k] });
    }
    return bestLine;
  }
  /**
   * Hard: the exact endgame. Every line from here, best play on both sides, remembered by the lines drawn.
   * With a box to take it only weighs taking it or the double-cross lines (the far side of the next box
   * along), which is all a best player ever needs. Returns the line, or null if it would take too long.
   */
  function solveEnd(s) {
    const LB = lineBoxes(s.n), seen = new Map();
    let count = 0, tooBig = false;
    const cands = (t) => {
      const capt = [];
      for (let l = 0; l < t.lines.length; l++) if (closes(t, l)) capt.push(l);
      if (!capt.length) return t.lines.map((x, l) => (x ? -1 : l)).filter((l) => l >= 0);
      const out = new Set([capt[0]]);
      for (const l of capt) for (const a of LB[l]) {
        if (t.boxes[a] || sidesDrawn(t, a) !== 3) continue;
        const b = LB[l].find((x) => x !== a);
        if (b === undefined || t.boxes[b] || sidesDrawn(t, b) !== 2) continue;
        for (const far of freeLines(t, b)) if (far !== l) out.add(far);
      }
      return [...out];
    };
    const value = (t) => {
      if (tooBig) return 0;
      if (++count > L.exactNodes) { tooBig = true; return 0; }
      if (result(t)) return 0;
      const key = t.lines.map((x) => (x ? 1 : 0)).join('');
      const hit = seen.get(key);
      if (hit !== undefined) return hit;
      let best = -Infinity;
      for (const l of cands(t)) {
        const u = clone(t), before = u.score[u.turn];
        play(u, { line: l });
        const got = u.score[t.turn] - before;
        const v = u.turn === t.turn ? got + value(u) : got - value(u);
        if (v > best) best = v;
      }
      seen.set(key, best);
      return best;
    };
    let bestL = null, bestV = -Infinity;
    for (const l of cands(s)) {
      const u = clone(s), before = u.score[me];
      play(u, { line: l });
      const got = u.score[me] - before;
      const v = u.turn === me ? got + value(u) : got - value(u);
      if (tooBig) return null;
      if (v > bestV || (v === bestV && rng() < 0.3)) { bestV = v; bestL = l; }
    }
    return bestL;
  }
  /** Hard, few safe lines left: search them (no boxes change hands while lines are safe) to the endgame. */
  function bestSafe(s, safe) {
    const seen = new Map();
    const search = (t, alpha, beta) => {
      nodes++;
      const sl = safeLines(t);
      if (!sl.length || nodes > L.nodes) return valueOf(components(t)) + (t.score[t.turn] - t.score[1 - t.turn]);
      const key = t.lines.map((x) => (x ? 1 : 0)).join('') + t.turn;
      if (seen.has(key)) return seen.get(key);
      let best = -Infinity;
      for (const l of sl) {
        const u = clone(t); play(u, { line: l });
        const v = -search(u, -beta, -alpha);
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      seen.set(key, best);
      return best;
    };
    let best = [], bestV = -Infinity;
    for (const l of safe) {
      const u = clone(s); play(u, { line: l });
      const v = -search(u, -Infinity, Infinity);
      if (v > bestV) { bestV = v; best = [l]; } else if (v === bestV) best.push(l);
    }
    return pick(best);
  }
}
