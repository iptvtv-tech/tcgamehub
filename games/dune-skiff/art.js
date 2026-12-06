// ─────────────────────────────────────────────────────────────
//  DUNE SKIFF — the art.
//
//  THE ICEMAN is Magma Escape's man of ice (same points, same colours), seen from behind as he sits in
//  his skiff, the way Avalanche Run first drew him on his sled. THE SKIFF is a land yacht: a wooden
//  hull, an outrigger beam on two fat sand wheels, a mast in front of him and a big triangular sail.
//  Everything is canvas paths; no image files.
// ─────────────────────────────────────────────────────────────
import { PAL as ICEMAN } from '../magma-escape/art.js';

const INK = '#05050a';
const SKIFF = {
  ice: { hull: '#a16207', hullLit: '#ca8a04', beam: '#78350f', tyre: '#1f2937', hub: '#9ca3af', sail: '#fff7ed', sailLo: '#fed7aa', stripe: '#ea580c', mast: '#57351c', sheet: '#fde68a' },
  gold: { hull: '#d97706', hullLit: '#fbbf24', beam: '#92400e', tyre: '#3f2a0a', hub: '#fde68a', sail: '#fffbeb', sailLo: '#fde68a', stripe: '#f59e0b', mast: '#92400e', sheet: '#fffbeb' },
};
/** The Iceman's colours are Magma Escape's; the skiff adds its own. */
export const PAL = { ice: { ...ICEMAN.ice, ...SKIFF.ice }, gold: { ...ICEMAN.gold, ...SKIFF.gold } };
/** The rivals: the Fire King's racers, embers in his own shape, on black-sailed skiffs (section 2 of "more to do"). */
const FIRE = (body, light, shade, ears, earLit, sail, stripe, hull) => ({
  body, light, shade, back: shade, head: body, headTop: light, headLo: shade, headLo2: shade, ears, earLit,
  collar: '#292524', collarLo: '#1c1917', scarf: ears, scarfLine: earLit, blade: '#57534e', bladeEdge: '#f97316', guard: '#f97316',
  crystal: earLit, frost: earLit, crack: '#1c1917', rim: earLit,
  hull, hullLit: shade, beam: '#292524', tyre: '#0c0a09', hub: '#78716c', sail, sailLo: '#44403c', stripe, mast: '#1c1917', sheet: earLit,
});
export const RIVALS = [
  { name: 'EMBER', pal: FIRE('#dc2626', '#f87171', '#991b1b', '#f97316', '#fde047', '#292524', '#ef4444', '#57534e'), flag: '#ef4444' },
  { name: 'CINDER', pal: FIRE('#44403c', '#78716c', '#292524', '#ea580c', '#fdba74', '#1c1917', '#f97316', '#3f3f46'), flag: '#f97316' },
  { name: 'SULFUR', pal: FIRE('#ca8a04', '#fde047', '#854d0e', '#facc15', '#fef9c3', '#3f2a0a', '#facc15', '#713f12'), flag: '#facc15' },
];

const path = (ctx, pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); };
const shape = (ctx, pts, fill, line = 2.6) => { path(ctx, pts); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); } };
const tint = (ctx, pts, fill, a) => { path(ctx, pts); ctx.fillStyle = fill; ctx.globalAlpha *= a; ctx.fill(); ctx.globalAlpha /= a; };

// Magma Escape's own points for his ears (one side; the other is the mirror image) and his tuft.
const SPIKES = [[-24, -88, -38, -128, -18, -98, 1], [-18, -92, -28, -136, -10, -100, 1], [-10, -96, -14, -122, -2, -98, 0], [-28, -82, -44, -102, -26, -92, 0]];
const TUFT = [[-6, -98, -3, -114, 0, -100], [0, -100, 4, -118, 8, -98]];
const HEAD = [-18, -100, 18, -100, 28, -86, 28, -62, 16, -44, -16, -44, -28, -62, -28, -86];
const TORSO = [-20, -46, 20, -46, 22, -26, 18, -12, -18, -12, -22, -26];
const COLLAR = [-30, -48, -24, -38, -18, -46, -12, -34, -6, -44, 0, -33, 6, -44, 12, -34, 18, -46, 24, -38, 30, -48, 18, -54, -18, -54];
const BLADE = [-4, -6, 8, -8, 74, -1, 10, 9, -4, 6];

function spike(ctx, s, mirror, pal) {
  const m = mirror ? -1 : 1;
  shape(ctx, [s[0] * m, s[1], s[2] * m, s[3], s[4] * m, s[5]], pal.ears, 2.4);
  if (s[6]) tint(ctx, [s[0] * m, s[1], s[2] * m, s[3], (s[0] + (s[4] - s[0]) * 0.35) * m, s[1] - 6], pal.earLit, 0.85);
}

