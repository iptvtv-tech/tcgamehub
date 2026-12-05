// ─────────────────────────────────────────────────────────────
//  SUDOKU — the grid (/classics/sudoku/). Solver, grader and puzzle maker in sudoku.js (check.mjs proves
//  one answer, logic-only and the level for every puzzle); shared Classics bits in assets/js/classic.js.
//
//  Tap a square, then a number (or type it). ✏️ Notes puts pencil marks instead; placing a digit rubs it
//  out of the notes around it. A digit that clashes with another in its row, column or box turns red.
//  💡 Hint: points out a wrong square, or fills the next square logic can place (and says why). Any hint
//  keeps a game off the boards; a grid with a square a hint filled is "solved with help" — no win, tokens,
//  streak or best time (showHelped). Keys: arrows, 1–9, 0/Backspace, N notes, Z undo, H hint.
//  ?daily=1 — the puzzle of the day (Monday Easy … Sunday Expert). Boards: the puzzle of the day and Expert.
// ─────────────────────────────────────────────────────────────
import { LEVELS, makePuzzle, dailyPuzzle, dailyLevel, candidates, PEERS, HOUSES, ROWS, COLS, BOXES, rowOf, colOf, boxOf } from './sudoku.js';
import { classicPage, lookSwitch, Timer, showWin, showHelped, ticket, dayIndex, live, records, clock, CLASSICS_FIRST_DAY, classicFacts } from '../../assets/js/classic.js';
import { todayKey } from '../../assets/js/rng.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), padEl = $('[data-pad]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));
const LEVEL_KEY = 'arcade:sudoku-level';
let level = LEVELS[params.get('level')] ? params.get('level') : LEVELS[localStorage.getItem(LEVEL_KEY)] ? localStorage.getItem(LEVEL_KEY) : 'easy';

let P = null, vals, notes, sel = -1, notesMode = false, undoStack = [], moves = 0, hints = 0, placed = 0, notesUsed = 0, done = false, mode, session, label = '';   // placed: digits a hint put in
const bit = (d) => 1 << d;

// ── the grid: 81 squares, each with a 3×3 of pencil marks ──
const cells = [];
for (let i = 0; i < 81; i++) {
  const e = document.createElement('div');
  e.className = `sd-cell${colOf(i) % 3 === 2 && colOf(i) < 8 ? ' bx' : ''}${rowOf(i) % 3 === 2 && rowOf(i) < 8 ? ' by' : ''}`;
  e.dataset.i = i; e.setAttribute('role', 'gridcell');
  boardEl.appendChild(e); cells.push(e);
}
const padBtns = [];
for (let d = 1; d <= 9; d++) {
  const btn = document.createElement('button');
  btn.className = 'sd-key'; btn.dataset.d = d; btn.innerHTML = `${d}<small></small>`;
  btn.setAttribute('aria-label', `Enter ${d}`);
  padEl.appendChild(btn); padBtns.push(btn);
}

function newGame(opts = {}) {
  done = false; undoStack = []; moves = 0; hints = 0; placed = 0; notesUsed = 0; sel = -1; resultEl.hidden = true; tip(''); boardEl.classList.remove('won');
  $('[data-label]').textContent = 'Making a puzzle…';
  timer.reset();
  setTimeout(() => {
    if (opts.daily) {
      mode = 'daily';
      const key = live() ? todayKey() : CLASSICS_FIRST_DAY;
      level = dailyLevel(key); P = dailyPuzzle(key);
      label = `Puzzle of the day #${dayIndex() + 1}`;
    } else {
      mode = 'normal';
      P = makePuzzle(level, Math.floor(Math.random() * 2 ** 31));
      label = LEVELS[level].name;
    }
    vals = P.puzzle.slice(); notes = new Array(81).fill(0);
    session = ticket('sudoku', mode);
    levelSel.value = level;
    $('[data-label]').textContent = `${label}${mode === 'daily' ? ` · ${LEVELS[level].name}` : ''}${mode === 'daily' && !live() ? ' · preview' : ''}`;
    const best = records('sudoku').best[level];
    $('[data-best]').textContent = best ? clock(best) : '–';
    select(P.puzzle.findIndex((d) => !d));
    timer.start();
  }, 20);
}
let tipTimer = 0;
function tip(text, keep = false) { tipEl.textContent = text; clearTimeout(tipTimer); if (text && !keep) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 4000); }

