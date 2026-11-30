// ─────────────────────────────────────────────────────────────
//  MINESWEEPER — the board (/classics/minesweeper/). Rules, solver and the no-guess board maker in
//  mines.js (check.mjs proves every deduction); shared Classics bits in assets/js/classic.js.
//
//  Start on the marked square ❄ (it always opens an area). Tap to open; tap a number whose mines are
//  all flagged to open the rest around it. Flag with a right-click, a long press, or the 🚩 switch.
//  Every board can be cleared by logic alone. Narrow screens turn Expert on its side (16 × 30).
//  ?daily=1 — the deal of the day (Intermediate). Boards: the deal of the day and Expert free play.
// ─────────────────────────────────────────────────────────────
import { LEVELS, makeBoard, dailyBoard, newPlay, open, toggleFlag, chord, flagsLeft } from './mines.js';
import { classicPage, lookSwitch, Timer, showWin, ticket, dayIndex, live, records, clock, CLASSICS_FIRST_DAY, classicFacts } from '../../assets/js/classic.js';
import { todayKey } from '../../assets/js/rng.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), wrapEl = $('[data-table]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));
const LEVEL_KEY = 'arcade:minesweeper-level';
let level = LEVELS[params.get('level')] || LEVELS[localStorage.getItem(LEVEL_KEY)] || LEVELS.beginner;

let b, s, mode, session, clicks = 0, flagsPlaced = 0, started = false, over = false, flagMode = false, label = '', flip = false, cells = [];
function newGame(opts = {}) {
  over = false; started = false; clicks = 0; flagsPlaced = 0; timer.reset(); resultEl.hidden = true; tip(''); boardEl.classList.remove('won');
  if (opts.daily) {
    mode = 'daily'; level = LEVELS.intermediate;
    b = dailyBoard(live() ? todayKey() : CLASSICS_FIRST_DAY);
    label = `Deal of the day #${dayIndex() + 1}`;
  } else {
    mode = 'normal';
    if (!opts.again) b = makeBoard(level, Math.floor(Math.random() * 2 ** 31));
    label = level.name;
  }
  s = newPlay(b);
  session = ticket('minesweeper', mode);
  levelSel.value = level.id;
  $('[data-label]').textContent = `${label}${mode === 'daily' ? ` · ${level.name}` : ''} · ${level.w}×${level.h}, ${level.m} mines${mode === 'daily' && !live() ? ' · preview' : ''}`;
  const best = records('minesweeper').best[level.id];
  $('[data-best]').textContent = best ? clock(best) : '–';
  build(); paint(); hud();
}
const hud = () => { $('[data-left]').textContent = flagsLeft(s); };
let tipTimer = 0;
function tip(text, keep = false) { tipEl.textContent = text; clearTimeout(tipTimer); if (text && !keep) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 3200); }

// ── the board: one element per square; on narrow screens a wide board turns on its side ──
function build() {
  const avail = wrapEl.clientWidth - 12, gap = 1;
  flip = b.w > b.h && Math.floor((avail - (b.w - 1) * gap) / b.w) < 22;
  const cols = flip ? b.h : b.w, rows = flip ? b.w : b.h;
  const cs = Math.max(16, Math.min(34, Math.floor((avail - (cols - 1) * gap) / cols)));
  boardEl.style.setProperty('--cols', cols); boardEl.style.setProperty('--cs', `${cs}px`);
  boardEl.setAttribute('aria-label', `Minesweeper, ${cols} by ${rows}`);
  boardEl.innerHTML = '';
  cells = new Array(b.w * b.h);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = flip ? c * b.w + r : r * b.w + c;     // on its side: screen column c is board row c
    const e = document.createElement('div');
    e.className = 'ms-cell'; e.dataset.i = i;
    boardEl.appendChild(e); cells[i] = e;
  }
}
function paint(lostAt = -1) {
  for (let i = 0; i < cells.length; i++) {
    const e = cells[i], o = s.open[i], f = s.flag[i], m = b.mine[i];
    let cls = 'ms-cell', txt = '';
    if (o && m) { cls += ' open mine boom'; txt = '💥'; }
    else if (o) { cls += ` open n${s.num[i]}`; txt = s.num[i] ? String(s.num[i]) : ''; }
    else if (over && s.lost && m && !f) { cls += ' open mine'; txt = '💣'; }
    else if (over && s.lost && f && !m) { cls += ' wrong'; txt = '✖'; }
    else if (f) { cls += ' flag'; txt = '🚩'; }
    else { cls += ' hidden'; if (i === b.start && !started) { cls += ' start'; txt = '❄'; } }
    if (i === lostAt) cls += ' boom';
    if (e.className !== cls) e.className = cls;
    if (e.textContent !== txt) e.textContent = txt;
  }
  boardEl.classList.toggle('flagging', flagMode);
}

