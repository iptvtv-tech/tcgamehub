// ─────────────────────────────────────────────────────────────
//  ICE PATH — the TC Arcade Daily puzzle (one puzzle a day, the same for everyone).
//  Pure rules, no page code, so the checker and tests run them in Node.
//
//  The Iceman stands on a frozen lake. Each move he slides in one direction and does not stop
//  until a rock or the edge of the ice stops him. Snow stops him where it lies. The exit (the hut's
//  door) catches him as he slides over it. From Friday, Frost Crystals lie on the ice: he picks
//  one up by sliding over it, and the door stays frozen shut (he slides straight past it) until he
//  holds them all. Fewest moves wins; every puzzle has a par, the fewest moves that solve it.
//
//  The week gets harder, Monday to Sunday (WEEK). A day's puzzle comes from the date alone (seeded
//  from "icepath:YYYY-MM-DD"), so everyone gets the same one, and the maker keeps trying until the
//  puzzle's par lands in that day's range. tools/check-icepath.mjs proves it for years ahead.
// ─────────────────────────────────────────────────────────────
import { makeRng, hashString } from './rng.js';

export const T = { ICE: 0, ROCK: 1, SNOW: 2 };
/** The four moves: [dx, dy, name, arrow for the share card]. */
export const DIRS = [[0, -1, 'up', '⬆️'], [1, 0, 'right', '➡️'], [0, 1, 'down', '⬇️'], [-1, 0, 'left', '⬅️']];
/** Ice Path #1. */
export const FIRST_DAY = '2026-12-05';   // the release day (a Saturday lake)
const DAY_MS = 86400000;

/** The week, Monday first: board size, par range, rocks (share of the cells), snow drifts, crystals. */
export const WEEK = [
  { day: 'Monday',    w: 6, h: 6,  par: [3, 4],   rocks: 0.12, snow: 0, crystals: 0 },
  { day: 'Tuesday',   w: 7, h: 7,  par: [4, 5],   rocks: 0.13, snow: 0, crystals: 0 },
  { day: 'Wednesday', w: 7, h: 8,  par: [5, 6],   rocks: 0.13, snow: 2, crystals: 0 },
  { day: 'Thursday',  w: 8, h: 8,  par: [6, 7],   rocks: 0.14, snow: 3, crystals: 0 },
  { day: 'Friday',    w: 8, h: 9,  par: [7, 8],   rocks: 0.14, snow: 3, crystals: 1 },
  { day: 'Saturday',  w: 9, h: 9,  par: [8, 10],  rocks: 0.15, snow: 4, crystals: 2 },
  { day: 'Sunday',    w: 9, h: 10, par: [10, 12], rocks: 0.15, snow: 4, crystals: 3 },
];

const dayOf = (key) => Date.parse(`${key}T00:00:00Z`);
/** The puzzle number for a date (Ice Path #1 is FIRST_DAY). */
export const numberFor = (key) => Math.round((dayOf(key) - dayOf(FIRST_DAY)) / DAY_MS) + 1;
/** A date's key, n days after another ("2026-12-01", 1 → "2026-12-02"). */
export const addDays = (key, n) => new Date(dayOf(key) + n * DAY_MS).toISOString().slice(0, 10);
/** That date's row of WEEK. */
export const weekdayOf = (key) => WEEK[(new Date(dayOf(key)).getUTCDay() + 6) % 7];

/** A fresh play state for a puzzle. */
export const startState = (pz) => ({ x: pz.start.x, y: pz.start.y, got: 0, moves: 0, won: false });
const allGot = (pz) => (1 << pz.crystals.length) - 1;

/**
 * One move: slide from (x, y) holding crystals `got` (a bit per crystal) in direction d (0–3).
 * Returns { x, y, got, won, path: [{x, y}, …] } — the cells passed through, ending where he
 * stops — or null if the first cell is a rock or the edge (no move at all).
 */
export function slide(pz, { x, y, got }, d) {
  const [dx, dy] = DIRS[d], path = [];
  const full = allGot(pz);
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= pz.w || ny >= pz.h || pz.grid[ny * pz.w + nx] === T.ROCK) break;
    x = nx; y = ny; path.push({ x, y });
    const c = pz.crystals.findIndex((k) => k.x === x && k.y === y);
    if (c >= 0) got |= 1 << c;
    if (x === pz.exit.x && y === pz.exit.y && got === full) return { x, y, got, won: true, path };
    if (pz.grid[y * pz.w + x] === T.SNOW) break;
  }
  return path.length ? { x, y, got, won: false, path } : null;
}

/** Make a move on a play state (returns the new state, or null if he can't move that way). */
export function move(pz, st, d) {
  if (st.won) return null;
  const r = slide(pz, st, d);
  return r && { x: r.x, y: r.y, got: r.got, moves: st.moves + 1, won: r.won, path: r.path };
}

/**
 * Solve a puzzle by breadth-first search over (where he stands, crystals held).
 * Returns { par, route: [d, …], states } — par = fewest moves, route = one way to do it,
 * states = how many positions can be reached at all — or null if it can't be solved.
 */
