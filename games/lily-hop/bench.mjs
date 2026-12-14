// Benchmark contract for Lily Hop (see tools/bench.mjs). Try it: node tools/bench.mjs --games=lily-hop
// The bot plays through the real controls: it looks at the pond first, then presses an arrow key once
// a hop has finished showing, following the way through the solver (pond.js solve) finds from where
// the frog sits. A less skilled player now and then hops the wrong way, sees it, and takes it back
// with UNDO. With no way through left it presses UNDO (or RESTART). From pond 6 a pond has only 3 undos,
// so with none left it presses RESTART instead (RESTART gives them back).
// The real mistake: a hop that ruins the pond (if the pond has one to make): the bot plays on, finds
// no way through, and undoes its way back.
import { solve, hop, moves, alive, popcount } from './pond.js';
import { measure, LEVELS } from './measure.mjs';

const STEP_T = 0.32, THINK = 1.0;
const press = (s, d) => { s.keyDown(d); s.keyUp(d); };
const tapBtn = (g, s, k) => { const q = g.btn[k]; s.tap(q.x, q.y); };
const ready = (g) => !g.anim && !g.done;
const keyOf = (st) => `${st.f}|${st.sunk}|${st.cr || 0}|${st.t || 0}`;

export default {
  puzzle: 'a wrong hop can be undone or the pond restarted, so lives cannot measure it',
  measure,
  levels: LEVELS,
  limit: () => 120,
  stuck: 25,
  progress: (g) => g.hops + (g.done ? 1000 : 0),
  invariants(g) {
    const B = g.B, st = g.state;
    if (st.f < 0 || st.f >= B.pads.length) return 'the frog is off the pads';
    if (Math.floor(st.sunk / 2 ** st.f) % 2 === 1) return 'the frog is sitting on a sunk pad';
    // every time the frog leaves a pad it sinks or (a double pad, the first time) cracks; a spinning pad
    // can make one hop leave several pads
    if (popcount(st.sunk) + popcount(st.cr || 0) !== (st.n || 0)) return `${popcount(st.sunk)} pads sunk and ${popcount(st.cr || 0)} cracked after ${st.n} pads left`;
    if ((st.n || 0) < g.history.length) return `${st.n} pads left after ${g.history.length} hops`;
    if (g.done && !(st.f === B.lotus && popcount(st.sunk) === B.pads.length - 1)) return 'the pond counted as cleared with pads left';
    return null;
  },
  bot(g, s, b) {
    const m = b.mem;
    if (!ready(g) || b.t < THINK || (m.next && b.t < m.next)) return;
    m.next = b.t + STEP_T;
    const undoOr = (k) => (k === 'undo' && g.undoLeft <= 0 ? 'restart' : k);
    if (m.undo) { m.undo = false; tapBtn(g, s, undoOr('undo')); m.key = null; return; }
    const key = keyOf(g.state);
    if (m.key !== key || !m.plan?.length) { m.plan = solve(g.B, g.state)?.moves || []; m.key = key; }
    if (!m.plan.length) { tapBtn(g, s, undoOr(g.history.length > 3 && b.rand() < 0.15 ? 'restart' : 'undo')); m.key = null; return; }
    if (g.undoLeft > 0 && b.rand() < (1 - b.skill) * 0.15) {
      const wrong = moves(g.B, g.state).filter((d) => d !== m.plan[0]);
      if (wrong.length) { press(s, wrong[Math.floor(b.rand() * wrong.length)]); m.undo = true; m.key = null; return; }
    }
    press(s, m.plan.shift());
    m.key = keyOf(g.state);
  },
  // hop into a dead end when the pond offers one here, else any hop off the way through (a pond with
  // no wrong hop at all, like the first, has no mistake to make)
  mistake(g, s) {
    if (!ready(g)) return false;
    const way = solve(g.B, g.state)?.moves || [];
    const all = moves(g.B, g.state).filter((d) => d !== way[0]);
    const bad = all.find((d) => !alive(g.B, hop(g.B, g.state, d))) || all[0];
    if (bad) press(s, bad);
    return true;
  },
};
