// ─────────────────────────────────────────────────────────────
//  FREECELL — the table (/classics/freecell/). Rules in freecell.js; proven-winnable Microsoft deals in
//  deals.js (check.mjs); the card table in assets/js/cardtable.js; shared Classics bits (look, timer,
//  records, result) in assets/js/classic.js.
//
//  Tap a card: it goes up to its foundation if it can, otherwise onto the first column that takes it,
//  otherwise to a free cell (a run goes to an empty column). Tap a card higher up a run to move the
//  whole run. Or drag. Safe cards go up by themselves, and once every column is in order the rest
//  follow. ?daily=1 — the deal of the day; ?deal=N — Microsoft deal N, if it's in the bank.
// ─────────────────────────────────────────────────────────────
import { deal, clone, play, won, toFound, maxRun, runLen, safe, rankOf, redOf } from './freecell.js';
import { DEALS } from './deals.js';
import { CardTable } from '../../assets/js/cardtable.js';
import { classicPage, lookSwitch, Timer, showWin, ticket, dayIndex, live, records, clock, classicFacts } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const tableEl = $('[data-table]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));
/** The deal of the day walks the bank in a fixed shuffled order (293 and 730 share no factor). */
const dailyDeal = (i) => DEALS[(i * 293 + 101) % DEALS.length];

let st, undoStack = [], movesN = 0, undos = 0, mode, session, done = false, label = '';
const table = new CardTable(tableEl, {
  pick: (id) => (done ? null : pickCard(id)),
  tap: (where) => smartMove(where),
  drop: (where, group, x, y) => dropAt(where, group, x, y),
  relayout: () => layout(),
  nope: () => Sound.play('bounce', 0),
});

function newGame(opts = {}) {
  done = false; undoStack = []; movesN = 0; undos = 0; timer.reset(); resultEl.hidden = true; tableEl.classList.remove('won'); tip('');
  let n;
  if (opts.daily) { mode = 'daily'; n = dailyDeal(dayIndex()); label = `Deal of the day #${dayIndex() + 1} (game ${n})`; }
  else {
    mode = 'normal';
    const asked = Number(params.get('deal'));
    n = DEALS.includes(asked) && !opts.fresh ? asked : DEALS[Math.floor(Math.random() * DEALS.length)];
    label = `Game #${n}`;
  }
  st = deal(n);
  session = ticket('freecell', mode);
  $('[data-label]').textContent = `${label}${mode === 'daily' && !live() ? ' · preview' : ''}`;
  hud(); layout(true);
}
const hud = () => { $('[data-moves]').textContent = movesN; };
let tipTimer = 0;
function tip(text) { tipEl.textContent = text; clearTimeout(tipTimer); if (text) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 3200); }

// ── where everything sits: free cells (left) and foundations (right) on top, eight columns below ──
let G;
const cellSlots = [0, 1, 2, 3].map((i) => table.slot('cell', i));
const foundSlots = [0, 1, 2, 3].map((i) => table.slot('found', i, '♠♥♦♣'[i]));
const colSlots = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => table.slot('col', i));
function geometry() {
  const W = tableEl.clientWidth, gap = Math.max(4, Math.round(W * 0.012));
  const cw = Math.min(96, Math.floor((W - gap * 9) / 8)), ch = Math.round(cw * 1.4);
  G = { W, cw, ch, gap, x: (i) => gap + i * (cw + gap), colY: ch + gap * 3 };
  table.size(cw, ch);
  tableEl.classList.toggle('narrow', cw < 52);
}
let lastH = 0;
function layout(instant = false) {
  geometry();
  const { cw, ch, gap, x, colY } = G;
  cellSlots.forEach((s, i) => { s.style.transform = `translate(${x(i)}px, ${gap}px)`; });
  foundSlots.forEach((s, i) => { s.style.transform = `translate(${x(4 + i)}px, ${gap}px)`; });
  colSlots.forEach((s, i) => { s.style.transform = `translate(${x(i)}px, ${colY}px)`; });
  st.cells.forEach((c, i) => { if (c !== null) table.place(c, c, x(i), gap, true, 10, instant); });
  for (let su = 0; su < 4; su++) for (let r = 1; r <= st.found[su]; r++) { const c = su * 13 + r - 1; table.place(c, c, x(4 + su), gap, true, 20 + r, instant); }
  const maxH = Math.max(window.innerHeight * 0.66, ch * 4.5), minStep = tableEl.classList.contains('narrow') ? Math.max(15, cw * 0.42) : Math.max(ch * 0.2, cw * 0.34);
  let bottom = colY + ch;
  st.cols.forEach((col, i) => {
    const step = Math.max(minStep, Math.min(ch * 0.28, col.length > 1 ? (maxH - ch) / (col.length - 1) : ch));
    col.forEach((c, k) => { table.place(c, c, x(i), colY + k * step, true, 100 + k, instant); bottom = Math.max(bottom, colY + k * step + ch); });
  });
  const h = Math.ceil(bottom + gap * 2);
  if (Math.abs(h - lastH) > 2) { tableEl.style.height = `${h}px`; lastH = h; }
  void cw;
}