export function solve(pz) {
  const key = (x, y, g) => (g * pz.h + y) * pz.w + x;
  const start = { x: pz.start.x, y: pz.start.y, got: 0 };
  const seen = new Map([[key(start.x, start.y, 0), null]]);
  let frontier = [start];
  for (let depth = 1; frontier.length; depth++) {
    const next = [];
    for (const s of frontier) {
      for (let d = 0; d < 4; d++) {
        const r = slide(pz, s, d);
        if (!r) continue;
        if (r.won) {
          const route = [d];
          for (let p = seen.get(key(s.x, s.y, s.got)); p; p = seen.get(key(p.from.x, p.from.y, p.from.got))) route.unshift(p.d);
          return { par: depth, route, states: seen.size };
        }
        const k = key(r.x, r.y, r.got);
        if (seen.has(k)) continue;
        seen.set(k, { from: s, d });
        next.push(r);
      }
    }
    frontier = next;
  }
  return null;
}

/** One random board for a weekday's settings (not yet checked). */
function build(rng, cfg) {
  const { w, h } = cfg, grid = new Array(w * h).fill(T.ICE);
  const free = () => { for (;;) { const i = rng.int(0, w * h - 1); if (grid[i] === T.ICE && !taken.has(i)) { taken.add(i); return { x: i % w, y: Math.floor(i / w) }; } } };
  const taken = new Set();
  const rocks = Math.round(w * h * cfg.rocks);
  for (let n = 0; n < rocks; n++) { const c = free(); grid[c.y * w + c.x] = T.ROCK; }
  for (let n = 0; n < cfg.snow; n++) { const c = free(); grid[c.y * w + c.x] = T.SNOW; }
  const start = free(), exit = free();
  const crystals = Array.from({ length: cfg.crystals }, () => free());
  return { w, h, grid, start, exit, crystals };
}

/** Is it a good puzzle? Solvable, par in the day's range, and not a corridor (enough places to go wrong). */
function grade(pz, cfg) {
  const s = solve(pz);
  if (!s || s.par < cfg.par[0] || s.par > cfg.par[1] || s.states < s.par * 3) return null;
  return s;
}

const cache = new Map();
/** The puzzle for a date key ("2026-12-01"): { key, number, day, w, h, grid, start, exit, crystals, par, route, tries }. */
export function puzzleFor(key) {
  if (cache.has(key)) return cache.get(key);
  const cfg = weekdayOf(key), rng = makeRng(hashString(`icepath:${key}`));
  for (let tries = 1; tries <= 20000; tries++) {
    const pz = build(rng, cfg), s = grade(pz, cfg);
    if (!s) continue;
    const out = { key, number: numberFor(key), day: cfg.day, ...pz, par: s.par, route: s.route, tries };
    cache.set(key, out);
    return out;
  }
  throw new Error(`Ice Path: no puzzle found for ${key}`);
}

/** Stars for a solve: ★★★ at par, ★★ up to 2 over, ★ after that. */
export const starsFor = (moves, par) => (moves <= par ? 3 : moves <= par + 2 ? 2 : 1);

/** The public board (supabase/daily.sql): today's puzzle only, the first solve of the day, mode 'daily'. */
export const BOARD = { id: 'ice-path', title: 'Ice Path', color: '#7dd3fc', icon: '🧊' };
/** Seconds added to the board time for each move over par, so a rushed route can't beat a clean one. */
export const OVER_PAR_S = 10;
/** The board time in ms: the solve time plus OVER_PAR_S for each move over par. */
export const boardMs = (ms, moves, par) => ms + Math.max(0, moves - par) * OVER_PAR_S * 1000;
/** The board score for a solve: the Classics' time score (30,000 less 10 a second, never under 1,000;
 *  classic.js timeScore) of the board time, so the leaderboard shows it as a time. */
export const iceScore = (ms, moves, par) => Math.max(1000, 30000 - Math.floor(boardMs(ms, moves, par) / 1000) * 10);
/** A time as m:ss (or h:mm:ss). */
export const clockText = (ms) => { const s = Math.floor(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`; };

/** The share text: "TC Arcade Daily · Ice Path #12 (Sunday)" / "❄️ 11 moves · ⏱ 1:23 · par 10 ★★" / the route in arrows. */
export function shareText(pz, route, { site = 'TC Arcade', host = '', ms = null } = {}) {
  const stars = '★'.repeat(starsFor(route.length, pz.par)) + '☆'.repeat(3 - starsFor(route.length, pz.par));
  const arrows = route.map((d) => DIRS[d][3]);
  const lines = [];
  for (let i = 0; i < arrows.length; i += 8) lines.push(arrows.slice(i, i + 8).join(''));
  return [`${site} Daily · Ice Path #${pz.number} (${pz.day})`, `❄️ ${route.length} moves${ms != null ? ` · ⏱ ${clockText(ms)}` : ''} · par ${pz.par} ${stars}`, ...lines, host ? `${host}/daily/` : ''].filter(Boolean).join('\n');
}
