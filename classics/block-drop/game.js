// ─────────────────────────────────────────────────────────────
//  BLOCK DROP — the page (/classics/block-drop/). Rules in drop.js (check.mjs proves them); shared
//  Classics bits in assets/js/classic.js.
//
//  Shapes fall into the well; move and turn them, fill rows from wall to wall to break them away.
//  Keys: ← → move, ↑ or X turn, Z turn back, ↓ faster, Space drop, P pause. Phones: the pad under the
//  well, or on the well itself tap to turn, slide sideways to move, flick down to drop.
//  ?daily=1 — the drop of the day: the same shapes in the same order for everyone.
//  Two looks: Frost (ice blocks in a frozen well) and Classic (painted wooden blocks on paper).
// ─────────────────────────────────────────────────────────────
import { Drop, W, H, HIDDEN, KINDS, SHAPES, dailySeed } from './drop.js';
import { classicPage, lookSwitch, look, showScore, tellDeise, EMBED, ticket, dayIndex, live, records, CLASSICS_FIRST_DAY, classicFacts } from '../../assets/js/classic.js';
import { todayKey } from '../../assets/js/rng.js';
import { Sound } from '../../assets/js/audio.js';

classicPage();
const $ = (s) => document.querySelector(s);
const stage = $('[data-stage]'), canvas = $('[data-canvas]'), ctx = canvas.getContext('2d');
const cover = $('[data-cover]'), resultEl = $('[data-result]'), pad = $('[data-pad]');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SIDE = 4.6;   // the Next panel beside the well, in squares

// ── the two looks: a colour per shape (bar, cube, tee, zigL, zigR, hookL, hookR) ──
const LOOKS = {
  frost:   { colors: ['#f472b6', '#38bdf8', '#fbbf24', '#fb923c', '#a78bfa', '#34d399', '#cbd5e1'],
             well: ['#0a2236', '#041019'], grid: '#7dd3fc14', wall: '#7dd3fc55', text: '#e0f2fe', dim: '#7dd3fcaa', panel: '#0b1d2c', flash: '#e0f2fe' },
  classic: { colors: ['#c0392b', '#2e86c1', '#d4a017', '#5d8233', '#8e44ad', '#16a085', '#d35400'],
             well: ['#f5ecd7', '#e9dcbc'], grid: '#8b6b3a22', wall: '#8b6b3a', text: '#3b2a14', dim: '#7a5c32', panel: '#efe3c6', flash: '#fffaf0' },
};
const L = () => LOOKS[look()] || LOOKS.frost;

// ── the game ──
let g = null, mode = 'normal', state = 'ready', label = '', cs = 24, dpr = 1, session = null;
const TOKEN_ROWS = 10;   // a game of 10 rows or more counts as a win on the Classics shelf (its tokens)
// our own tune in D minor, one MIDI note (or a rest) per eighth over the eight bars of 'frostfall'
const _ = null;
const TUNE = [
  74, _, 77, 76, 74, _, 69, _,   70, _, 74, 72, 70, _, 67, _,   72, _, 76, 74, 72, _, 67, _,   69, 72, 77, _, 76, _, 72, _,
  74, _, 70, 72, 74, 77, 74, _,  70, _, 67, 70, 74, _, 72, 70,  69, _, 73, 76, 79, _, 76, 73,  74, _, _, 69, 74, _, _, _,
];
const MUSIC = { bpm: 128, style: 'frostfall', kit: 'frost', arp: [0, 2, 1, 2, 3, 2, 1, 2], oct: [12, 12, 12, 12, 12, 12, 12, 12], melody: TUNE };
const music = (on) => { if (on && Sound.musicOn) { Sound.startMusic(MUSIC); tempo(); } else Sound.stopMusic(); };
const tempo = () => Sound.setTempo(MUSIC.bpm * Math.min(1.4, 1 + (g.level - 1) * 0.022));
let fx = [], texts = [], flashes = [], shake = 0, banner = null;

