// ─────────────────────────────────────────────────────────────
//  FLIP DISCS (/classics/flip-discs/) — trap the other side's discs between yours and flip them over.
//  Against the computer (Easy, Medium, Hard), two players on one screen, or a friend online. The page
//  frame is assets/js/duel.js; the rules are rules.js and the computer engine.js.
//  Tap a square with a dot to place a disc there.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

let boardEl, api, sqs = [];
const view = {
  mount(el, a) {
    boardEl = el; api = a;
    for (let i = 0; i < 64; i++) {
      const c = document.createElement('div');
      c.className = 'fd-sq'; c.dataset.i = i; c.setAttribute('role', 'gridcell');
      c.innerHTML = '<i class="fd-disc"><b></b></i>';
      el.appendChild(c); sqs.push(c);
    }
    el.addEventListener('pointerdown', (e) => {
      const r = el.getBoundingClientRect(), size = r.width / 8;
      const c = Math.floor((e.clientX - r.left) / size), row = Math.floor((e.clientY - r.top) / size);
      if (c < 0 || c > 7 || row < 0 || row > 7 || !api.canAct) return;
      const sq = row * 8 + c, m = api.legal.find((x) => x.sq === sq);
      if (m) api.tap(m); else { api.nope(); api.say(api.state.cells[sq] ? 'That square is taken.' : 'A disc there would flip nothing: try a square with a dot.'); }
    });
  },
  paint(ctx) {
    const { st, last, hint, mine, instant } = ctx;
    const dots = new Set(mine ? ctx.legal.filter((m) => !m.pass).map((m) => m.sq) : []);
    const flipped = new Set(instant ? [] : last?.info?.flipped || []);
    for (let i = 0; i < 64; i++) {
      const c = sqs[i], v = st.cells[i], d = c.firstChild;
      const cls = v ? `fd-disc s${v - 1}` : 'fd-disc';
      if (d.className.replace(/ (flip|new)/g, '') !== cls || flipped.has(i)) {
        d.className = cls;
        if (v && flipped.has(i)) { void d.offsetWidth; d.classList.add('flip'); }
        else if (v && last?.info?.sq === i && !instant) d.classList.add('new');
      }
      c.classList.toggle('dot', dots.has(i));
      c.classList.toggle('last', last?.info?.sq === i);
      c.classList.toggle('hint', !!hint && hint.sq === i);
    }
  },
};

duel({
  id: 'flip-discs', title: 'flip discs', rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['Black', 'White'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 1200, hint: 800 },
  score: (st) => [String(R.count(st, 0)), String(R.count(st, 1))],
  statusExtra: (st, { mine }) => (mine ? 'tap a square with a dot' : ''),
  passWords: () => 'No square flips anything for you: your turn passes.',
  why: (st, res, N) => `${R.count(st, 0)}–${R.count(st, 1)} on discs`,
  drawWhy: () => '32 discs each',
  detail: (st, res, N) => `${N[0]} ${R.count(st, 0)} · ${N[1]} ${R.count(st, 1)}${R.count(st, 0) + R.count(st, 1) < 64 ? ' · neither side could move' : ''}`,
  onStep: (info) => (info.pass ? 'pass' : info.flipped.length >= 5 ? 'coin' : 'click'),
  badges: ({ st, outcome, level, me }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [], mine = me + 1;
    if ([0, 7, 56, 63].every((i) => st.cells[i] === mine)) out.push('corners');
    if (R.count(st, me) - R.count(st, 1 - me) >= 30) out.push('landslide');
    return out;
  },
  rewardMoves: 10,
  music: {   // "Turnabout": a slinky minor swing that keeps changing its mind
    bpm: 88, lead: 'sine', bell: true, swing: 0.28,
    chords: [[45, 48, 52], [50, 53, 57], [52, 56, 59], [45, 48, 52], [41, 45, 48], [43, 47, 50], [40, 44, 47], [45, 48, 52]],
    arp: [0, -1, 2, -1, 1, -1, 2, 0],
    melody: [76, 0, 74, 72, 0, 71, 72, 0, 74, 0, 77, 0, 76, 74, 0, 0, 71, 0, 72, 74, 0, 76, 0, 68, 69, 0, 0, 0, 0, 0, 0, 0,
      72, 0, 74, 76, 0, 77, 76, 0, 74, 0, 71, 0, 72, 0, 0, 0, 68, 0, 71, 0, 74, 0, 72, 71, 69, 0, 0, 0, 0, 0, 0, 0],
  },
});