// ── moves ──
function doMove(m, { sound = true } = {}) {
  const before = clone(st);
  if (!play(st, m)) return false;
  undoStack.push(before); movesN++;
  if (!timer.on && !done) timer.start();
  autoSafe();
  if (sound) Sound.play(m.kind === 'cf' || m.kind === 'lf' ? 'coin' : 'click');
  hud(); layout();
  if (won(st)) finish();
  else if (inOrder()) setTimeout(autoFinish, 260);
  else if (!anyMove()) tip('No moves left — undo, or start a new deal.');
  return true;
}
/** Safe cards (nothing could ever need them) go up by themselves, as part of the move. */
function autoSafe() {
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < 8; i++) { const col = st.cols[i], c = col[col.length - 1]; if (c !== undefined && toFound(st, c) && safe(st, c)) { play(st, { kind: 'cf', from: i }); again = true; } }
    for (let i = 0; i < 4; i++) { const c = st.cells[i]; if (c !== null && toFound(st, c) && safe(st, c)) { play(st, { kind: 'lf', from: i }); again = true; } }
  }
}
/** Every column runs down in rank (lowest at the bottom): the game is won, the cards just need to go up. */
const inOrder = () => st.cols.every((col) => col.every((c, k) => k === 0 || rankOf(c) < rankOf(col[k - 1])));
function autoFinish() {
  if (done) return;
  for (let i = 0; i < 4; i++) { const c = st.cells[i]; if (c !== null && toFound(st, c)) { play(st, { kind: 'lf', from: i }); break; } }
  if (!won(st)) for (let i = 0; i < 8; i++) { const col = st.cols[i], c = col[col.length - 1]; if (c !== undefined && toFound(st, c)) { play(st, { kind: 'cf', from: i }); break; } }
  Sound.play('coin'); layout();
  if (won(st)) finish(); else setTimeout(autoFinish, 90);
}
function anyMove() {
  const tries = [];
  for (let i = 0; i < 8; i++) { tries.push({ kind: 'cf', from: i }, { kind: 'cl', from: i }); for (let j = 0; j < 8; j++) for (let n = 1; n <= runLen(st.cols[i]); n++) tries.push({ kind: 'cc', from: i, to: j, n }); }
  for (let i = 0; i < 4; i++) { tries.push({ kind: 'lf', from: i }); for (let j = 0; j < 8; j++) tries.push({ kind: 'lc', from: i, to: j }); }
  return tries.some((m) => play(clone(st), m));
}
function finish() {
  if (done) return;
  done = true;
  const ms = timer.stop();
  showWin(resultEl, {
    id: 'freecell', title: 'FreeCell', mode, ms, moves: movesN, label, board: true, session, dayNumber: dayIndex() + 1,
    shareLine: mode === 'daily' ? '' : label,
  });
  classicFacts('freecell', { mode, ms, moves: movesN, undo: undos });
  tableEl.classList.add('won');
}

