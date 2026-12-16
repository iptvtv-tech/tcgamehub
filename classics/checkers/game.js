// ─────────────────────────────────────────────────────────────
//  CHECKERS (draughts) — against the computer or two players on one screen (/classics/checkers/). Rules
//  in checkers.js (check.mjs matches the published checkers move counts); the computer in engine.js, run
//  off the page in engine-worker.js (test.mjs proves it). No public scores: wins, draws and losses
//  against each level are kept on the device, and there are badges.
//
//  Against the computer: Easy, Medium or Hard; go first, second or random (the board turns so your
//  pieces are at the bottom). Take back undoes your move and the computer's reply; Hint shows a move.
//
//  Tap a piece, then where it goes (dots show the squares). When a jump is there it must be taken — the
//  pieces that can take glow — and a jump goes on square by square until there's nothing left to take.
//  Undo takes back a whole move. ↻ Turn the board for the player sitting opposite.
//
//  Online, against a friend in another browser (assets/js/online.js + online-ui.js, once
//  supabase/online.sql is run): the same as Chess online. A move is sent as its squares (0–63, row × 8
//  + column): "45-36" for a step, "45x27x9" for a jump. Both browsers replay the moves with
//  checkers.js; the mover's browser sends the end (no move left, or the 40-move draw) with the move.
//  Offer a draw and Resign appear online only. No undo or hint online; tokens and badges by onlineReward().
// ─────────────────────────────────────────────────────────────
import { start, clone, moves, play, result, count, sideOf, dark, QUIET_LIMIT } from './checkers.js';
import { think, hash } from './engine.js';
import { classicPage, lookSwitch, look, records, saveRecords, classicBadge } from '../../assets/js/classic.js';
import { Tokens } from '../../assets/js/tokens.js';
import { CLASSICS } from '../../assets/js/games.js';
import { Sound } from '../../assets/js/audio.js';
import { onlineUI, endWords } from '../../assets/js/online-ui.js';

classicPage();
const $ = (s) => document.querySelector(s);
const boardEl = $('[data-board]'), statusEl = $('[data-status]'), resultEl = $('[data-result]');
const names = () => (look() === 'classic' ? ['Black', 'Red'] : ['Frost', 'Ember']);

