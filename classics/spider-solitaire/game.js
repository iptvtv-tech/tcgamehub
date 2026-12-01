// ─────────────────────────────────────────────────────────────
//  SPIDER SOLITAIRE — the table (/classics/spider-solitaire/). Rules in spider.js; proven-winnable deals
//  in deals.js (each one's winning line in solutions.js, replayed by check.mjs); the card table in
//  assets/js/cardtable.js; shared Classics bits (look, timer, records, result) in assets/js/classic.js.
//
//  Tap a card: it (and the cards on it, if they're a run in one suit) goes onto the best column — one a
//  rank higher in the same suit if there is one, otherwise any column a rank higher, otherwise an empty
//  column. Or drag. Tap the stock (top left) to deal a card onto every column. A run from King to Ace
//  in one suit leaves the table by itself (top right). One, two or four suits; the boards are for one suit.
//  ?daily=1 — the deal of the day (one suit); ?deal=N&suits=1|2|4 — that deal, if it's in the bank.
// ─────────────────────────────────────────────────────────────
import { deal, clone, play, won, runLen, rankOf, suitIn, faceOf } from './spider.js';
import { ONE_SUIT, TWO_SUITS, FOUR_SUITS } from './deals.js';
import { CardTable } from '../../assets/js/cardtable.js';
import { classicPage, lookSwitch, Timer, showWin, ticket, dayIndex, live, records, clock, classicFacts } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const tableEl = $('[data-table]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));
const SUITS_KEY = 'arcade:spider-suits';
const SUITS = [1, 2, 4];
let suits = (() => { const n = Number(params.get('suits') || localStorage.getItem(SUITS_KEY)); return SUITS.includes(n) ? n : 1; })();
const bankOf = (n) => (n === 4 ? FOUR_SUITS : n === 2 ? TWO_SUITS : ONE_SUIT);
const suitsName = (n) => (n === 1 ? '1 suit' : `${n} suits`);
/** The deal of the day walks the one-suit bank in a fixed shuffled order (151 and 365 share no factor). */
const dailyDeal = (i) => ONE_SUIT[(i * 151 + 37) % ONE_SUIT.length];

let st, undoStack = [], movesN = 0, undos = 0, mode, session, done = false, label = '';
const table = new CardTable(tableEl, {
  pick: (id) => (done ? null : pickCard(id)),
  tap: (where) => smartMove(where),
  drop: (where, group, x, y) => dropAt(where, group, x, y),
  slotTap: (kind) => { if (kind === 'stock' && !done) dealStock(); },
  relayout: () => layout(),
  nope: () => Sound.play('bounce', 0),
});

function newGame(opts = {}) {
  done = false; undoStack = []; movesN = 0; undos = 0; timer.reset(); resultEl.hidden = true; tableEl.classList.remove('won'); tip('');
  let n;
  if (opts.daily) { mode = 'daily'; suits = 1; n = dailyDeal(dayIndex()); label = `Deal of the day #${dayIndex() + 1}`; }
  else {
    mode = 'normal';
    const asked = Number(params.get('deal')), bank = bankOf(suits);
    n = bank.includes(asked) && !opts.fresh ? asked : bank[Math.floor(Math.random() * bank.length)];
    label = `Deal #${n}`;
  }
  st = deal(n, suits);
  table.clear();
  session = ticket('spider-solitaire', mode);
  $('[data-label]').textContent = `${label} · ${suitsName(suits)}${mode === 'daily' && !live() ? ' · preview' : ''}`;
  suitsLabel(); bestLabel(); hud(); layout(true);
}
const hud = () => { $('[data-moves]').textContent = movesN; $('[data-runs]').textContent = `${st.done}/8`; };
let tipTimer = 0;
function tip(text) { tipEl.textContent = text; clearTimeout(tipTimer); if (text) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 3200); }

