// ─────────────────────────────────────────────────────────────
//  CHESS — two players on one screen (/classics/chess/). Rules in chess.js (check.mjs proves them with
//  the standard perft counts); our own pieces in pieces.js. No scores: it's a game between two people.
//
//  Tap a piece, then a square (dots for moves, rings for captures) — or drag it. Promotion asks which
//  piece. Check, checkmate, stalemate, threefold repetition, the fifty-move rule and dead positions are
//  all recognised. Undo takes back a move; ↻ turns the board; Resign / Draw end the game by agreement.
// ─────────────────────────────────────────────────────────────
import { fromFEN, START, clone, moves, make, san, status, key, inCheck, P, N, B, R, Q, K } from './chess.js';
import { pieceSVG } from './pieces.js';
import { classicPage, lookSwitch, esc } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), boardWrap = $('.ch-boardwrap'), statusEl = $('[data-status]'), listEl = $('[data-moves]'), resultEl = $('[data-result]'), promoEl = $('[data-promo]');
const NAME = { 1: 'White', '-1': 'Black' }, VALUE = { [P]: 1, [N]: 3, [B]: 3, [R]: 5, [Q]: 9 };

let st, legal, history, seen, sel = -1, flipped = false, ended = null, last = null;
// 64 squares (0x88 index on each), labelled a–h / 1–8 on the edges
const squares = new Map();
for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
  const s = r * 16 + f, e = document.createElement('div');
  e.className = `ch-sq ${(r + f) % 2 ? 'dark' : 'light'}`; e.dataset.s = s;
  boardEl.appendChild(e); squares.set(s, e);
}
function newGame() {
  st = fromFEN(START); legal = moves(st); history = []; seen = new Map([[key(st), 1]]); sel = -1; ended = null; last = null;
  resultEl.hidden = true; promoEl.hidden = true;
  paint();
}
const view = (s) => { const r = s >> 4, f = s & 7; return flipped ? [7 - r, 7 - f] : [r, f]; };

function paint() {
  const targets = new Map();
  if (sel >= 0) for (const m of legal) if (m.from === sel) targets.set(m.to, m.cap ? 'cap' : 'dot');
  const checkSq = inCheck(st) ? st.king[st.turn] : -1;   // the king in check (and a mated king stays red)
  for (const [s, e] of squares) {
    const [vr, vf] = view(s), v = st.b[s];
    e.style.gridArea = `${vr + 1} / ${vf + 1}`;
    let html = v ? `<div class="ch-piece ${v > 0 ? 'w' : 'b'}">${pieceSVG(Math.abs(v))}</div>` : '';
    if (vf === 0) html += `<span class="ch-rank">${8 - (s >> 4)}</span>`;
    if (vr === 7) html += `<span class="ch-file">${'abcdefgh'[s & 7]}</span>`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
    e.classList.toggle('sel', s === sel);
    e.classList.toggle('dot', targets.get(s) === 'dot');
    e.classList.toggle('cap', targets.get(s) === 'cap');
    e.classList.toggle('last', !!last && (last.from === s || last.to === s));
    e.classList.toggle('check', s === checkSq);
  }
  // status, captured pieces, the move list
  const st0 = status(st, seen);
  if (ended) statusEl.textContent = ended.text;
  else statusEl.textContent = `${NAME[st.turn]} to move${st0.why === 'check' ? ' — check!' : ''}`;
  statusEl.dataset.side = ended ? '' : st.turn;
  // what each side has taken (from the moves), and who is ahead on material (from the board)
  const score = { 1: 0, '-1': 0 };
  for (let i = 0; i < 128; i++) { if (i & 0x88) { i += 7; continue; } const v = st.b[i]; if (v && Math.abs(v) !== K) score[Math.sign(v)] += VALUE[Math.abs(v)]; }
  for (const side of [1, -1]) {
    const took = history.filter((h) => h.side === side && h.cap).map((h) => Math.abs(h.cap)).sort((a, b) => b - a);
    $(`[data-took="${side}"]`).innerHTML = took.map((t) => `<span class="ch-mini ${side > 0 ? 'b' : 'w'}">${pieceSVG(t)}</span>`).join('');
    const d = score[side] - score[-side];
    $(`[data-adv="${side}"]`).textContent = d > 0 ? `+${d}` : '';
  }
  boardWrap.classList.toggle('flipped', flipped);
  let rows = '';
  for (let k = 0; k < history.length; k += 2) rows += `<li><b>${k / 2 + 1}.</b> <span>${esc(history[k].san)}</span> <span>${history[k + 1] ? esc(history[k + 1].san) : ''}</span></li>`;
  listEl.innerHTML = rows || '<li class="muted">No moves yet.</li>';
  listEl.scrollTop = listEl.scrollHeight;
  undoBtn.disabled = !history.length;
}

