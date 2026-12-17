// ─────────────────────────────────────────────────────────────
//  NINE MEN'S MORRIS (/classics/nine-mens-morris/) — place nine pieces each, then slide them along the
//  lines; three in a line is a mill and takes one of the other side's pieces. Against the computer (Easy,
//  Medium, Hard), two players on one screen, or a friend online. The page frame is assets/js/duel.js; the
//  rules are rules.js and the computer engine.js.
//  Tap an empty point to place a piece; later tap your piece, then the point to move it to. After a mill,
//  tap the piece to take (the ones you may take are ringed).
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

const NS = 'http://www.w3.org/2000/svg', U = 60, PAD = 36, SIZE = PAD * 2 + U * 6;
const P = R.XY.map(([c, r]) => [PAD + c * U, PAD + r * U]);
let boardEl, api, svg, ptEls = [], pieceEls = [], sel = -1, pending = null;
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };

function build() {
  svg = el('svg', { viewBox: `0 0 ${SIZE} ${SIZE}`, class: 'nm-svg' }, boardEl);
  const defs = el('defs', {}, svg);
  for (const sd of [0, 1]) {   // each side's piece: a lit stone (the colours come from the look's CSS)
    const g = el('radialGradient', { id: `nm${sd}`, cx: '.35', cy: '.3', r: '.75' }, defs);
    for (const [o, k] of [['0', 'a'], ['.55', 'b'], ['1', 'c']]) el('stop', { offset: o, class: `nm${sd}${k}` }, g);
  }
  for (const k of [0, 1, 2]) { const a = PAD + k * U, w = U * (6 - 2 * k); el('rect', { x: a, y: a, width: w, height: w, class: 'nm-line' }, svg); }
  const m = PAD + 3 * U;
  for (const [x1, y1, x2, y2] of [[m, PAD, m, PAD + 2 * U], [m, PAD + 4 * U, m, PAD + 6 * U], [PAD, m, PAD + 2 * U, m], [PAD + 4 * U, m, PAD + 6 * U, m]]) el('line', { x1, y1, x2, y2, class: 'nm-line' }, svg);
  for (let i = 0; i < 24; i++) {
    const [x, y] = P[i];
    ptEls.push(el('circle', { cx: x, cy: y, r: 8, class: 'nm-pt' }, svg));
  }
  for (let i = 0; i < 24; i++) {
    const [x, y] = P[i];
    pieceEls.push(el('circle', { cx: x, cy: y, r: 21, class: 'nm-piece' }, svg));
  }
}
function pointAt(e) {
  const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * SIZE / b.width, y = (e.clientY - b.top) * SIZE / b.height;
  let best = -1, bd = (U * 0.5) ** 2;
  for (let i = 0; i < 24; i++) { const d = (P[i][0] - x) ** 2 + (P[i][1] - y) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
function tapPoint(i) {
  if (!api.canAct || i < 0) return;
  const st = api.state, legal = api.legal, me = st.turn + 1;
  if (pending) {
    const m = legal.find((x) => x.to === pending.to && x.from === pending.from && x.take === i);
    if (m) { pending = null; sel = -1; api.tap(m); return; }
    if (st.cells[i] === 3 - me) { api.nope(); api.say('That piece is in a mill: take one of the ringed pieces.'); return; }
    pending = null; sel = -1; api.repaint(); api.say('Changed your mind: choose again.');
    return;
  }
  const go = (from, to) => {
    const ms = legal.filter((x) => x.to === to && x.from === (from >= 0 ? from : undefined));
    if (!ms.length) return false;
    if (ms[0].take === undefined) { sel = -1; api.tap(ms[0]); return true; }
    pending = { from: from >= 0 ? from : undefined, to }; api.repaint();
    api.say('A mill! Tap one of the ringed pieces to take it.');
    return true;
  };
  if (R.placing(st)) {
    if (st.cells[i]) { api.nope(); api.say('That point is taken: place on an empty one.'); return; }
    go(-1, i); return;
  }
  if (st.cells[i] === me) {
    if (!legal.some((x) => x.from === i)) { api.nope(); api.say('That piece has nowhere to go.'); return; }
    sel = sel === i ? -1 : i; api.repaint();
    if (sel >= 0 && R.flying(st)) api.say('Down to three: your pieces can fly to any empty point.');
    return;
  }
  if (sel >= 0 && !st.cells[i]) { if (!go(sel, i)) { api.nope(); api.say(R.flying(st) ? 'Choose an empty point.' : 'Pieces move along a line to the next point.'); } return; }
  api.nope(); api.say(sel >= 0 ? 'Choose an empty point next to your piece.' : 'Tap one of your own pieces to move it.');
}
const view = {
  mount(el, a) {
    boardEl = el; api = a; build();
    el.addEventListener('pointerdown', (e) => tapPoint(pointAt(e)));
  },
  paint(ctx) {
    const { st, last, hint, mine, instant } = ctx;
    if (!mine) { sel = -1; pending = null; }
    const cells = st.cells.slice();
    if (pending) { if (pending.from !== undefined) cells[pending.from] = 0; cells[pending.to] = st.turn + 1; }
    const takeable = new Set(pending ? ctx.legal.filter((x) => x.to === pending.to && x.from === pending.from).map((x) => x.take) : []);
    const dests = new Set(sel >= 0 && !pending ? ctx.legal.filter((x) => x.from === sel).map((x) => x.to) : []);
    const info = last?.info;
    const millCells = new Set();
    for (const m of R.MILLS) if (cells[m[0]] && m.every((j) => cells[j] === cells[m[0]])) for (const j of m) millCells.add(j);
    for (let i = 0; i < 24; i++) {
      const v = cells[i], p = pieceEls[i];
      let cls = 'nm-piece' + (v ? ` on s${v - 1}` : '');
      if (v && millCells.has(i)) cls += ' mill';
      if (i === sel) cls += ' sel';
      if (takeable.has(i)) cls += ' take';
      if (info && i === info.to && !pending) cls += ' last' + (instant ? '' : ' new');
      p.setAttribute('class', cls);
      let pc = 'nm-pt';
      if (dests.has(i)) pc += ' dest';
      if (info && i === info.from && !pending) pc += ' from';
      if (info && i === info.take && !pending) pc += ' taken';
      if (hint && (hint.to === i || hint.from === i || hint.take === i)) pc += ' hint';
      ptEls[i].setAttribute('class', pc);
      if (hint && hint.to === i && !v) p.setAttribute('class', `nm-piece on s${st.turn} ghost`);
    }
  },
};

const left = (st, side) => st.men[side] + st.hand[side];
duel({
  id: 'nine-mens-morris', title: "nine men's morris", rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['White', 'Black'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 1200, hint: 800 },
  score: (st) => [0, 1].map((sd) => (st.hand[sd] ? `${st.hand[sd]} to place` : `${st.men[sd]} pieces`)),
  statusExtra: (st, { mine }) => (!mine ? '' : R.placing(st) ? 'tap an empty point to place a piece' : R.flying(st) ? 'down to three: fly anywhere' : 'tap a piece, then where it goes'),
  why: (st) => (st.why === 'blocked' ? 'No move left for the other side' : 'Down to two pieces'),
  drawWhy: () => 'Fifty moves each with nothing taken',
  detail: (st, res, N) => (res === 'draw' ? `Fifty moves each with nothing taken · ${left(st, 0)}–${left(st, 1)} pieces` : `${N[res === 'win0' ? 1 : 0]} ${st.why === 'blocked' ? 'had no move left' : 'was down to two pieces'} · ${N[0]} ${left(st, 0)}, ${N[1]} ${left(st, 1)}`),
  onStep: (info) => (info.mill ? 'coin' : 'click'),
  badges: ({ st, outcome, level, me }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    if (st.men[me] === 9) out.push('flawless');
    if (st.men[me] === 3) out.push('three');
    if (st.why === 'blocked') out.push('blocked');
    return out;
  },
  rewardMoves: 12,
  music: {   // "Mill Wheel": a turning, folk-dance tune in G, round and round like the pieces
    bpm: 104, lead: 'triangle', bell: false, swing: 0.12,
    chords: [[43, 47, 50], [43, 47, 50], [48, 52, 55], [50, 54, 57], [43, 47, 50], [40, 43, 47], [48, 52, 55], [50, 54, 57]],
    arp: [0, 1, 2, 1, 0, 1, 2, 1],
    melody: [67, 0, 71, 74, 72, 71, 69, 0, 67, 0, 71, 0, 74, 0, 0, 0, 72, 0, 76, 0, 74, 72, 71, 0, 69, 0, 72, 0, 74, 0, 0, 0,
      79, 0, 78, 76, 74, 0, 71, 0, 72, 0, 71, 69, 67, 0, 0, 0, 72, 0, 71, 69, 71, 0, 74, 0, 67, 0, 69, 71, 67, 0, 0, 0],
  },
});
