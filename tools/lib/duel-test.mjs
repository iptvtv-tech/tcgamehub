// ─────────────────────────────────────────────────────────────
//  Shared checks for the two-player Classics' computer opponents (classics/<id>/test.mjs). Each game's
//  engine has think(state, { level, rng, timeMs }) → { steps }: a whole turn, as steps of its rules.
//    legalTurns   at every level, in positions from random games, every step of the computer's turn is
//                 legal, the turn ends where the rules say (the turn passes or the game ends)
//    sameSeed     the same position, level and seed give the same turn
//    match        a short match between two levels (both sides, fixed seeds): points for A, out of n
//    timeCap      a timed level answers inside its cap (with room for a slow machine)
// ─────────────────────────────────────────────────────────────
export const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Play one whole turn of `steps` on `st` (checked against the rules); returns a problem or null. */
export function playTurn(R, st, steps, roll) {
  const mover = st.turn;
  if (!steps?.length) return 'no steps';
  for (let k = 0; k < steps.length; k++) {
    const legal = R.moves(st);
    const s = legal.find((x) => R.enc(x) === R.enc(steps[k]));
    if (!s) return `step ${k + 1} (${R.enc(steps[k])}) is not legal (legal: ${legal.map(R.enc).slice(0, 12).join(' ')})`;
    R.play(st, s);
    const ended = st.turn !== mover || R.result(st);
    if (ended && k < steps.length - 1) return `the turn ended after step ${k + 1} of ${steps.length}`;
    if (!ended && k === steps.length - 1) return `the turn did not end after ${steps.length} steps`;
  }
  if (!R.result(st) && R.needsDice?.(st)) R.setDice(st, roll());
  return null;
}

/** A random game's positions: calls visit(state, ply) before each turn (state is a copy). */
export function randomGames(R, { games = 10, maxTurns = 80, seed = 7, opts } = {}, visit) {
  const rnd = dice(seed), roll = () => [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
  for (let g = 0; g < games; g++) {
    const st = R.start(opts);
    if (R.needsDice?.(st)) R.setDice(st, roll());
    for (let t = 0; t < maxTurns && !R.result(st); t++) {
      visit(R.clone(st), t, g);
      const mover = st.turn;
      while (st.turn === mover && !R.result(st)) { const l = R.moves(st); R.play(st, l[Math.floor(rnd() * l.length)]); }
      if (!R.result(st) && R.needsDice?.(st)) R.setDice(st, roll());
    }
  }
}

export function legalTurns(R, think, levels, { check, every = 3, games = 8, maxTurns = 80, opts, budget = {} }) {
  let n = 0;
  const rnd = dice(99), roll = () => [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
  randomGames(R, { games, maxTurns, opts }, (st, t, g) => {
    if (t % every) return;
    for (const level of levels) {
      const s = R.clone(st);
      const r = think(R.clone(st), { level: budget[level] || level, rng: dice(n + 1), timeMs: 200 });
      const bad = playTurn(R, s, r.steps, roll);
      check(!bad, `game ${g} turn ${t}: ${typeof level === 'string' ? level : 'level'}: ${bad}`);
      n++;
    }
  });
  return n;
}

export function sameSeed(R, think, level, { check, opts, plies = 6 }) {
  const st = R.start(opts);
  if (R.needsDice?.(st)) R.setDice(st, [3, 1]);
  for (let k = 0; k < plies && !R.result(st); k++) { R.play(st, R.moves(st)[0]); if (!R.result(st) && R.needsDice?.(st)) R.setDice(st, [k % 6 + 1, 2]); }
  const a = think(R.clone(st), { level, rng: dice(42), timeMs: 0 }), b = think(R.clone(st), { level, rng: dice(42), timeMs: 0 });
  check(a.steps.map(R.enc).join() === b.steps.map(R.enc).join(), `${typeof level === 'string' ? level : 'level'}: the same seed gave two different turns`);
}

/** A match of n games between levels A and B (A goes first in even games). Returns A's points (win 1, draw ½). */
export function match(R, think, A, B, { n = 6, seed = 1, opts, maxTurns = 400, timeMs = 0 } = {}) {
  let points = 0;
  for (let g = 0; g < n; g++) {
    const rnd = dice(seed + g * 7919), roll = () => [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
    const st = R.start(opts);
    if (R.needsDice?.(st)) R.setDice(st, roll());
    const sides = g % 2 ? [B, A] : [A, B];
    for (let t = 0; t < maxTurns && !R.result(st); t++) {
      const r = think(R.clone(st), { level: sides[st.turn], rng: dice(seed * 31 + g * 101 + t), timeMs });
      const bad = playTurn(R, st, r.steps, roll);
      if (bad) throw new Error(`match: ${bad}`);
    }
    const res = R.result(st) || 'draw', aSide = g % 2 ? 1 : 0;
    points += res === 'draw' ? 0.5 : res === `win${aSide}` ? 1 : 0;
  }
  return points;
}

export function timeCap(R, think, level, capMs, { check, opts, plies = 8 }) {
  const st = R.start(opts);
  if (R.needsDice?.(st)) R.setDice(st, [5, 2]);
  for (let k = 0; k < plies && !R.result(st); k++) { const l = R.moves(st); R.play(st, l[Math.floor(l.length / 2)]); }
  if (R.result(st)) return;
  const t0 = Date.now();
  think(R.clone(st), { level, rng: dice(3), timeMs: capMs });
  const took = Date.now() - t0;
  check(took < capMs * 2 + 400, `${level}: took ${took} ms with a ${capMs} ms cap`);
}