/** A fat sand wheel, seen from behind (art units). */
function wheel(ctx, x, pal, t) {
  ctx.fillStyle = pal.tyre; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(x, -11, 8, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4;           // the tread, rolling
  for (let k = 0; k < 3; k++) { const y = -21 + ((t * 60 + k * 7) % 20); ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke(); }
  ctx.fillStyle = pal.hub; ctx.beginPath(); ctx.ellipse(x, -11, 2.5, 4, 0, 0, Math.PI * 2); ctx.fill();
}

/** The skiff and the Iceman in it, from behind. Art units: the beam is about 100 wide and the sand is
 *  at y = 0. st: { t, lean (−1..1 steering), tuck, air, boost, heat (0..1, from section 2) } */
export function drawSkiff(ctx, st, pal = PAL.ice) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const sway = st.lean * 0.6;
  // ── the sail and the mast, in front of him (so drawn first): the boom swings out to the side he steers from
  {
    const top = -168, foot = -46, boom = (st.lean >= 0 ? -1 : 1) * (34 + Math.abs(st.lean) * 16) + Math.sin(st.t * 3) * 1.5;
    const belly = 10 * (st.tuck ? 1.3 : 1) * Math.sign(boom || 1);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sway * 6, foot + 6); ctx.lineTo(sway * 10, top); ctx.stroke();
    ctx.strokeStyle = pal.mast; ctx.lineWidth = 3; ctx.stroke();
    // the sail: a tall triangle from the masthead to the boom, filled with wind
    ctx.beginPath(); ctx.moveTo(sway * 10, top + 4); ctx.quadraticCurveTo(boom * 0.7 + belly, (top + foot) / 2, boom, foot); ctx.lineTo(sway * 6, foot); ctx.closePath();
    ctx.fillStyle = pal.sail; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = pal.sailLo; ctx.globalAlpha = 0.8; ctx.fillRect(Math.min(0, boom) - 20, foot - 40, Math.abs(boom) + 40, 40); ctx.globalAlpha = 1;
    ctx.fillStyle = pal.stripe; ctx.fillRect(Math.min(0, boom) - 20, (top + foot) / 2 - 6, Math.abs(boom) + 40, 9);
    ctx.restore();
    // the boom, and the sheet down to his hand
    ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.moveTo(sway * 6, foot); ctx.lineTo(boom, foot); ctx.stroke();
    ctx.strokeStyle = pal.mast; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = pal.sheet; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(boom, foot); ctx.lineTo(boom > 0 ? 22 : -22, -40); ctx.stroke();
  }
  // ── the beam and the wheels
  wheel(ctx, -48, pal, st.air ? 0 : st.t); wheel(ctx, 48, pal, st.air ? 0 : st.t);
  shape(ctx, [-50, -16, 50, -16, 50, -24, -50, -24], pal.beam, 2.2);
  // ── the hull: its stern towards you, the cockpit he sits in
  shape(ctx, [-24, -2, 24, -2, 28, -30, 18, -40, -18, -40, -28, -30], pal.hull, 2.6);
  tint(ctx, [-24, -4, -4, -4, -6, -36, -18, -38, -26, -30], pal.hullLit, 0.6);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.globalAlpha *= 0.5; ctx.beginPath(); for (const y of [-12, -22]) { ctx.moveTo(-25, y); ctx.lineTo(25, y); } ctx.stroke(); ctx.globalAlpha /= 0.5;
  // ── the Iceman, seated: his own drawing is 104 units from feet to crown, his hips on the seat
  const low = st.tuck ? 0.74 : 1, melt = st.heat || 0;
  ctx.save();
  ctx.translate(st.lean * 2, -30); ctx.scale(0.74 * (1 - melt * 0.08), 0.66 * low * (1 - melt * 0.12));
  // the scarf, streaming back towards you
  {
    const fl = st.t * 9, pts = [-9, -50];
    [[-15, -64], [-11, -80], [-19, -96], [-9, -108], [-1, -120], [5, -106], [13, -94], [7, -80], [13, -64]].forEach(([x, y], i) => pts.push(x + Math.sin(fl + i) * (1.5 + i * 0.5) - st.lean * (4 + i), y - (st.air ? i * 1.4 : 0)));
    pts.push(9, -50);
    shape(ctx, pts, pal.scarf, 2.3);
  }
  // the left arm on the gunwale, the blade arm holding the sheet
  ctx.save(); ctx.translate(-19, -44); ctx.rotate(0.35 - st.lean * 0.12);
  shape(ctx, [1, -2, -11, 4, -25, 40, -1, 20], pal.ears, 2.4);
  ctx.restore();
  ctx.save(); ctx.translate(19, -42); ctx.rotate(-0.6 + st.lean * 0.15);
  shape(ctx, BLADE, pal.blade, 2.4);
  ctx.strokeStyle = pal.bladeEdge; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(70, -0.5); ctx.stroke();
  shape(ctx, [-7, 0, 0, -8, 7, 0, 0, 8], pal.guard, 2);
  ctx.restore();
  // the body: faceted ice with its veins (his back)
  shape(ctx, TORSO, pal.body, 2.6);
  ctx.save(); path(ctx, TORSO); ctx.clip();
  tint(ctx, [-20, -46, 0, -46, -6, -20, -22, -26], pal.light, 0.75);
  tint(ctx, [20, -46, 0, -46, -2, -16, 18, -12, 22, -26], pal.shade, 0.6);
  ctx.restore();
  ctx.strokeStyle = pal.frost; ctx.lineWidth = 1; ctx.globalAlpha *= 0.7;
  ctx.beginPath(); ctx.moveTo(-10, -40); ctx.lineTo(-6, -30); ctx.lineTo(-12, -22); ctx.moveTo(10, -38); ctx.lineTo(8, -28); ctx.lineTo(13, -19); ctx.moveTo(0, -44); ctx.lineTo(1, -30); ctx.stroke();
  ctx.globalAlpha /= 0.7;
  shape(ctx, COLLAR, pal.collar, 2);
  tint(ctx, [-30, -48, -24, -38, -18, -46, -12, -34, -6, -44, 0, -33, -4, -40, -16, -44], pal.collarLo, 0.8);
  // the head, from behind: the same eight sides, ears and tuft; no eyes on this side
  ctx.save(); ctx.translate(st.lean * 3, 0);
  for (const s of SPIKES) { spike(ctx, s, false, pal); spike(ctx, s, true, pal); }
  for (const s of TUFT) spike(ctx, [...s, 0], false, pal);
  shape(ctx, HEAD, pal.head, 3);
  tint(ctx, [-18, -100, 18, -100, 28, -86, 0, -80], pal.headTop, 0.9);
  tint(ctx, [-28, -62, -16, -44, 0, -52, -14, -70], pal.headLo, 0.8);
  tint(ctx, [28, -62, 16, -44, 0, -52, 14, -70], pal.headLo2, 0.7);
  ctx.strokeStyle = pal.rim; ctx.lineWidth = 1.4; ctx.globalAlpha *= 0.75;
  ctx.beginPath(); ctx.moveTo(-28, -86); ctx.lineTo(-18, -100); ctx.lineTo(18, -100); ctx.lineTo(28, -86); ctx.stroke();
  ctx.globalAlpha /= 0.75;
  ctx.restore();
  if (st.boost) { ctx.strokeStyle = pal.rim; ctx.lineWidth = 2.5; ctx.globalAlpha *= 0.8; path(ctx, TORSO); ctx.stroke(); ctx.globalAlpha /= 0.8; }
  ctx.restore();
}

