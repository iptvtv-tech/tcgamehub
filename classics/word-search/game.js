// ─────────────────────────────────────────────────────────────
//  WORD SEARCH — the grid (/classics/word-search/). Word lists in words.js; the puzzle maker and the
//  rules in wordsearch.js (check.mjs proves every word reads exactly once); shared Classics bits in
//  assets/js/classic.js.
//
//  Drag across a word (it snaps to straight lines), or tap its first letter and then its last. Found
//  words stay marked in their own colour and are crossed off the list. ?daily=1 — the puzzle of the day
//  (Medium, a theme from the date). Boards: the puzzle of the day and Hard.
// ─────────────────────────────────────────────────────────────
import { LEVELS, makePuzzle, dailyPuzzle, DAILY_LEVEL, match, line } from './wordsearch.js';
import { classicPage, lookSwitch, Timer, showWin, ticket, dayIndex, live, records, clock, esc, CLASSICS_FIRST_DAY, classicFacts } from '../../assets/js/classic.js';
import { todayKey } from '../../assets/js/rng.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const gridEl = $('[data-grid]'), svg = $('[data-marks]'), listEl = $('[data-words]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]'), boxEl = $('[data-box]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));
const LEVEL_KEY = 'arcade:wordsearch-level';
let level = LEVELS[params.get('level')] ? params.get('level') : LEVELS[localStorage.getItem(LEVEL_KEY)] ? localStorage.getItem(LEVEL_KEY) : 'easy';
const HUES = [195, 280, 140, 30, 330, 55, 250, 0, 170, 95, 305, 220, 15, 120, 265, 45];

let P, found = new Map(), tries = 0, done = false, mode, session, label = '', anchor = -1, G = { cs: 30, gap: 2, pad: 6 };
function newGame(opts = {}) {
  done = false; found = new Map(); tries = 0; anchor = -1; resultEl.hidden = true; tip(''); boxEl.classList.remove('won');
  if (opts.daily) {
    mode = 'daily'; level = DAILY_LEVEL;
    P = dailyPuzzle(live() ? todayKey() : CLASSICS_FIRST_DAY);
    label = `Puzzle of the day #${dayIndex() + 1}`;
  } else {
    mode = 'normal';
    P = makePuzzle(level, Math.floor(Math.random() * 2 ** 31));
    label = LEVELS[level].name;
  }
  session = ticket('word-search', mode);
  levelSel.value = level;
  $('[data-label]').textContent = `${label} · ${P.theme.name}${mode === 'daily' ? ` · ${LEVELS[level].name}` : ''}${mode === 'daily' && !live() ? ' · preview' : ''}`;
  $('[data-theme]').textContent = P.theme.name;
  $('[data-dirs]').textContent = `Words run ${LEVELS[level].says}.`;
  const best = records('word-search').best[level];
  $('[data-best]').textContent = best ? clock(best) : '–';
  build(); timer.reset(); timer.start();
}
let tipTimer = 0;
function tip(text) { tipEl.textContent = text; clearTimeout(tipTimer); if (text) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 3000); }

// ── the grid and the marks over it ──
const cellEls = [];
function build() {
  const n = P.size, avail = Math.min(gridEl.parentElement.parentElement.clientWidth, 600);
  const gap = n > 12 ? 1 : 2, pad = 6, cs = Math.max(18, Math.min(44, Math.floor((avail - pad * 2 - gap * (n - 1)) / n)));
  G = { cs, gap, pad, n };
  boxEl.style.setProperty('--cs', `${cs}px`); boxEl.style.setProperty('--gap', `${gap}px`); boxEl.style.setProperty('--n', n);
  gridEl.innerHTML = ''; cellEls.length = 0;
  for (let i = 0; i < n * n; i++) { const e = document.createElement('div'); e.className = 'ws-cell'; e.textContent = P.grid[i]; e.dataset.i = i; gridEl.appendChild(e); cellEls.push(e); }
  const side = pad * 2 + n * cs + (n - 1) * gap;
  svg.setAttribute('viewBox', `0 0 ${side} ${side}`); svg.setAttribute('width', side); svg.setAttribute('height', side);
  paintList(); paintMarks();
}
const centre = (i) => { const { cs, gap, pad, n } = G; return [pad + (i % n) * (cs + gap) + cs / 2, pad + Math.floor(i / n) * (cs + gap) + cs / 2]; };
const capsule = (a, b, cls, hue) => {
  const [x1, y1] = centre(a), [x2, y2] = centre(b);
  return `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${G.cs * 0.8}"${hue !== undefined ? ` style="--h:${hue}"` : ''}/>`;
};
let live_ = null;   // the line being drawn: [a, b]
function paintMarks() {
  let s = '';
  for (const { a, b, hue } of found.values()) s += capsule(a, b, 'ws-found', hue);
  if (live_) s += capsule(live_[0], live_[1], 'ws-live');
  if (anchor >= 0 && !live_) s += capsule(anchor, anchor, 'ws-live');
  svg.innerHTML = s;
}
function paintList() {
  listEl.innerHTML = P.words.map((w) => { const f = found.get(w.word); return `<li class="${f ? 'found' : ''}"${f ? ` style="--h:${f.hue}"` : ''}>${esc(w.word)}</li>`; }).join('');
  $('[data-found]').textContent = `${found.size}/${P.words.length}`;
}