// ── moving ──
function choose(s) {
  if (ended || !promoEl.hidden) return;
  const v = st.b[s];
  if (sel >= 0) {
    const options = legal.filter((m) => m.from === sel && m.to === s);
    if (options.length) { options.length > 1 ? askPromotion(options) : play(options[0]); return; }
  }
  if (v && Math.sign(v) === st.turn && legal.some((m) => m.from === s)) { sel = s; Sound.play('pass'); }
  else if (v && Math.sign(v) === st.turn) { sel = -1; nope(s); }
  else sel = -1;
  paint();
}
function play(m) {
  const notation = san(st, m, legal), before = clone(st);
  make(st, m);
  history.push({ san: notation, before, last, side: before.turn, cap: m.cap });
  seen.set(key(st), (seen.get(key(st)) || 0) + 1);
  last = { from: m.from, to: m.to };
  sel = -1; legal = moves(st);
  const s0 = status(st, seen);
  Sound.play(s0.why === 'checkmate' ? 'levelup' : s0.why === 'check' ? 'metal' : m.cap ? 'coin' : m.flag === 'castle' ? 'flap' : 'click');
  if (s0.over) end(s0.winner, s0.why === 'checkmate' ? `Checkmate — ${NAME[s0.winner]} wins!` : { stalemate: 'Stalemate — a draw.', repetition: 'A draw — the same position three times.', 'fifty moves': 'A draw — fifty moves each without a capture or a pawn move.', material: 'A draw — neither side has enough left to mate.' }[s0.why]);
  paint();
}
function askPromotion(options) {
  const side = st.turn;
  promoEl.innerHTML = `<p>Promote to:</p>${[Q, R, B, N].map((t) => `<button class="ch-promo-btn" data-t="${t}" aria-label="${['', '', 'Knight', 'Bishop', 'Rook', 'Queen'][t]}"><span class="ch-piece ${side > 0 ? 'w' : 'b'}">${pieceSVG(t)}</span></button>`).join('')}<button class="btn small" data-cancel>Cancel</button>`;
  promoEl.hidden = false;
  promoEl.onclick = (e) => {
    const b = e.target.closest('[data-t]');
    if (e.target.closest('[data-cancel]')) { promoEl.hidden = true; sel = -1; paint(); return; }
    if (!b) return;
    promoEl.hidden = true;
    play(options.find((m) => Math.abs(m.promo) === Number(b.dataset.t)));
  };
}
function end(winner, text) {
  ended = { winner, text };
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${winner ? '🏆' : '🤝'} ${esc(text)}</h2>
      <p class="muted">${Math.ceil(history.length / 2)} moves.</p>
      <p class="ice-share-btns"><button class="btn primary" data-again>♻️ Play again</button> <button class="btn" data-copy>📋 Copy the moves</button></p>
    </div>`;
  resultEl.querySelector('[data-again]').onclick = () => newGame();
  resultEl.querySelector('[data-copy]').onclick = copyMoves;
  resultEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}
function nope(s) { const e = squares.get(s); e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); Sound.play('bounce', 0); }
async function copyMoves() {
  let text = '';
  for (let k = 0; k < history.length; k += 2) text += `${k / 2 + 1}. ${history[k].san}${history[k + 1] ? ` ${history[k + 1].san}` : ''} `;
  text = text.trim() + (ended ? ` ${ended.winner > 0 ? '1-0' : ended.winner < 0 ? '0-1' : '1/2-1/2'}` : '');
  try { await navigator.clipboard.writeText(text); statusEl.textContent = 'Moves copied.'; } catch { prompt('Copy the moves:', text); }
}

// ── pointer: tap, or drag a piece onto its square ──
let drag = null;
const squareAt = (x, y) => { const r = boardEl.getBoundingClientRect(), size = r.width / 8; const vf = Math.floor((x - r.left) / size), vr = Math.floor((y - r.top) / size); if (vf < 0 || vr < 0 || vf > 7 || vr > 7) return -1; const rr = flipped ? 7 - vr : vr, ff = flipped ? 7 - vf : vf; return rr * 16 + ff; };
boardEl.addEventListener('pointerdown', (e) => {
  const s = squareAt(e.clientX, e.clientY);
  if (s < 0 || ended || !promoEl.hidden) return;
  const v = st.b[s];
  if (v && Math.sign(v) === st.turn && legal.some((m) => m.from === s)) {
    drag = { s, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, el: squares.get(s).querySelector('.ch-piece'), wasSel: sel === s };
    if (sel !== s) { sel = s; paint(); drag.el = squares.get(s).querySelector('.ch-piece'); }
    boardEl.setPointerCapture?.(e.pointerId);
  } else choose(s);
});
boardEl.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 6) return;
  drag.moved = true;
  if (drag.el) { drag.el.classList.add('dragging'); drag.el.parentElement.classList.add('lift'); drag.el.style.transform = `translate(${dx}px, ${dy}px)`; }
});
const endDrag = (e, cancel) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (d.el) { d.el.classList.remove('dragging'); d.el.parentElement?.classList.remove('lift'); d.el.style.transform = ''; }
  if (cancel) { paint(); return; }
  if (d.moved) { const to = squareAt(e.clientX, e.clientY); if (to >= 0 && to !== d.s) choose(to); else paint(); }
  else if (d.wasSel) { sel = -1; paint(); }                 // tapping the chosen piece again lets it go
};
boardEl.addEventListener('pointerup', (e) => endDrag(e, false));
boardEl.addEventListener('pointercancel', (e) => endDrag(e, true));

// ── the bar ──
const undoBtn = $('[data-act="undo"]');
undoBtn.onclick = () => {
  if (!promoEl.hidden) { promoEl.hidden = true; sel = -1; paint(); return; }
  const h = history.pop();
  if (!h) return;
  seen.set(key(st), (seen.get(key(st)) || 1) - 1);
  st = h.before; last = h.last; legal = moves(st); sel = -1; ended = null; resultEl.hidden = true;
  Sound.play('click'); paint();
};
$('[data-act="new"]').onclick = () => newGame();
$('[data-act="flip"]').onclick = () => { flipped = !flipped; paint(); };
/** Two taps to confirm (no pop-up box): the first arms the button for three seconds. */
function twoStep(btn, label, armed, act) {
  let t = 0;
  btn.onclick = () => {
    if (ended) return;
    if (btn.dataset.armed) { clearTimeout(t); delete btn.dataset.armed; btn.textContent = label; act(); return; }
    btn.dataset.armed = '1'; btn.textContent = armed;
    t = setTimeout(() => { delete btn.dataset.armed; btn.textContent = label; }, 3000);
  };
}
twoStep($('[data-act="resign"]'), '🏳️ Resign', '🏳️ Tap again to resign', () => { end(-st.turn, `${NAME[st.turn]} resigns — ${NAME[-st.turn]} wins!`); paint(); });
twoStep($('[data-act="draw"]'), '🤝 Draw', '🤝 Tap again: agreed?', () => { end(0, 'A draw by agreement.'); paint(); });
$('[data-act="copy"]').onclick = copyMoves;
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => { if (!e.target.closest('input, textarea') && (e.key === 'z' || e.key === 'Z') && !e.metaKey && !e.ctrlKey) undoBtn.click(); });

newGame();
window.chess = { get state() { return st; }, get legal() { return legal; }, choose, get ended() { return ended; }, get history() { return history; }, newGame };   // for tests
