// ─────────────────────────────────────────────────────────────
//  CHECKERS (draughts) — two players on one screen (/classics/checkers/). Rules in checkers.js (check.mjs
//  matches the published checkers move counts). No scores: it's a game between two people.
//
//  Tap a piece, then where it goes (dots show the squares). When a jump is there it must be taken — the
//  pieces that can take glow — and a jump goes on square by square until there's nothing left to take.
//  Undo takes back a whole move. ↻ Turn the board for the player sitting opposite.
// ─────────────────────────────────────────────────────────────
import { start, clone, moves, play, result, count, sideOf, dark, QUIET_LIMIT } from './checkers.js';
import { classicPage, lookSwitch, look } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), statusEl = $('[data-status]'), resultEl = $('[data-result]');
const names = () => (look() === 'classic' ? ['Black', 'Red'] : ['Frost', 'Ember']);

let st, legal, sel = null, undoStack = [], ids, over = null, flipped = false, last = null, pieceEls = new Map();
const squares = [];
for (let i = 0; i < 64; i++) {
  const e = document.createElement('div');
  e.className = `dr-sq ${dark(i) ? 'dark' : 'light'}`; e.dataset.i = i;
  boardEl.appendChild(e); squares.push(e);
}
function newGame() {
  st = start(); legal = moves(st); sel = null; undoStack = []; over = null; last = null; resultEl.hidden = true;
  for (const e of pieceEls.values()) e.remove();
  pieceEls = new Map(); ids = new Int16Array(64).fill(-1);
  let n = 0;
  for (let i = 0; i < 64; i++) if (st.board[i]) { ids[i] = n; makePiece(n, st.board[i]); n++; }
  paint(true);
}
function makePiece(id, v) {
  const e = document.createElement('div');
  e.className = `dr-piece s${sideOf(v)}`;
  boardEl.appendChild(e); pieceEls.set(id, e);
}
const view = (i) => (flipped ? 63 - i : i);
function paint(instant = false) {
  const N = names(), turnName = N[st.turn], mustTake = legal.length && legal[0].captures.length > 0;
  const movable = new Set(legal.map((m) => m.from)), dest = new Set();
  if (sel) for (const m of sel.opts) dest.add(m.path[sel.prefix.length]);
  for (let i = 0; i < 64; i++) {
    const e = squares[i], v = view(i);
    e.style.gridArea = `${(v >> 3) + 1} / ${(v & 7) + 1}`;
    e.classList.toggle('dest', dest.has(i));
    e.classList.toggle('last', !!last && (last.from === i || last.to === i));
  }
  const size = boardEl.clientWidth / 8;
  for (let i = 0; i < 64; i++) {
    const id = ids[i];
    if (id < 0) continue;
    const e = pieceEls.get(id), v = view(i);
    if (instant) e.style.transition = 'none';
    e.style.transform = `translate(${(v & 7) * size}px, ${(v >> 3) * size}px)`;
    e.classList.toggle('king', Math.abs(st.board[i]) === 2);
    e.classList.toggle('can', !over && !sel && mustTake && movable.has(i));
    e.classList.toggle('sel', !!sel && (sel.prefix.length ? sel.prefix[sel.prefix.length - 1] === i : sel.from === i));
    if (instant) { void e.offsetWidth; e.style.transition = ''; }
  }
  boardEl.style.setProperty('--sq', `${size}px`);
  $('[data-count0]').textContent = `${N[0]} ${count(st, 0)}`;
  $('[data-count1]').textContent = `${N[1]} ${count(st, 1)}`;
  $('[data-dot0]').className = 'dr-dot s0'; $('[data-dot1]').className = 'dr-dot s1';
  if (over) statusEl.textContent = over === 'draw' ? 'A draw.' : `${N[over === 'win0' ? 0 : 1]} wins!`;
  else if (sel && sel.prefix.length) statusEl.textContent = `${turnName}: keep jumping.`;
  else statusEl.textContent = `${turnName} to move${mustTake ? ' — you must take' : ''}${st.quiet >= QUIET_LIMIT - 10 ? ` (a draw in ${Math.ceil((QUIET_LIMIT - st.quiet) / 2)} moves without a capture)` : ''}`;
  statusEl.dataset.side = over ? '' : st.turn;
}

