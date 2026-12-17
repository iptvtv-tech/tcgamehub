// ─────────────────────────────────────────────────────────────
//  FIVE IN A ROW (/classics/five-in-a-row/) — place stones on a 15 × 15 board and make five in a line.
//  Against the computer (Easy, Medium, Hard), two players on one screen, or a friend online. The page
//  frame (picker, computer, undo, online, music, badges) is assets/js/duel.js; the rules are rules.js and
//  the computer engine.js.
//  With a mouse, click a point. On a touch screen the points are small, so the first tap aims (a see-through
//  stone shows where it would go) and a second tap on the same point places it.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

const { N } = R;
let boardEl, api, pts = [], hover = -1, aim = -1;
const view = {
  mount(el, a) {
    boardEl = el; api = a;
    for (let i = 0; i < R.CELLS; i++) {
      const c = document.createElement('div');
      const r = Math.floor(i / N), col = i % N;
      c.className = 'fv-pt' + (r === 0 ? ' t' : '') + (r === N - 1 ? ' b' : '') + (col === 0 ? ' l' : '') + (col === N - 1 ? ' r' : '');
      if ([3, 7, 11].includes(r) && [3, 7, 11].includes(col)) c.classList.add('star');
      c.setAttribute('role', 'gridcell');
      c.appendChild(document.createElement('i'));
      el.appendChild(c); pts.push(c);
    }
    const at = (e) => {
      const b = el.getBoundingClientRect(), pad = b.width * 0.02, size = (b.width - pad * 2) / N;
      const c = Math.floor((e.clientX - b.left - pad) / size), r = Math.floor((e.clientY - b.top - pad) / size);
      return c >= 0 && c < N && r >= 0 && r < N ? r * N + c : -1;
    };
    el.addEventListener('pointerdown', (e) => {
      const i = at(e);
      if (i < 0 || !api.canAct) return;
      if (api.state.cells[i]) { api.nope(); api.say('That point is taken.'); return; }
      if (e.pointerType !== 'mouse' && aim !== i) { aim = i; api.repaint(); api.say('Tap the point again to place your stone there.'); return; }
      aim = -1;
      api.tap({ at: i });
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const i = at(e); if (i !== hover) { hover = i; api.repaint(); } });
    el.addEventListener('pointerleave', () => { hover = -1; api.repaint(); });
  },
  paint(ctx) {
    const { st, hint, over, mine, instant } = ctx;
    const win = new Set(st.line || []);
    if (!mine) aim = -1;
    boardEl.classList.toggle('mine', mine);
    const ghost = mine ? (aim >= 0 ? aim : hover) : -1;
    for (let i = 0; i < pts.length; i++) {
      const v = st.cells[i], c = pts[i], d = c.firstChild;
      const cls = v ? `fv-stone s${v - 1}` : i === ghost && !st.cells[i] ? `fv-stone s${st.turn} ghost` : '';
      if (d.className.replace(' new', '') !== cls) { d.className = cls; if (v && i === st.last && !instant) d.classList.add('new'); }
      c.classList.toggle('win', win.has(i));
      c.classList.toggle('last', i === st.last && !over);
      c.classList.toggle('hint', !!hint && hint.at === i);
    }
  },
};

const stones = (st, side) => st.cells.filter((v) => v === side + 1).length;
duel({
  id: 'five-in-a-row', title: 'five in a row', rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['Black', 'White'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 1200, hint: 800 },
  score: (st) => [`${stones(st, 0)} stones`, `${stones(st, 1)} stones`],
  why: (st) => `Five in a row ${R.lineKind(st.line)}`,
  drawWhy: () => 'The board is full',
  detail: (st, res, N2) => (res === 'draw' ? 'The board is full: nobody made five.' : `${N2[res === 'win0' ? 0 : 1]} made ${st.line.length > 5 ? st.line.length : 'five'} ${R.lineKind(st.line)} · ${stones(st, res === 'win0' ? 0 : 1)} stones`),
  onStep: (info) => (info.line ? 'powerup' : 'click'),
  badges: ({ st, outcome, level, me }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    if (stones(st, me) <= 12) out.push('quick');
    if (R.lineKind(st.line) === 'on a slant') out.push('slant');
    if (me === 1 && level === 'hard') out.push('second');
    return out;
  },
  rewardMoves: 8,
  music: {   // "Stone Garden": a calm, open tune on the five-note scale, for thinking to
    bpm: 84, lead: 'sine', bell: true,
    chords: [[45, 52, 57], [43, 50, 55], [41, 48, 53], [43, 50, 55]],
    arp: [0, 2, 1, 2, 0, 2, 1, 2],
    melody: [76, 0, 0, 79, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0, 74, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 72, 0, 0, 0,
      81, 0, 0, 84, 81, 0, 79, 0, 76, 0, 79, 0, 81, 0, 0, 0, 79, 0, 76, 0, 74, 0, 72, 74, 76, 0, 72, 0, 69, 0, 0, 0],
  },
});
