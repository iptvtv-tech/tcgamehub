// ─────────────────────────────────────────────────────────────
//  SOLITAIRE (Klondike) — the table (/classics/solitaire/). Rules in klondike.js; proven-winnable deals
//  in deals.js (check.mjs); shared Classics bits (look, timer, records, result) in assets/js/classic.js.
//
//  Tap a card: it goes to the foundations if it can, otherwise to the first pile that takes it (a run
//  moves with the card you tap). Or drag it where you want. Tap the stock to turn 1 (or 3); when it's
//  empty, tap it to turn the waste back over. Once every card is face up, the rest go up by themselves.
//  ?daily=1 — the deal of the day (draw 1, its own board). Free play deals come from the same bank.
// ─────────────────────────────────────────────────────────────
import { deal, clone, play, won, toFound, toPile, rankOf, suitOf, redOf, RANKS, SUITS } from './klondike.js';
import { DRAW1, DRAW3 } from './deals.js';
import { classicPage, lookSwitch, Timer, showWin, ticket, dayIndex, live, records, clock, classicFacts } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const tableEl = $('[data-table]'), resultEl = $('[data-result]');
const params = new URLSearchParams(location.search);
const daily = params.get('daily') === '1';
let draw = Number(localStorage.getItem('arcade:solitaire-draw')) === 3 ? 3 : 1;
const timer = new Timer($('[data-time]'));

let st, undoStack = [], movesN = 0, undos = 0, seed, mode, session, done = false, dealNo = '';
function newGame(opts = {}) {
  done = false; undoStack = []; movesN = 0; undos = 0; timer.reset(); resultEl.hidden = true;
  if (opts.daily) { mode = 'daily'; draw = 1; seed = DRAW1[dayIndex() % DRAW1.length]; dealNo = `Deal of the day #${dayIndex() + 1}`; }
  else {
    mode = 'normal';
    const bank = draw === 3 ? DRAW3 : DRAW1, asked = Number(params.get('deal'));
    seed = opts.keepSeed ? seed : bank.includes(asked) && !opts.fresh ? asked : bank[Math.floor(Math.random() * bank.length)];
    dealNo = `Deal #${seed}`;
  }
  st = deal(seed, draw);
  session = ticket('solitaire', mode);
  $('[data-label]').textContent = `${dealNo} · Draw ${draw}${mode === 'daily' && !live() ? ' · preview' : ''}`;
  hud(); layout(true);
}
const hud = () => { $('[data-moves]').textContent = movesN; };

// ── cards on the table ──
const els = new Map();
function cardEl(c) {
  let e = els.get(c);
  if (e) return e;
  e = document.createElement('div');
  e.className = `card ${redOf(c) ? 'red' : 'black'}`;
  e.dataset.c = c;
  const r = RANKS[rankOf(c)], su = SUITS[suitOf(c)];
  e.innerHTML = `<span class="ci"><b>${r}</b><i>${su}</i></span><span class="cb">${rankOf(c) > 10 ? `<b>${r}</b>` : ''}${su}</span><span class="ci ci2"><b>${r}</b><i>${su}</i></span>`;
  e.setAttribute('aria-label', `${r} of ${['spades', 'hearts', 'diamonds', 'clubs'][suitOf(c)]}`);
  tableEl.appendChild(e); els.set(c, e);
  return e;
}
let G = { cw: 80, ch: 112, gap: 10 };
function geometry() {
  const W = tableEl.clientWidth, gap = Math.max(5, Math.round(W * 0.012));
  const cw = Math.min(104, Math.floor((W - gap * 8) / 7)), ch = Math.round(cw * 1.4);
  G = { W, cw, ch, gap, x: (i) => gap + i * (cw + gap), pileY: ch + gap * 3 };
  tableEl.style.setProperty('--cw', `${cw}px`); tableEl.style.setProperty('--ch', `${ch}px`);
}
/** Where every card sits: { c → [x, y, faceUp, z] }, plus the slots for empty places. */
function positions() {
  const pos = new Map(), { cw, ch, gap, x, pileY } = G;
  st.stock.forEach((c, i) => pos.set(c, [x(0) + Math.min(i, 3) * 0.6, gap + Math.min(i, 3) * 0.6, false, i]));
  const shown = st.draw === 3 ? 3 : 1, w = st.waste, from = Math.max(0, w.length - shown);
  w.forEach((c, i) => pos.set(c, [x(1) + Math.max(0, i - from) * cw * 0.28, gap, true, 100 + i]));
  for (let su = 0; su < 4; su++) for (let r = 1; r <= st.found[su]; r++) pos.set(su * 13 + r - 1, [x(3 + su), gap, true, 200 + r]);
  const maxH = Math.max(window.innerHeight * 0.62, ch * 4);
  st.tab.forEach((pile, p) => {
    const up = pile.length - st.down[p], downStep = ch * 0.1;
    const upStep = Math.min(ch * 0.27, up > 1 ? (maxH - st.down[p] * downStep - ch) / (up - 1) : ch * 0.27);
    let y = pileY;
    pile.forEach((c, i) => { pos.set(c, [x(p), y, i >= st.down[p], 300 + i]); y += i < st.down[p] ? downStep : Math.max(ch * 0.16, upStep); });
  });
  return pos;
}
let lastH = 0;
function layout(instant = false) {
  geometry();
  const pos = positions();
  let bottom = G.pileY + G.ch;
  for (const [c, [x, y, up, z]] of pos) {
    const e = cardEl(c);
    if (instant) e.style.transition = 'none';
    e.style.transform = `translate(${x}px, ${y}px)`; e.style.zIndex = z;
    e.classList.toggle('down', !up);
    if (instant) { void e.offsetWidth; e.style.transition = ''; }
    bottom = Math.max(bottom, y + G.ch);
  }
  placeSlots();
  stockSlot.classList.toggle('recycle', !st.stock.length && st.waste.length > 0);
  const h = Math.ceil(bottom + G.gap * 2);
  if (Math.abs(h - lastH) > 2) { tableEl.style.height = `${h}px`; lastH = h; }
}
// slots: the stock, the 4 foundations, the 7 piles (drawn under the cards)
const mkSlot = (kind, i, cls = '') => { const s = document.createElement('div'); s.className = `slot ${cls}`; s.dataset.kind = kind; s.dataset.i = i; tableEl.appendChild(s); return s; };
const stockSlot = mkSlot('stock', 0, 'stock-slot');
const foundSlots = [0, 1, 2, 3].map((su) => mkSlot('found', su, 'found-slot'));
foundSlots.forEach((s, su) => { s.textContent = SUITS[su]; });
const pileSlots = [0, 1, 2, 3, 4, 5, 6].map((p) => mkSlot('pile', p, 'pile-slot'));
// columns: the stock in 0, the waste in 1, the foundations in 3–6; the piles 0–6 on the second row
function placeSlots() {
  stockSlot.style.transform = `translate(${G.x(0)}px, ${G.gap}px)`;
  foundSlots.forEach((s, su) => { s.style.transform = `translate(${G.x(3 + su)}px, ${G.gap}px)`; });
  pileSlots.forEach((s, p) => { s.style.transform = `translate(${G.x(p)}px, ${G.pileY}px)`; });
}

