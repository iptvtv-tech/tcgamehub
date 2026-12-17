// ─────────────────────────────────────────────────────────────
//  BACKGAMMON (/classics/backgammon/) — race your fifteen checkers round the board and bear them off
//  first. Against the computer (Easy, Medium, Hard), two players on one screen, or a friend online (the
//  server rolls the dice). The page frame is assets/js/duel.js; the rules are rules.js and the computer
//  engine.js.
//  Tap a checker (or the bar), then a highlighted point to move it there, or the tray on the right to
//  bear it off. A checker that can only go one way goes on a double tap.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

const NS = 'http://www.w3.org/2000/svg';
const M = 12, PW = 46, BAR = 40, TRAY = 52, PH = 206, W = M * 2 + PW * 12 + BAR + TRAY, H = 2 * PH + 104, CR = 19;
let boardEl, api, svg, layer, sel = null, ctxNow = null, lastTap = { t: 0, at: null };
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.appendChild(e); return e; };

/** The slot (0–23) a point index is drawn in, for whoever's view: slot 0 bottom right … 11 bottom left,
 *  12 top left … 23 top right (so the viewer's home is always bottom right). */
const slotOf = (i, flip) => (flip ? 23 - i : i);
function slotXY(slot) {
  const k = slot < 12 ? 11 - slot : slot - 12;              // 0–11 from the left
  const x = M + k * PW + (k >= 6 ? BAR : 0) + PW / 2;
  return { x, top: slot >= 12 };
}
const barX = M + 6 * PW + BAR / 2, trayX = M + 12 * PW + BAR + TRAY / 2;