// ── moving ──
function tap(i) {
  if (over) return;
  if (sel && sel.prefix.length) {                                  // in the middle of a jump: only onward
    const next = sel.opts.filter((m) => m.path[sel.prefix.length] === i);
    if (next.length) advance(next, i); else nope(i);
    return;
  }
  const v = st.board[i];
  if (v && sideOf(v) === st.turn) {
    const opts = legal.filter((m) => m.from === i);
    if (!opts.length) { sel = null; paint(); nope(i); statusEl.textContent = legal[0]?.captures.length ? 'You must take — choose a glowing piece.' : 'That piece can\'t move.'; return; }
    sel = { from: i, prefix: [], opts };
    Sound.play('pass'); paint();
    return;
  }
  if (sel) { const next = sel.opts.filter((m) => m.path[0] === i); if (next.length) advance(next, i); else letGo(); }
}
function advance(next, i) {
  if (!sel.prefix.length) sel.idsBefore = ids.slice();
  sel.prefix.push(i); sel.opts = next;
  const k = sel.prefix.length, whole = next.find((m) => m.path.length === k);
  if (whole) { commit(whole); return; }
  // part of a longer jump: show the piece where it has got to, and fade the piece it took
  const m = next[0], from = k === 1 ? m.from : m.path[k - 2];
  ids[i] = ids[from]; ids[from] = -1;
  pieceEls.get(sel.idsBefore[m.captures[k - 1]])?.classList.add('gone');
  Sound.play('coin'); paint();
}
function commit(m) {
  if (sel?.idsBefore) ids = sel.idsBefore;           // back to before the part-made steps, then the whole move
  undoStack.push({ st: clone(st), ids: ids.slice(), last });
  const id = ids[m.from], to = m.path[m.path.length - 1];
  ids[m.from] = -1;
  for (const x of m.captures) { const cid = ids[x]; if (cid >= 0) { pieceEls.get(cid)?.remove(); pieceEls.delete(cid); } ids[x] = -1; }
  ids[to] = id;
  const crowned = play(st, m);
  last = { from: m.from, to };
  sel = null; legal = moves(st);
  Sound.play(crowned >= 0 ? 'powerup' : m.captures.length ? 'coin' : 'click');
  over = result(st);
  paint();
  if (over) finish();
}
/** Let go of a chosen piece (and undo the steps of a jump not yet finished). */
function letGo() {
  if (sel?.idsBefore) { ids = sel.idsBefore; for (const e of pieceEls.values()) e.classList.remove('gone'); }
  sel = null; paint();
}
function nope(i) { const id = ids[i]; const e = id >= 0 ? pieceEls.get(id) : squares[i]; e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); Sound.play('bounce', 0); }
function finish() {
  const N = names();
  Sound.play(over === 'draw' ? 'pass' : 'levelup');
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${over === 'draw' ? '🤝 A draw' : `🏆 ${N[over === 'win0' ? 0 : 1]} wins!`}</h2>
      <p class="muted">${over === 'draw' ? '40 moves each without a capture or a crowning.' : `${N[over === 'win0' ? 1 : 0]} has ${count(st, over === 'win0' ? 1 : 0) ? 'no move left' : 'no pieces left'} · ${Math.ceil(st.plies / 2)} moves`}</p>
      <p class="ice-share-btns"><button class="btn primary" data-again>♻️ Play again</button></p>
    </div>`;
  resultEl.querySelector('[data-again]').onclick = () => newGame();
  resultEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}

boardEl.addEventListener('pointerdown', (e) => {
  const r = boardEl.getBoundingClientRect(), size = r.width / 8;
  const c = Math.floor((e.clientX - r.left) / size), row = Math.floor((e.clientY - r.top) / size);
  if (c < 0 || c > 7 || row < 0 || row > 7) return;
  tap(view(row * 8 + c));
});
$('[data-act="new"]').onclick = () => newGame();
$('[data-act="undo"]').onclick = () => {
  if (sel) { letGo(); return; }
  const u = undoStack.pop();
  if (!u) return;
  st = u.st; last = u.last; over = null; resultEl.hidden = true;
  for (const e of pieceEls.values()) e.remove();
  pieceEls = new Map(); ids = u.ids.slice();
  for (let i = 0; i < 64; i++) if (ids[i] >= 0) makePiece(ids[i], st.board[i]);
  legal = moves(st); Sound.play('click'); paint(true);
};
$('[data-act="flip"]').onclick = () => { flipped = !flipped; boardEl.classList.toggle('flipped', flipped); paint(); };
$('[data-look-slot]').appendChild(lookSwitch(() => paint()));
addEventListener('resize', () => paint(true));

newGame();
window.checkers = { get state() { return st; }, get legal() { return legal; }, tap, newGame, get over() { return over; } };   // for tests