const dropBoard = () => cover.querySelector('.bd-board')?.remove();   // a finished game's name box, in the cabinet
function newGame(opts = {}) {
  dropBoard();
  mode = opts.daily ? 'daily' : 'normal';
  const key = live() ? todayKey() : CLASSICS_FIRST_DAY;
  g = new Drop(mode === 'daily' ? dailySeed(key) : Math.floor(Math.random() * 2 ** 31));
  music(false);
  label = mode === 'daily' ? `Drop of the day #${dayIndex() + 1}${!live() ? ' · preview' : ''}` : 'Free play';
  $('[data-label]').textContent = label;
  fx = []; texts = []; flashes = []; banner = null; held.clear();
  resultEl.hidden = true;
  state = 'ready';
  showCover('Block Drop', mode === 'daily' ? 'The same shapes, in the same order, for everyone today.' : 'Fill a row from wall to wall and it breaks away.', '▶ Start');
  hud(); fit();
}
function start() {
  dropBoard();
  if (state === 'over') newGame({ daily: mode === 'daily' });
  state = 'play'; cover.hidden = true; last = performance.now();
  session = ticket('block-drop', mode);
  music(true);
  pauseBtn.setAttribute('aria-pressed', 'false'); pauseBtn.textContent = '⏸️ Pause';
  Sound.play('go');
}
function pause(on = state === 'play') {
  if (on && state === 'play') { state = 'paused'; held.clear(); music(false); showCover('Paused', 'Take a breather. The well waits for you.', '▶ Carry on'); }
  else if (!on && state === 'paused') { state = 'play'; cover.hidden = true; last = performance.now(); music(true); }
  pauseBtn.setAttribute('aria-pressed', String(state === 'paused'));
  pauseBtn.textContent = state === 'paused' ? '▶ Carry on' : '⏸️ Pause';
}
function showCover(title, text, btn) {
  $('[data-cover-title]').textContent = title; $('[data-cover-text]').textContent = text;
  $('[data-act="start"]').textContent = btn; cover.hidden = false;
}
function hud() {
  $('[data-score]').textContent = g.score.toLocaleString('en-GB');
  $('[data-lines]').textContent = g.lines;
  $('[data-level]').textContent = g.level;
  const best = records('block-drop').bestScore;
  $('[data-best]').textContent = best ? best.toLocaleString('en-GB') : '–';
}
function gameOver() {
  state = 'over'; held.clear(); music(false);
  const rows = g.lines;
  showScore(resultEl, {
    id: 'block-drop', title: 'Block Drop', mode, score: g.score, unit: 'points', label: `${label} · ${rows} row${rows === 1 ? '' : 's'} · level ${g.level}`,
    headline: rows >= TOKEN_ROWS ? '🏆 The well is full' : '🧊 The well is full', board: g.score > 0, session, moves: Math.max(1, Math.min(1000, rows)),
    tokens: rows >= TOKEN_ROWS, dayNumber: dayIndex() + 1,
    noBoard: 'Clear a row to put a score on the board.',
    shareLines: [`🧊 ${g.score.toLocaleString('en-GB')} points · ${rows} rows · level ${g.level}`],
  });
  classicFacts('block-drop', { mode, rows, level: g.level, fours: g.cleared[4], cleans: g.cleans });
  if (g.score > 0) tellDeise({ game: 'block-drop', mode, score: g.score, level: g.level }, session);
  showCover('The well is full', `${g.score.toLocaleString('en-GB')} points · ${rows} rows`, '↻ Play again');
  // In the cabinet (embed) the result panel is hidden, so its name box for the board moves into the game-over box,
  // where the arcade games have theirs
  const board = EMBED && resultEl.querySelector('.classic-board');
  if (board) { board.classList.add('bd-board'); $('[data-act="start"]').before(board); }
  hud();
}

