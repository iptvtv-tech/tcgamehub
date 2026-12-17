// ─────────────────────────────────────────────────────────────
//  MANCALA (/classics/mancala/) — sow seeds round the board, land in your store to go again, capture from
//  your empty pits. Against the computer (Easy, Medium, Hard), two players on one screen, or a friend
//  online (always 4 seeds a pit online). The page frame is assets/js/duel.js; the rules are rules.js and
//  the computer engine.js. Tap one of your pits (the glowing row) to sow it.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';

let boardEl, api, cells = [], flippedNow = false;
// where each pit sits: [row, column] on a 2 × 8 grid (stores span both rows)
const PLACE = (i, flip) => {
  let row, col;
  if (i === 6) return flip ? [1, 1, 3] : [1, 8, 3];
  if (i === 13) return flip ? [1, 8, 3] : [1, 1, 3];
  if (i < 6) { row = 2; col = i + 2; } else { row = 1; col = 12 - i + 2; }
  return flip ? [3 - row, 10 - col] : [row, col];
};
function seedDots(n) {
  const k = Math.min(n, 18);
  let h = '';
  for (let j = 0; j < k; j++) { const a = j * 2.39996, r = 0.16 + 0.11 * Math.sqrt(j); h += `<i style="left:${50 + Math.cos(a) * r * 100}%;top:${50 + Math.sin(a) * r * 100}%"></i>`; }
  return h;
}
const view = {
  mount(el, a) {
    boardEl = el; api = a;
    for (let i = 0; i < 14; i++) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = `mc-pit${i === 6 || i === 13 ? ' store' : ''}`;
      c.dataset.i = i;
      c.innerHTML = '<span class="mc-seeds"></span><b></b>';
      c.addEventListener('click', () => {
        if (i === 6 || i === 13 || !api.canAct) return;
        const m = api.legal.find((x) => x.pit === i);
        if (m) api.tap(m); else { api.nope(); api.say(R.own(api.state.turn, i) ? 'That pit is empty.' : 'Sow from your own row.'); }
      });
      el.appendChild(c); cells.push(c);
    }
  },
  paint(ctx) {
    const { st, last, hint, mine, flipped, instant } = ctx;
    flippedNow = flipped;
    const path = !instant && last?.info?.path ? last.info.path : [];
    for (let i = 0; i < 14; i++) {
      const c = cells[i], [row, col, span] = PLACE(i, flipped);
      c.style.gridArea = span ? `${row} / ${col} / span 2 / span 1` : `${row} / ${col}`;
      const n = st.pits[i];
      if (c.dataset.n !== String(n)) { c.firstChild.innerHTML = seedDots(n); c.dataset.n = n; }
      c.lastChild.textContent = n;
      const side = i < 7 ? 0 : 1;
      c.classList.toggle('s0', side === 0); c.classList.toggle('s1', side === 1);
      c.classList.toggle('mine', mine && R.own(st.turn, i) && n > 0);
      c.classList.toggle('hint', !!hint && hint.pit === i);
      c.classList.toggle('from', last?.info?.from === i && !instant);
      const k = path.lastIndexOf(i);
      c.classList.remove('sown'); if (k >= 0) { void c.offsetWidth; c.style.setProperty('--d', `${k * 60}ms`); c.classList.add('sown'); }
      c.setAttribute('aria-label', `${i === 6 || i === 13 ? 'Store' : 'Pit'}: ${n} seed${n === 1 ? '' : 's'}`);
    }
  },
};

duel({
  id: 'mancala', title: 'mancala', rules: R, view, flip: true,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['South', 'North'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 1200, hint: 800 },
  options: [{ key: 'seeds', values: [['3', '3 seeds a pit'], ['4', '4 seeds a pit'], ['6', '6 seeds a pit']], def: '4', online: '4' }],
  score: (st) => [`${st.pits[6]} in store`, `${st.pits[13]} in store`],
  statusExtra: (st, { mid }) => (mid ? 'last seed in your store: go again' : ''),
  why: (st) => `${st.pits[6]}–${st.pits[13]} in the stores`,
  drawWhy: (st) => `${st.pits[6]} seeds each`,
  detail: (st, res, N) => `${N[0]} ${st.pits[6]} · ${N[1]} ${st.pits[13]} seeds`,
  thinkWord: 'sowing',
  onStep: (info) => (info.captured ? 'coin' : info.again ? 'powerup' : 'click'),
  badges: ({ st, outcome, level, me, turns }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    const mine = turns.filter((t, i) => i % 2 === me);
    if (mine.some((t) => t.split(' ').length >= 4)) out.push('again');
    if (st.pits[R.STORE[me]] >= st.seeds * 9) out.push('harvest');   // three-quarters of the seeds
    return out;
  },
  rewardMoves: 8,
  music: {   // "Seed Song": a warm, swaying tune in D minor, like hands clapping round a board
    bpm: 96, lead: 'triangle', bell: true, swing: 0.18,
    chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52], [50, 53, 57], [43, 46, 50], [45, 48, 52], [45, 49, 52]],
    arp: [0, 1, 2, 1, -1, 1, 2, 1],
    melody: [74, 0, 72, 74, 77, 0, 74, 0, 70, 0, 72, 0, 74, 0, 0, 0, 72, 0, 71, 72, 76, 0, 73, 0, 69, 0, 0, 0, 0, 0, 0, 0,
      74, 0, 77, 79, 81, 0, 79, 77, 74, 0, 72, 0, 70, 0, 0, 0, 69, 0, 72, 0, 76, 0, 74, 73, 74, 0, 0, 0, 0, 0, 0, 0],
  },
});
