// ─────────────────────────────────────────────────────────────
//  FOUR IN A ROW (/classics/four-in-a-row/) — drop discs, line up four. Against the computer (Easy,
//  Medium, Hard), two players on one screen, or a friend online. The page frame (picker, computer, undo,
//  online, music, badges) is assets/js/duel.js; the rules are rules.js and the computer engine.js.
//  Tap (or click) a column to drop a disc; on a keyboard, 1–7.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

const { COLS, ROWS } = R;
let boardEl, api, cells = [], hover = -1;
const view = {
  mount(el, a) {
    boardEl = el; api = a;
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = document.createElement('div');
      c.className = 'fr-cell'; c.dataset.i = i; c.style.gridArea = `${Math.floor(i / COLS) + 1} / ${(i % COLS) + 1}`;
      c.setAttribute('role', 'gridcell');
      c.appendChild(document.createElement('i'));
      el.appendChild(c); cells.push(c);
    }
    const colAt = (e) => { const r = el.getBoundingClientRect(); const c = Math.floor((e.clientX - r.left) / (r.width / COLS)); return c >= 0 && c < COLS ? c : -1; };
    el.addEventListener('pointerdown', (e) => { const c = colAt(e); if (c < 0) return; drop(c); });
    el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const c = colAt(e); if (c !== hover) { hover = c; api.repaint(); } });
    el.addEventListener('pointerleave', () => { hover = -1; api.repaint(); });
    addEventListener('keydown', (e) => { if (/^[1-7]$/.test(e.key) && !e.target.closest('input, textarea')) drop(Number(e.key) - 1); });
  },
  paint(ctx) {
    const { st, last, hint, over, mine } = ctx;
    const win = new Set(st.line || []);
    boardEl.classList.toggle('mine', mine);
    boardEl.dataset.turn = st.turn;
    const lastCell = last?.info?.cell ?? -1;
    for (let i = 0; i < cells.length; i++) {
      const v = st.cells[i], c = cells[i], col = i % COLS, d = c.firstChild;
      d.className = v ? `fr-disc s${v - 1}` : '';
      if (v && i === lastCell && !ctx.instant) { d.classList.add('drop'); d.style.setProperty('--fall', Math.floor(i / COLS) + 1); }
      c.classList.toggle('win', win.has(i));
      c.classList.toggle('last', i === lastCell && !over);
      c.classList.toggle('hover', mine && col === hover && !v);
      c.classList.toggle('hint', !!hint && hint.col === col && R.landing(st, col) === Math.floor(i / COLS));
    }
  },
};
function drop(c) {
  if (!api.canAct) return;
  const m = api.legal.find((x) => x.col === c);
  if (!m) { api.nope(); api.say('That column is full.'); return; }
  api.tap(m);
}

const left = (st, side) => 21 - st.cells.filter((v) => v === side + 1).length;
duel({
  id: 'four-in-a-row', title: 'four in a row', rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['Red', 'Gold'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 1200, hint: 800 },
  score: (st) => [`${left(st, 0)} left`, `${left(st, 1)} left`],
  why: (st) => `Four in a row ${R.lineKind(st.line)}`,
  drawWhy: () => 'The board is full',
  detail: (st, res, N) => (res === 'draw' ? 'The board is full: nobody made four.' : `${N[res === 'win0' ? 0 : 1]} made four ${R.lineKind(st.line)} · ${Math.ceil(st.plies / 2)} discs each`),
  onStep: (info) => (info.line ? 'powerup' : 'click'),
  badges: ({ st, outcome, level, me }) => {
    const out = [];
    if (outcome === 'w' && level !== 'easy' && 21 - left(st, me) <= 10) out.push('quick');
    if (outcome === 'w' && level !== 'easy' && R.lineKind(st.line) === 'on a slant') out.push('slant');
    return out;
  },
  rewardMoves: 7,
  music: {   // "Drop Shot": a bouncy C-major tune, light on its feet
    bpm: 108, lead: 'triangle', bell: true,
    chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]],
    melody: [72, 0, 76, 79, 0, 76, 74, 0, 72, 0, 69, 72, 0, 76, 0, 0, 77, 0, 76, 74, 72, 0, 69, 0, 71, 0, 74, 0, 79, 0, 0, 0,
      72, 0, 76, 79, 0, 81, 79, 0, 76, 0, 72, 69, 0, 72, 0, 0, 77, 0, 81, 0, 79, 77, 76, 0, 74, 0, 71, 0, 72, 0, 0, 0],
  },
});
