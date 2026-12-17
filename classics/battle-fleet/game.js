// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET (/classics/battle-fleet/) — hide five ships on your sea, then take turns firing at the
//  other sea until one fleet is sunk. Against the computer (Easy, Medium, Hard), two players on one
//  screen (the screen is covered between turns), or a friend online, where each fleet stays on its own
//  device: only a fingerprint of it is sent, and the last answer shows the whole fleet so the other device
//  can check every answer against it. The page frame is assets/js/duel.js; the rules are rules.js and the
//  computer engine.js.
//  Placing: 🔀 Shuffle for a new layout, tap a ship to pick it, tap a square to move it there, tap it
//  again to turn it; ✅ Ready when happy. Then tap a square of the other sea to fire.
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { duel } from '../../assets/js/duel.js';
import { shipSVG } from './ships.js';

const { N, CELLS, UNKNOWN, MISS, HIT, SUNK, WAIT } = R;
const SECRET = 'arcade:battle-fleet-online';
let boardEl, api, ctxNow = null;
let draft = null, pick = -1, coverKey = '', seas = {};
const h = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.appendChild(e); return e; };
const rnd = () => Math.random();

// ── this device's own online fleets (by room and seat), so a reload still knows its ships ──
function secrets() { try { return JSON.parse(localStorage.getItem(SECRET) || '{}'); } catch { return {}; } }
function keepSecret(code, seat, fleet, salt) {
  const all = secrets();
  all[`${code}:${seat}`] = { layout: R.layoutText(fleet), salt, at: Date.now() };
  const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
  for (const k of keys.slice(12)) delete all[k];
  try { localStorage.setItem(SECRET, JSON.stringify(all)); } catch { /* private mode */ }
}
function mySecret({ seat, room }) {
  if (!room || room.seat !== seat) return null;
  const s = secrets()[`${room.code}:${seat}`];
  const fleet = s && R.parseLayout(s.layout);
  return fleet ? { fleet, salt: s.salt } : null;
}

function sea(name) {
  const wrap = h('div', `bf-sea ${name}`);
  const title = h('p', 'bf-title', wrap);
  // the sea with its chart letters (a–j across the top) and numbers (10 at the top down to 1)
  const frame = h('div', 'bf-frame', wrap);
  h('span', 'bf-corner', frame);
  const cols = h('div', 'bf-cols', frame), rows = h('div', 'bf-rows', frame);
  for (let k = 0; k < N; k++) { h('span', '', cols, 'ABCDEFGHIJ'[k]); h('span', '', rows, String(N - k)); }
  const grid = h('div', 'bf-grid', frame);
  const cells = [];
  for (let i = 0; i < CELLS; i++) { const c = h('div', 'bf-sq', grid); c.dataset.i = i; cells.push(c); }
  const fleet = h('div', 'bf-fleet', grid);   // the ship pictures, over the water and under the shots
  const ships = h('p', 'bf-ships', wrap);
  grid.addEventListener('pointerdown', (e) => {
    const b = grid.getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / (b.width / N)), r = Math.floor((e.clientY - b.top) / (b.height / N));
    if (c >= 0 && c < N && r >= 0 && r < N) onTap(name, r * N + c);
  });
  return { wrap, title, grid, cells, ships, fleet, drawn: '' };
}
/** Whose eyes the board is drawn for: the player at this screen. */
function viewer(ctx) {
  if (ctx.online) return ctx.seat;                       // null for a watcher
  if (ctx.game.mode === 'two') return ctx.over ? null : ctx.st.turn;
  return ctx.game.me;
}
function onTap(which, i) {
  const ctx = ctxNow;
  if (!ctx || !api.canAct) return;
  const st = api.state;
  if (st.phase === 'setup') {
    if (which !== 'mine' || !draft) return;
    const at = draft.findIndex((sh) => R.shipCells(sh.start, sh.dir, R.SIZES[draft.indexOf(sh)])?.includes(i));
    if (at >= 0) {
      if (pick === at) { const turned = { ...draft[at], dir: draft[at].dir === 'h' ? 'v' : 'h' }; if (!tryShip(at, turned)) { api.nope(); api.say('No room to turn it there.'); } }
      else { pick = at; api.say(`The ${R.SHIP_NAMES[at]} (${R.SIZES[at]} long): tap a square to move it, or tap it again to turn it.`); }
    } else if (pick >= 0) { if (!tryShip(pick, { start: i, dir: draft[pick].dir })) { api.nope(); api.say('It doesn\'t fit there.'); } }
    else { api.say('Tap a ship to pick it up.'); }
    api.repaint();
    return;
  }
  if (which !== 'theirs') { api.nope(); api.say('Fire at the other sea.'); return; }
  const m = api.legal.find((x) => x.fire === i);
  if (m) api.tap(m); else { api.nope(); api.say(st.seen[st.turn][i] ? 'You fired there already.' : 'Wait for the answer.'); }
}
function tryShip(k, sh) {
  const next = draft.slice(); next[k] = sh;
  if (!R.makeFleet(next)) return false;
  draft = next; return true;
}
function ready() {
  if (!api.canAct || api.state.phase !== 'setup' || !draft) return;
  const fleet = R.makeFleet(draft);
  const room = api.room;
  if (api.game.mode === 'online') {
    if (!room || room.seat == null) return;
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
    keepSecret(room.code, room.seat, fleet, salt);
    api.tap({ fleet, salt, commit: R.fingerprint(fleet, salt) });
  } else api.tap({ fleet });
  draft = null; pick = -1;
}

