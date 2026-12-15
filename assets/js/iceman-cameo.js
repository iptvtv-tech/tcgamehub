// ─────────────────────────────────────────────────────────────
//  THE ICEMAN'S CAMEOS — the site's mascot turning up in games that aren't his (Zone 7, owner's play-test,
//  15 Dec 2026: "the Iceman doesn't make an appearance in any of the zone 7 games and then he arrives in
//  game 6"). The story: he is following the Fire King's lost emerald through the jungle, so he is always
//  somewhere on the way: waiting at the treehouse, sitting by the pond, at the nest, on the landing, at
//  the waterhole. He is drawn with his own art from Magma Escape (../../games/magma-escape/art.js), so he
//  looks the same everywhere. Purely cosmetic: nothing here touches play or the score, and it uses
//  Math.random-free timing (only `t`) so the seeded games are unchanged.
// ─────────────────────────────────────────────────────────────
import { drawIceman, PAL } from '../../games/magma-escape/art.js';

/**
 * Draw the Iceman standing with his feet at (x, y).
 *   h      his height in pixels (55 = his size in his own games)
 *   t      the game's clock (seconds), for his idle sway and the cheer
 *   face   1 looks right, -1 looks left
 *   cheer  0..1: hopping and cheering (when the hero arrives)
 *   say    an optional word in a speech bubble ('GO!', 'NICE!')
 *   heat   0..1: drips in the jungle heat
 */
export function drawIcemanCameo(ctx, x, y, { h = 55, t = 0, face = 1, cheer = 0, say = '', heat = 0 } = {}) {
  const k = h / 55;
  const hop = cheer > 0 ? Math.abs(Math.sin(t * 9)) * 10 * k * cheer : 0;
  ctx.save();
  // his shadow on the ground
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 13 * k * (1 - hop / (40 * k)), 3.5 * k, 0, 0, Math.PI * 2); ctx.fill();
  drawIceman(ctx, {
    x, y: y - hop, k, stage: 3, face, mode: cheer > 0 && hop > 2 * k ? 'jump' : 'idle', phase: 0, t,
    slash: null, hurt: 0, blinkOut: false, heat, land: cheer > 0 ? Math.max(0, 1 - hop / (3 * k)) * 0.5 : 0,
  }, PAL.ice, null);
  if (heat > 0) {                                                // a drip now and then
    const d = (t * 1.3) % 1;
    ctx.fillStyle = `rgba(186,230,253,${(1 - d).toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x + 6 * k * face, y - 18 * k + d * 16 * k, 1.6 * k, 0, Math.PI * 2); ctx.fill();
  }
  if (say) {
    const bx = x + face * 30 * k, by = y - 62 * k - hop;
    ctx.font = `800 ${Math.max(9, Math.round(12 * k))}px system-ui, sans-serif`;
    const w = ctx.measureText(say).width + 12 * k, bh = 18 * k;
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx - w / 2, by - bh / 2, w, bh, 6 * k); else ctx.rect(bx - w / 2, by - bh / 2, w, bh);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - face * 6 * k, by + bh / 2 - 1); ctx.lineTo(bx - face * 14 * k, by + bh / 2 + 7 * k); ctx.lineTo(bx - face * 1 * k, by + bh / 2 - 1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0c4a6e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(say, bx, by + 0.5);
  }
  ctx.restore();
}
