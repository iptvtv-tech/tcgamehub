// ─────────────────────────────────────────────────────────────
//  CHESS — against the computer or two players on one screen (/classics/chess/). Rules in chess.js
//  (check.mjs proves them with the standard perft counts); the computer in engine.js, run off the page
//  in engine-worker.js (test.mjs proves it); our own pieces in pieces.js. No public scores: wins, draws
//  and losses against each level are kept on the device, and there are badges.
//
//  Against the computer: Easy, Medium or Hard; White, Black or random (the board turns so your side is
//  at the bottom). Take back undoes your last move and the computer's reply; Hint shows a good move.
//
//  Tap a piece, then a square (dots for moves, rings for captures) — or drag it. Promotion asks which
//  piece. Check, checkmate, stalemate, threefold repetition, the fifty-move rule and dead positions are
//  all recognised. Undo takes back a move; ↻ turns the board; Resign / Draw end the game by agreement.
// ─────────────────────────────────────────────────────────────
import { fromFEN, toFEN, START, clone, moves, make, san, status, key, inCheck, P, N, B, R, Q, K } from './chess.js';
import { think, hash } from './engine.js';
import { pieceSVG } from './pieces.js';
import { classicPage, lookSwitch, esc, records, saveRecords, classicBadge } from '../../assets/js/classic.js';
import { Tokens } from '../../assets/js/tokens.js';
import { CLASSICS } from '../../assets/js/games.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), boardWrap = $('.ch-boardwrap'), statusEl = $('[data-status]'), listEl = $('[data-moves]'), resultEl = $('[data-result]'), promoEl = $('[data-promo]');
const NAME = { 1: 'White', '-1': 'Black' }, VALUE = { [P]: 1, [N]: 3, [B]: 3, [R]: 5, [Q]: 9 };

let st, legal, history, seen, sel = -1, flipped = false, ended = null, last = null;
const BADGES = CLASSICS.find((c) => c.id === 'chess')?.achievements || [];
const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const TIME = { easy: 0, medium: 0, hard: 1500 };      // the browser's time cap for each level (ms)
const MIN_WAIT = 450;                                   // the computer never answers faster than this (ms)

// ── who plays: the computer (a level and a side) or two players; remembered on the device ──
const PREF = 'arcade:chess-vs';
let prefs = { mode: 'ai', level: 'easy', side: 'w' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { /* fresh */ }
let game = { mode: 'ai', level: 'easy', me: 1 };       // this game's settings (prefs apply from the next game)
let thinking = false, reqId = 0, usedHelp = false, hint = null, hintTimer = 0, worker = null;
const vsAI = () => game.mode === 'ai';
const myTurn = () => !vsAI() || st.turn === game.me;
// 64 squares (0x88 index on each), labelled a–h / 1–8 on the edges
const squares = new Map();
for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
  const s = r * 16 + f, e = document.createElement('div');
  e.className = `ch-sq ${(r + f) % 2 ? 'dark' : 'light'}`; e.dataset.s = s;
  boardEl.appendChild(e); squares.set(s, e);
}
function newGame() {
  reqId++; thinking = false; hint = null; usedHelp = false;
  game = { mode: prefs.mode === 'two' ? 'two' : 'ai', level: LEVEL_NAME[prefs.level] ? prefs.level : 'easy', me: prefs.side === 'b' ? -1 : prefs.side === 'r' ? (Math.random() < 0.5 ? 1 : -1) : 1 };
  st = fromFEN(START); legal = moves(st); history = []; seen = new Map([[key(st), 1]]); sel = -1; ended = null; last = null;
  if (vsAI()) flipped = game.me < 0;
  resultEl.hidden = true; promoEl.hidden = true;
  paint();
  if (vsAI() && st.turn !== game.me) computerMove();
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
    e.classList.toggle('hint', !!hint && (hint.from === s || hint.to === s));
  }
  // status, captured pieces, the move list
  const st0 = status(st, seen);
  if (ended) statusEl.textContent = ended.text;
  else if (vsAI()) statusEl.textContent = thinking ? `The computer (${LEVEL_NAME[game.level]}) is thinking` : `Your move${st0.why === 'check' ? ' — check!' : ''}${hint ? ' — try the green squares' : ''}`;
  else statusEl.textContent = `${NAME[st.turn]} to move${st0.why === 'check' ? ' — check!' : ''}`;
  statusEl.dataset.side = ended ? '' : st.turn;
  statusEl.classList.toggle('thinking', thinking && !ended);
  paintPanel();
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
  undoBtn.disabled = !history.length || (vsAI() && !history.some((h) => h.side === game.me));
  hintBtn.disabled = !vsAI() || thinking || !!ended || !myTurn();
}
/** The picker (opponent, level, side), the buttons that change with it, and the record line. */
function paintPanel() {
  for (const b of panel.querySelectorAll('[data-pref]')) b.classList.toggle('on', prefs[b.dataset.pref] === b.dataset.v);
  panel.dataset.mode = prefs.mode;
  summaryEl.textContent = prefs.mode === 'two' ? '👥 Two players' : `🤖 Vs computer · ${LEVEL_NAME[prefs.level] || 'Easy'} · ${{ w: '♔ White', b: '♚ Black', r: '🎲 Random' }[prefs.side] || '♔ White'}`;
  undoBtn.textContent = vsAI() ? '↶ Take back' : '↶ Undo';
  undoBtn.title = vsAI() ? 'Take back your last move and the computer\'s reply (Z)' : 'Take back a move (Z)';
  hintBtn.hidden = !vsAI();
  drawBtn.hidden = vsAI();
  const rec = (records('chess').vs || {})[prefs.level];
  const changed = !ended && history.length && (prefs.mode !== game.mode || (vsAI() && prefs.level !== game.level));
  recordEl.textContent = changed ? 'Your choice starts with ♻️ New game.' : prefs.mode === 'two' ? '' : rec ? `${rec.w} won · ${rec.d} drawn · ${rec.l} lost` : 'No games at this level yet';
}