// ── making moves ──
function doMove(m, { sound = true } = {}) {
  const before = clone(st);
  if (!play(st, m)) return false;
  undoStack.push(before); movesN++;
  if (!timer.on && !done) timer.start();
  if (sound) Sound.play(m.kind === 'draw' ? 'flap' : m.kind === 'wf' || m.kind === 'tf' ? 'coin' : 'click');
  hud(); layout();
  if (won(st)) finish();
  else if (autoReady()) setTimeout(autoFinish, 250);
  return true;
}
const autoReady = () => !st.stock.length && !st.waste.length && st.down.every((d) => d === 0);
function autoFinish() {
  if (done) return;
  for (let p = 0; p < 7; p++) { const pile = st.tab[p]; if (pile.length && toFound(st, pile[pile.length - 1])) { doMove({ kind: 'tf', from: p }); return; } }
}
function finish() {
  if (done) return;
  done = true;
  const ms = timer.stop();
  const isDaily = mode === 'daily', board = draw === 1;
  showWin(resultEl, {
    id: 'solitaire', title: 'Solitaire', mode, ms, moves: movesN, label: `${dealNo} · Draw ${draw}`, board, session,
    bestKey: `d${draw}`, dayNumber: dayIndex() + 1,
    noBoard: 'Draw 3 wins are kept on this device; the boards are for draw 1.',
    shareLine: isDaily ? '' : `${dealNo} · Draw ${draw}`,
  });
  classicFacts('solitaire', { mode, draw, ms, moves: movesN, undo: undos });
  tableEl.classList.add('won');
}
/** Where can this card (and the run on top of it) go? Foundations first, then piles. */
function smartMove(where) {
  const { kind, i, p } = where;
  if (kind === 'waste') {
    const c = st.waste[st.waste.length - 1];
    if (toFound(st, c)) return doMove({ kind: 'wf' });
    for (const q of order(c)) if (toPile(st, c, q)) return doMove({ kind: 'wt', to: q });
  } else if (kind === 'pile') {
    const pile = st.tab[p], c = pile[i], n = pile.length - i;
    if (n === 1 && toFound(st, c)) return doMove({ kind: 'tf', from: p });
    for (const q of order(c)) if (q !== p && toPile(st, c, q) && !(i === 0 && !st.tab[q].length)) return doMove({ kind: 'tt', from: p, to: q, n });
  } else if (kind === 'found') {
    const c = where.su * 13 + st.found[where.su] - 1;
    for (const q of order(c)) if (toPile(st, c, q)) return doMove({ kind: 'ft', from: where.su, to: q });
  }
  return false;
}
// piles in the order to try: ones with cards first (left to right), then empty ones
const order = () => [0, 1, 2, 3, 4, 5, 6].sort((a, b) => (st.tab[a].length ? 0 : 1) - (st.tab[b].length ? 0 : 1) || a - b);
/** What's under a card element: { kind: 'waste'|'pile'|'found'|'stock', … } or null if it can't be picked up. */
function whereIs(c) {
  if (st.stock.includes(c)) return { kind: 'stock' };
  if (st.waste[st.waste.length - 1] === c) return { kind: 'waste' };
  for (let su = 0; su < 4; su++) if (st.found[su] && su * 13 + st.found[su] - 1 === c) return { kind: 'found', su };
  for (let p = 0; p < 7; p++) { const i = st.tab[p].indexOf(c); if (i >= 0) return i >= st.down[p] ? { kind: 'pile', p, i } : null; }
  return null;
}
const shake = (e) => { e.classList.remove('nope'); void e.offsetWidth; e.classList.add('nope'); Sound.play('bounce', 0); };