// ── what happened: sounds and sparkle ──
function react() {
  for (const e of g.events) {
    if (e.type === 'turn') Sound.play('tick');
    else if (e.type === 'set') Sound.play('bounce');
    else if (e.type === 'slam') { if (!reduced) shake = Math.min(6, 2 + e.rows * 0.25); }
    else if (e.type === 'clear') {
      Sound.play(e.count === 4 ? 'bonus' : e.chain > 1 ? 'combo' : 'brick');
      if (e.clean) setTimeout(() => Sound.play('achieve'), 250);
      e.rows.forEach((y, i) => {
        flashes.push({ y, t: 0 });
        if (reduced) return;
        e.rowsCells[i].forEach((v, x) => { for (let k = 0; k < 3; k++) fx.push({ x: x + 0.5, y: y - HIDDEN + 0.5, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 7 - 1, c: v, t: 0, life: 0.6 + Math.random() * 0.5, r: 0.12 + Math.random() * 0.14 }); });
      });
      const yMid = e.rows.reduce((a, b) => a + b, 0) / e.rows.length - HIDDEN;
      const words = e.clean ? 'Clean well!' : e.count === 4 ? 'Four rows!' : e.chain > 1 ? `Chain ×${e.chain}` : '';
      texts.push({ text: `+${e.points.toLocaleString('en-GB')}`, sub: words, y: yMid, t: 0 });
    } else if (e.type === 'level') { Sound.play('levelup'); tempo(); banner = { text: `Level ${e.level}`, t: 0 }; }
    else if (e.type === 'over') Sound.play('lose');
  }
  const ended = g.events.some((e) => e.type === 'over');
  g.events.length = 0;
  if (ended) gameOver();
}

// ── controls: held keys repeat after a short wait ──
const held = new Map();   // key → { t, reps }
const REPEAT_WAIT = 0.17, REPEAT_EVERY = 0.05;
function press(k) {
  if (state === 'ready' || state === 'over') { if (k === 'slam' || k === 'turn') start(); return; }
  if (state !== 'play' || held.has(k)) return;
  held.set(k, { t: 0 });
  if (k === 'left') g.move(-1); else if (k === 'right') g.move(1);
  else if (k === 'turn') g.turn(1); else if (k === 'back') g.turn(-1);
  else if (k === 'slam') g.slam();
  react(); hud();
}
const release = (k) => held.delete(k);
function repeats(dt) {
  for (const [k, h] of held) {
    if (k !== 'left' && k !== 'right') continue;
    h.t += dt;
    while (h.t >= REPEAT_WAIT) { g.move(k === 'left' ? -1 : 1); h.t -= REPEAT_EVERY; }
  }
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'turn', x: 'turn', X: 'turn', z: 'back', Z: 'back', ArrowDown: 'down', ' ': 'slam' };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select')) return;
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { if (state === 'play' || state === 'paused') { pause(state === 'play'); e.preventDefault(); } return; }
  const k = KEYS[e.key];
  if (!k) { if (e.key === 'Enter' && state !== 'play' && !e.target.closest?.('button, a')) start(); return; }
  if (state === 'play' || k === 'slam') e.preventDefault();
  if (!e.repeat) press(k);
});
addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) release(k); });
addEventListener('blur', () => { held.clear(); if (state === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(true); });

// the pad: one finger per button, let go on up, cancel or leaving the button
pad.querySelectorAll('[data-key]').forEach((b) => {
  const k = b.dataset.key;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('down'); press(k); });
  const up = () => { b.classList.remove('down'); release(k); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});