function clashes() {
  const bad = new Set();
  for (const h of HOUSES) {
    const at = {};
    for (const i of h) { const d = vals[i]; if (!d) continue; (at[d] ||= []).push(i); }
    for (const list of Object.values(at)) if (list.length > 1) list.forEach((i) => bad.add(i));
  }
  return bad;
}
function paint() {
  const bad = clashes(), sv = sel >= 0 ? vals[sel] : 0, counts = new Array(10).fill(0);
  for (let i = 0; i < 81; i++) {
    const e = cells[i], v = vals[i], given = !!P.puzzle[i];
    if (v) counts[v]++;
    let cls = e.className.replace(/ (given|user|sel|peer|same|clash|hinted)\b/g, '');
    if (given) cls += ' given'; else if (v) cls += ' user';
    if (i === sel) cls += ' sel';
    else if (sel >= 0 && (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel) || boxOf(i) === boxOf(sel))) cls += ' peer';
    if (sv && v === sv && i !== sel) cls += ' same';
    if (bad.has(i) && !given) cls += ' clash';
    if (hintedCells.has(i)) cls += ' hinted';
    e.className = cls;
    const html = v ? String(v) : notes[i] ? `<span class="sd-notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<i>${notes[i] & bit(d) ? d : ''}</i>`).join('')}</span>` : '';
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
    e.setAttribute('aria-label', `Row ${rowOf(i) + 1} column ${colOf(i) + 1}: ${v || (notes[i] ? 'notes' : 'empty')}`);
  }
  padBtns.forEach((b, k) => { const left = 9 - counts[k + 1]; b.querySelector('small').textContent = left > 0 ? left : ''; b.classList.toggle('done', left <= 0); });
  notesBtn.classList.toggle('primary', notesMode); notesBtn.setAttribute('aria-pressed', String(notesMode));
  notesBtn.textContent = notesMode ? '✏️ Notes on' : '✏️ Notes';
  $('[data-moves]').textContent = moves;
}
const hintedCells = new Set();
function select(i) { if (i < 0) return; sel = i; paint(); }

// ── entering digits ──
function enter(d) {
  if (done || sel < 0 || P.puzzle[sel]) { if (sel >= 0 && P.puzzle[sel]) tip('That number is part of the puzzle.'); return; }
  const i = sel, before = { i, v: vals[i], n: notes[i], peers: [] };
  if (notesMode && d) {
    if (vals[i]) return;
    notes[i] ^= bit(d);
    if (notes[i] & bit(d)) notesUsed++;
  } else {
    const v = d && vals[i] === d ? 0 : d;             // the same digit again rubs it out
    if (v === vals[i] && !notes[i]) return;
    vals[i] = v; notes[i] = 0;
    if (v) for (const p of PEERS[i]) if (notes[p] & bit(v)) { before.peers.push([p, notes[p]]); notes[p] &= ~bit(v); }
    moves++;
  }
  undoStack.push(before);
  hintedCells.delete(i);
  Sound.play(d ? 'click' : 'pass');
  paint();
  check();
}
function undo() {
  if (done || !undoStack.length) return;
  const u = undoStack.pop();
  vals[u.i] = u.v; notes[u.i] = u.n;
  for (const [p, n] of u.peers) notes[p] = n;
  sel = u.i; moves++;
  Sound.play('pass'); paint();
}
function check() {
  if (vals.some((v) => !v)) return;
  if (vals.every((v, i) => v === P.answer[i])) return finish();
  tip('Every square is filled, but something clashes — look for the red digits.', true);
}
function finish() {
  done = true;
  const ms = timer.stop();
  sel = -1; paint();
  boardEl.classList.add('won');
  const lv = LEVELS[level], board = !hints && (mode === 'daily' || level === 'expert');
  if (placed) {   // digits put in by 💡 Hint: solved, but not a win
    showHelped(resultEl, {
      id: 'sudoku', ms, label: `${label}${mode === 'daily' ? ` · ${lv.name}` : ''}`, stat: `💡 ${placed} filled by hint${placed === 1 ? '' : 's'}`,
      note: `${placed === 1 ? 'A square' : `${placed} squares`} filled by hints ${placed === 1 ? 'means' : 'mean'} this grid doesn't count as a win: no tokens, streak or best time. Try the next one on your own!`,
    });
    return;
  }
  showWin(resultEl, {
    id: 'sudoku', title: 'Sudoku', mode, ms, moves, label: `${label}${mode === 'daily' ? ` · ${lv.name}` : ''}${hints ? ` · ${hints} hint${hints === 1 ? '' : 's'}` : ''}`,
    board, session, bestKey: hints ? `${level}-hints` : level, dayNumber: dayIndex() + 1,
    noBoard: hints ? 'Solved with hints — they keep a game off the boards. Try the next one without!' : 'Easy, Medium and Hard wins are kept on this device; the boards are for the puzzle of the day and Expert.',
    shareLine: mode === 'daily' ? `${lv.name}${hints ? ` · ${hints} hint${hints === 1 ? '' : 's'}` : ''}` : `${lv.name}${hints ? ` · ${hints} hint${hints === 1 ? '' : 's'}` : ''}`,
  });
  classicFacts('sudoku', { mode, level, ms, hints, notes: notesUsed });
}