// ── moving ──
function choose(s) {
  if (ended || !promoEl.hidden || thinking || !myTurn()) return;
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
  hint = null; clearTimeout(hintTimer);
  const s0 = status(st, seen);
  Sound.play(s0.why === 'checkmate' ? 'levelup' : s0.why === 'check' ? 'metal' : m.cap ? 'coin' : m.flag === 'castle' ? 'flap' : 'click');
  if (s0.over) {
    const mine = vsAI() && s0.winner === game.me;
    end(s0.winner, s0.why === 'checkmate' ? (vsAI() ? (mine ? `Checkmate — you beat the computer on ${LEVEL_NAME[game.level]}!` : 'Checkmate — the computer wins.') : `Checkmate — ${NAME[s0.winner]} wins!`)
      : { stalemate: 'Stalemate — a draw.', repetition: 'A draw — the same position three times.', 'fifty moves': 'A draw — fifty moves each without a capture or a pawn move.', material: 'A draw — neither side has enough left to mate.' }[s0.why], s0.why);
  }
  paint();
  if (!ended && vsAI() && st.turn !== game.me) computerMove();
}

// ── the computer ──
function startWorker() {
  if (worker !== null) return worker;
  try { worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' }); worker.onerror = () => { worker = false; }; } catch { worker = false; }
  return worker;
}
/** Ask the engine for a move at `level` for the side to move; calls back with the move (or null). */
function ask(level, done) {
  const id = ++reqId, fen = toFEN(st), past = history.map((h) => hash(h.before)), seed = (Math.random() * 2 ** 31) | 0, t0 = performance.now();
  const answer = (move) => { if (id !== reqId) return; setTimeout(() => { if (id === reqId) done(move); }, Math.max(0, MIN_WAIT - (performance.now() - t0))); };
  const w = startWorker();
  if (w) {
    const onMsg = (e) => { if (e.data.id !== id) return; w.removeEventListener('message', onMsg); answer(e.data.move); };
    w.addEventListener('message', onMsg);
    w.postMessage({ id, fen, level, seed, past, timeMs: TIME[level] || 0 });
  } else {
    // no worker (an old browser): think on the page, after it has painted
    const pos = fromFEN(fen);
    setTimeout(() => { if (id === reqId) answer(think(pos, { level, past, timeMs: TIME[level] || 600, rng: Math.random }).move); }, 30);
  }
  return id;
}
const sameMove = (a, b) => a && b && a.from === b.from && a.to === b.to && (a.promo || 0) === (b.promo || 0);
function computerMove() {
  thinking = true; paint();
  ask(game.level, (move) => {
    thinking = false;
    const m = legal.find((x) => sameMove(x, move));
    if (m && !ended) play(m); else paint();
  });
}
function showHint() {
  if (!vsAI() || thinking || ended || !myTurn()) return;
  usedHelp = true; thinking = true; statusEl.textContent = 'Looking for a good move'; paint();
  ask('hint', (move) => {
    thinking = false;
    const m = legal.find((x) => sameMove(x, move));
    hint = m ? { from: m.from, to: m.to } : null;
    clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint = null; paint(); }, 5000);
    paint();
  });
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
function end(winner, text, why = '') {
  ended = { winner, text, why };
  reqId++; thinking = false; hint = null;
  let extra = '';
  if (vsAI()) {
    // the record for this level, tokens for a win, and the badges
    const r = records('chess'); r.vs ??= {}; const rec = (r.vs[game.level] ??= { w: 0, d: 0, l: 0 });
    const outcome = winner === game.me ? 'w' : winner === 0 ? 'd' : 'l';
    rec[outcome]++; saveRecords('chess', r);
    const tokens = outcome === 'w' ? Tokens.earn('classic') : 0;
    extra = ` ${LEVEL_NAME[game.level]}: ${rec.w} won · ${rec.d} drawn · ${rec.l} lost${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}.`;
    const myMoves = history.filter((h) => h.side === game.me).length;
    const badge = (id) => classicBadge('chess', id, BADGES);
    if (outcome === 'w') {
      badge(`beat-${game.level}`);
      if (game.level !== 'easy' && !usedHelp) badge('clean');
      if (game.level !== 'easy' && why === 'checkmate' && myMoves <= 25) badge('quick');
    } else if (outcome === 'd' && game.level === 'hard') badge('draw-hard');
  }
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${vsAI() ? (winner === game.me ? '🏆' : winner ? '🤖' : '🤝') : winner ? '🏆' : '🤝'} ${esc(text)}</h2>
      <p class="muted">${Math.ceil(history.length / 2)} moves.${extra}</p>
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
  if (s < 0 || ended || !promoEl.hidden || thinking || !myTurn()) return;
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
const takeOne = () => {
  const h = history.pop();
  if (!h) return null;
  seen.set(key(st), (seen.get(key(st)) || 1) - 1);
  st = h.before; last = h.last;
  return h;
};
undoBtn.onclick = () => {
  if (!promoEl.hidden) { promoEl.hidden = true; sel = -1; paint(); return; }
  if (!history.length) return;
  if (vsAI()) {
    // take back the computer's reply (or stop it thinking) and your last move
    if (!history.some((h) => h.side === game.me)) return;
    reqId++; thinking = false; usedHelp = true; hint = null;
    while (history.length) { const h = takeOne(); if (h.side === game.me) break; }
  } else takeOne();
  legal = moves(st); sel = -1; ended = null; resultEl.hidden = true;
  Sound.play('click'); paint();
};
const hintBtn = $('[data-act="hint"]'), drawBtn = $('[data-act="draw"]'), panel = $('[data-vs-panel]'), recordEl = $('[data-record]'), summaryEl = $('[data-vs-summary]');
panel.open = innerWidth > 700;                          // on a phone the picker folds away (tap to change)
hintBtn.onclick = showHint;
$('[data-act="new"]').onclick = () => newGame();
panel.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pref]');
  if (!b) return;
  prefs[b.dataset.pref] = b.dataset.v;
  try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* private mode */ }
  Sound.play('click');
  // nothing played yet (or the game is over): start straight away with the new choice
  if (!history.length || ended) newGame(); else paint();
});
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
twoStep($('[data-act="resign"]'), '🏳️ Resign', '🏳️ Tap again to resign', () => {
  if (vsAI()) end(-game.me, 'You resign — the computer wins.', 'resign');
  else end(-st.turn, `${NAME[st.turn]} resigns — ${NAME[-st.turn]} wins!`, 'resign');
  paint();
});
twoStep($('[data-act="draw"]'), '🤝 Draw', '🤝 Tap again: agreed?', () => { end(0, 'A draw by agreement.'); paint(); });
$('[data-act="copy"]').onclick = copyMoves;
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => { if (!e.target.closest('input, textarea') && (e.key === 'z' || e.key === 'Z') && !e.metaKey && !e.ctrlKey) undoBtn.click(); });

newGame();
window.chess = { get state() { return st; }, get legal() { return legal; }, choose, get ended() { return ended; }, get history() { return history; }, newGame,   // for tests
  get game() { return game; }, get thinking() { return thinking; }, get hint() { return hint; }, setPrefs(p) { prefs = { ...prefs, ...p }; newGame(); },
  load(fen) { reqId++; thinking = false; st = fromFEN(fen); legal = moves(st); history = []; seen = new Map([[key(st), 1]]); sel = -1; ended = null; last = null; resultEl.hidden = true; paint(); } };