// ── where everything sits: the stock (top left), finished runs (top right), ten columns below ──
let G;
const stockSlot = table.slot('stock', 0), doneSlot = table.slot('done', 0, '♠');
const colSlots = Array.from({ length: 10 }, (_, i) => table.slot('col', i));
function geometry() {
  const W = tableEl.clientWidth, gap = Math.max(3, Math.round(W * 0.01));
  const cw = Math.min(88, Math.floor((W - gap * 11) / 10)), ch = Math.round(cw * 1.4);
  G = { W, cw, ch, gap, x: (i) => gap + i * (cw + gap), colY: ch + gap * 3 };
  table.size(cw, ch);
  tableEl.classList.toggle('narrow', cw < 52);
}
/** The finished runs, King first: cards no longer on the table or in the stock, sorted into runs. */
function finishedRuns() {
  const out = new Set(st.cols.flat().concat(st.stock)), runs = [];
  for (let su = 0; su < suits; su++) {
    const byRank = Array.from({ length: 14 }, () => []);
    for (let k = 0; k < 104; k++) if (!out.has(k) && suitIn(k, suits) === su) byRank[rankOf(k)].push(k);
    for (let r = 0; r < byRank[13].length; r++) runs.push([13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((rank) => byRank[rank][r]));
  }
  return runs;
}
let lastH = 0;
function layout(instant = false) {
  geometry();
  const { cw, ch, gap, x, colY } = G, narrow = tableEl.classList.contains('narrow');
  const place = (k, px, py, up, z) => table.place(k, faceOf(k, suits), px, py, up, z, instant);
  stockSlot.style.transform = `translate(${x(0)}px, ${gap}px)`;
  stockSlot.classList.toggle('empty', !st.stock.length);
  doneSlot.style.transform = `translate(${x(9)}px, ${gap}px)`;
  colSlots.forEach((s, i) => { s.style.transform = `translate(${x(i)}px, ${colY}px)`; });
  st.stock.forEach((k, i) => place(k, x(0) + Math.floor(i / 10) * cw * 0.2, gap, false, 10 + i));
  finishedRuns().forEach((run, g) => run.forEach((k) => place(k, x(9) - g * cw * 0.24, gap, true, 70 + (8 - g) * 14 + rankOf(k))));
  const maxH = Math.max(window.innerHeight * 0.66, ch * 5), downStep = Math.max(5, ch * 0.09);
  const minUp = narrow ? Math.max(14, cw * 0.46) : Math.max(ch * 0.2, cw * 0.34);
  let bottom = colY + ch;
  st.cols.forEach((col, i) => {
    const downs = st.down[i], ups = col.length - downs;
    const upStep = Math.max(minUp, Math.min(ch * 0.27, ups > 1 ? (maxH - ch - downs * downStep) / (ups - 1) : ch));
    let y = colY;
    col.forEach((k, j) => { place(k, x(i), y, j >= downs, 200 + j); bottom = Math.max(bottom, y + ch); y += j < downs ? downStep : upStep; });
  });
  const h = Math.ceil(bottom + gap * 2);
  if (Math.abs(h - lastH) > 2) { tableEl.style.height = `${h}px`; lastH = h; }
}

// ── moves ──
function doMove(m, { sound = true } = {}) {
  const before = clone(st), runs = st.done;
  if (!play(st, m)) return false;
  undoStack.push(before); movesN++;
  if (!timer.on && !done) timer.start();
  if (sound) Sound.play(st.done > runs ? 'coin' : m.kind === 'deal' ? 'flap' : 'click');
  hud(); layout();
  if (won(st)) finish();
  else if (!anyMove()) tip(st.stock.length ? 'Fill every empty column, then deal.' : 'No moves left — undo, or start a new deal.');
  return true;
}
function dealStock() {
  if (!st.stock.length) return false;
  if (st.cols.some((c) => !c.length)) { tip('Every column needs a card before you deal.'); Sound.play('bounce', 0); return false; }
  return doMove({ kind: 'deal' });
}
function anyMove() {
  if (play(clone(st), { kind: 'deal' })) return true;
  for (let i = 0; i < 10; i++) for (let n = 1; n <= runLen(st, i); n++) for (let j = 0; j < 10; j++) if (play(clone(st), { kind: 'move', from: i, to: j, n })) return true;
  return false;
}
function finish() {
  if (done) return;
  done = true;
  const ms = timer.stop();
  showWin(resultEl, {
    id: 'spider-solitaire', title: 'Spider Solitaire', mode, ms, moves: movesN, label: `${label} · ${suitsName(suits)}`,
    board: suits === 1, session, bestKey: `s${suits}`, dayNumber: dayIndex() + 1,
    noBoard: `${suits === 2 ? 'Two' : 'Four'}-suit wins are kept on this device; the boards are for one suit.`,
    shareLine: mode === 'daily' ? '' : `${label} · ${suitsName(suits)}`,
  });
  bestLabel();
  classicFacts('spider-solitaire', { mode, suits, ms, moves: movesN, undo: undos });
  tableEl.classList.add('won');
}

/** What a card is: { i, j } (column, place in it) with the cards on it; null if it can't move. The stock deals. */
function pickCard(k) {
  if (st.stock.includes(k)) { dealStock(); return null; }
  for (let i = 0; i < 10; i++) {
    const col = st.cols[i], j = col.indexOf(k);
    if (j < 0) continue;
    if (j < st.down[i]) return null;
    if (j < col.length - runLen(st, i)) { table.shake(k); tip('Only a run in one suit moves together.'); Sound.play('bounce', 0); return null; }
    return { where: { i, j }, group: col.slice(j) };
  }
  return null;   // a finished run stays put
}
function smartMove({ i, j }) {
  const col = st.cols[i], k = col[j], n = col.length - j, su = suitIn(k, suits);
  const targets = [];
  for (let t = 0; t < 10; t++) {
    const c = st.cols[t];
    if (t !== i && c.length && rankOf(c[c.length - 1]) === rankOf(k) + 1) targets.push([suitIn(c[c.length - 1], suits) === su ? 0 : 1, t]);
  }
  targets.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (targets.length) return doMove({ kind: 'move', from: i, to: targets[0][1], n });
  const e = st.cols.findIndex((c) => !c.length);
  return e >= 0 && j > 0 && doMove({ kind: 'move', from: i, to: e, n });
}
function dropAt({ i }, group, x, y) {
  if (y < G.colY - G.gap) return false;
  const t = Math.max(0, Math.min(9, Math.floor((x - G.gap / 2) / (G.cw + G.gap))));
  return t !== i && doMove({ kind: 'move', from: i, to: t, n: group.length });
}

// ── the bar ──
$('[data-act="undo"]').onclick = () => { if (done || !undoStack.length) return; st = undoStack.pop(); movesN++; undos++; hud(); layout(); Sound.play('click'); };
$('[data-act="new"]').onclick = () => { newGame({ fresh: true }); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
const suitsBtn = $('[data-act="suits"]');
function suitsLabel() { suitsBtn.textContent = `${'♠♥♦♣'.slice(0, suits)} ${suitsName(suits)} ⇄`; suitsBtn.title = 'Suits: 1, 2 or 4'; }
suitsBtn.onclick = () => { suits = SUITS[(SUITS.indexOf(suits) + 1) % SUITS.length]; try { localStorage.setItem(SUITS_KEY, String(suits)); } catch { /* fine */ } newGame({ fresh: true }); history.replaceState?.(null, '', location.pathname); };
$('[data-look-slot]').appendChild(lookSwitch());
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if ((e.key === 'z' || e.key === 'Z') && !e.metaKey && !e.ctrlKey) $('[data-act="undo"]').click();
  else if (e.key === ' ' || e.key === 'd' || e.key === 'D') { e.preventDefault(); if (!done) dealStock(); }
});
addEventListener('resize', () => layout(true));
/** Your best time for the suits in play (each count keeps its own). */
function bestLabel() { const b = records('spider-solitaire').best[`s${suits}`]; $('[data-best]').textContent = b ? clock(b) : '–'; }

newGame({ daily: params.get('daily') === '1' });
window.spider = { get state() { return st; }, doMove, smartMove, newGame, get done() { return done; } };   // for tests
