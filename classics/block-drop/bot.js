// ─────────────────────────────────────────────────────────────
//  BLOCK DROP — a player for the tests (check.mjs) and the page's demo. It plays only through the
//  game's own controls (turn, move, slam), choosing where each shape goes by looking at the well:
//  few holes, a low and even stack, rows cleared. skill 0..1 blunts its judgement (at 0 it places at
//  random among the places it can reach).
// ─────────────────────────────────────────────────────────────
import { W, ROWS, SHAPES } from './drop.js';

/** Every place the current shape can be slammed to: { rot, x, score } (higher is better). */
export function places(g) {
  const out = [], kind = g.cur.kind, seen = new Set();
  for (let rot = 0; rot < 4; rot++) {
    const cells = SHAPES[kind].rots[rot];
    const key = cells.map((c) => c.join(',')).sort().join(';');
    if (seen.has(key)) continue; seen.add(key);
    const minX = -Math.min(...cells.map(([x]) => x)), maxX = W - 1 - Math.max(...cells.map(([x]) => x));
    for (let x = minX; x <= maxX; x++) {
      const p = { kind, rot, x, y: g.cur.y };
      if (!g.fits(p) || !reachable(g, rot, x)) continue;
      const d = g.dropDistance(p);
      out.push({ rot, x, score: judge(g, { ...p, y: p.y + d }) });
    }
  }
  return out;
}

/** Can the controls bring the current shape to (rot, x)? Tried on a copy that shares the well. */
function reachable(g, rot, x) {
  const t = Object.create(g);
  t.cur = { ...g.cur }; t.events = []; t.lockT = g.lockT; t.resets = g.resets; t.lowest = g.lowest;
  for (let i = 0; i < 4 && t.cur.rot !== rot; i++) if (!t.turn(1)) break;
  for (let i = 0; i < W && t.cur.x !== x; i++) if (!t.move(Math.sign(x - t.cur.x))) break;
  return t.cur.rot === rot && t.cur.x === x;
}

function judge(g, p) {
  const grid = Uint8Array.from(g.grid);
  for (const [x, y] of g.cells(p)) if (y >= 0) grid[y * W + x] = 9;
  let lines = 0;
  const full = [];
  for (let y = 0; y < ROWS; y++) { let n = 0; for (let x = 0; x < W; x++) if (grid[y * W + x]) n++; if (n === W) full.push(y); }
  for (const y of full) { grid.copyWithin(W, 0, y * W); grid.fill(0, 0, W); lines++; }
  const heights = [];
  let holes = 0;
  for (let x = 0; x < W; x++) {
    let top = ROWS;
    for (let y = 0; y < ROWS; y++) if (grid[y * W + x]) { top = y; break; }
    heights.push(ROWS - top);
    for (let y = top + 1; y < ROWS; y++) if (!grid[y * W + x]) holes++;
  }
  let bump = 0; for (let x = 1; x < W; x++) bump += Math.abs(heights[x] - heights[x - 1]);
  const agg = heights.reduce((a, b) => a + b, 0), maxH = Math.max(...heights);
  return 0.76 * lines - 0.51 * agg - 0.36 * holes - 0.18 * bump - (maxH > ROWS - 6 ? 2 * (maxH - ROWS + 6) : 0);
}

/** Choose a place for the current shape. rand: () => 0..1 (cosmetic or the test's own stream, never the game's). */
export function choose(g, skill = 1, rand = Math.random) {
  const all = places(g);
  if (!all.length) return null;
  all.sort((a, b) => b.score - a.score);
  if (skill >= 1) return all[0];
  // a weaker player misjudges some shapes: then it takes one of the next few places instead of the best
  if (rand() < skill) return all[0];
  const k = Math.min(all.length, 2 + Math.round((1 - skill) * 6));
  return all[Math.floor(rand() * k)];
}

/** Play the current shape to `to` through the controls, then slam it. Returns true if it got there. */
export function playTo(g, to) {
  for (let i = 0; i < 4 && g.cur.rot !== to.rot; i++) if (!g.turn(1)) break;
  for (let i = 0; i < W && g.cur.x !== to.x; i++) if (!g.move(Math.sign(to.x - g.cur.x))) break;
  const ok = g.cur.rot === to.rot && g.cur.x === to.x;
  g.slam();
  return ok;
}
