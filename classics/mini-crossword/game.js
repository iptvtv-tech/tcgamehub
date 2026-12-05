// ─────────────────────────────────────────────────────────────
//  MINI CROSSWORD — the grid (/classics/mini-crossword/). Our own words and clues in clues.js; grids and
//  the filler in mini.js; the puzzles of the day in puzzles.js (check.mjs proves them); shared Classics
//  bits in assets/js/classic.js.
//
//  Tap a square (tap it again to switch between across and down) and type. Arrows move, Tab or Enter
//  goes to the next clue, Backspace rubs out. On touch screens a keyboard sits under the grid.
//  ✔ Check marks wrong letters (still a win, but off the board); 💡 Reveal fills the chosen square, and a
//  grid with a revealed square is "solved with help": no win, tokens, streak or best time (showHelped).
//  ?daily=1 — the mini of the day (its own board of the fastest times). New puzzle = a fresh grid.
// ─────────────────────────────────────────────────────────────
import { CLUES } from './clues.js';
import { makePuzzle, readPuzzle } from './mini.js';
import { PUZZLES } from './puzzles.js';
import { classicPage, lookSwitch, Timer, showWin, showHelped, ticket, dayIndex, live, records, clock, classicFacts } from '../../assets/js/classic.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const gridEl = $('[data-grid]'), barEl = $('[data-clue]'), acrossEl = $('[data-across]'), downEl = $('[data-down]'), resultEl = $('[data-result]'), tipEl = $('[data-tip]'), kbEl = $('[data-keys]');
const params = new URLSearchParams(location.search);
const timer = new Timer($('[data-time]'));

let P, entry, sel = 0, dir = 'a', mode, session, label = '', helps = 0, typed = 0, done = false, marked = new Set(), revealed = new Set();
const cells = [];
for (let i = 0; i < 25; i++) { const e = document.createElement('div'); e.className = 'cw-cell'; e.dataset.i = i; gridEl.appendChild(e); cells.push(e); }

function newGame(opts = {}) {
  done = false; helps = 0; typed = 0; marked = new Set(); revealed = new Set(); resultEl.hidden = true; tip(''); gridEl.classList.remove('won');
  $('[data-label]').textContent = opts.daily ? 'Mini of the day' : 'Making a puzzle…';
  setTimeout(() => {
    if (opts.daily) { mode = 'daily'; P = readPuzzle(PUZZLES[dayIndex() % PUZZLES.length]); label = `Mini of the day #${dayIndex() + 1}`; }
    else { mode = 'normal'; P = makePuzzle(Math.floor(Math.random() * 2 ** 31)) || readPuzzle(PUZZLES[Math.floor(Math.random() * PUZZLES.length)]); label = 'Practice mini'; }
    entry = P.grid.split('').map((ch) => (ch === '#' ? '#' : ''));
    session = ticket('mini-crossword', mode);
    $('[data-label]').textContent = `${label}${mode === 'daily' && !live() ? ' · preview' : ''}`;
    const best = records('mini-crossword').best.daily;
    $('[data-best]').textContent = best ? clock(best) : '–';
    const first = P.words.find((w) => w.dir === 'a');
    sel = first.cells[0]; dir = 'a';
    lists(); paint();
    timer.reset(); timer.start();
  }, 20);
}
let tipTimer = 0;
function tip(text, keep = false) { tipEl.textContent = text; clearTimeout(tipTimer); if (text && !keep) tipTimer = setTimeout(() => { tipEl.textContent = ''; }, 3500); }

const wordAt = (i, d) => P.words.find((w) => w.dir === d && w.cells.includes(i));
const current = () => wordAt(sel, dir) || wordAt(sel, dir === 'a' ? 'd' : 'a');
const ordered = () => [...P.words.filter((w) => w.dir === 'a'), ...P.words.filter((w) => w.dir === 'd')];