// ── marking a word ──
function tryLine(a, b) {
  if (done || a === b) return false;
  tries++;
  const w = match(P, a, b);
  if (!w) { Sound.play('bounce', 0); boxEl.classList.remove('nope'); void boxEl.offsetWidth; boxEl.classList.add('nope'); return false; }
  if (found.has(w.word)) { tip(`You've already found ${w.word}.`); return false; }
  found.set(w.word, { a, b, hue: HUES[found.size % HUES.length] });
  Sound.play('coin', found.size);
  paintList(); paintMarks();
  if (found.size === P.words.length) finish();
  return true;
}
function finish() {
  done = true;
  const ms = timer.stop(), board = mode === 'daily' || level === 'hard';
  boxEl.classList.add('won');
  showWin(resultEl, {
    id: 'word-search', title: 'Word Search', mode, ms, moves: tries, label: `${label} · ${P.theme.name}`,
    board, session, bestKey: level, dayNumber: dayIndex() + 1,
    noBoard: 'Easy and Medium wins are kept on this device; the boards are for the puzzle of the day and Hard.',
    shareLine: `${P.theme.name} · ${LEVELS[level].name} · ${P.words.length} words`,
  });
  classicFacts('word-search', { mode, level, ms, misses: tries - found.size });
}

// ── pointer: drag along a line (it snaps straight), or tap the first letter then the last ──
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function cellAt(ev) {
  const r = gridEl.getBoundingClientRect(), { cs, gap, pad, n } = G;
  const x = Math.floor((ev.clientX - r.left - pad) / (cs + gap)), y = Math.floor((ev.clientY - r.top - pad) / (cs + gap));
  return [Math.max(0, Math.min(n - 1, x)), Math.max(0, Math.min(n - 1, y))];
}
/** The end of the straight line from `a` nearest the pointer: one of 8 directions, inside the grid. */
function snap(a, [px, py]) {
  const { n } = G, ax = a % n, ay = Math.floor(a / n), dx = px - ax, dy = py - ay;
  if (!dx && !dy) return a;
  let best = DIRS[0], bestDot = -Infinity;
  for (const d of DIRS) { const dot = (d[0] * dx + d[1] * dy) / Math.hypot(d[0], d[1]); if (dot > bestDot) { bestDot = dot; best = d; } }
  let len = best[0] && best[1] ? Math.round((Math.abs(dx) + Math.abs(dy)) / 2) : Math.abs(best[0] ? dx : dy);
  while (len > 0) { const ex = ax + best[0] * len, ey = ay + best[1] * len; if (ex >= 0 && ey >= 0 && ex < n && ey < n) return ey * n + ex; len--; }
  return a;
}
let press = null;
gridEl.addEventListener('pointerdown', (ev) => {
  if (done || ev.button > 0) return;
  const [x, y] = cellAt(ev), i = y * G.n + x;
  press = { a: i, id: ev.pointerId, moved: false };
  gridEl.setPointerCapture?.(ev.pointerId);
  live_ = [i, i]; paintMarks();
});
gridEl.addEventListener('pointermove', (ev) => {
  if (!press || ev.pointerId !== press.id) return;
  const b = snap(press.a, cellAt(ev));
  if (b !== press.a) press.moved = true;
  if (!live_ || live_[1] !== b) { live_ = [press.a, b]; paintMarks(); }
});
function release(ev, cancel) {
  if (!press || ev.pointerId !== press.id) return;
  const p = press; press = null;
  const b = live_ ? live_[1] : p.a; live_ = null;
  if (cancel) { paintMarks(); return; }
  if (p.moved && b !== p.a) { anchor = -1; tryLine(p.a, b); }
  else if (anchor < 0) anchor = p.a;                                          // first tap: remember it
  else if (anchor === p.a) anchor = -1;                                       // tap it again: let go
  else { const a = anchor; anchor = -1; const end = line(G.n, a, p.a) ? p.a : snap(a, [p.a % G.n, Math.floor(p.a / G.n)]); tryLine(a, end); }
  paintMarks();
}
gridEl.addEventListener('pointerup', (ev) => release(ev, false));
gridEl.addEventListener('pointercancel', (ev) => release(ev, true));

// ── the bar ──
const levelSel = $('[data-act="level"]');
levelSel.onchange = () => { level = levelSel.value; try { localStorage.setItem(LEVEL_KEY, level); } catch { /* fine */ } newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="new"]').onclick = () => { newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
$('[data-look-slot]').appendChild(lookSwitch());
let lastW = 0;
addEventListener('resize', () => { const w = boxEl.parentElement.clientWidth; if (Math.abs(w - lastW) > 4 && P) { lastW = w; build(); } });
lastW = boxEl.parentElement.clientWidth;

newGame({ daily: params.get('daily') === '1' });
window.wordsearch = { get puzzle() { return P; }, tryLine, newGame, get done() { return done; }, get found() { return found; } };   // for tests
