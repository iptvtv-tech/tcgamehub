// The Iceman's zone-tile cameos (Iceman extras, owner's go-ahead 12 Dec 2026): on the home page he waves
// from the back of each zone's tile, dressed for the zone. Drawn in his own local units, like the Shop
// outfits in outfits.js (feet at 0,0, facing right, the flat top of his head at y = -100, his eyes at
// y = -76, his shoulders at y = -48, his free hand at about (-48, -38)). tools/brand/cameos.mjs draws him
// with Magma Escape's art.js, calls drawCameo() on top and saves assets/img/cameos/<id>.png.
// The cameo for each zone is named in ZONES (assets/js/games.js, `cameo`). Never gold.
const INK = '#0a1020';
const TAU = Math.PI * 2;
function poly(ctx, pts, fill, line = 2.4) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, fill, line = 2.2, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fillStyle = fill; ctx.fill();
  if (line) { ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.stroke(); }
}
function leaf(ctx, x, y, len, rot, fill = '#22c55e') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0); ctx.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(len * 0.1, 0); ctx.lineTo(len * 0.85, 0); ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.restore();
}
/** Lenses over both eyes (3D glasses, a visor): x of each eye -9 and 13. */
function lenses(ctx, fillL, fillR, rimFill = '#111827') {
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-27, -80); ctx.lineTo(-20, -79); ctx.moveTo(1, -79); ctx.lineTo(4, -79); ctx.moveTo(25, -79); ctx.lineTo(29, -81); ctx.stroke();
  [[-9, fillL], [13, fillR]].forEach(([x, f]) => {
    ctx.beginPath(); ctx.roundRect(x - 11, -86, 22, 15, 3); ctx.fillStyle = rimFill; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - 8.5, -83.5, 17, 10, 2); ctx.fillStyle = f; ctx.fill();
  });
}

