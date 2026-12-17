// ─────────────────────────────────────────────────────────────
//  EMBER SIEGE 3D — every wall, floor and sprite, painted in code on 64 × 64 canvases for the HD
//  first-person engine (assets/js/raycast-hd.js). Glowing parts (ice lanterns, the imps' flames and
//  eyes, embers, snowballs) go on a "glow" layer the engine draws at full strength, so they shine.
//  All original art: a bright ice fortress, friendly-looking flame imps that freeze into ice blocks.
// ─────────────────────────────────────────────────────────────
import { texData } from '../../assets/js/raycast-hd.js';

const N = 64;
const cnv = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const paint = (fn, seed = 1) => { const c = cnv(), g = c.getContext('2d'); fn(g, rnd(seed * 7919)); return c; };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const sp = (fn, glowFn, seed = 3) => {
  const c = paint(fn, seed), out = { data: texData(c), canvas: c };
  if (glowFn) { const gc = paint(glowFn, seed); out.glow = texData(gc); out.glowCanvas = gc; }
  return out;
};

/** Ice blocks: big bevelled blocks of pale blue ice with frosty streaks. */
function iceBlocks(g, r, { base, mortar, rows = 3, streaks = 18 }) {
  g.fillStyle = mortar; g.fillRect(0, 0, N, N);
  const rh = N / rows;
  for (let row = 0; row < rows; row++) {
    let x = -Math.floor(r() * 20);
    while (x < N) {
      const w = 20 + Math.floor(r() * 18), y = row * rh;
      const draw = (ox) => {
        const gr = g.createLinearGradient(ox, y, ox + w, y + rh);
        gr.addColorStop(0, pick(r, base)); gr.addColorStop(1, pick(r, base));
        g.fillStyle = gr; g.fillRect(ox + 1, y + 1, w - 2, rh - 2);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(ox + 1, y + 1, w - 2, 1); g.fillRect(ox + 1, y + 1, 1, rh - 2);
        g.fillStyle = 'rgba(10,40,80,.35)'; g.fillRect(ox + 1, y + rh - 2, w - 2, 1); g.fillRect(ox + w - 2, y + 1, 1, rh - 2);
      };
      draw(x); if (x + w > N) draw(x - N);
      x += w;
    }
  }
  // frosty streaks and sparkles
  for (let i = 0; i < streaks; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`; g.lineWidth = 1;
    const x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3 + r() * 6, y + 2 + r() * 5); g.stroke();
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = pick(r, ['rgba(255,255,255,.5)', 'rgba(200,240,255,.35)', 'rgba(40,90,140,.25)']); g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 1); }
}
const ICE = { base: ['#a5d8f3', '#94cdee', '#b9e3f7', '#8ec5e8', '#c4e9fa'], mortar: '#3b6f94' };
const BRICK = { base: ['#6f9fcf', '#7aaad8', '#6593c4', '#86b3dd'], mortar: '#23476b', rows: 5, streaks: 10 };
function crystal(g, r) {
  const gr = g.createLinearGradient(0, 0, N, N); gr.addColorStop(0, '#3a6fd1'); gr.addColorStop(1, '#2a4fa8');
  g.fillStyle = gr; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 9; i++) {
    const x = r() * N, y = r() * N, h = 10 + r() * 18, w = 4 + r() * 5;
    g.fillStyle = pick(r, ['#7dd3fc', '#a5b4fc', '#93c5fd', '#c4b5fd']);
    g.beginPath(); g.moveTo(x, y - h / 2); g.lineTo(x + w / 2, y); g.lineTo(x, y + h / 2); g.lineTo(x - w / 2, y); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(x, y - h / 2); g.lineTo(x + w / 4, y - h / 6); g.lineTo(x, y); g.closePath(); g.fill();
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 1); }
}

/** A wall lantern (a glowing ice crystal in a silver bracket): frame f 0–2 shimmers. */
function lantern(wallCanvas, f) {
  const c = cnv(), g = c.getContext('2d'); g.drawImage(wallCanvas, 0, 0);
  g.fillStyle = '#cbd5e1'; g.fillRect(27, 38, 10, 4); g.fillRect(30, 42, 4, 8);
  g.fillStyle = '#94a3b8'; g.fillRect(27, 41, 10, 1);
  const glow = cnv(), q = glow.getContext('2d');
  const k = [1, 1.12, 0.94][f];
  const gr = q.createRadialGradient(32, 28, 1, 32, 28, 14 * k); gr.addColorStop(0, 'rgba(220,250,255,.95)'); gr.addColorStop(0.4, 'rgba(110,220,255,.55)'); gr.addColorStop(1, 'rgba(60,160,255,0)');
  q.fillStyle = gr; q.fillRect(14, 10, 36, 36);
  q.fillStyle = '#e0f7ff'; q.beginPath(); q.moveTo(32, 16 - f); q.lineTo(37, 28); q.lineTo(32, 38); q.lineTo(27, 28); q.closePath(); q.fill();
  q.fillStyle = '#67e8f9'; q.beginPath(); q.moveTo(32, 20 - f); q.lineTo(35, 28); q.lineTo(32, 35); q.closePath(); q.fill();
  return { data: texData(c), glow: texData(glow) };
}

/** Scorched ice (the deeper levels, where the imps have been at work): ice blocks blackened with soot
 *  from the floor up, meltwater runs, and glowing ember cracks on the glow layer. */
function scorched(g, r) {
  iceBlocks(g, r, ICE);
  const soot = g.createLinearGradient(0, N, 0, N * 0.25); soot.addColorStop(0, 'rgba(28,25,23,.85)'); soot.addColorStop(1, 'rgba(28,25,23,0)');
  g.fillStyle = soot; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(186,230,253,.35)'; g.fillRect(Math.floor(r() * N), Math.floor(r() * 20), 1, 12 + Math.floor(r() * 18)); }
}
function scorchGlow(r) {
  const c = cnv(), g = c.getContext('2d');
  g.strokeStyle = 'rgba(251,146,60,.85)'; g.lineWidth = 1; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { let x = 6 + r() * 52, y = 60; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 10; y -= 4 + r() * 6; g.lineTo(x, y); } g.stroke(); }
  return c;
}

/** Walls {id: {data, glow?}} (1 ice, 2 frost brick, 3 crystal, 4 scorched ice; 10–21 the same with a lantern, 3 frames each) and the floor and ceiling. */
export function makeTextures() {
  const walls = { 1: paint((g, r) => iceBlocks(g, r, ICE), 11), 2: paint((g, r) => iceBlocks(g, r, BRICK), 12), 3: paint(crystal, 13), 4: paint(scorched, 14) };
  const sGlow = texData(scorchGlow(rnd(14 * 31)));
  const T = {};
  for (const id of [1, 2, 3, 4]) {
    T[id] = { data: texData(walls[id]), ...(id === 4 ? { glow: sGlow } : {}) };
    for (let f = 0; f < 3; f++) T[10 + (id - 1) * 3 + f] = lantern(walls[id], f);
  }
  const floor = paint((g, r) => {
    // packed snow in big tiles, with blue cracks
    g.fillStyle = '#dbeafe'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) { g.fillStyle = pick(r, ['#e8f1fe', '#cfe0f7', '#f5f9ff', '#c3d7f2']); g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 2, 2); }
    g.fillStyle = 'rgba(70,110,170,.35)'; g.fillRect(0, 0, N, 1); g.fillRect(0, 0, 1, N); g.fillRect(0, 32, N, 1); g.fillRect(32, 0, 1, N);
    g.strokeStyle = 'rgba(90,140,200,.3)';
    for (let i = 0; i < 3; i++) { let x = r() * N, y = r() * N; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 10; y += (r() - 0.5) * 10; g.lineTo(x, y); } g.stroke(); }
  }, 21);
  const ceil = paint((g, r) => {
    // a deep blue ice ceiling with icicle roots and the odd star of frost
    const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, '#1e3a6e'); gr.addColorStop(1, '#25488a');
    g.fillStyle = gr; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 70; i++) { g.fillStyle = pick(r, ['rgba(147,197,253,.35)', 'rgba(255,255,255,.25)', 'rgba(15,30,70,.4)']); g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 2, 1); }
    g.strokeStyle = 'rgba(165,216,255,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { const x = r() * N, y = r() * N; for (let a = 0; a < 3; a++) { g.beginPath(); g.moveTo(x - Math.cos(a) * 3, y - Math.sin(a) * 3); g.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); g.stroke(); } }
  }, 22);
  return { tex: T, floor: { data: texData(floor) }, ceil: { data: texData(ceil) } };
}

/** An ember imp: a round little flame with big eyes and a cheeky grin. pose 0/1 bob, 2 throws, 3 hit (white). */
function impBody(g, pose, gold) {
  const by = pose === 1 ? 40 : 42, flick = pose === 1 ? 2 : -2;
  // feet
  g.fillStyle = '#7c2d12'; g.beginPath(); g.ellipse(25, 60, 5, 3, 0, 0, 7); g.ellipse(39, 60, 5, 3, 0, 0, 7); g.fill();
  // body
  const gr = g.createRadialGradient(30, by - 4, 2, 32, by, 17);
  if (pose === 3) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#bfe9ff'); }
  else { gr.addColorStop(0, '#fde68a'); gr.addColorStop(0.45, '#fb923c'); gr.addColorStop(1, '#c2410c'); }
  g.fillStyle = gr; g.beginPath(); g.ellipse(32, by, 15, 15, 0, 0, 7); g.fill();
  // little arms; one raised to throw
  g.strokeStyle = pose === 3 ? '#e0f2fe' : '#ea580c'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(18, by + 2); g.lineTo(11, by + 8); g.stroke();
  g.beginPath(); g.moveTo(46, by + 2); if (pose === 2) g.lineTo(53, by - 12); else g.lineTo(53, by + 8); g.stroke();
  // mouth: a cheeky grin
  g.fillStyle = '#7c2d12'; g.beginPath(); g.ellipse(32, by + 6, 6, 3.2, 0, 0, Math.PI); g.fill();
  g.fillStyle = '#fff7ed'; g.fillRect(29, by + 6, 2, 1.5); g.fillRect(33, by + 6, 2, 1.5);
  void gold; void flick;
}
function impGlow(g, pose) {
  const by = pose === 1 ? 40 : 42, flick = pose === 1 ? 2 : -2;
  if (pose !== 3) {
    // the flame on its head
    g.fillStyle = 'rgba(251,146,60,.9)'; g.beginPath(); g.moveTo(20, by - 9); g.quadraticCurveTo(22 + flick, by - 26, 32 + flick, by - 33); g.quadraticCurveTo(42 + flick, by - 24, 44, by - 9); g.closePath(); g.fill();
    g.fillStyle = 'rgba(253,224,71,.95)'; g.beginPath(); g.moveTo(25, by - 10); g.quadraticCurveTo(27 + flick, by - 22, 32 + flick * 1.2, by - 27); g.quadraticCurveTo(37 + flick, by - 20, 39, by - 10); g.closePath(); g.fill();
    if (pose === 2) { g.fillStyle = 'rgba(255,180,60,.95)'; g.beginPath(); g.arc(54, by - 14, 4, 0, 7); g.fill(); }
  }
  // big eyes (glow so you can spot them in a dark corner)
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(26, by - 3, 4.2, 5, 0, 0, 7); g.ellipse(38, by - 3, 4.2, 5, 0, 0, 7); g.fill();
  g.fillStyle = '#1c1917'; g.beginPath(); g.arc(27, by - 2, 2.1, 0, 7); g.arc(37, by - 2, 2.1, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(27, by - 4, 1, 1); g.fillRect(37, by - 4, 1, 1);
  // cheeky eyebrows
  g.strokeStyle = '#7c2d12'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(22, by - 9); g.lineTo(29, by - 7); g.moveTo(42, by - 9); g.lineTo(35, by - 7); g.stroke();
}

/** All the sprites: {name: {data, glow?, canvas}}. */
export function makeSprites() {
  const S = {};
  S.imp = [0, 1, 2, 3].map((pose) => sp((g) => impBody(g, pose), (g) => impGlow(g, pose), 40 + pose));
  // a spark: a small, quick teardrop of flame with big eyes (frame 2: hit, white)
  S.spark = [0, 1, 2].map((f) => sp((g) => {
    if (f !== 2) return;
    g.fillStyle = '#e0f2fe'; g.beginPath(); g.moveTo(32, 14); g.quadraticCurveTo(50, 40, 32, 58); g.quadraticCurveTo(14, 40, 32, 14); g.fill();
  }, (g) => {
    if (f !== 2) {
      const lean = f ? 3 : -3;
      const gr = g.createRadialGradient(32, 44, 2, 32, 40, 20); gr.addColorStop(0, 'rgba(255,251,214,1)'); gr.addColorStop(0.5, 'rgba(250,204,21,.95)'); gr.addColorStop(1, 'rgba(234,88,12,.9)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(32 + lean, 12); g.quadraticCurveTo(52, 38, 32, 58); g.quadraticCurveTo(12, 38, 32 + lean, 12); g.fill();
    }
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(27, 42, 3.6, 4.4, 0, 0, 7); g.ellipse(37, 42, 3.6, 4.4, 0, 0, 7); g.fill();
    g.fillStyle = '#1c1917'; g.beginPath(); g.arc(27.8, 43, 1.9, 0, 7); g.arc(36.2, 43, 1.9, 0, 7); g.fill();
    g.strokeStyle = '#7c2d12'; g.lineWidth = 1.4; g.beginPath(); g.arc(32, 49, 3, 0.2, Math.PI - 0.2); g.stroke();
  }, 60 + f));
  // a cinder brute: a hulking lump of cooled lava rock, glowing cracks, stubby horns, two big rock
  // fists (raised together to throw its fan of three embers) and a grumpy, glowing stare
  S.brute = [0, 1, 2, 3].map((pose) => sp((g, r) => {
    const by = pose === 1 ? -1.5 : 0, up = pose === 2, ice = pose === 3;
    const rock = (a, b) => (ice ? a === 0 ? '#f0f9ff' : '#bae6fd' : a === 0 ? '#57534e' : '#1c1917');
    g.fillStyle = ice ? '#bae6fd' : '#292524'; g.fillRect(19, 54, 10, 9); g.fillRect(35, 54, 10, 9);                 // stumpy legs
    const body = g.createRadialGradient(28, 26 + by, 4, 32, 36 + by, 26); body.addColorStop(0, rock(0)); body.addColorStop(1, rock(1));
    g.fillStyle = body; g.beginPath();                                                                                // a lumpy boulder
    g.moveTo(10, 46 + by); g.quadraticCurveTo(6, 26 + by, 18, 16 + by); g.quadraticCurveTo(32, 8 + by, 46, 16 + by);
    g.quadraticCurveTo(58, 26 + by, 54, 46 + by); g.quadraticCurveTo(44, 58 + by, 32, 57 + by); g.quadraticCurveTo(18, 58 + by, 10, 46 + by); g.fill();
    g.fillStyle = ice ? '#e0f2fe' : '#44403c'; g.beginPath(); g.moveTo(17, 18 + by); g.lineTo(13, 6 + by); g.lineTo(22, 14 + by); g.moveTo(47, 18 + by); g.lineTo(51, 6 + by); g.lineTo(42, 14 + by); g.fill();   // horns
    // fists: down at its sides, or both up high to throw
    const fist = (x, y) => { g.fillStyle = ice ? '#e0f2fe' : '#44403c'; g.beginPath(); g.ellipse(x, y, 7, 6, 0, 0, 7); g.fill(); g.fillStyle = ice ? '#bae6fd' : '#292524'; g.fillRect(x - 4, y - 1, 8, 1); };
    if (up) { fist(9, 18); fist(55, 18); } else { fist(7, 44 + by); fist(57, 44 + by); }
    // a scowl: heavy brow and a wide frown
    g.fillStyle = ice ? '#7dd3fc' : '#0c0a09'; g.beginPath(); g.moveTo(19, 26 + by); g.lineTo(31, 30 + by); g.lineTo(31, 32 + by); g.lineTo(19, 29 + by); g.moveTo(45, 26 + by); g.lineTo(33, 30 + by); g.lineTo(33, 32 + by); g.lineTo(45, 29 + by); g.fill();
    g.strokeStyle = ice ? '#7dd3fc' : '#0c0a09'; g.lineWidth = 2; g.beginPath(); g.arc(32, 50 + by, 7, Math.PI + 0.5, -0.5); g.stroke();
    void r;
  }, (g) => {
    const by = pose === 1 ? -1.5 : 0;
    if (pose === 3) return;
    g.strokeStyle = 'rgba(251,146,60,.9)'; g.lineWidth = 1.4; g.lineCap = 'round';                              // lava cracks
    g.beginPath(); g.moveTo(14, 36 + by); g.lineTo(19, 41 + by); g.lineTo(16, 48 + by); g.moveTo(50, 34 + by); g.lineTo(45, 41 + by); g.lineTo(49, 47 + by);
    g.moveTo(26, 18 + by); g.lineTo(30, 22 + by); g.moveTo(39, 16 + by); g.lineTo(36, 21 + by); g.moveTo(24, 54 + by); g.lineTo(28, 50 + by); g.lineTo(34, 53 + by); g.stroke();
    g.fillStyle = 'rgba(253,186,116,.95)'; g.beginPath(); g.ellipse(25, 34 + by, 3.5, 2.6, 0, 0, 7); g.ellipse(39, 34 + by, 3.5, 2.6, 0, 0, 7); g.fill();   // hot eyes
    g.fillStyle = '#fff7ed'; g.fillRect(24, 33 + by, 2, 2); g.fillRect(38, 33 + by, 2, 2);
    g.fillStyle = 'rgba(249,115,22,.8)'; g.beginPath(); g.moveTo(25, 12 + by); g.quadraticCurveTo(29, 0, 32, 4); g.quadraticCurveTo(36, -1, 39, 12 + by); g.closePath(); g.fill();   // a smoky crest
    if (pose === 2) for (const x of [6, 32, 58]) { g.fillStyle = 'rgba(255,180,60,1)'; g.beginPath(); g.arc(x, x === 32 ? 6 : 10, 3.5, 0, 7); g.fill(); }
  }, 70 + pose));
  // the Ember Warden: a tall knight of glowing coals in cooled-rock armour, a mane of flame and a shield
  const warden = (pose) => sp((g) => {
    const lift = pose === 1 ? -1.5 : 0;
    g.fillStyle = '#292524'; g.fillRect(20, 52, 9, 12); g.fillRect(35, 52, 9, 12);                   // legs
    const body = g.createLinearGradient(14, 18, 50, 56); body.addColorStop(0, '#57534e'); body.addColorStop(1, '#1c1917');
    g.fillStyle = body; g.beginPath(); g.roundRect(14, 22 + lift, 36, 34, 8); g.fill();             // rock armour
    g.strokeStyle = 'rgba(251,146,60,.85)'; g.lineWidth = 1.5;                                      // glowing cracks
    g.beginPath(); g.moveTo(22, 26 + lift); g.lineTo(27, 36 + lift); g.lineTo(24, 46 + lift); g.moveTo(42, 28 + lift); g.lineTo(37, 38 + lift); g.lineTo(41, 50 + lift); g.stroke();
    g.fillStyle = '#44403c'; g.beginPath(); g.ellipse(32, 18 + lift, 11, 10, 0, 0, 7); g.fill();     // helmet
    g.fillStyle = '#78716c'; g.beginPath(); g.moveTo(3, 30); g.lineTo(15, 26); g.lineTo(15, 50); g.lineTo(5, 54); g.closePath(); g.fill();   // shield
    g.fillStyle = '#f97316'; g.beginPath(); g.arc(9, 40, 3, 0, 7); g.fill();
    g.strokeStyle = '#a8a29e'; g.lineWidth = 3; g.beginPath(); g.moveTo(52, 50); g.lineTo(60, pose === 2 ? 14 : 30); g.stroke();   // arm up to throw
    if (pose === 3) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(224,242,254,.85)'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'source-over'; }
  }, (g) => {
    const lift = pose === 1 ? -1.5 : 0;
    if (pose !== 3) {
      g.fillStyle = 'rgba(249,115,22,.85)'; g.beginPath(); g.moveTo(20, 16 + lift); g.quadraticCurveTo(24, -2, 32, 2); g.quadraticCurveTo(40, -4, 44, 16 + lift); g.closePath(); g.fill();   // flame mane
      g.fillStyle = 'rgba(253,224,71,.95)'; g.beginPath(); g.moveTo(25, 14 + lift); g.quadraticCurveTo(29, 4, 32, 7); g.quadraticCurveTo(36, 3, 39, 14 + lift); g.closePath(); g.fill();
      if (pose === 2) { g.fillStyle = 'rgba(255,190,70,1)'; g.beginPath(); g.arc(60, 12, 5, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(251,146,60,.55)'; g.beginPath(); g.ellipse(32, 40 + lift, 6, 8, 0, 0, 7); g.fill();   // the coal heart
    }
    g.fillStyle = pose === 3 ? '#e0f2fe' : '#fde047'; g.fillRect(25, 17 + lift, 5, 3); g.fillRect(34, 17 + lift, 5, 3);   // eye slit
  }, 80 + pose);
  S.warden = [0, 1, 2, 3].map(warden);
  // power-ups: a glowing crystal with the power's mark
  const power = (col, mark, seed) => sp(() => {}, (g) => {
    const gr = g.createRadialGradient(32, 44, 2, 32, 44, 16); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.5, col); gr.addColorStop(1, 'rgba(56,189,248,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 44, 16, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,1)'; g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 2.5; g.lineCap = 'round'; mark(g);
  }, seed);
  S.rapid = power('rgba(250,204,21,.85)', (g) => { g.beginPath(); g.moveTo(34, 34); g.lineTo(27, 45); g.lineTo(33, 45); g.lineTo(29, 55); g.lineTo(38, 42); g.lineTo(32, 42); g.closePath(); g.fill(); }, 90);
  S.spread = power('rgba(34,211,238,.85)', (g) => { for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(32, 52); g.lineTo(32 + Math.sin(a) * 12, 52 - Math.cos(a) * 12); g.stroke(); } }, 91);
  S.bounce = power('rgba(167,139,250,.85)', (g) => { g.beginPath(); g.moveTo(24, 38); g.lineTo(32, 52); g.lineTo(40, 38); g.stroke(); g.beginPath(); g.arc(24, 37, 3, 0, 7); g.fill(); }, 92);
  // a frozen imp: the imp gone blue inside a block of ice
  S.frozen = sp((g) => {
    impBody(g, 3);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(96,165,250,.55)'; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'source-over';
    const gr = g.createLinearGradient(10, 18, 54, 62); gr.addColorStop(0, 'rgba(224,242,254,.75)'); gr.addColorStop(1, 'rgba(125,211,252,.55)');
    g.fillStyle = gr; g.fillRect(12, 20, 40, 43);
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.strokeRect(12.5, 20.5, 39, 42);
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(15, 23, 3, 16); g.fillRect(19, 23, 8, 2);
  }, null, 50);
  S.ember = sp(() => {}, (g) => {
    const gr = g.createRadialGradient(32, 40, 1, 32, 40, 10); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.35, 'rgba(253,186,80,.95)'); gr.addColorStop(1, 'rgba(234,88,12,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 40, 10, 0, 7); g.fill();
  }, 51);
  S.snowball = sp(() => {}, (g) => {
    const gr = g.createRadialGradient(30, 38, 1, 32, 40, 8); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(219,234,254,.95)'); gr.addColorStop(1, 'rgba(147,197,253,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 40, 8, 0, 7); g.fill();
  }, 52);
  // the golden Iceman's snowballs: sparkling gold snow (looks only)
  S.goldball = sp(() => {}, (g) => {
    const gr = g.createRadialGradient(30, 38, 1, 32, 40, 8); gr.addColorStop(0, 'rgba(255,251,235,1)'); gr.addColorStop(0.6, 'rgba(253,224,71,.95)'); gr.addColorStop(1, 'rgba(217,119,6,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 40, 8, 0, 7); g.fill();
    g.fillStyle = '#fffbeb'; g.fillRect(29, 36, 2, 2); g.fillRect(34, 41, 1, 1);
  }, 53);
  S.bolt = sp(() => {}, (g) => {
    const gr = g.createRadialGradient(32, 36, 1, 32, 36, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(103,232,249,.9)'); gr.addColorStop(1, 'rgba(59,130,246,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 36, 16, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2;
    for (let a = 0; a < 3; a++) { const c = Math.cos(a * Math.PI / 3), s = Math.sin(a * Math.PI / 3); g.beginPath(); g.moveTo(32 - c * 12, 36 - s * 12); g.lineTo(32 + c * 12, 36 + s * 12); g.stroke(); }
  }, 53);
  S.flake = sp(() => {}, (g) => {
    g.strokeStyle = 'rgba(224,247,255,1)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let a = 0; a < 6; a++) {
      const c = Math.cos(a * Math.PI / 3), s = Math.sin(a * Math.PI / 3);
      g.beginPath(); g.moveTo(32, 46); g.lineTo(32 + c * 9, 46 + s * 9); g.stroke();
      g.beginPath(); g.moveTo(32 + c * 5, 46 + s * 5); g.lineTo(32 + c * 5 + Math.cos(a * Math.PI / 3 + 0.8) * 3, 46 + s * 5 + Math.sin(a * Math.PI / 3 + 0.8) * 3); g.stroke();
    }
    g.fillStyle = 'rgba(103,232,249,.9)'; g.beginPath(); g.arc(32, 46, 2.5, 0, 7); g.fill();
  }, 54);
  S.heart = sp((g) => {
    g.fillStyle = '#0ea5e9'; g.beginPath(); g.moveTo(32, 58); g.bezierCurveTo(14, 46, 18, 32, 27, 34); g.bezierCurveTo(30, 34, 32, 37, 32, 39); g.bezierCurveTo(32, 37, 34, 34, 37, 34); g.bezierCurveTo(46, 32, 50, 46, 32, 58); g.fill();
  }, (g) => {
    g.fillStyle = 'rgba(186,230,253,.85)'; g.beginPath(); g.moveTo(32, 55); g.bezierCurveTo(18, 45, 21, 35, 27, 37); g.bezierCurveTo(30, 37, 32, 40, 32, 42); g.bezierCurveTo(32, 40, 34, 37, 37, 37); g.bezierCurveTo(43, 35, 46, 45, 32, 55); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(24, 39, 3, 3);
  }, 55);
  // the lift: an ice archway; sealed by fire bars until the imps are gone, then a green glow
  const arch = (g) => {
    g.fillStyle = '#e0f2fe'; g.fillRect(6, 4, 52, 60);
    g.fillStyle = '#7dd3fc'; g.fillRect(6, 4, 52, 4); g.fillRect(6, 4, 5, 60); g.fillRect(53, 4, 5, 60);
    g.fillStyle = '#0c1a33'; g.fillRect(12, 10, 40, 54);
    g.fillStyle = '#94a3b8'; g.fillRect(12, 58, 40, 6);
  };
  S.liftShut = sp(arch, (g) => {
    for (let i = 0; i < 5; i++) { const x = 15 + i * 8; const gr = g.createLinearGradient(x, 0, x + 4, 0); gr.addColorStop(0, 'rgba(234,88,12,.9)'); gr.addColorStop(0.5, 'rgba(253,224,71,1)'); gr.addColorStop(1, 'rgba(234,88,12,.9)'); g.fillStyle = gr; g.fillRect(x, 12, 4, 46); }
    g.fillStyle = 'rgba(253,186,116,.9)'; g.fillRect(12, 30, 40, 3);
  }, 56);
  S.liftOpen = sp(arch, (g) => {
    const gr = g.createLinearGradient(0, 10, 0, 64); gr.addColorStop(0, 'rgba(134,239,172,.2)'); gr.addColorStop(1, 'rgba(74,222,128,.9)');
    g.fillStyle = gr; g.fillRect(12, 10, 40, 48);
    g.fillStyle = 'rgba(240,253,244,1)'; g.beginPath(); g.moveTo(32, 18); g.lineTo(42, 30); g.lineTo(36, 30); g.lineTo(36, 42); g.lineTo(28, 42); g.lineTo(28, 30); g.lineTo(22, 30); g.closePath(); g.fill();
  }, 57);
  return S;
}

/**
 * The Iceman's frost blaster at the bottom of the view: his blue ice arm round a chunky snow cannon
 * whose core glows brighter as it charges. kick 0..1 (recoil), charge 0..1, gold (the golden Iceman).
 */
export function drawBlaster(ctx, view, { t, sway = 0, kick = 0, charge = 0, gold = false, low = 0 }) {
  const cx = view.x + view.w * 0.64 + sway, by = view.y + view.h + 6 + kick * 26 + low * 90;
  ctx.save();
  ctx.translate(cx, by);
  // the Iceman's own arm: blue ice with icicle spikes along the top and a snow cuff at the wrist
  const P = gold ? { skin: '#e3b341', lit: '#fde68a', dark: '#b7791f', spike: '#fff3c4', cuff: '#fff7d6', cuffLo: '#f1dc9c' }
    : { skin: '#7ebce6', lit: '#a9ddf5', dark: '#4a8cc8', spike: '#cff0ff', cuff: '#eef6fa', cuffLo: '#c8dce8' };
  const arm = ctx.createLinearGradient(20, -70, 90, 20);
  arm.addColorStop(0, P.lit); arm.addColorStop(0.5, P.skin); arm.addColorStop(1, P.dark);
  ctx.fillStyle = arm; ctx.beginPath(); ctx.moveTo(18, -44); ctx.quadraticCurveTo(60, -56, 112, -6); ctx.lineTo(118, 30); ctx.lineTo(40, 30); ctx.quadraticCurveTo(22, -10, 18, -44); ctx.fill();
  ctx.fillStyle = P.spike;
  for (const [x, y, a] of [[52, -44, -0.9], [74, -34, -0.6], [94, -20, -0.35]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(0, -20); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-1.5, -12, 2, 12); ctx.fillStyle = P.spike; ctx.restore();
  }
  ctx.strokeStyle = 'rgba(42,74,106,.35)'; ctx.lineWidth = 1.5;                                   // a crack in the ice
  ctx.beginPath(); ctx.moveTo(60, -10); ctx.lineTo(70, 2); ctx.lineTo(66, 14); ctx.stroke();
  // barrel: a fat rounded cannon pointing into the screen
  const bar = ctx.createLinearGradient(-50, 0, 50, 0);
  bar.addColorStop(0, gold ? '#92400e' : '#1e40af'); bar.addColorStop(0.5, gold ? '#fbbf24' : '#3b82f6'); bar.addColorStop(1, gold ? '#78350f' : '#1e3a8a');
  ctx.fillStyle = bar;
  ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(-30, -96); ctx.quadraticCurveTo(0, -112, 30, -96); ctx.lineTo(44, 0); ctx.closePath(); ctx.fill();
  // frost rings on the barrel
  ctx.fillStyle = gold ? '#fef3c7' : '#bae6fd';
  ctx.fillRect(-38, -40, 76, 7); ctx.fillRect(-34, -70, 68, 6);
  // the muzzle: an icy ring with a glowing core
  ctx.fillStyle = gold ? '#fde68a' : '#e0f2fe'; ctx.beginPath(); ctx.ellipse(0, -100, 30, 11, 0, 0, 7); ctx.fill();
  const glow = 0.35 + 0.65 * charge + 0.1 * Math.sin(t * 8);
  const core = ctx.createRadialGradient(0, -100, 1, 0, -100, 24 + 14 * charge);
  core.addColorStop(0, `rgba(255,255,255,${Math.min(1, glow + 0.2)})`); core.addColorStop(0.5, `rgba(103,232,249,${glow})`); core.addColorStop(1, 'rgba(59,130,246,0)');
  ctx.fillStyle = core; ctx.beginPath(); ctx.ellipse(0, -100, 24 + 14 * charge, 9 + 6 * charge, 0, 0, 7); ctx.fill();
  // snow cuff, then his blue hand round the grip (thumb over the top)
  ctx.fillStyle = P.cuff; ctx.beginPath(); ctx.ellipse(52, -26, 16, 22, -0.9, 0, 7); ctx.fill();
  ctx.fillStyle = P.cuffLo; ctx.beginPath(); ctx.ellipse(56, -20, 10, 15, -0.9, 0, 7); ctx.fill();
  const hand = ctx.createRadialGradient(34, -40, 2, 38, -32, 22); hand.addColorStop(0, P.lit); hand.addColorStop(1, P.dark);
  ctx.fillStyle = hand; ctx.beginPath(); ctx.ellipse(38, -32, 20, 16, -0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = P.dark; ctx.lineWidth = 1.5; for (const y of [-36, -29, -22]) { ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(34, y + 2); ctx.stroke(); }   // fingers
  ctx.fillStyle = P.skin; ctx.beginPath(); ctx.ellipse(27, -44, 9, 6, -0.6, 0, 7); ctx.fill();
  ctx.restore();
}