// ── pointer: tap or drag ──
let drag = null;
tableEl.addEventListener('pointerdown', (ev) => {
  if (done) return;
  const ce = ev.target.closest('.card'), sl = ev.target.closest('.slot');
  if (!ce) { if (sl?.dataset.kind === 'stock') doMove({ kind: 'draw' }); return; }
  const c = Number(ce.dataset.c), where = whereIs(c);
  if (!where) return;
  if (where.kind === 'stock') { doMove({ kind: 'draw' }); return; }
  const group = where.kind === 'pile' ? st.tab[where.p].slice(where.i) : [c];
  const rect = tableEl.getBoundingClientRect();
  drag = { where, group, els: group.map((g) => els.get(g)), x0: ev.clientX, y0: ev.clientY, rect, moved: false, starts: group.map((g) => els.get(g).style.transform) };
  tableEl.setPointerCapture?.(ev.pointerId);
});
tableEl.addEventListener('pointermove', (ev) => {
  if (!drag) return;
  const dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  drag.moved = true;
  drag.els.forEach((e, k) => { e.style.transition = 'none'; e.style.zIndex = 1000 + k; e.style.transform = `${drag.starts[k]} translate(${dx}px, ${dy}px)`; });
});
function endDrag(ev, cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  d.els.forEach((e) => { e.style.transition = ''; });
  if (cancel) { layout(); return; }
  if (!d.moved) { if (!smartMove(d.where)) { shake(d.els[0]); layout(); } return; }
  // dropped: onto which column, top row (foundations) or below (piles)?
  const x = ev.clientX - d.rect.left, y = ev.clientY - d.rect.top;
  const col = Math.max(0, Math.min(6, Math.floor((x - G.gap / 2) / (G.cw + G.gap)))), c = d.group[0];
  let m = null;
  if (y < G.pileY - G.gap && col >= 3 && d.group.length === 1) m = d.where.kind === 'waste' ? { kind: 'wf' } : d.where.kind === 'pile' ? { kind: 'tf', from: d.where.p } : null;
  else if (y >= G.pileY - G.gap) m = d.where.kind === 'waste' ? { kind: 'wt', to: col } : d.where.kind === 'pile' ? { kind: 'tt', from: d.where.p, to: col, n: d.group.length } : { kind: 'ft', from: d.where.su, to: col };
  if (!(m && (m.kind !== 'tt' || m.to !== m.from) && doMove(m))) { layout(); if (m) shake(els.get(c)); }
}
tableEl.addEventListener('pointerup', (ev) => endDrag(ev, false));
tableEl.addEventListener('pointercancel', (ev) => endDrag(ev, true));

// ── the bar ──
$('[data-act="undo"]').onclick = () => { if (done || !undoStack.length) return; st = undoStack.pop(); movesN++; undos++; hud(); layout(); Sound.play('click'); };
$('[data-act="new"]').onclick = () => { newGame({ fresh: true }); if (daily) history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
const drawBtn = $('[data-act="draw"]');
const drawLabel = () => { drawBtn.textContent = `Draw ${draw === 1 ? '1' : '3'} ⇄`; };
drawBtn.onclick = () => { draw = draw === 1 ? 3 : 1; try { localStorage.setItem('arcade:solitaire-draw', String(draw)); } catch { /* fine */ } drawLabel(); newGame({ fresh: true }); };
drawLabel();
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if ((e.key === 'z' || e.key === 'Z') && !e.metaKey) $('[data-act="undo"]').click();
  else if (e.key === ' ' || e.key === 'd' || e.key === 'D') { e.preventDefault(); if (!done) doMove({ kind: 'draw' }); }
});
addEventListener('resize', () => layout(true));
const best = records('solitaire').best;
$('[data-best]').textContent = best.d1 ? clock(best.d1) : '–';

newGame({ daily });
window.solitaire = { get state() { return st; }, doMove, smartMove, whereIs, newGame, get done() { return done; } };   // for tests