const CAMEOS = {
  // Zone 1 Arcade Classics: a backwards red cap, and a little joystick in his free hand
  'zone-1'(ctx) {
    ctx.beginPath(); ctx.moveTo(-26, -99); ctx.bezierCurveTo(-26, -126, 26, -126, 26, -99); ctx.closePath();
    ctx.fillStyle = '#dc2626'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    poly(ctx, [-24, -102, -46, -99, -46, -94, -24, -96], '#b91c1c');                       // the peak, turned to the back
    ellipse(ctx, 0, -119, 3, 2.2, '#fca5a5', 1.4);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TC', 5, -105);
    poly(ctx, [-60, -36, -38, -36, -38, -28, -60, -28], '#1f2937');                         // joystick base
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-49, -36); ctx.lineTo(-53, -52); ctx.stroke();
    ellipse(ctx, -53, -55, 5.5, 5.5, '#ef4444', 2);
    ellipse(ctx, -43, -32, 2.2, 2.2, '#facc15', 1);
  },
  // Zone 2 Hard Mode: a red sweatband with its knot flying, and a wristband
  'zone-2'(ctx) {
    ctx.beginPath(); ctx.roundRect(-29, -97, 58, 10, 3); ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-26, -92); ctx.lineTo(26, -92); ctx.stroke();
    poly(ctx, [-29, -95, -44, -104, -40, -94], '#dc2626', 2);
    poly(ctx, [-29, -91, -46, -88, -40, -84], '#dc2626', 2);
    ellipse(ctx, 22, -66, 2.5, 4, '#e0f2fe', 1.2);                                         // a bead of sweat
    ctx.beginPath(); ctx.roundRect(-52, -44, 12, 9, 2); ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  },
  // Zone 3 Master Class: red-and-cyan 3D glasses
  'zone-3'(ctx) { lenses(ctx, '#ef4444cc', '#22d3eecc', '#f8fafc'); },
  // Zone 4 Ultra: a glowing neon visor
  'zone-4'(ctx) {
    ctx.save(); ctx.shadowColor = '#f0abfc'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(-31, -88); ctx.quadraticCurveTo(0, -94, 31, -88); ctx.lineTo(29, -72); ctx.quadraticCurveTo(0, -66, -29, -72); ctx.closePath();
    const g = ctx.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, '#ec4899'); g.addColorStop(0.5, '#a855f7'); g.addColorStop(1, '#22d3ee');
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#fdf4ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-22, -84); ctx.lineTo(14, -86); ctx.stroke();
  },
  // Zone 5 Beyond: a space-helmet bubble round his head, with a collar ring
  'zone-5'(ctx) {
    ctx.beginPath(); ctx.arc(0, -92, 58, 0, TAU); ctx.fillStyle = 'rgba(186,230,253,.18)'; ctx.fill();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -92, 58, -2.6, -1.9); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    ellipse(ctx, -30, -122, 6, 3, 'rgba(255,255,255,.7)', 0, -0.6);
    ctx.beginPath(); ctx.roundRect(-34, -50, 68, 10, 4); ctx.fillStyle = '#94a3b8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ellipse(ctx, 0, -45, 3, 3, '#22c55e', 1.2);
  },
  // Zone 6 Inferno: dripping in the heat, fanning himself with a little paper fan
  'zone-6'(ctx) {
    for (const [x, y, s] of [[-28, -78, 1], [27, -70, 0.8], [-6, -50, 0.7], [18, -96, 0.6]]) {
      ctx.beginPath(); ctx.moveTo(x, y - 7 * s); ctx.quadraticCurveTo(x + 4 * s, y, x, y + 3 * s); ctx.quadraticCurveTo(x - 4 * s, y, x, y - 7 * s);
      ctx.fillStyle = '#bae6fd'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.save(); ctx.translate(-50, -40);
    for (let i = 0; i < 7; i++) {                                                         // the fan's folds
      const a0 = -Math.PI * 0.95 + i * 0.22, a1 = a0 + 0.22;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 24, a0, a1); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#fb923c' : '#fdba74'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ellipse(ctx, 0, 0, 2.5, 2.5, '#7c2d12', 1);
    ctx.restore();
  },
  // Zone 7 Emerald Wilds: a vine scarf round his neck, trailing leaves, and a big leaf for a hat
  'zone-7'(ctx) {
    leaf(ctx, -30, -100, 46, -0.35, '#16a34a');
    leaf(ctx, 30, -101, 40, Math.PI + 0.45, '#22c55e');
    ctx.beginPath(); ctx.moveTo(-6, -104); ctx.quadraticCurveTo(-2, -114, 4, -118); ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 6;                                        // the vine, twice round
    ctx.beginPath(); ctx.moveTo(-30, -50); ctx.bezierCurveTo(-10, -42, 10, -42, 30, -50); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28, -45); ctx.bezierCurveTo(-8, -38, 12, -38, 28, -46); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-30, -53); ctx.bezierCurveTo(-10, -45, 10, -45, 30, -53); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -46); ctx.bezierCurveTo(-28, -34, -38, -26, -44, -16); ctx.strokeStyle = '#15803d'; ctx.lineWidth = 5; ctx.stroke();   // the trailing end
    leaf(ctx, -26, -42, 16, 2.2); leaf(ctx, -36, -28, 16, 2.6, '#4ade80'); leaf(ctx, -44, -16, 14, 2.0); leaf(ctx, 22, -48, 14, -0.5, '#4ade80');
  },
  // Zone 8 Ember Keep (Ember Siege 3D): a heat-proof visor pushed up on his head and his chunky frost blaster
  'zone-8'(ctx) {
    ctx.beginPath(); ctx.roundRect(-30, -104, 60, 13, 6); ctx.fillStyle = '#38bdf8'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-24, -102, 48, 8, 4); ctx.fillStyle = '#e0f2fe'; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(-52, -40); ctx.rotate(-0.35);                                  // the blaster, pointing up and out
    poly(ctx, [-8, 10, -11, -18, 11, -18, 8, 10], '#2563eb');
    ctx.fillStyle = '#bae6fd'; ctx.fillRect(-10, -8, 20, 3);
    ellipse(ctx, 0, -19, 12, 5, '#e0f2fe', 2);
    ellipse(ctx, 0, -19, 7, 3, '#67e8f9', 0);
    ctx.restore();
    for (const [x, y, r] of [[-70, -78, 3], [-62, -90, 2.2], [-76, -92, 1.8]]) ellipse(ctx, x, y, r, r, '#f0f9ff', 1);   // a puff of snow from the muzzle
  },
};

export const CAMEO_IDS = Object.keys(CAMEOS);
/** Draw cameo `id` on an Iceman already drawn with drawIceman at (x, y), size factor a (face right, idle). */
export function drawCameo(ctx, id, x, y, a) {
  const f = CAMEOS[id];
  if (!f) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(a, a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  f(ctx);
  ctx.restore();
}