// on the well itself: tap turns, a sideways slide moves a square at a time, a quick flick down drops
let swipe = null;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, t0: performance.now(), moved: false, soft: false };
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id || state !== 'play') return;
  const step = cs * 0.9;
  while (e.clientX - swipe.x > step) { g.move(1); swipe.x += step; swipe.moved = true; }
  while (swipe.x - e.clientX > step) { g.move(-1); swipe.x -= step; swipe.moved = true; }
  const down = e.clientY - swipe.y;
  if (down > cs * 1.2 && !swipe.moved) { swipe.soft = true; held.set('down', { t: 0 }); }
});
const endSwipe = (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dt = performance.now() - swipe.t0, dy = e.clientY - swipe.y, dx = Math.abs(e.clientX - swipe.x0);
  if (e.type === 'pointerup') {
    if (state !== 'play') { if (dx < 10 && dy < 10) start(); }
    else if (dy > cs * 2.5 && dt < 260 && dx < cs * 1.5) g.slam();
    else if (!swipe.moved && !swipe.soft && dx < 10 && Math.abs(dy) < 10) g.turn(1);
  }
  if (swipe.soft) held.delete('down');
  swipe = null; react(); hud();
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, endSwipe);

// ── the bar ──
const pauseBtn = $('[data-act="pause"]');
const setUrl = (q) => { if (!EMBED) history.replaceState?.(null, '', `${location.pathname}${q}`); };   // embed keeps its ?embed=1&deise=…
$('[data-act="new"]').onclick = () => { newGame({}); setUrl(''); };
$('[data-act="daily"]').onclick = () => { newGame({ daily: true }); setUrl('?daily=1'); };
$('[data-act="start"]').onclick = () => (state === 'paused' ? pause(false) : start());
pauseBtn.onclick = () => { if (state === 'play' || state === 'paused') pause(state === 'play'); };
$('[data-look-slot]').appendChild(lookSwitch(draw));
const musicBtn = $('[data-act="music"]');
const musicLabel = () => { musicBtn.textContent = Sound.musicOn ? '🎵 Music on' : '🔈 Music off'; musicBtn.setAttribute('aria-pressed', String(Sound.musicOn)); };
musicBtn.onclick = () => { Sound.setMusic(!Sound.musicOn); musicLabel(); music(state === 'play'); };
musicLabel();

// ── size: the well fills the space it has (and the screen's height, less the pad on phones) ──
function fit() {
  const avail = stage.clientWidth;
  const top = stage.getBoundingClientRect().top + scrollY;
  const padH = getComputedStyle(pad).display === 'none' ? 0 : pad.offsetHeight + 10;
  const room = Math.max(320, innerHeight - Math.min(top, 220) - padH - 12);
  cs = Math.floor(Math.max(14, Math.min(EMBED ? 56 : 36, avail / (W + SIDE + 0.6), room / (H + 0.6))));   // the cabinet's big screen may grow it
  dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(cs * (W + SIDE + 0.6)), h = Math.round(cs * (H + 0.6));
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  // the Start / game-over box sits over the middle of the well (the canvas also holds the NEXT panel to its right)
  cover.style.transform = `translateX(${Math.round(-cs * SIDE / 2)}px)`;
  cover.style.maxWidth = `${Math.round(W * cs - 8)}px`;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  draw();
}
addEventListener('resize', fit);