function build() {
  svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'bg-svg' }, boardEl);
  const defs = el('defs', {}, svg);
  for (const sd of [0, 1]) {
    const g = el('radialGradient', { id: `bg${sd}`, cx: '.38', cy: '.32', r: '.8' }, defs);
    for (const [o, k] of [['0', 'a'], ['.6', 'b'], ['1', 'c']]) el('stop', { offset: o, class: `bg${sd}${k}` }, g);
  }
  el('rect', { x: 0, y: 0, width: W, height: H, rx: 16, class: 'bg-frame' }, svg);
  el('rect', { x: M, y: M, width: PW * 6, height: H - 2 * M, class: 'bg-felt' }, svg);
  el('rect', { x: M + PW * 6 + BAR, y: M, width: PW * 6, height: H - 2 * M, class: 'bg-felt' }, svg);
  el('rect', { x: M + PW * 6, y: M, width: BAR, height: H - 2 * M, class: 'bg-bar' }, svg);
  el('rect', { x: M + PW * 12 + BAR + 6, y: M, width: TRAY - 12, height: H - 2 * M, rx: 8, class: 'bg-tray' }, svg);
  for (let slot = 0; slot < 24; slot++) {
    const { x, top } = slotXY(slot), y0 = top ? M : H - M, y1 = top ? M + PH : H - M - PH;
    el('polygon', { points: `${x - PW / 2 + 2},${y0} ${x + PW / 2 - 2},${y0} ${x},${y1}`, class: `bg-pt ${slot % 2 ? 'b' : 'a'}`, 'data-slot': slot }, svg);
  }
  layer = el('g', { class: 'bg-layer' }, svg);
}
function hitTest(e) {
  const b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
  if (x > M + PW * 12 + BAR) return { off: true };
  if (x > M + PW * 6 && x < M + PW * 6 + BAR) return { bar: true };
  let k = Math.floor((x - M - (x > M + PW * 6 + BAR ? BAR : 0)) / PW);
  if (k < 0 || k > 11) return null;
  const slot = y < H / 2 ? 12 + k : 11 - k;
  return { slot };
}
function choose(where) {
  const ctx = ctxNow;
  if (!ctx || !api.canAct) return;
  const st = api.state, legal = api.legal, side = st.turn;
  const flip = ctx.flipped;
  if (legal.length === 1 && legal[0].pass) return;
  const idx = where?.slot !== undefined ? slotOf(where.slot, flip) : null;   // slotOf is its own inverse
  const from = (f) => legal.filter((m) => m.from === f);
  // a destination for the picked checker?
  if (sel !== null) {
    let ms = [];
    if (where?.off) ms = from(sel).filter((m) => m.to === 'off').sort((a, b) => a.die - b.die);
    else if (idx !== null) ms = from(sel).filter((m) => m.to === idx);
    if (ms.length) { const m = ms[0]; sel = null; api.tap(m); return; }
  }
  const f = where?.bar ? 'bar' : idx;
  if (f === null || f === undefined) { api.nope(); return; }
  if (sel === f && sel !== null) {
    // tapped the picked checker again: a double tap moves it if it can go only one way
    const ms = from(f), tos = new Set(ms.map((m) => m.to));
    if (Date.now() - lastTap.t < 450 && tos.size === 1) { sel = null; api.tap(ms.sort((a, b) => a.die - b.die)[0]); return; }
    sel = null; lastTap = { t: Date.now(), at: f }; api.repaint(); return;
  }
  if (from(f).length) { sel = f; lastTap = { t: Date.now(), at: f }; api.repaint(); return; }
  api.nope();
  if (st.bar[side]) api.say('A checker on the bar must come in first.');
  else if (f !== 'bar' && R.count(st, side, f)) api.say('That checker has no move with these dice.');
  else api.say('Tap one of your checkers.');
}
const view = {
  mount(e, a) {
    boardEl = e; api = a; build();
    svg.addEventListener('pointerdown', (ev) => choose(hitTest(ev)));
  },
  paint(ctx) {
    ctxNow = ctx;
    const { st, last, hint, flipped: flip, mine } = ctx;
    const side = st.turn;
    if (!mine) sel = null;
    if (mine && sel === null && st.bar[side] && api.legal.some((m) => m.from === 'bar')) sel = 'bar';
    if (sel !== null && !api.legal.some((m) => m.from === sel)) sel = null;
    layer.innerHTML = '';
    const targets = new Set(sel === null ? [] : api.legal.filter((m) => m.from === sel).map((m) => m.to));
    const lastStep = last?.info && !last.info.pass ? last.info : null;
    // highlights under the checkers
    for (let i = 0; i < 24; i++) {
      const { x, top } = slotXY(slotOf(i, flip));
      const y0 = top ? M : H - M, y1 = top ? M + PH : H - M - PH;
      const tri = `${x - PW / 2 + 2},${y0} ${x + PW / 2 - 2},${y0} ${x},${y1}`;
      if (targets.has(i)) el('polygon', { points: tri, class: 'bg-hl to' }, layer);
      if (hint && (hint.from === i || hint.to === i)) el('polygon', { points: tri, class: 'bg-hl hint' }, layer);
      if (lastStep && (lastStep.from === i || lastStep.to === i)) el('polygon', { points: tri, class: 'bg-hl last' }, layer);
    }
    if (targets.has('off') || hint?.to === 'off') el('rect', { x: M + PW * 12 + BAR + 6, y: H / 2, width: TRAY - 12, height: H / 2 - M, rx: 8, class: `bg-hl ${targets.has('off') ? 'to' : 'hint'}` }, layer);
    // checkers
    const stack = (x, top, n, sd, picked, from) => {
      const shown = Math.min(n, 5);
      for (let k = 0; k < shown; k++) {
        const y = top ? M + CR + k * (CR * 2 - 1) : H - M - CR - k * (CR * 2 - 1);
        el('circle', { cx: x, cy: y, r: CR - 1, class: `bg-ck s${sd}${picked && k === shown - 1 ? ' picked' : ''}`, fill: `url(#bg${sd})` }, layer);
        if (k === shown - 1 && n > 5) el('text', { x, y: y + 6, class: 'bg-n', 'text-anchor': 'middle' }, layer).textContent = n;
      }
      if (from) el('circle', { cx: x, cy: top ? M + CR : H - M - CR, r: CR + 3, class: 'bg-from' }, layer);
    };
    for (let i = 0; i < 24; i++) {
      const v = st.pts[i]; if (!v) continue;
      const { x, top } = slotXY(slotOf(i, flip));
      stack(x, top, Math.abs(v), v > 0 ? 0 : 1, sel === i, false);
    }
    // the bar: the viewer's own side's checkers below the middle, the other side's above
    const bottomSide = flip ? 1 : 0;
    for (const sd of [0, 1]) {
      const n = st.bar[sd]; if (!n) continue;
      const below = sd === bottomSide;
      for (let k = 0; k < Math.min(n, 4); k++) {
        const y = below ? H / 2 + 34 + k * 30 : H / 2 - 34 - k * 30;
        el('circle', { cx: barX, cy: y, r: CR - 1, class: `bg-ck s${sd}${sel === 'bar' && sd === side && k === Math.min(n, 4) - 1 ? ' picked' : ''}`, fill: `url(#bg${sd})` }, layer);
      }
      if (n > 4) el('text', { x: barX, y: below ? H / 2 + 34 + 3 * 30 + 6 : H / 2 - 34 - 3 * 30 + 6, class: 'bg-n', 'text-anchor': 'middle' }, layer).textContent = n;
    }
    // borne off: thin slabs in the tray
    for (const sd of [0, 1]) {
      const below = sd === bottomSide;
      for (let k = 0; k < st.off[sd]; k++) {
        const y = below ? H - M - 8 - k * 11 : M + 2 + k * 11;
        el('rect', { x: trayX - 15, y, width: 30, height: 9, rx: 3, class: `bg-slab s${sd}`, fill: `url(#bg${sd})` }, layer);
      }
    }
    // the dice, on the mover's half
    if (st.rolled && !ctx.over) {
      const [a, b] = st.rolled, all = a === b ? [a, a, a, a] : [a, b];
      const left = st.dice.slice();
      const cx = M + PW * 9 + BAR, cy = H / 2;
      all.forEach((d, k) => {
        const used = !left.includes(d) ? true : (left.splice(left.indexOf(d), 1), false);
        const x = cx + (k - (all.length - 1) / 2) * 46;
        die(x, cy, d, side, used);
      });
    }
    // point numbers, from the viewer's side
    const viewerSide = flip ? 1 : 0;
    for (let i = 0; i < 24; i++) {
      const { x, top } = slotXY(slotOf(i, flip));
      el('text', { x, y: top ? M + PH + 16 : H - M - PH - 7, class: 'bg-num', 'text-anchor': 'middle' }, layer).textContent = R.pointOf(viewerSide, i);
    }
  },
};
function die(x, y, n, sd, used) {
  const g = el('g', { class: `bg-die s${sd}${used ? ' used' : ''}` }, layer);
  el('rect', { x: x - 18, y: y - 18, width: 36, height: 36, rx: 7 }, g);
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  for (const [dx, dy] of P) el('circle', { cx: x + dx * 9, cy: y + dy * 9, r: 3.4 }, g);
}