// ── playing ──
function act(i, flag) {
  if (over) return;
  if (!started) {
    if (i !== b.start) { tip('Start on the marked square ❄ — it always opens an area.'); cells[b.start].classList.remove('pulse'); void cells[b.start].offsetWidth; cells[b.start].classList.add('pulse'); return; }
    started = true; timer.start();
  }
  if (flag) { if (toggleFlag(s, i)) { clicks++; if (s.flag[i]) flagsPlaced++; Sound.play('click'); hud(); paint(); } return; }
  const opened = s.open[i] ? chord(s, i) : open(s, i);
  if (!opened.length) return;
  clicks++;
  if (s.lost) return lose(opened.find((j) => b.mine[j]) ?? i);
  Sound.play(opened.length > 6 ? 'flap' : 'click');
  paint(); hud();
  if (s.won) win();
}
function lose(at) {
  over = true; timer.stop();
  Sound.play('boom');
  paint(at);
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win ms-lost">
      <h2>💥 Boom — that was a mine</h2>
      <p class="muted">Every square on this board could be worked out from the numbers — no guessing needed. Have another go?</p>
      <p class="ice-share-btns"><button class="btn primary" data-again>↻ Try this board again</button> <button class="btn" data-fresh>🆕 New board</button></p>
    </div>`;
  resultEl.querySelector('[data-again]').onclick = () => newGame({ again: true, daily: mode === 'daily' });
  resultEl.querySelector('[data-fresh]').onclick = () => newGame({});
  resultEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
function win() {
  over = true;
  for (let i = 0; i < b.mine.length; i++) if (b.mine[i]) s.flag[i] = 1;
  paint(); hud();
  const ms = timer.stop(), board = mode === 'daily' || level.id === 'expert';
  boardEl.classList.add('won');
  showWin(resultEl, {
    id: 'minesweeper', title: 'Minesweeper', mode, ms, moves: clicks, label: `${label}${mode === 'daily' ? ` · ${level.name}` : ''}`,
    board, session, bestKey: level.id, dayNumber: dayIndex() + 1,
    noBoard: 'Beginner and Intermediate wins are kept on this device; the boards are for the deal of the day and Expert.',
    shareLine: mode === 'daily' ? '' : `${level.name} · ${level.w}×${level.h}, ${level.m} mines`,
  });
  classicFacts('minesweeper', { mode, level: level.id, ms, flags: flagsPlaced });
}

// ── pointer: tap opens (or flags in 🚩 mode), a long press or right-click flags; a moving finger scrolls ──
let press = null;
boardEl.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.ms-cell');
  if (!c || e.button > 0) return;
  const i = Number(c.dataset.i);
  press = { i, id: e.pointerId, x: e.clientX, y: e.clientY, long: false, t: 0 };
  if (e.pointerType !== 'mouse') press.t = setTimeout(() => { if (!press) return; press.long = true; navigator.vibrate?.(15); act(press.i, true); }, 380);
});
const endPress = () => { if (press) clearTimeout(press.t); press = null; };
boardEl.addEventListener('pointermove', (e) => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) endPress(); });
boardEl.addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const { i, long } = press;
  endPress();
  if (!long) act(i, flagMode && !s.open[i]);
});
boardEl.addEventListener('pointercancel', endPress);
boardEl.addEventListener('pointerleave', endPress);
boardEl.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const c = e.target.closest('.ms-cell');
  if (c) act(Number(c.dataset.i), true);
});

// ── the bar ──
const levelSel = $('[data-act="level"]');
levelSel.onchange = () => { level = LEVELS[levelSel.value]; try { localStorage.setItem(LEVEL_KEY, level.id); } catch { /* fine */ } newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="new"]').onclick = () => { newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
const flagBtn = $('[data-act="flag"]');
const flagLabel = () => { flagBtn.textContent = flagMode ? '🚩 Flagging' : '⛏ Digging'; flagBtn.classList.toggle('primary', flagMode); flagBtn.setAttribute('aria-pressed', String(flagMode)); };
flagBtn.onclick = () => { flagMode = !flagMode; flagLabel(); paint(); };
flagLabel();
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => { if (!e.target.closest('input, textarea, select') && (e.key === 'f' || e.key === 'F')) flagBtn.click(); });
let lastW = 0;
addEventListener('resize', () => { if (Math.abs(wrapEl.clientWidth - lastW) > 4) { lastW = wrapEl.clientWidth; build(); paint(); } });
lastW = wrapEl.clientWidth;

newGame({ daily: params.get('daily') === '1' });
window.minesweeper = { get state() { return s; }, get board() { return b; }, act, newGame, get over() { return over; }, get flip() { return flip; } };   // for tests