/** What a card is: { kind: 'col', i, k } (k = its place in the column) or { kind: 'cell', i }; null if it can't move. */
function pickCard(c) {
  const cell = st.cells.indexOf(c);
  if (cell >= 0) return { where: { kind: 'cell', i: cell }, group: [c] };
  for (let i = 0; i < 8; i++) {
    const col = st.cols[i], k = col.indexOf(c);
    if (k < 0) continue;
    if (k < col.length - runLen(col)) { table.shake(c); tip('Only a run in order (alternating colours, one rank apart) moves together.'); return null; }
    return { where: { kind: 'col', i, k }, group: col.slice(k) };
  }
  return null;   // a foundation card stays up
}
const fits = (c, j) => { const col = st.cols[j]; return col.length > 0 && rankOf(col[col.length - 1]) === rankOf(c) + 1 && redOf(col[col.length - 1]) !== redOf(c); };
/** Too long a run for the free cells and empty columns? Say why. */
function tooLong(n, toEmpty) {
  const most = maxRun(st, toEmpty);
  if (n <= most) return false;
  tip(`With ${st.cells.filter((x) => x === null).length} free cell(s) and ${st.cols.filter((x) => !x.length).length - (toEmpty ? 1 : 0)} empty column(s) you can move ${most} card${most === 1 ? '' : 's'} at once.`);
  return true;
}
function smartMove(where) {
  if (where.kind === 'cell') {
    const c = st.cells[where.i];
    if (toFound(st, c)) return doMove({ kind: 'lf', from: where.i });
    for (let j = 0; j < 8; j++) if (fits(c, j)) return doMove({ kind: 'lc', from: where.i, to: j });
    const e = st.cols.findIndex((x) => !x.length);
    return e >= 0 && doMove({ kind: 'lc', from: where.i, to: e });
  }
  const col = st.cols[where.i], c = col[where.k], n = col.length - where.k;
  if (n === 1 && toFound(st, c)) return doMove({ kind: 'cf', from: where.i });
  for (let j = 0; j < 8; j++) if (j !== where.i && fits(c, j)) { if (tooLong(n, false)) return false; return doMove({ kind: 'cc', from: where.i, to: j, n }); }
  if (n === 1 && st.cells.includes(null)) return doMove({ kind: 'cl', from: where.i });
  const e = st.cols.findIndex((x) => !x.length);
  if (e >= 0 && where.k > 0) { if (tooLong(n, true)) return false; return doMove({ kind: 'cc', from: where.i, to: e, n }); }
  return false;
}
function dropAt(where, group, x, y) {
  const i = Math.max(0, Math.min(7, Math.floor((x - G.gap / 2) / (G.cw + G.gap)))), top = y < G.colY - G.gap;
  if (top && group.length > 1) { tip('Only one card at a time goes to a free cell or a foundation.'); return false; }
  if (top && i >= 4) return doMove(where.kind === 'cell' ? { kind: 'lf', from: where.i } : { kind: 'cf', from: where.i });
  if (top) {
    if (where.kind === 'cell') return false;
    const to = st.cells[i] === null ? i : st.cells.indexOf(null);
    return to >= 0 && doMove({ kind: 'cl', from: where.i, to });
  }
  if (where.kind === 'cell') return doMove({ kind: 'lc', from: where.i, to: i });
  if (i === where.i) return false;
  if (tooLong(group.length, !st.cols[i].length)) return false;
  return doMove({ kind: 'cc', from: where.i, to: i, n: group.length });
}

// ── the bar ──
$('[data-act="undo"]').onclick = () => { if (done || !undoStack.length) return; st = undoStack.pop(); movesN++; undos++; hud(); layout(); Sound.play('click'); };
$('[data-act="new"]').onclick = () => { newGame({ fresh: true }); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if ((e.key === 'z' || e.key === 'Z') && !e.metaKey && !e.ctrlKey) $('[data-act="undo"]').click();
});
addEventListener('resize', () => layout(true));
const best = records('freecell').best;
$('[data-best]').textContent = best.normal || best.daily ? clock(Math.min(best.normal ?? Infinity, best.daily ?? Infinity)) : '–';

newGame({ daily: params.get('daily') === '1' });
window.freecell = { get state() { return st; }, doMove, smartMove, newGame, get done() { return done; } };   // for tests