const view = {
  mount(el, a) {
    boardEl = el; api = a;
    seas.theirs = sea('theirs'); seas.mine = sea('mine');
    el.append(seas.theirs.wrap, seas.mine.wrap);
    const dock = h('div', 'bf-dock', seas.mine.wrap);
    h('button', 'btn small', dock, '🔀 Shuffle').onclick = () => { draft = R.randomFleet(rnd).map((s) => ({ start: s.start, dir: s.dir })); pick = -1; api.repaint(); };
    h('button', 'btn small primary', dock, '✅ Ready').onclick = ready;
    seas.dock = dock;
    const cover = h('div', 'bf-cover', el);
    cover.hidden = true;
    cover.addEventListener('click', () => { coverKey = cover.dataset.key; cover.hidden = true; api.repaint(); });
    seas.cover = cover;
  },
  paint(ctx) {
    ctxNow = ctx;
    const { st, last, hint, over, names: NM, game } = ctx;
    const me = viewer(ctx), them = me === null ? null : 1 - me;
    const setupMine = !over && st.phase === 'setup' && ctx.mine;
    if (setupMine && !draft) { draft = R.randomFleet(rnd).map((s) => ({ start: s.start, dir: s.dir })); pick = -1; }
    if (!setupMine) { draft = null; pick = -1; }
    // two players on one screen: cover the board when the turn passes
    const key = `${st.turn}:${st.plies}`;
    const needCover = game.mode === 'two' && !over && coverKey !== key && st.plies > 0;
    const cv = seas.cover;
    cv.hidden = !needCover;
    if (needCover) {
      cv.dataset.key = key;
      const info = last?.info, said = info?.res === 'S' ? `Sunk: the ${R.SHIP_NAMES[info.ship]}!` : info?.res === 'H' ? 'A hit!' : info?.res === 'M' ? 'A miss.' : '';
      cv.innerHTML = `<div><p class="bf-said">${said ? `${NM[info.shooter]} fired at ${R.sq(info.fire)}: <b>${said}</b>` : `${NM[1 - st.turn]}'s fleet is hidden.`}</p><p>Pass the screen to <b>${NM[st.turn]}</b>.</p><p class="muted">${NM[1 - st.turn]}, look away. ${NM[st.turn]}, tap to ${st.phase === 'setup' ? 'place your fleet' : 'take your shot'}.</p></div>`;
    }
    boardEl.classList.toggle('setup', setupMine);
    boardEl.classList.toggle('covered', needCover);
    // their sea: what `me` has found (a watcher sees side 0's shots here)
    const shooter = me === null ? 0 : me, target = 1 - shooter;
    const known = st.seen[shooter], reveal = over && st.fleets[target];
    seas.theirs.title.textContent = me === null ? `${NM[target]}'s sea` : (game.mode === 'two' ? `${NM[target]}'s sea` : 'Their sea') + (over ? '' : ': fire here');
    const lastShot = last?.info?.fire ?? -1, lastBy = last?.info?.shooter;
    for (let i = 0; i < CELLS; i++) {
      const v = known[i], c = seas.theirs.cells[i];
      let cls = 'bf-sq';
      if (v === MISS) cls += ' miss'; else if (v === HIT) cls += ' hit'; else if (v === SUNK) cls += ' sunk'; else if (v === WAIT) cls += ' wait';
      if (reveal && v === UNKNOWN && reveal.some((sh) => sh.cells.includes(i))) cls += ' shown';
      if (i === lastShot && lastBy === shooter) cls += ' last';
      if (hint && hint.fire === i) cls += ' hint';
      c.className = cls;
    }
    const wrecks = st.sunk[shooter].map((x) => ({ k: x.id, start: Math.min(...x.cells), dir: x.cells[1] - x.cells[0] === 1 ? 'h' : 'v', cls: 'wreck' }));
    if (reveal) reveal.forEach((sh, k) => { if (!st.sunk[shooter].some((x) => x.id === k)) wrecks.push({ k, start: sh.start, dir: sh.dir, cls: 'ghost' }); });
    drawShips(seas.theirs, wrecks);
    seas.theirs.ships.innerHTML = shipsLine(st, shooter);
    // my sea: my ships and their shots
    const mineSide = me === null ? 1 : me, fleet = setupMine ? R.makeFleet(draft) : st.fleets[mineSide];
    seas.mine.title.textContent = setupMine ? 'Your sea: place your fleet' : me === null ? `${NM[mineSide]}'s sea` : game.mode === 'two' ? `${NM[mineSide]}'s fleet` : 'Your fleet';
    const onMe = st.seen[1 - mineSide];
    const shipAt = new Map();
    if (fleet && (me !== null || over)) fleet.forEach((sh, k) => sh.cells.forEach((i, j) => shipAt.set(i, { k, j, sh })));
    for (let i = 0; i < CELLS; i++) {
      const v = setupMine ? UNKNOWN : onMe[i], c = seas.mine.cells[i], s = shipAt.get(i);
      let cls = 'bf-sq';
      if (s) cls += ' ship';
      if (v === MISS) cls += ' miss'; else if (v === HIT) cls += ' hit'; else if (v === SUNK) cls += ' sunk'; else if (v === WAIT) cls += ' wait';
      if (i === lastShot && lastBy === 1 - mineSide) cls += ' last';
      c.className = cls;
    }
    const lost = st.sunk[1 - mineSide];
    drawShips(seas.mine, fleet && (me !== null || over) ? fleet.map((sh, k) => ({ k, start: sh.start, dir: sh.dir,
      cls: setupMine && k === pick ? 'picked' : !setupMine && lost.some((x) => x.id === k) ? 'wreck' : '' })) : []);
    seas.mine.ships.innerHTML = setupMine ? '' : shipsLine(st, 1 - mineSide);
    seas.dock.hidden = !setupMine;
    seas.theirs.wrap.hidden = setupMine || (st.phase === 'setup' && !over);
    seas.mine.wrap.classList.toggle('small', !setupMine);
  },
};
/** Lay the ship pictures over a sea: [{ k, start, dir, cls }]. Redrawn only when something changed. */
function drawShips(s, list) {
  const key = list.map((x) => `${x.k}${x.start}${x.dir}${x.cls}`).join();
  if (key === s.drawn) return;
  s.drawn = key;
  s.fleet.innerHTML = list.map(({ k, start, dir, cls }) => {
    const r = Math.floor(start / N), c = start % N, len = R.SIZES[k];
    return `<div class="bf-boat ${cls}" style="left:${c * 10}%;top:${r * 10}%;width:${(dir === 'h' ? len : 1) * 10}%;height:${(dir === 'v' ? len : 1) * 10}%">${shipSVG(k, dir)}</div>`;
  }).join('');
}
/** The ships `shooter` still has to sink, struck through once sunk. */
function shipsLine(st, shooter) {
  return R.SIZES.map((sz, k) => {
    const sunk = st.sunk[shooter].some((x) => x.id === k);
    return `<span class="bf-mini${sunk ? ' gone' : ''}" style="--len:${sz}" title="${R.SHIP_NAMES[k]}${sunk ? ' (sunk)' : ''}">${shipSVG(k)}</span>`;
  }).join('');
}