/** A saguaro cactus, painted once (canvas units: 120 × 220, its foot at the bottom middle). */
export function cactusSprite(v) {
  const c = document.createElement('canvas'); c.width = 120; c.height = 220;
  const g = c.getContext('2d'), green = ['#2f7d32', '#3f8f3f', '#2e6b30'][v % 3], lit = '#6fbf5a';
  const limb = (pts, w) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + 5; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); g.strokeStyle = green; g.lineWidth = w; g.stroke(); g.strokeStyle = lit; g.lineWidth = w * 0.22; g.beginPath(); g.moveTo(pts[0] - w * 0.2, pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] - w * 0.2, pts[i + 1]); g.stroke(); };
  limb([60, 214, 60, 30], 28);
  if (v !== 2) limb([60, 120, 28, 120, 28, 64], 18);
  limb([60, v === 1 ? 140 : 100, 94, v === 1 ? 140 : 100, 94, v === 1 ? 84 : 50], 18);
  g.strokeStyle = 'rgba(255,255,240,0.6)'; g.lineWidth = 1;                    // spines
  for (let y = 40; y < 210; y += 9) { g.beginPath(); g.moveTo(48, y); g.lineTo(44, y - 2); g.moveTo(72, y + 4); g.lineTo(76, y + 2); g.stroke(); }
  if (v === 0) { g.fillStyle = '#fef3c7'; for (const [x, y] of [[54, 24], [64, 22], [60, 18]]) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); } }
  return c;
}
/** A sandstone boulder, painted once (canvas units: 140 × 110). */
export function rockSprite(v) {
  const c = document.createElement('canvas'); c.width = 140; c.height = 110;
  const g = c.getContext('2d');
  const pts = v === 0 ? [[8, 104], [20, 46], [58, 14], [104, 28], [132, 104]] : v === 1 ? [[6, 104], [30, 30], [74, 10], [118, 50], [134, 104]] : [[10, 104], [16, 60], [48, 22], [92, 16], [126, 62], [132, 104]];
  g.fillStyle = '#b4532a'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
  g.fillStyle = '#8a3b1d'; g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[pts.length - 2][0], pts[pts.length - 2][1]); g.lineTo(pts[pts.length - 1][0], 104); g.lineTo(70, 104); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,220,170,0.45)'; g.lineWidth = 3;                  // layers in the sandstone
  for (const y of [56, 74, 90]) { g.beginPath(); g.moveTo(14, y); g.lineTo(126, y + 4); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
  return c;
}
/** A palm tree, painted once (canvas units: 160 × 240). */
export function palmSprite(v) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 240;
  const g = c.getContext('2d'), lean = v % 2 ? 1 : -1;
  g.strokeStyle = '#7c4a21'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(80, 236); g.quadraticCurveTo(80 + lean * 10, 140, 80 + lean * 24, 70); g.stroke();
  g.strokeStyle = '#5b3416'; g.lineWidth = 2; for (let y = 220; y > 80; y -= 12) { const x = 80 + lean * ((236 - y) / 166) ** 2 * 24; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y - 3); g.stroke(); }
  const hx = 80 + lean * 24, hy = 70;
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + (k - 3) * 0.55, len = 60 + (k % 2) * 12, ex = hx + Math.cos(a) * len, ey = hy + Math.sin(a) * len * 0.6 + 26;
    g.fillStyle = k % 2 ? '#15803d' : '#16a34a'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo((hx + ex) / 2, hy - 26, ex, ey); g.quadraticCurveTo((hx + ex) / 2, hy - 6, hx, hy + 6); g.closePath(); g.fill();
  }
  g.fillStyle = '#78350f'; for (const [x, y] of [[hx - 6, hy + 6], [hx + 5, hy + 8], [hx, hy + 12]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); }
  return c;
}
/** A sandstone spire (a hoodoo), painted once (canvas units: 120 × 320, its foot at the bottom middle). */
export function spireSprite(v) {
  const c = document.createElement('canvas'); c.width = 120; c.height = 320;
  const g = c.getContext('2d');
  const body = v % 2 ? [[24, 318], [30, 220], [22, 150], [34, 70], [48, 26], [72, 22], [86, 64], [96, 150], [88, 230], [98, 318]] : [[18, 318], [26, 240], [36, 160], [30, 96], [42, 40], [60, 18], [80, 36], [90, 100], [84, 170], [96, 250], [104, 318]];
  g.fillStyle = '#c2703d'; g.beginPath(); body.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
  g.fillStyle = '#9a4f26'; g.beginPath(); g.moveTo(60, 20); body.slice(Math.floor(body.length / 2)).forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(60, 318); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,214,170,0.5)'; g.lineWidth = 4;                 // its layers
  for (const y of [90, 140, 200, 260]) { g.beginPath(); g.moveTo(20, y); g.lineTo(100, y + 6); g.stroke(); }
  g.fillStyle = '#e8a46b'; g.beginPath(); g.ellipse(60, 22, 30, 9, 0, 0, Math.PI * 2); g.fill();      // a cap of harder rock
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); body.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
  return c;
}
/** A block of ice to pick up (canvas units: 80 × 80). */
export function iceSprite() {
  const c = document.createElement('canvas'); c.width = 80; c.height = 80;
  const g = c.getContext('2d');
  const face = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); };
  face([[10, 26], [40, 12], [70, 26], [40, 40]], '#e0f7ff');                 // the top
  face([[10, 26], [40, 40], [40, 74], [10, 60]], '#7dd3fc');                 // the left side
  face([[70, 26], [40, 40], [40, 74], [70, 60]], '#38bdf8');                 // the right side
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(16, 34); g.lineTo(16, 52); g.moveTo(46, 50); g.lineTo(60, 44); g.stroke();
  return c;
}
/** A standing pillar of an old colonnade, broken off at the top (canvas units: 80 × 300). */
/** The ruins' pale old stone (pillars, columns and walls), so they stand out from the sand and the cliffs. */
export const STONE = { lit: '#ecdab2', shade: '#cdb185', base: '#f4e6c6', line: 'rgba(130,100,62,0.5)', dark: '#b39467' };
export function pillarSprite(v) {
  const c = document.createElement('canvas'); c.width = 80; c.height = 300;
  const g = c.getContext('2d'), top = [26, 40, 18][v % 3];
  g.fillStyle = STONE.lit; g.fillRect(14, top, 52, 280 - top);
  g.fillStyle = STONE.shade; g.fillRect(44, top, 22, 280 - top);
  g.strokeStyle = STONE.line; g.lineWidth = 3; for (const x of [24, 34, 46, 56]) { g.beginPath(); g.moveTo(x, top + 6); g.lineTo(x, 276); g.stroke(); }     // its fluting
  g.fillStyle = STONE.base; g.fillRect(6, 276, 68, 22); g.fillRect(10, 268, 60, 10);                  // the base
  g.fillStyle = STONE.lit; g.beginPath(); g.moveTo(14, top); g.lineTo(26, top - 14); g.lineTo(38, top - 4); g.lineTo(50, top - 18); g.lineTo(66, top); g.closePath(); g.fill();      // the broken top
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(14, top); g.lineTo(26, top - 14); g.lineTo(38, top - 4); g.lineTo(50, top - 18); g.lineTo(66, top); g.lineTo(66, 268); g.lineTo(70, 268); g.lineTo(70, 276); g.lineTo(74, 276); g.lineTo(74, 298); g.lineTo(6, 298); g.lineTo(6, 276); g.lineTo(10, 276); g.lineTo(10, 268); g.lineTo(14, 268); g.closePath(); g.stroke();
  return c;
}

