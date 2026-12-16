// The Iceman's wardrobe: the Shop outfits drawn on his head, in his own local units (feet at 0,0,
// facing right, the flat top of his head at y = -100, his eyes at y = -76). tools/brand/wardrobe.mjs
// draws him with Magma Escape's art.js, then calls drawOutfit() on top, and saves the pictures.
// Never gold: gold is for the golden characters, which are crystal-only.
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
function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

const OUTFITS = {
  // dark shades over his glowing eyes, with a glint
  'o-shades'(ctx) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-26, -80); ctx.lineTo(-19, -79); ctx.moveTo(4, -79); ctx.lineTo(7, -79); ctx.moveTo(26, -79); ctx.lineTo(29, -81); ctx.stroke();
    for (const x of [-8.5, 13.5]) {
      ctx.beginPath(); ctx.roundRect(x - 11, -85, 22, 15, [3, 3, 8, 8]); ctx.fillStyle = '#111827'; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 7, -82); ctx.lineTo(x - 2, -82); ctx.lineTo(x - 6, -76); ctx.closePath(); ctx.fillStyle = '#7dd3fcbb'; ctx.fill();
    }
  },
  // a striped party cone, tipped to one side, with a pom-pom
  'o-party'(ctx) {
    ctx.save(); ctx.translate(2, -99); ctx.rotate(0.14);
    poly(ctx, [-15, 0, 15, 0, 0, -44], '#ec4899');
    ctx.save(); ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.lineTo(0, -44); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#22d3ee'; for (const y of [-8, -22, -36]) { ctx.beginPath(); ctx.moveTo(-20, y + 4); ctx.lineTo(20, y - 2); ctx.lineTo(20, y - 7); ctx.lineTo(-20, y - 1); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    poly(ctx, [-15, 0, 15, 0, 0, -44], 'transparent');
    ellipse(ctx, 0, -46, 6, 6, '#a3e635');
    ctx.restore();
  },
  // a knitted bobble hat in teal and violet
  'o-beanie'(ctx) {
    ctx.beginPath(); ctx.moveTo(-24, -94); ctx.bezierCurveTo(-24, -126, 24, -126, 24, -94); ctx.closePath();
    ctx.fillStyle = '#14b8a6'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 1.6;
    for (const x of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(x, -97); ctx.quadraticCurveTo(x * 1.1, -110, x * 0.6, -118); ctx.stroke(); }
    ctx.beginPath(); ctx.roundRect(-27, -100, 54, 11, 4); ctx.fillStyle = '#8b5cf6'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 1.4; for (let x = -22; x <= 22; x += 5) { ctx.beginPath(); ctx.moveTo(x, -98); ctx.lineTo(x, -91); ctx.stroke(); }
    ellipse(ctx, 0, -124, 7.5, 7, '#c4b5fd');
  },
  // big over-ear headphones, the band arching over his head
  'o-headphones'(ctx) {
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, -80); ctx.bezierCurveTo(-34, -128, 34, -128, 30, -80); ctx.stroke();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 4.5; ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.roundRect(s * 31 - 8, -88, 16, 24, 6); ctx.fillStyle = '#1e293b'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
      ellipse(ctx, s * 33, -76, 3.5, 7, '#22d3ee', 1.4);
    }
  },
  // a floppy red Santa hat with a white trim and bobble
  'o-santa'(ctx) {
    ctx.beginPath(); ctx.moveTo(-24, -96); ctx.bezierCurveTo(-22, -130, 10, -138, 32, -122); ctx.quadraticCurveTo(36, -112, 40, -104);
    ctx.quadraticCurveTo(26, -116, 22, -96); ctx.closePath();
    ctx.fillStyle = '#dc2626'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -104); ctx.bezierCurveTo(-10, -122, 8, -128, 20, -122); ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-29, -102, 58, 12, 6); ctx.fillStyle = '#f8fafc'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
    ellipse(ctx, 41, -101, 7, 7, '#f8fafc');
  },
  // a black tricorn with a white skull
  'o-pirate'(ctx) {
    poly(ctx, [-36, -98, -20, -104, 0, -102, 20, -104, 36, -98, 26, -112, 14, -126, 0, -122, -14, -126, -26, -112], '#111827', 2.6);
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-33, -99); ctx.lineTo(-20, -104.5); ctx.lineTo(0, -102.5); ctx.lineTo(20, -104.5); ctx.lineTo(33, -99); ctx.stroke();
    ellipse(ctx, 0, -114, 5.5, 5, '#f8fafc', 1.2);
    ctx.fillStyle = INK; ctx.fillRect(-3, -115, 2, 2); ctx.fillRect(1, -115, 2, 2);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-7, -105); ctx.lineTo(7, -110); ctx.moveTo(7, -105); ctx.lineTo(-7, -110); ctx.stroke();
  },
  // a jungle explorer's pith helmet, for the Emerald Wilds
  'o-explorer'(ctx) {
    ellipse(ctx, 0, -98, 36, 6, '#a8a29e', 2.4);
    ctx.beginPath(); ctx.moveTo(-24, -98); ctx.bezierCurveTo(-24, -130, 24, -130, 24, -98); ctx.closePath();
    ctx.fillStyle = '#d6d3d1'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#16a34a'; ctx.fillRect(-23.5, -106, 47, 6); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-23.5, -106, 47, 6);
    ellipse(ctx, 0, -122, 3.5, 2.5, '#a8a29e', 1.4);
    ctx.beginPath(); ctx.moveTo(-14, -116); ctx.quadraticCurveTo(-6, -124, 6, -122); ctx.strokeStyle = '#fafaf9'; ctx.lineWidth = 2; ctx.stroke();
  },
  // a tall top hat with a silver band, tipped a little: the wardrobe set's bonus (never sold)
  'o-tophat'(ctx) {
    ctx.save(); ctx.translate(0, -99); ctx.rotate(-0.06);
    ellipse(ctx, 0, 0, 33, 6.5, '#1e1b2e', 2.4);
    ctx.beginPath(); ctx.moveTo(-19, -1); ctx.lineTo(-17, -40); ctx.quadraticCurveTo(0, -44, 17, -40); ctx.lineTo(19, -1); ctx.quadraticCurveTo(0, 3, -19, -1); ctx.closePath();
    ctx.fillStyle = '#272338'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18.6, -9); ctx.quadraticCurveTo(0, -5, 18.6, -9); ctx.lineTo(18.2, -16); ctx.quadraticCurveTo(0, -12, -18.2, -16); ctx.closePath();
    ctx.fillStyle = '#cbd5e1'; ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ellipse(ctx, 0, -40.5, 17, 3.5, '#3b3552', 2);
    ctx.beginPath(); ctx.moveTo(-12, -34); ctx.lineTo(-11, -20); ctx.strokeStyle = '#ffffff44'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  },
  // a tall violet wizard's hat, its tip bent over, with silver stars
  'o-wizard'(ctx) {
    ctx.beginPath(); ctx.moveTo(-20, -100); ctx.quadraticCurveTo(-6, -130, -2, -150); ctx.quadraticCurveTo(10, -160, 26, -152);
    ctx.quadraticCurveTo(12, -148, 8, -138); ctx.quadraticCurveTo(14, -118, 22, -100); ctx.closePath();
    ctx.fillStyle = '#6d28d9'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
    ellipse(ctx, 0, -99, 34, 6.5, '#5b21b6', 2.4);
    star(ctx, -4, -118, 5, '#e2e8f0'); star(ctx, 8, -129, 3.5, '#e2e8f0'); star(ctx, -1, -141, 3, '#e2e8f0'); ellipse(ctx, 27, -152, 3, 3, '#e2e8f0', 1.2);
  },
};

export const OUTFIT_IDS = Object.keys(OUTFITS);
/** Draw outfit `id` on an Iceman already drawn with drawIceman at (x, y), size factor a (face right, idle). */
export function drawOutfit(ctx, id, x, y, a) {
  const f = OUTFITS[id];
  if (!f) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(a, a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  f(ctx);
  ctx.restore();
}