const afloat = (st, side) => R.SIZES.length - st.sunk[1 - side].length;
duel({
  id: 'battle-fleet', title: 'battle fleet', rules: R, view,
  engine: new URL('./engine.js', import.meta.url).href,
  sides: (look) => (look === 'classic' ? ['Blue', 'Red'] : ['Frost', 'Ember']),
  time: { easy: 0, medium: 0, hard: 0, hint: 0 },
  options: [{ key: 'online', values: [['0', '']], def: '0', online: '1' }],
  score: (st) => [0, 1].map((sd) => { const n = afloat(st, sd); return `${n} ship${n === 1 ? '' : 's'}`; }),
  statusExtra: (st, { mine }) => (!mine ? '' : st.phase === 'setup' ? 'place your fleet, then ✅ Ready' : 'tap a square of their sea to fire'),
  why: () => 'Every ship sunk',
  detail: (st, res) => { const w = res === 'win0' ? 0 : 1; return `${st.shots[w]} shots · ${R.hitsOn(st, w)} of 17 squares of the winning fleet hit`; },
  onStep: (info) => (info.res === 'S' ? 'powerup' : info.res === 'H' ? 'coin' : 'click'),
  noDraws: true,
  noHint: (st) => st.phase === 'setup',
  secret: mySecret,
  badges: ({ st, outcome, level, me }) => {
    if (outcome !== 'w' || level === 'easy') return [];
    const out = [];
    if (st.shots[me] <= 45) out.push('sharp');
    if (!st.sunk[1 - me].length) out.push('intact');
    if (R.hitsOn(st, me) >= 16) out.push('close');
    return out;
  },
  rewardMoves: 20,
  music: {   // "Harbour Watch": a rolling sea-song in E minor, a swell under every bar
    bpm: 92, lead: 'triangle', bell: false, swing: 0.2,
    chords: [[40, 47, 52], [40, 47, 52], [43, 50, 55], [38, 45, 50], [36, 43, 48], [43, 50, 55], [45, 52, 57], [47, 54, 59]],
    arp: [0, 1, 2, -1, 1, 2, 1, -1],
    melody: [64, 0, 67, 0, 71, 0, 69, 67, 66, 0, 64, 0, 62, 0, 0, 0, 67, 0, 71, 0, 74, 0, 72, 71, 69, 0, 0, 0, 0, 0, 0, 0,
      72, 0, 71, 69, 67, 0, 71, 0, 69, 0, 67, 66, 64, 0, 0, 0, 67, 0, 66, 64, 66, 0, 71, 0, 64, 0, 0, 0, 0, 0, 0, 0],
  },
});