// ── desert creatures (section 4) ──
/** A scorpion side on, facing right (frame 0/1: its legs), 120×80: pincers forward, its tail curled
 *  up over its back with the sting at the top. */
export function scorpionSprite(frame) {
  const c = document.createElement('canvas'); c.width = 120; c.height = 80;
  const g = c.getContext('2d'), body = '#8a5426', lit = '#b8783a', dark = '#5a3416';
  g.lineJoin = 'round'; g.lineCap = 'round';
  // legs (four you can see), stepping
  for (let i = 0; i < 4; i++) {
    const x = 42 + i * 11, k = (i + frame) % 2 ? 4 : -4;
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(x, 56); g.lineTo(x + k - 5, 66); g.lineTo(x + k - 2, 76); g.stroke();
    g.strokeStyle = dark; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 56); g.lineTo(x + k - 5, 66); g.lineTo(x + k - 2, 76); g.stroke();
  }
  // the tail: segments curling up and forward from the back, the sting at the top
  const tail = [[34, 52, 8], [24, 44, 7.5], [20, 32, 7], [24, 21, 6.5], [33, 14, 6], [44, 12, 5.5]];
  for (const [x, y, r] of tail) { g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = lit; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#f5d090'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(49, 9); g.quadraticCurveTo(58, 10, 60, 20); g.quadraticCurveTo(54, 16, 48, 16); g.closePath(); g.fill(); g.stroke();   // the sting
  // the body
  g.fillStyle = body; g.beginPath(); g.ellipse(62, 52, 30, 10, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
  g.strokeStyle = dark; g.lineWidth = 2; for (const x of [48, 58, 68]) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x - 2, 60); g.stroke(); }
  g.fillStyle = lit; g.beginPath(); g.ellipse(60, 47, 20, 3.5, 0, 0, Math.PI * 2); g.fill();
  // the pincers
  for (const [y, s] of [[46, -1], [56, 1]]) {
    g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.moveTo(86, 52); g.lineTo(98, y); g.stroke();
    g.strokeStyle = body; g.lineWidth = 4; g.beginPath(); g.moveTo(86, 52); g.lineTo(98, y); g.stroke();
    g.fillStyle = body; g.beginPath(); g.ellipse(106, y + s * 1, 9, 5.5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(108, y + s); g.lineTo(116, y + s); g.stroke();
  }
  // eyes (a cartoon pair on top of the head)
  for (const x of [84, 90]) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, 44, 3.6, 0, Math.PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x + 1, 44, 1.7, 0, Math.PI * 2); g.fill(); }
  return c;
}
/** The sand worm's colours: sandy skin with darker rings, a red mouth ringed with teeth. */
export const WORM = { skin: '#d2a676', ring: '#9c7148', belly: '#ecd0a2', mouth: '#7f1d1d', throat: '#2a0606', tooth: '#fff7e6' };