duel({
  id: 'backgammon', title: 'backgammon', rules: R, view, flip: true,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['White', 'Red'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 0, hint: 0 },
  score: (st) => [0, 1].map((sd) => (st.off[sd] ? `${st.off[sd]} off · ${R.pips(st, sd)} pips` : `${R.pips(st, sd)} pips`)),
  statusExtra: (st, { mine }) => (!mine || !st.rolled ? '' : `rolled ${st.rolled[0]} and ${st.rolled[1]}${st.dice.length && st.dice.length < (st.rolled[0] === st.rolled[1] ? 4 : 2) ? ` (${st.dice.join(', ')} left)` : ''}`),
  passWords: (st) => `No move with ${st.rolled ? `${st.rolled[0]} and ${st.rolled[1]}` : 'that roll'}: the turn passes.`,
  why: (st) => ({ gammon: 'All fifteen borne off, a gammon', backgammon: 'All fifteen borne off, a backgammon' }[R.margin(st)] || 'All fifteen borne off'),
  detail: (st, res, NM) => { const w = res === 'win0' ? 0 : 1, m = R.margin(st); return `${NM[w]} bore off all fifteen${m === 'single' ? ` · ${NM[1 - w]} had ${st.off[1 - w]} off` : m === 'gammon' ? ` · a gammon: ${NM[1 - w]} bore off none` : ` · a backgammon: ${NM[1 - w]} bore off none and is still stuck in ${NM[w]}'s home`}`; },
  onStep: (info) => (info.pass ? 'pass' : info.hit ? 'coin' : info.to === 'off' ? 'powerup' : 'click'),
  noDraws: true,
  badges: ({ st, outcome, level, me }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    const m = R.margin(st);
    if (m === 'gammon' || m === 'backgammon') out.push('gammon');
    if (m === 'backgammon') out.push('backgammon');
    if (R.pips(st, 1 - me) <= 15) out.push('photo');
    return out;
  },
  rewardMoves: 12,
  music: {   // "Tavern Dice": a lilting tune in A minor with a strummed lute feel, for rolling the bones
    bpm: 100, lead: 'triangle', bell: true, swing: 0.16,
    chords: [[45, 52, 57], [43, 50, 55], [41, 48, 53], [40, 47, 52], [45, 52, 57], [43, 50, 55], [40, 47, 52], [45, 52, 57]],
    arp: [0, 1, 2, 1, 0, 2, 1, 2],
    melody: [69, 0, 72, 76, 74, 72, 71, 0, 67, 0, 71, 74, 72, 71, 69, 0, 65, 0, 69, 72, 71, 69, 68, 0, 64, 0, 68, 71, 69, 0, 0, 0,
      76, 0, 74, 72, 74, 0, 71, 0, 72, 0, 71, 69, 71, 0, 67, 0, 69, 0, 68, 69, 71, 0, 68, 64, 69, 0, 0, 0, 0, 0, 0, 0],
  },
});