let st, legal, sel = null, undoStack = [], ids, over = null, flipped = false, last = null, pieceEls = new Map();
const BADGES = CLASSICS.find((c) => c.id === 'checkers')?.achievements || [];
const LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const TIME = { easy: 0, medium: 0, hard: 1500 };      // the browser's time cap for each level (ms)
const MIN_WAIT = 450;                                   // the computer never answers faster than this (ms)
const PREF = 'arcade:checkers-vs';
let prefs = { mode: 'ai', level: 'easy', side: '0' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { /* fresh */ }
let game = { mode: 'ai', level: 'easy', me: 0 };       // this game's settings (prefs apply from the next game)
let thinking = false, reqId = 0, usedHelp = false, hint = null, hintTimer = 0, worker = null, past = [];
const vsAI = () => game.mode === 'ai';
const online = () => game.mode === 'online';
const myTurn = () => (online() ? !!ol.room && ol.room.seat !== null && ol.room.view.status === 'playing' && st.turn === game.me : !vsAI() || st.turn === game.me);
/** A move as text for online play: "45-36", "45x27x9". */
const enc = (m) => [m.from, ...m.path].join(m.captures.length ? 'x' : '-');
const squares = [];
for (let i = 0; i < 64; i++) {
  const e = document.createElement('div');
  e.className = `dr-sq ${dark(i) ? 'dark' : 'light'}`; e.dataset.i = i;
  boardEl.appendChild(e); squares.push(e);
}
function resetBoard() {
  past = [];
  st = start(); legal = moves(st); sel = null; undoStack = []; over = null; last = null;
  for (const e of pieceEls.values()) e.remove();
  pieceEls = new Map(); ids = new Int16Array(64).fill(-1);
  let n = 0;
  for (let i = 0; i < 64; i++) if (st.board[i]) { ids[i] = n; makePiece(n, st.board[i]); n++; }
}
function newGame() {
  reqId++; thinking = false; hint = null; usedHelp = false;
  if (prefs.mode === 'online' && ol.active) { paint(); return; }   // an online game carries on; ✖ Leave ends it
  game = { mode: ['two', 'online'].includes(prefs.mode) ? prefs.mode : 'ai', level: LEVEL_NAME[prefs.level] ? prefs.level : 'easy', me: prefs.side === '1' ? 1 : prefs.side === 'r' ? (Math.random() < 0.5 ? 0 : 1) : 0 };
  if (vsAI()) { flipped = game.me === 1; boardEl.classList.toggle('flipped', flipped); }
  if (online()) { game.me = 0; flipped = false; boardEl.classList.remove('flipped'); panel.open = true; }   // no seat until a game link is made
  resetBoard(); resultEl.hidden = true;
  paint(true);
  if (vsAI() && st.turn !== game.me) computerMove();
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
    e.classList.toggle('hint', !!hint && (hint.from === i || hint.path.includes(i)));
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
  const drawSoon = st.quiet >= QUIET_LIMIT - 10 ? ` (a draw in ${Math.ceil((QUIET_LIMIT - st.quiet) / 2)} moves without a capture)` : '';
  if (online() && !over) statusEl.textContent = onlineStatus(mustTake, drawSoon);
  else if (online()) statusEl.textContent = onlineOver || 'Game over.';
  else if (over) statusEl.textContent = over === 'draw' ? 'A draw.' : vsAI() ? (over === `win${game.me}` ? 'You win!' : 'The computer wins.') : `${N[over === 'win0' ? 0 : 1]} wins!`;
  else if (vsAI() && thinking) statusEl.textContent = `The computer (${LEVEL_NAME[game.level]}) is thinking`;
  else if (sel && sel.prefix.length) statusEl.textContent = vsAI() ? 'Keep jumping.' : `${turnName}: keep jumping.`;
  else if (vsAI()) statusEl.textContent = `Your move${mustTake ? ' — you must take' : ''}${hint ? ' — try the green squares' : ''}${drawSoon}`;
  else statusEl.textContent = `${turnName} to move${mustTake ? ' — you must take' : ''}${drawSoon}`;
  statusEl.dataset.side = over ? '' : st.turn;
  statusEl.classList.toggle('thinking', thinking && !over);
  paintPanel();
}
/** The picker (opponent, level, side), the buttons that change with it, and the record line. */
function paintPanel() {
  for (const b of panel.querySelectorAll('[data-pref]')) b.classList.toggle('on', prefs[b.dataset.pref] === b.dataset.v);
  panel.dataset.mode = prefs.mode;
  summaryEl.textContent = prefs.mode === 'two' ? '👥 Two players' : prefs.mode === 'online' ? `🌐 Online friend${ol.room ? ` · game ${ol.room.code}` : ''}` : `🤖 Vs computer · ${LEVEL_NAME[prefs.level] || 'Easy'} · ${{ 0: 'you go first', 1: 'you go second', r: 'random side' }[prefs.side] || 'you go first'}`;
  undoBtn.textContent = vsAI() ? '↶ Take back' : '↶ Undo';
  undoBtn.title = vsAI() ? 'Take back your last move and the computer\'s reply' : 'Take back a move';
  undoBtn.disabled = !undoStack.length || (vsAI() && !undoStack.some((u) => u.st.turn === game.me));
  hintBtn.hidden = !vsAI();
  undoBtn.hidden = online();
  newBtn.textContent = online() && ol.active ? '✖ Leave game' : '♻️ New game';
  const player = online() && ol.room?.seat != null && ol.room.view.status === 'playing' && !over;
  drawBtn.hidden = resignBtn.hidden = !player;
  drawBtn.disabled = player && ol.room.view.draw_offer !== null;
  hintBtn.disabled = !vsAI() || thinking || !!over || !myTurn();
  const rec = (records('checkers').vs || {})[prefs.level];
  const changed = !over && undoStack.length && (prefs.mode !== game.mode || (vsAI() && prefs.level !== game.level));
  recordEl.textContent = changed ? (online() ? 'Your choice starts when you leave this game.' : 'Your choice starts with ♻️ New game.') : prefs.mode !== 'ai' ? '' : rec ? `${rec.w} won · ${rec.d} drawn · ${rec.l} lost` : 'No games at this level yet';
}

// ── moving ──
function tap(i) {
  if (over || thinking || !myTurn()) return;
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
function commit(m, { remote = false, quiet = false } = {}) {
  if (sel?.idsBefore) ids = sel.idsBefore;           // back to before the part-made steps, then the whole move
  undoStack.push({ st: clone(st), ids: ids.slice(), last, text: enc(m) });
  const id = ids[m.from], to = m.path[m.path.length - 1];
  ids[m.from] = -1;
  for (const x of m.captures) { const cid = ids[x]; if (cid >= 0) { pieceEls.get(cid)?.remove(); pieceEls.delete(cid); } ids[x] = -1; }
  ids[to] = id;
  past.push(hash(st));
  const mover = st.turn;
  const crowned = play(st, m);
  last = { from: m.from, to };
  sel = null; legal = moves(st); hint = null; clearTimeout(hintTimer);
  if (!quiet) Sound.play(crowned >= 0 ? 'powerup' : m.captures.length ? 'coin' : 'click');
  if (vsAI() && mover === game.me && m.captures.length >= 3) classicBadge('checkers', 'triple', BADGES);
  over = result(st);
  if (online()) {
    if (!remote) sendMove(enc(m), over, mover);
    paint(quiet);
    if (over) { onlineOver = rulesWords(over); showOnlineEnd(); }
    return;
  }
  paint();
  if (over) finish();
  else if (vsAI() && st.turn !== game.me) computerMove();
}

// ── the computer ──
function startWorker() {
  if (worker !== null) return worker;
  try { worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' }); worker.onerror = () => { worker = false; }; } catch { worker = false; }
  return worker;
}
/** Ask the engine for a move at `level` for the side to move; calls back with the move (or null). */
function ask(level, done) {
  const id = ++reqId, seed = (Math.random() * 2 ** 31) | 0, t0 = performance.now(), snap = clone(st), seen = past.slice();
  const answer = (move) => { if (id !== reqId) return; setTimeout(() => { if (id === reqId) done(move); }, Math.max(0, MIN_WAIT - (performance.now() - t0))); };
  const w = startWorker();
  if (w) {
    const onMsg = (e) => { if (e.data.id !== id) return; w.removeEventListener('message', onMsg); answer(e.data.move); };
    w.addEventListener('message', onMsg);
    w.postMessage({ id, board: [...snap.board], turn: snap.turn, quiet: snap.quiet, plies: snap.plies, level, seed, past: seen, timeMs: TIME[level] || 0 });
  } else setTimeout(() => { if (id === reqId) answer(think(snap, { level, past: seen, timeMs: TIME[level] || 600, rng: Math.random }).move); }, 30);
}
const sameMove = (a, b) => a && b && a.from === b.from && a.path.join() === b.path.join();
function computerMove() {
  thinking = true; paint();
  ask(game.level, (move) => {
    thinking = false;
    const m = legal.find((x) => sameMove(x, move));
    if (m && !over) commit(m); else paint();
  });
}
function showHint() {
  if (!vsAI() || thinking || over || !myTurn()) return;
  if (sel) letGo();
  usedHelp = true; thinking = true; paint(); statusEl.textContent = 'Looking for a good move';
  ask('hint', (move) => {
    thinking = false;
    const m = legal.find((x) => sameMove(x, move));
    hint = m ? { from: m.from, path: [...m.path] } : null;
    clearTimeout(hintTimer); hintTimer = setTimeout(() => { hint = null; paint(); }, 5000);
    paint();
  });
}
/** Let go of a chosen piece (and undo the steps of a jump not yet finished). */
function letGo() {
  if (sel?.idsBefore) { ids = sel.idsBefore; for (const e of pieceEls.values()) e.classList.remove('gone'); }
  sel = null; paint();
}
function nope(i) { const id = ids[i]; const e = id >= 0 ? pieceEls.get(id) : squares[i]; e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); Sound.play('bounce', 0); }
function finish() {
  const N = names();
  reqId++; thinking = false; hint = null;
  Sound.play(over === 'draw' ? 'pass' : 'levelup');
  let head = over === 'draw' ? '🤝 A draw' : `🏆 ${N[over === 'win0' ? 0 : 1]} wins!`, extra = '';
  if (vsAI()) {
    // the record for this level, tokens for a win, and the badges
    const r = records('checkers'); r.vs ??= {}; const rec = (r.vs[game.level] ??= { w: 0, d: 0, l: 0 });
    const outcome = over === `win${game.me}` ? 'w' : over === 'draw' ? 'd' : 'l';
    rec[outcome]++; saveRecords('checkers', r);
    const tokens = outcome === 'w' ? Tokens.earn('classic') : 0;
    head = outcome === 'w' ? `🏆 You beat the computer on ${LEVEL_NAME[game.level]}!` : outcome === 'd' ? '🤝 A draw' : '🤖 The computer wins';
    extra = ` · ${LEVEL_NAME[game.level]}: ${rec.w} won · ${rec.d} drawn · ${rec.l} lost${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}`;
    const badge = (id) => classicBadge('checkers', id, BADGES);
    if (outcome === 'w') {
      badge(`beat-${game.level}`);
      if (game.level !== 'easy' && !usedHelp) badge('clean');
      if (game.level !== 'easy' && count(st, 1 - game.me) === 0) badge('sweep');
    } else if (outcome === 'd' && game.level === 'hard') badge('draw-hard');
  }
  resultEl.hidden = false;
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${head}</h2>
      <p class="muted">${over === 'draw' ? '40 moves each without a capture or a crowning.' : `${N[over === 'win0' ? 1 : 0]} has ${count(st, over === 'win0' ? 1 : 0) ? 'no move left' : 'no pieces left'} · ${Math.ceil(st.plies / 2)} moves`}${extra}</p>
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
const drawBtn = $('[data-act="draw"]'), resignBtn = $('[data-act="resign"]'), newBtn = $('[data-act="new"]');
const undoBtn = $('[data-act="undo"]'), hintBtn = $('[data-act="hint"]'), panel = $('[data-vs-panel]'), recordEl = $('[data-record]'), summaryEl = $('[data-vs-summary]');
panel.open = innerWidth > 700;                          // on a phone the picker folds away (tap to change)
hintBtn.onclick = showHint;
panel.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pref]');
  if (!b) return;
  prefs[b.dataset.pref] = b.dataset.v;
  try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch { /* private mode */ }
  Sound.play('click');
  if (b.dataset.pref === 'mode' && ol.active && b.dataset.v !== 'online') { prefs.mode = 'online'; paint(); statusEl.textContent = 'Leave this online game first (✖ Leave game).'; return; }
  if (!undoStack.length || over || online()) newGame(); else paint();
});
newBtn.onclick = () => {
  if (online() && ol.active) {
    // leaving a game under way takes a second tap; the link still brings it back
    if (!over && ol.room.seat !== null && ol.room.view.status === 'playing' && !newBtn.dataset.armed) {
      newBtn.dataset.armed = '1'; newBtn.textContent = '✖ Tap again to leave';
      setTimeout(() => { delete newBtn.dataset.armed; paint(); }, 3000);
      return;
    }
    delete newBtn.dataset.armed; ol.leave(); return;
  }
  newGame();
};
/** Two taps to confirm (no pop-up box): the first arms the button for three seconds. */
function twoStep(btn, label, armed, act) {
  let t = 0;
  btn.onclick = () => {
    if (btn.dataset.armed) { clearTimeout(t); delete btn.dataset.armed; btn.textContent = label; act(); return; }
    btn.dataset.armed = '1'; btn.textContent = armed;
    t = setTimeout(() => { delete btn.dataset.armed; btn.textContent = label; }, 3000);
  };
}
twoStep(resignBtn, '🏳️ Resign', '🏳️ Tap again to resign', () => ol.resign());
twoStep(drawBtn, '🤝 Offer a draw', '🤝 Tap again to offer', () => ol.offerDraw());
undoBtn.onclick = () => {
  if (sel) { letGo(); return; }
  let u = null;
  if (vsAI()) {
    // take back the computer's reply (or stop it thinking) and your last move
    if (!undoStack.some((x) => x.st.turn === game.me)) return;
    reqId++; thinking = false; usedHelp = true; hint = null;
    while (undoStack.length) { u = undoStack.pop(); past.pop(); if (u.st.turn === game.me) break; }
  } else { u = undoStack.pop(); past.pop(); }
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

// ── online: against a friend in another browser ──
let onlineOver = '';
const ol = onlineUI({
  game: 'checkers', title: 'checkers', get sides() { return names(); },
  setupEl: $('[data-online]'), barEl: $('[data-online-bar]'),
  seatPref: () => (prefs.side === '1' ? 1 : prefs.side === 'r' ? 'r' : 0),
  onView: onlineView,
  onLeave: () => { prefs.mode = 'online'; newGame(); },
  onStatus: (t) => { statusEl.textContent = t; },
});
function onlineStatus(mustTake, drawSoon) {
  const r = ol.room, v = r?.view, N = names();
  if (!v) return 'Make a game link and send it to a friend.';
  if (v.status === 'waiting') return r.seat === null ? 'Join to play.' : 'Waiting for your friend to join…';
  const take = mustTake ? ' You must take.' : '';
  if (r.seat === null) return `${N[st.turn]} (${v.names[st.turn]}) to move.${drawSoon}`;
  if (sel && sel.prefix.length) return 'Keep jumping.';
  return st.turn === game.me ? `Your move.${take}${drawSoon}` : `${v.names[1 - r.seat]} is thinking.${drawSoon}`;
}
/** What the rules say about a finished position. */
function rulesWords(res) {
  const N = names();
  if (res === 'draw') return '40 moves each without a capture or a crowning: a draw.';
  const loser = res === 'win0' ? 1 : 0;
  return `${N[loser]} has ${count(st, loser) ? 'no move left' : 'no pieces left'}: ${N[1 - loser]} wins!`;
}
const rulesEnd = (res, winnerSeat) => (res === 'draw' ? { result: 'draw', reason: 'rules' } : { result: String(winnerSeat), reason: 'mate' });
async function sendMove(text, res, mover) {
  const err = await ol.send(text, res ? rulesEnd(res, mover) : undefined);
  if (err) statusEl.textContent = `${err} The board shows the game as it stands.`;
}
/** A new state of the room: seat the board, catch up on moves, show the end. */
function onlineView(v, r) {
  game = { mode: 'online', level: game.level, me: r.seat === 1 ? 1 : 0 };
  prefs.mode = 'online';
  flipped = r.seat === 1 || (r.seat === null && v?.status === 'waiting' && !v.names[1]);   // the visitor will take side 1
  boardEl.classList.toggle('flipped', flipped);
  if (!v || v.status === 'waiting') { resetBoard(); onlineOver = ''; resultEl.hidden = true; paint(true); return; }
  if (sel) letGo();
  const have = undoStack.map((u) => u.text);
  if (have.length > v.moves.length || have.some((t, i) => t !== v.moves[i])) { resetBoard(); onlineOver = ''; resultEl.hidden = true; }
  for (let i = undoStack.length; i < v.moves.length; i++) {
    const m = legal.find((x) => enc(x) === v.moves[i]);
    if (!m || over) {
      // a move the rules don't allow: the player to move records it (it loses for whoever sent it)
      if (!m && r.seat !== null && v.status === 'playing' && i === v.moves.length - 1 && v.ply % 2 === r.seat) ol.claim(String(r.seat), 'illegal');
      if (!m) statusEl.textContent = 'A move in this game breaks the rules.';
      break;
    }
    commit(m, { remote: true, quiet: i < v.moves.length - 1 });
  }
  if (v.status === 'playing' && over && r.seat !== null && v.ply % 2 === r.seat) ol.claim(...Object.values(rulesEnd(over, over === 'draw' ? 0 : over === 'win0' ? 0 : 1)));
  if (v.status === 'over') {
    const why = v.reason === 'mate' || v.reason === 'rules' ? rulesWords(over || 'draw').replace(/: [^:]*$/, '') : '';
    onlineOver = endWords(v, r.seat, names(), v.reason === 'rules' ? `${why}: a draw.` : why);
    over ||= v.result === '0' ? 'win0' : v.result === '1' ? 'win1' : 'draw';
    showOnlineEnd();
  }
  paint(true);
}
function showOnlineEnd() {
  const r = ol.room, v = r?.view;
  resultEl.hidden = false;
  const player = r && r.seat !== null;
  const done = v?.status === 'over';
  const won = over === `win${game.me}`;
  const again = !player ? '' : v.next_code ? '<button class="btn primary" data-follow>▶ Play the rematch</button>' : `<button class="btn primary" data-rematch ${done ? '' : 'disabled'}>🔁 Rematch (swap sides)</button>`;
  const n = Math.ceil(st.plies / 2);
  resultEl.innerHTML = `<div class="hall-card classic-win">
      <h2>${over === 'draw' ? '🤝' : player && won ? '🏆' : '⛀'} ${onlineOver}</h2>
      <p class="muted">${n} move${n === 1 ? '' : 's'}.${(() => { const w = ol.room?.reward; return w?.tokens ? ` <b>+${w.tokens} 🪙</b>` : w?.short ? ' Games of under 10 moves each earn no tokens.' : ''; })()}${v?.next_code ? ' Your friend wants a rematch.' : ''}</p>
      <p class="ice-share-btns">${again} <button class="btn" data-leave>✖ Leave</button></p>
    </div>`;
  resultEl.querySelector('[data-rematch]')?.addEventListener('click', (e) => { e.target.disabled = true; resultEl.hidden = true; ol.rematch(); });
  resultEl.querySelector('[data-follow]')?.addEventListener('click', () => { resultEl.hidden = true; ol.follow(); });
  resultEl.querySelector('[data-leave]').onclick = () => ol.leave();
  paint();
}

newGame();
ol.ready().then((on) => { $('[data-online-chip]').hidden = !on; if (!on && prefs.mode === 'online') { prefs.mode = 'ai'; newGame(); } });
ol.start().then((opened) => { if (opened) { prefs.mode = 'online'; panel.open = innerWidth > 700; paint(); } });
window.checkers = { get state() { return st; }, get legal() { return legal; }, tap, newGame, get over() { return over; },   // for tests
  get game() { return game; }, get online() { return ol; }, get thinking() { return thinking; }, get hint() { return hint; }, get undoCount() { return undoStack.length; },
  setPrefs(p) { prefs = { ...prefs, ...p }; newGame(); },
  load(pieces, turn = 0) { reqId++; thinking = false; newGame(); reqId++; thinking = false; st.board.fill(0); for (const [i, v] of pieces) st.board[i] = v; st.turn = turn; st.plies = 20; for (const e of pieceEls.values()) e.remove(); pieceEls = new Map(); ids = new Int16Array(64).fill(-1); let n = 0; for (let i = 0; i < 64; i++) if (st.board[i]) { ids[i] = n; makePiece(n, st.board[i]); n++; } legal = moves(st); paint(true); } };