function lists() {
  const li = (w) => `<li data-w="${w.dir}${w.num}"><b>${w.num}</b> ${CLUES.get(w.word)}</li>`;
  acrossEl.innerHTML = P.words.filter((w) => w.dir === 'a').map(li).join('');
  downEl.innerHTML = P.words.filter((w) => w.dir === 'd').map(li).join('');
}
function paint() {
  const w = current();
  if (w && w.dir !== dir) dir = w.dir;
  const nums = new Map(P.words.map((x) => [x.cells[0], x.num]));
  for (let i = 0; i < 25; i++) {
    const e = cells[i], black = P.grid[i] === '#';
    let cls = 'cw-cell';
    if (black) cls += ' blk';
    else {
      if (w?.cells.includes(i)) cls += ' word';
      if (i === sel) cls += ' sel';
      if (marked.has(i) && entry[i] && entry[i] !== P.grid[i]) cls += ' bad';
      if (revealed.has(i)) cls += ' rev';
    }
    e.className = cls;
    const html = black ? '' : `${nums.has(i) ? `<small>${nums.get(i)}</small>` : ''}<span>${entry[i] || ''}</span>`;
    if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; }
  }
  if (w) barEl.innerHTML = `<button class="cw-step" data-step="-1" aria-label="Previous clue">‹</button><span><b>${w.num} ${w.dir === 'a' ? 'Across' : 'Down'}</b> ${CLUES.get(w.word)}</span><button class="cw-step" data-step="1" aria-label="Next clue">›</button>`;
  for (const li of document.querySelectorAll('.cw-lists li')) {
    const x = P.words.find((y) => `${y.dir}${y.num}` === li.dataset.w);
    li.classList.toggle('on', x === w);
    li.classList.toggle('full', x.cells.every((c) => entry[c]));
  }
}

// ── typing ──
function type(ch) {
  if (done) return;
  if (P.grid[sel] === '#') return;
  if (revealed.has(sel)) { advance(); paint(); return; }
  entry[sel] = ch; typed++; marked.delete(sel);
  Sound.play('click');
  advance();
  paint();
  finishCheck();
}
function advance() {
  const w = current(), k = w.cells.indexOf(sel);
  const after = w.cells.slice(k + 1).find((c) => !entry[c]);
  if (after !== undefined) { sel = after; return; }                       // the next empty square of this clue
  const anyEmpty = w.cells.find((c) => !entry[c]);
  if (anyEmpty !== undefined) { sel = anyEmpty; return; }                 // a gap earlier in the clue
  if (k < w.cells.length - 1) { sel = w.cells[k + 1]; return; }           // a full clue: step along (correcting)
  jumpWord(1, true);                                                       // done with this clue: on to the next
}
function back() {
  if (done) return;
  if (entry[sel] && !revealed.has(sel)) { entry[sel] = ''; paint(); return; }
  const w = current(), k = w.cells.indexOf(sel);
  if (k > 0) { sel = w.cells[k - 1]; if (!revealed.has(sel)) entry[sel] = ''; }
  paint();
}
/** Next (or previous) clue; with `emptyFirst`, its first empty square (skipping full clues if any are left). */
function jumpWord(step, emptyFirst = false) {
  const list = ordered(), at = list.indexOf(current());
  for (let k = 1; k <= list.length; k++) {
    const w = list[(at + step * k + list.length * 2) % list.length];
    const empty = w.cells.find((c) => !entry[c]);
    if (emptyFirst && empty === undefined && entry.some((x) => x === '')) continue;
    sel = empty ?? w.cells[0]; dir = w.dir; return;
  }
}
function move(dr, dc) {
  const want = dc ? 'a' : 'd';
  if (dir !== want) { dir = want; paint(); return; }
  let r = Math.floor(sel / 5), c = sel % 5;
  for (let k = 0; k < 5; k++) { r += dr; c += dc; if (r < 0 || c < 0 || r > 4 || c > 4) return; if (P.grid[r * 5 + c] !== '#') { sel = r * 5 + c; paint(); return; } }
}
function finishCheck() {
  if (entry.some((x) => x === '')) return;
  if (entry.every((x, i) => x === P.grid[i])) return win();
  tip('Every square is filled, but something isn\'t right. ✔ Check shows which.', true);
}
function win() {
  done = true;
  const ms = timer.stop();
  gridEl.classList.add('won');
  const n = revealed.size;
  if (n) {   // squares filled by 💡 Reveal: solved, but not a win
    showHelped(resultEl, {
      id: 'mini-crossword', ms, label, stat: `💡 ${n} revealed`,
      note: `${n === 1 ? 'A revealed square means' : `${n} revealed squares mean`} this grid doesn't count as a win: no tokens, streak or best time. Try the next one on your own!`,
    });
    return;
  }
  // helps are ✔ Checks now (a reveal ends above)
  showWin(resultEl, {
    id: 'mini-crossword', title: 'Mini Crossword', mode, ms, moves: typed, label: `${label}${helps ? ` · ${helps} check${helps === 1 ? '' : 's'}` : ''}`,
    board: mode === 'daily' && !helps, session, bestKey: helps ? `${mode}-helped` : mode, dayNumber: dayIndex() + 1,
    noBoard: helps ? 'Solved with a ✔ Check — that keeps it off the board. Try tomorrow\'s clean!' : 'Practice minis are kept on this device; the board is for the mini of the day.',
    shareLine: mode === 'daily' ? '' : 'A practice mini',
  });
  classicFacts('mini-crossword', { mode, ms, helps });
}