// ── a hint: a wrong square first; otherwise the next square logic can place, and why ──
function hint() {
  if (done) return;
  const wrong = vals.findIndex((v, i) => v && v !== P.answer[i]);
  hints++;
  if (wrong >= 0) { select(wrong); hintedCells.add(wrong); paint(); tip('This square isn\'t right — rub it out and think again.', true); Sound.play('bounce', 0); return; }
  const g = vals.slice(), cand = candidates(g);
  let at = -1, why = '';
  for (let i = 0; i < 81 && at < 0; i++) if (!g[i] && (cand[i] & (cand[i] - 1)) === 0 && cand[i]) { at = i; why = `${P.answer[i]} is the only number that fits here.`; }
  if (at < 0) {
    const names = [...ROWS.map((h, k) => [h, `row ${k + 1}`]), ...COLS.map((h, k) => [h, `column ${k + 1}`]), ...BOXES.map((h, k) => [h, `box ${k + 1}`])];
    outer: for (const [h, name] of names) for (let d = 1; d <= 9; d++) {
      if (h.some((i) => g[i] === d)) continue;
      const spots = h.filter((i) => !g[i] && cand[i] & bit(d));
      if (spots.length === 1) { at = spots[0]; why = `${d} has only one place in ${name}.`; break outer; }
    }
  }
  if (at < 0) {
    at = sel >= 0 && !g[sel] ? sel : g.findIndex((v) => !v);
    why = `No single square stands out yet — this one is ${P.answer[at]}. (Look for pairs and lines in the notes.)`;
  }
  vals[at] = P.answer[at]; notes[at] = 0;
  if (++placed === 1) why += ' (A grid with a hinted square doesn\'t count as a win.)';
  const before = { i: at, v: 0, n: 0, peers: [] };
  for (const p of PEERS[at]) if (notes[p] & bit(vals[at])) { before.peers.push([p, notes[p]]); notes[p] &= ~bit(vals[at]); }
  undoStack.push(before); moves++;
  hintedCells.add(at);
  select(at);
  tip(`💡 ${why}`, true);
  Sound.play('coin');
  check();
}

// ── input ──
boardEl.addEventListener('pointerdown', (e) => { const c = e.target.closest('.sd-cell'); if (c && !done) { select(Number(c.dataset.i)); } });
padEl.addEventListener('click', (e) => { const b = e.target.closest('.sd-key'); if (b) enter(Number(b.dataset.d)); });
const notesBtn = $('[data-act="notes"]');
notesBtn.onclick = () => { notesMode = !notesMode; paint(); };
$('[data-act="erase"]').onclick = () => enter(0);
$('[data-act="undo"]').onclick = undo;
$('[data-act="hint"]').onclick = hint;
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || !P || e.metaKey || e.altKey) return;
  const k = e.key, move = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[k];
  if (move !== undefined) {
    e.preventDefault();
    const r = rowOf(Math.max(0, sel)), c = colOf(Math.max(0, sel));
    const nr = (r + (move === 9 ? 1 : move === -9 ? -1 : 0) + 9) % 9, nc = (c + (move === 1 ? 1 : move === -1 ? -1 : 0) + 9) % 9;
    select(nr * 9 + nc);
  } else if (/^[1-9]$/.test(k) && !e.ctrlKey) enter(Number(k));
  else if (k === '0' || k === 'Backspace' || k === 'Delete') { e.preventDefault(); enter(0); }
  else if ((k === 'z' || k === 'Z') && (e.ctrlKey || !e.shiftKey)) { e.preventDefault(); undo(); }
  else if (k === 'n' || k === 'N') notesBtn.click();
  else if (k === 'h' || k === 'H') hint();
});
const levelSel = $('[data-act="level"]');
levelSel.onchange = () => { level = levelSel.value; try { localStorage.setItem(LEVEL_KEY, level); } catch { /* fine */ } newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="new"]').onclick = () => { newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
$('[data-look-slot]').appendChild(lookSwitch());
function size() { const w = Math.min(boardEl.parentElement.clientWidth, 540); boardEl.parentElement.style.setProperty('--cs', `${Math.floor((w - 8) / 9)}px`); }
addEventListener('resize', size);
size();

newGame({ daily: params.get('daily') === '1' });
window.sudoku = { get puzzle() { return P; }, get vals() { return vals; }, select, enter, undo, hint, newGame, get done() { return done; }, set notes(v) { notesMode = v; } };   // for tests