// ── drawing ──
const shade = (hex, f) => {   // f > 0 lighter, < 0 darker
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  return `rgb(${c.map((v) => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))).join(',')})`;
};
const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };
function block(px, py, s, colorIdx, alpha = 1) {
  const base = L().colors[colorIdx - 1], m = Math.max(1, s * 0.06);
  ctx.globalAlpha = alpha;
  if (look() === 'classic') {
    // a painted wooden block: flat paint, a dark ink outline, a soft grain line
    rr(px + m, py + m, s - 2 * m, s - 2 * m, s * 0.12);
    ctx.fillStyle = base; ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.07); ctx.strokeStyle = '#3b2a14'; ctx.stroke();
    ctx.strokeStyle = shade(base, 0.28); ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.beginPath(); ctx.moveTo(px + s * 0.25, py + s * 0.3); ctx.quadraticCurveTo(px + s * 0.5, py + s * 0.22, px + s * 0.75, py + s * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + s * 0.25, py + s * 0.62); ctx.quadraticCurveTo(px + s * 0.55, py + s * 0.54, px + s * 0.75, py + s * 0.66); ctx.stroke();
  } else {
    // an ice cube: clear tinted body, a bright rim, a frosted centre and a glint
    const gr = ctx.createLinearGradient(px, py, px + s, py + s);
    gr.addColorStop(0, shade(base, 0.45)); gr.addColorStop(0.5, base); gr.addColorStop(1, shade(base, -0.35));
    rr(px + m, py + m, s - 2 * m, s - 2 * m, s * 0.2);
    ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = Math.max(1, s * 0.05); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.stroke();
    rr(px + s * 0.26, py + s * 0.26, s * 0.48, s * 0.48, s * 0.1);
    ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.ellipse(px + s * 0.3, py + s * 0.24, s * 0.12, s * 0.05, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw() {
  if (!g) return;
  const look_ = L(), s = cs, ox = Math.round(s * 0.3), oy = Math.round(s * 0.3);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? Math.random() * shake * 0.6 : 0;
  ctx.save(); ctx.translate(sx, sy);
  // the well
  const wg = ctx.createLinearGradient(0, oy, 0, oy + H * s);
  wg.addColorStop(0, look_.well[0]); wg.addColorStop(1, look_.well[1]);
  rr(ox - 3, oy - 3, W * s + 6, H * s + 6, s * 0.3); ctx.fillStyle = wg; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = look_.wall; ctx.stroke();
  ctx.fillStyle = look_.grid;
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) { ctx.beginPath(); ctx.arc(ox + x * s, oy + y * s, Math.max(1, s * 0.06), 0, Math.PI * 2); ctx.fill(); }
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, W * s, H * s); ctx.clip();
  // the stack
  for (let y = HIDDEN; y < HIDDEN + H; y++) for (let x = 0; x < W; x++) {
    const v = g.grid[y * W + x];
    if (v) block(ox + x * s, oy + (y - HIDDEN) * s, s, v, state === 'over' ? 0.55 : 1);
  }
  // row flashes
  for (const f of flashes) { ctx.globalAlpha = Math.max(0, 1 - f.t / 0.3) * 0.8; ctx.fillStyle = look_.flash; ctx.fillRect(ox, oy + (f.y - HIDDEN) * s, W * s, s); ctx.globalAlpha = 1; }
  // the falling shape and its guide beam down to where it would land
  if ((state === 'play' || state === 'paused') && !g.over) {
    const cells = g.cells(), d = g.dropDistance(), col = look_.colors[KINDS.indexOf(g.cur.kind)];
    const bottoms = new Map();
    for (const [x, y] of cells) bottoms.set(x, Math.max(bottoms.get(x) ?? -9, y));
    for (const [x, y] of bottoms) {
      const y0 = oy + (y + 1 - HIDDEN) * s, y1 = oy + (y + 1 + d - HIDDEN) * s;
      if (y1 <= y0) continue;
      const bg = ctx.createLinearGradient(0, y0, 0, y1);
      bg.addColorStop(0, `${col}10`); bg.addColorStop(1, `${col}40`);
      ctx.fillStyle = bg; ctx.fillRect(ox + x * s + s * 0.18, y0, s * 0.64, y1 - y0);
    }
    for (const [x, y] of cells) if (y >= HIDDEN - 1) block(ox + x * s, oy + (y - HIDDEN) * s, s, KINDS.indexOf(g.cur.kind) + 1);
  }
  // shards
  for (const p of fx) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = look_.colors[p.c - 1];
    ctx.save(); ctx.translate(ox + p.x * s, oy + p.y * s); ctx.rotate(p.t * 8 + p.x);
    ctx.fillRect(-p.r * s, -p.r * s * 0.6, p.r * s * 2, p.r * s * 1.2); ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // points rising from a clear
  ctx.textAlign = 'center';
  for (const t of texts) {
    const a = Math.max(0, 1 - t.t / 1.1), y = oy + (t.y + 0.5) * s - t.t * s * 1.5;
    ctx.globalAlpha = a; ctx.fillStyle = look_.text;
    ctx.font = `800 ${Math.round(s * 0.8)}px system-ui, sans-serif`; ctx.fillText(t.text, ox + W * s / 2, y);
    if (t.sub) { ctx.font = `700 ${Math.round(s * 0.55)}px system-ui, sans-serif`; ctx.fillText(t.sub, ox + W * s / 2, y + s * 0.75); }
  }
  if (banner) {
    ctx.globalAlpha = Math.max(0, Math.min(1, 1.6 - banner.t)); ctx.fillStyle = look_.text;
    ctx.font = `900 ${Math.round(s * 1.2)}px system-ui, sans-serif`;
    ctx.fillText(banner.text, ox + W * s / 2, oy + s * 4 + Math.max(0, 0.3 - banner.t) * s * 3);
  }
  ctx.globalAlpha = 1;
  // the Next panel
  const px = ox + W * s + s * 0.5, pw = s * (SIDE - 0.7);
  rr(px, oy - 3, pw, s * 4, s * 0.3); ctx.fillStyle = look_.panel; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = look_.wall; ctx.stroke();
  ctx.fillStyle = look_.dim; ctx.font = `800 ${Math.round(s * 0.5)}px system-ui, sans-serif`; ctx.fillText('NEXT', px + pw / 2, oy + s * 0.65);
  const nk = g.next, shp = SHAPES[nk].rots[0], ns = s * 0.75;
  const xs = shp.map(([x]) => x), ys = shp.map(([, y]) => y);
  const bw = (Math.max(...xs) - Math.min(...xs) + 1) * ns, bh = (Math.max(...ys) - Math.min(...ys) + 1) * ns;
  for (const [x, y] of shp) block(px + (pw - bw) / 2 + (x - Math.min(...xs)) * ns, oy + s * 0.95 + (s * 2.9 - bh) / 2 + (y - Math.min(...ys)) * ns, ns, KINDS.indexOf(nk) + 1);
  // level and rows under it
  ctx.fillStyle = '#94a3b8'; ctx.font = `800 ${Math.round(s * 0.45)}px system-ui, sans-serif`;   // these sit on the page, not the panel
  ctx.fillText('LEVEL', px + pw / 2, oy + s * 5); ctx.fillText('ROWS', px + pw / 2, oy + s * 7.4);
  ctx.fillStyle = '#f1f0ff'; ctx.font = `900 ${Math.round(s * 0.95)}px system-ui, sans-serif`;
  ctx.fillText(String(g.level), px + pw / 2, oy + s * 6.1); ctx.fillText(String(g.lines), px + pw / 2, oy + s * 8.5);
  ctx.restore();
}

// ── the loop: a fixed 1/120 s step ──
let last = performance.now(), acc = 0;
const STEP = 1 / 120;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (state === 'play') {
    acc += dt;
    while (acc >= STEP && state === 'play') {
      repeats(STEP);
      g.step(STEP, held.has('down'));
      acc -= STEP;
      if (g.events.length) react();
    }
    hud();
  } else acc = 0;
  for (const p of fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 18 * dt; }
  fx = fx.filter((p) => p.t < p.life);
  for (const f of flashes) f.t += dt; flashes = flashes.filter((f) => f.t < 0.3);
  for (const t of texts) t.t += dt; texts = texts.filter((t) => t.t < 1.1);
  if (banner) { banner.t += dt; if (banner.t > 1.6) banner = null; }
  shake = Math.max(0, shake - dt * 30);
  draw();
  requestAnimationFrame(frame);
}

newGame({ daily: params.get('daily') === '1' });
requestAnimationFrame(frame);
window.blockDrop = { get game() { return g; }, get state() { return state; }, start, newGame, press, release };   // for tests
