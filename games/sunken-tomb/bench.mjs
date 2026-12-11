// Benchmark contract for Sunken Tomb (see tools/bench.mjs). Try it: node tools/bench.mjs --games=sunken-tomb
// The bot plays through the real controls: it presses an arrow key once a move has finished
// showing, following the fewest-moves route the solver (rules.js solve) finds from where it stands.
// It looks at the chamber first. A less skilled player now and then takes a wrong step and then
// takes it back with UNDO.
// The real mistake: a few steps (shoving any stone it walks into, maybe into a corner), then
// RESTART — the chamber goes back as it was. In a chamber with traps the mistake is walking into
// one when it can (it costs a life, and he steps back to before that move).
import { FINAL_ROOM } from './rooms.js';
import { solve, move, DIR_NAMES, WALL, WATER, ICE, SUNK, STAIRS, FLOOR, doorOpen } from './rules.js';
import { measure } from './measure.mjs';

const STEP_T = 0.12;                  // one press this often at most (s)
const THINK = 1.2;                    // it looks at the chamber first
const keyOf = (s) => `${s.p}|${s.blocks.join(',')}|${s.tiles.join('')}|${s.t}|${JSON.stringify(s.boulders)}`;
const tapBtn = (g, s, k) => { const q = g.btn[k]; s.tap(q.x, q.y); };
const press = (s, dir) => { s.keyDown(dir); s.keyUp(dir); };
const ready = (g) => !g.anim && !g.queue.length && !g.done && !g.caught;

function bot(g, s, b) {
  const m = b.mem;
  if (!ready(g) || b.t < THINK || (m.next && b.t < m.next)) return;
  m.next = b.t + STEP_T;
  // a wrong step to take back
  if (m.undo) { m.undo = false; tapBtn(g, s, 'undo'); return; }
  const key = keyOf(g.state);
  if (m.key !== key || !m.plan?.length) { m.plan = solve(g.R, g.state)?.moves || []; m.key = key; }
  if (!m.plan.length) { tapBtn(g, s, 'restart'); m.key = null; return; }    // stuck for good: start the chamber again
  if (b.rand() < (1 - b.skill) * 0.12) {
    const wrong = DIR_NAMES.filter((d) => { const r = d !== m.plan[0] && move(g.R, g.state, d); return r && !r.escaped && !r.caught; });
    if (wrong.length) { press(s, wrong[Math.floor(b.rand() * wrong.length)]); m.undo = true; m.key = null; return; }
  }
  press(s, m.plan.shift());
  m.key = keyOf(g.state);             // the move shows at once in the state (the animation only draws it)
}

export default {
  puzzle: 'a slip can be undone or the board restarted, so lives cannot measure it',
  measure,                           // how hard each level is (measure.mjs; check.mjs holds its curve)
  levels: FINAL_ROOM,
  limit: () => 120,
  stuck: 20,
  progress: (g) => g.acts + (g.done ? 1000 : 0),
  invariants(g) {
    const R = g.R, st = g.state, t = st.tiles;
    if (g.moves !== g.history.length) return 'the move counter is not the number of moves made';
    const p = t[st.p];
    if (p === WALL || p === WATER) return `he is standing in ${p === WALL ? 'a wall' : 'water'}`;
    if ('ABC'.includes(p) && !doorOpen(R, st, st.p)) return 'he is inside a shut door';
    const things = [...st.blocks, ...st.boulders.map((b) => b.i)];
    if (new Set(things).size !== things.length) return 'two stones (or boulders) on one tile';
    for (const i of things) {
      if (i === st.p && !g.caught) return 'he is standing on a stone or a boulder';
      if ([WALL, WATER, STAIRS, '<', '>', 'w'].includes(t[i])) return `a stone or a boulder on "${t[i]}"`;
    }
    for (let i = 0; i < t.length; i++) {
      const was = R.tiles[i];
      if (was === WATER || was === ICE || (R.springs && was === FLOOR)) { if (![WATER, ICE, SUNK, was].includes(t[i])) return `"${was}" turned into "${t[i]}"`; }
      else if (was === '/' || was === '\\') { if (t[i] !== '/' && t[i] !== '\\') return `a mirror turned into "${t[i]}"`; }
      else if (t[i] !== was) return `a tile changed from "${was}" to "${t[i]}"`;
    }
    if (st.blocks.length + st.boulders.length + t.filter((q) => q === SUNK).length !== R.blocks.length + R.boulders.length) return 'a stone or a boulder appeared or vanished';
    if (st.t !== g.moves + (g.caught ? 1 : 0)) return `the beat (${st.t}) is not the move count (${g.moves})`;
    for (const i of st.beam || []) if (t[i] === ICE) return 'ice in the sunlight did not melt';
    return null;
  },
  bot,
  // one real mistake: walk into a trap if there is one to walk into; otherwise a few steps, shoving
  // whatever stone is in the way, then RESTART
  mistake(g, s, b) {
    const m = b.mem;
    if (!ready(g) || (m.next && b.t < m.next)) return false;
    m.next = b.t + STEP_T;
    m.wrong = (m.wrong || 0) + 1;
    const trap = DIR_NAMES.filter((d) => move(g.R, g.state, d)?.caught);
    if (trap.length) { press(s, trap[0]); m.key = null; return true; }
    if (m.wrong > (g.R.beat ? 9 : 4)) { tapBtn(g, s, 'restart'); m.key = null; return true; }
    const ok = DIR_NAMES.filter((d) => { const r = move(g.R, g.state, d); return r && !r.escaped && !r.caught; });
    const pushes = ok.filter((d) => move(g.R, g.state, d).push);
    const pick = pushes.length && b.rand() < 0.7 ? pushes : ok;
    if (pick.length) press(s, pick[Math.floor(b.rand() * pick.length)]);
    return false;
  },
};