// ── help ──
$('[data-act="check"]').onclick = () => {
  if (done) return;
  helps++;
  marked = new Set(entry.map((x, i) => (x && x !== '#' ? i : -1)).filter((i) => i >= 0));
  const wrong = [...marked].filter((i) => entry[i] !== P.grid[i]).length;
  tip(wrong ? `${wrong} square${wrong === 1 ? ' is' : 's are'} wrong — marked in red.` : 'Everything you\'ve filled in is right.');
  Sound.play(wrong ? 'bounce' : 'coin', 0);
  paint();
};
$('[data-act="reveal"]').onclick = () => {
  if (done || P.grid[sel] === '#') return;
  helps++;
  entry[sel] = P.grid[sel]; revealed.add(sel); marked.delete(sel);
  if (revealed.size === 1) tip('A grid with a revealed square doesn\'t count as a win: no tokens, streak or best time.', true);
  Sound.play('coin'); advance(); paint(); finishCheck();
};

// ── input ──
gridEl.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.cw-cell');
  if (!c || done || !entry) return;
  const i = Number(c.dataset.i);
  if (P.grid[i] === '#') return;
  if (i === sel) dir = dir === 'a' ? 'd' : 'a';
  else { sel = i; if (!wordAt(i, dir)) dir = dir === 'a' ? 'd' : 'a'; }
  paint();
  // on a phone, bring the grid and the keyboard under it into view together, once
  if (!kbEl.hidden && !scrolled) { scrolled = true; document.querySelector('.cw-main').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'end' }); }
});
let scrolled = false;
document.querySelector('.cw-lists').addEventListener('click', (e) => {
  const li = e.target.closest('li[data-w]');
  if (!li || done || !entry) return;
  const w = P.words.find((y) => `${y.dir}${y.num}` === li.dataset.w);
  dir = w.dir; sel = w.cells.find((c) => !entry[c]) ?? w.cells[0]; paint();
});
barEl.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b && !done) { jumpWord(Number(b.dataset.step)); paint(); } });
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey || !P || !entry) return;
  const k = e.key;
  if (/^[a-z]$/i.test(k)) { e.preventDefault(); type(k.toUpperCase()); }
  else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); back(); }
  else if (k === 'ArrowRight') { e.preventDefault(); move(0, 1); }
  else if (k === 'ArrowLeft') { e.preventDefault(); move(0, -1); }
  else if (k === 'ArrowDown') { e.preventDefault(); move(1, 0); }
  else if (k === 'ArrowUp') { e.preventDefault(); move(-1, 0); }
  else if (k === 'Tab' || k === 'Enter') { e.preventDefault(); jumpWord(e.shiftKey ? -1 : 1, true); paint(); }
  else if (k === ' ') { e.preventDefault(); dir = dir === 'a' ? 'd' : 'a'; paint(); }
});
// the on-screen keyboard (touch screens)
kbEl.innerHTML = ['QWERTYUIOP', 'ASDFGHJKL', '⇄ZXCVBNM⌫'].map((row) => `<div>${[...row].map((ch) => `<button data-k="${ch}"${ch === '⌫' ? ' aria-label="Rub out"' : ch === '⇄' ? ' aria-label="Switch across and down"' : ''}>${ch}</button>`).join('')}</div>`).join('');
kbEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  const k = b.dataset.k;
  if (k === '⌫') back(); else if (k === '⇄') { dir = dir === 'a' ? 'd' : 'a'; paint(); } else type(k);
});
kbEl.hidden = !matchMedia('(pointer: coarse)').matches;
$('[data-act="new"]').onclick = () => { newGame({}); history.replaceState?.(null, '', location.pathname); };
$('[data-act="daily"]').onclick = () => newGame({ daily: true });
$('[data-look-slot]').appendChild(lookSwitch());

newGame({ daily: params.get('daily') === '1' || !params.has('practice') });
window.mini = { get puzzle() { return P; }, get entry() { return entry; }, type, select: (i, d) => { sel = i; dir = d || dir; paint(); }, get done() { return done; }, newGame };   // for tests
