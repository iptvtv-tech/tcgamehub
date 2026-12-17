// ─────────────────────────────────────────────────────────────
//  DOTS AND BOXES (/classics/dots-and-boxes/) — take turns drawing lines; close a box to claim it and
//  draw again. Against the computer (Easy, Medium, Hard), two players on one screen, or a friend online
//  (always 4×4 boxes online). The page frame is assets/js/duel.js; the rules are rules.js and the
//  computer engine.js. Tap (or click) between two dots to draw a line there.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

const NS = 'http://www.w3.org/2000/svg', GAP = 100, PAD = 34;
let boardEl, api, svg, n = 0, lineEls = [], boxEls = [], hover = -1;
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };
/** The two ends of line l, in board units. */
function ends(l) {
  const across = n * (n + 1);
  if (l < across) { const r = Math.floor(l / n), c = l % n; return [PAD + c * GAP, PAD + r * GAP, PAD + (c + 1) * GAP, PAD + r * GAP]; }
  const k = l - across, r = Math.floor(k / (n + 1)), c = k % (n + 1);
  return [PAD + c * GAP, PAD + r * GAP, PAD + c * GAP, PAD + (r + 1) * GAP];
}
function build(size) {
  n = size; svg.innerHTML = ''; lineEls = []; boxEls = [];
  const W = PAD * 2 + n * GAP;
  svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
  for (let b = 0; b < n * n; b++) {
    const r = Math.floor(b / n), c = b % n;
    const g = el('g', { class: 'db-box' }, svg);
    el('rect', { x: PAD + c * GAP + 6, y: PAD + r * GAP + 6, width: GAP - 12, height: GAP - 12, rx: 10 }, g);
    el('text', { x: PAD + c * GAP + GAP / 2, y: PAD + r * GAP + GAP / 2 + 13, 'text-anchor': 'middle' }, g);
    boxEls.push(g);
  }
  for (let l = 0; l < 2 * n * (n + 1); l++) {
    const [x1, y1, x2, y2] = ends(l);
    lineEls.push(el('line', { x1, y1, x2, y2, class: 'db-line' }, svg));
  }
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) el('circle', { cx: PAD + c * GAP, cy: PAD + r * GAP, r: 9, class: 'db-dot' }, svg);
}
/** The undrawn line nearest a point (in board units), if close enough. */
function lineAt(x, y, st) {
  let best = -1, bd = Infinity;
  for (let l = 0; l < st.lines.length; l++) {
    if (st.lines[l]) continue;
    const [x1, y1, x2, y2] = ends(l), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const d = Math.hypot(x - mx, y - my);
    if (d < bd) { bd = d; best = l; }
  }
  return bd < GAP * 0.62 ? best : -1;
}
const view = {
  mount(e, a) {
    boardEl = e; api = a;
    svg = el('svg', { class: 'db-svg', role: 'img' }, e);
    const at = (ev) => { const r = svg.getBoundingClientRect(), W = PAD * 2 + n * GAP; return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * W / r.height]; };
    e.addEventListener('pointerdown', (ev) => {
      if (!api.canAct) return;
      const l = lineAt(...at(ev), api.state);
      if (l < 0) { api.nope(); return; }
      api.tap({ line: l });
    });
    e.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'mouse') return; const l = api.canAct ? lineAt(...at(ev), api.state) : -1; if (l !== hover) { hover = l; api.repaint(); } });
    e.addEventListener('pointerleave', () => { hover = -1; api.repaint(); });
  },
  paint(ctx) {
    const { st, last, hint, mine, names } = ctx;
    if (st.n !== n) build(st.n);
    const turnLines = new Set();
    // the lines of the turn just played glow a little
    if (last && !ctx.instant) turnLines.add(last.info?.line);
    for (let l = 0; l < lineEls.length; l++) {
      const v = st.lines[l], e = lineEls[l];
      e.setAttribute('class', `db-line${v ? ` on s${v - 1}` : ''}${l === last?.info?.line ? ' last' : ''}${!v && mine && l === hover ? ' hover' : ''}${hint && hint.line === l ? ' hint' : ''}`);
    }
    for (let b = 0; b < boxEls.length; b++) {
      const v = st.boxes[b];
      boxEls[b].setAttribute('class', `db-box${v ? ` s${v - 1}` : ''}${last?.info?.closed?.includes(b) && !ctx.instant ? ' new' : ''}`);
      boxEls[b].lastChild.textContent = v ? names[v - 1].slice(0, 1) : '';
    }
  },
};

duel({
  id: 'dots-and-boxes', title: 'dots and boxes', rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['Blue', 'Red'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 0, hint: 0 },
  options: [{ key: 'size', values: [['3', '3×3 boxes'], ['4', '4×4 boxes'], ['5', '5×5 boxes']], def: '4', online: '4' }],
  score: (st) => [`${st.score[0]} boxes`, `${st.score[1]} boxes`],
  statusExtra: (st, { mid }) => (mid ? 'you closed a box: draw again' : ''),
  why: (st) => `${st.score[0]}–${st.score[1]} in boxes`,
  drawWhy: (st) => `${st.score[0]} boxes each`,
  detail: (st, res, N) => `${N[0]} ${st.score[0]} · ${N[1]} ${st.score[1]} boxes`,
  thinkWord: 'drawing',
  onStep: (info) => (info.closed.length ? 'coin' : 'click'),
  badges: ({ st, outcome, level, me, turns }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    if (st.n === 5 && level === 'hard') out.push('big-board');
    // the longest turn of mine: boxes in one go
    if (turns.some((t, i) => t.split(' ').length - 1 >= 5 && (i % 2 === 0 ? 0 : 1) === me)) out.push('chain');
    if (st.score[1 - me] === 0) out.push('shutout');
    return out;
  },
  rewardMoves: 6,
  noDraws: false,
  music: {   // "Pencil Lines": a light, plucky tune that ticks along like a pencil on paper
    bpm: 112, lead: 'triangle', bell: false,
    chords: [[50, 54, 57], [55, 59, 62], [47, 50, 54], [52, 55, 59], [50, 54, 57], [55, 59, 62], [52, 55, 59], [45, 49, 52]],
    arp: [0, 2, 1, 2, 0, 2, 1, 2],
    melody: [74, 0, 78, 0, 81, 0, 78, 76, 74, 0, 0, 71, 74, 0, 0, 0, 71, 0, 74, 0, 79, 0, 78, 0, 76, 0, 0, 0, 0, 0, 0, 0,
      74, 0, 78, 0, 81, 0, 83, 81, 79, 0, 78, 0, 76, 0, 0, 0, 79, 0, 78, 76, 74, 0, 73, 0, 74, 0, 0, 0, 0, 0, 0, 0],
  },
});
