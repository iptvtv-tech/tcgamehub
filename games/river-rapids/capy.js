// ─────────────────────────────────────────────────────────────
//  RIVER RAPIDS 3D — the capybara at the paddle (drawing only: no rules here).
//
//  She sits on the raft facing the camera, the way a rower faces back, so you can see her face. Her mood
//  shows on it (the game sets it from what happens on the river) and her body moves with the raft:
//    calm    half-shut, easy-going eyes, a tiny smile (the river is no bother); now and then a yawn
//    focus   steering: eyes on where she is going, brows down, tongue poking out with effort
//    thrill  fast water, tongues, waterfalls: wide eyes, a big toothy grin, ears up
//    happy   a mango: eyes squeezed shut in a smile, rosy cheeks
//    scared  a rock right ahead, a crocodile, a whirlpool: wide eyes, small mouth, a bead of sweat
//    phew    a close shave: eyes wide, then relief
//    ouch    a bank bump: eyes screwed up > <
//    soggy   just after a flip: droopy eyes, ears down, dripping
//    cheer   at the landing: both paws up with the paddle, a huge grin
//  Movement: she bobs with the water, leans into turns, rows two oars (hard on the side away from a turn,
//  both slowly while cruising), blinks, twitches her ears, and the little orange on her head wobbles.
//  Units: metres (scaled by the projection's `sc`), y down, the origin at the middle of her body.
// ─────────────────────────────────────────────────────────────

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

/**
 * Draw the capybara.
 * @param o.x,o.y   screen point of her body's middle; o.sc pixels per metre
 * @param o.t       time (s); o.face her mood; o.faceT seconds the mood has shown
 * @param o.lean    -1..1 (she leans that way, with the raft's turn); o.look -1..1 (where she looks)
 * @param o.stroke  the oars: side -1/+1 (the oar pulling for a turn; 0: rowing both slowly) and k 0..1 through its stroke
 * @param o.blink   0..1 (1 = eyes shut); o.gold the Golden Capybara
 */
export function drawCapy(ctx, o) {
  const { x, y, sc, t, face, faceT = 0, lean = 0, look = 0, stroke = { side: 0, k: 0 }, blink = 0, gold = false } = o;
  const fur = gold ? '#f2a516' : '#9a6334', furHi = gold ? '#fde68a' : '#c08a55', furLo = gold ? '#b45309' : '#62391b';
  const muzzle = gold ? '#fcd34d' : '#b98150', dark = '#2a1709';
  ctx.save();
  ctx.translate(x, y); ctx.scale(sc, sc);
  const squash = face === 'ouch' ? 0.06 * Math.max(0, 1 - faceT * 3) : 0;
  ctx.rotate(lean * 0.16);
  ctx.scale(1 + squash, 1 - squash);
  const lw = (w) => (ctx.lineWidth = w);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ── the oars and her arms: two oars in oarlocks, one each side, as a rower has ──
  // Each oar is a lever through its oarlock: as her paw comes up, the blade goes down into the water.
  // Steering, she pulls hard on the oar on the side away from the turn and holds the other's blade in the
  // water; cruising, she rows both together, slowly; at the landing she lets go and waves.
  const cheer = face === 'cheer', side = stroke.side, k = stroke.k;
  const LOCK_X = 0.6, LOCK_Y = 0.16, LEVER = 1.8;
  const pull = (u) => (u < 0.6 ? lerp(0.13, -0.08, (1 - Math.cos(u / 0.6 * Math.PI)) / 2) : lerp(-0.08, 0.13, (1 - Math.cos((u - 0.6) / 0.4 * Math.PI)) / 2));
  const slow = (t * (stroke.boost ? 2.8 : 0.55)) % 1;     // (a boost: both oars, hard and fast)
  const oars = [-1, 1].map((sd) => {
    let hy, inW;
    if (cheer) { hy = 0.42 + Math.sin(t * 3 + sd) * 0.03; inW = false; }                   // let go: blades up out of the water
    else if (side === sd) { hy = pull(k); inW = k < 0.6; }                                  // the working oar
    else if (side) { hy = -0.02; inW = true; }                                              // the other, held in the water
    else { hy = pull(slow); inW = slow < 0.6; }                                             // cruising: both together
    const hand = [sd * 0.27, hy], lock = [sd * LOCK_X, LOCK_Y];
    const blade = [lock[0] + (lock[0] - hand[0]) * LEVER, lock[1] + (lock[1] - hand[1]) * LEVER];
    return { sd, hand, lock, blade, inW };
  });
  const drawOar = ({ sd, hand, lock, blade, inW }) => {
    const ang = Math.atan2(blade[1] - hand[1], blade[0] - hand[0]);
    const h0 = [hand[0] - Math.cos(ang) * 0.1, hand[1] - Math.sin(ang) * 0.1];
    ctx.strokeStyle = '#5b3313'; lw(0.055); ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(blade[0], blade[1]); ctx.stroke();
    ctx.strokeStyle = '#a0662e'; lw(0.032); ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(blade[0], blade[1]); ctx.stroke();
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.arc(h0[0], h0[1], 0.035, 0, TAU); ctx.fill();          // the grip
    ctx.save(); ctx.translate(blade[0], blade[1]); ctx.rotate(ang);
    ctx.fillStyle = '#b8752f'; ctx.beginPath(); ctx.ellipse(0.12, 0, 0.2, 0.08, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6b3d14'; lw(0.018); ctx.stroke();
    ctx.restore();
    // the oarlock: a little post on the raft's edge
    ctx.strokeStyle = '#4a2a10'; lw(0.045); ctx.beginPath(); ctx.moveTo(lock[0], lock[1] + 0.12); ctx.lineTo(lock[0], lock[1]); ctx.stroke();
    ctx.fillStyle = '#d6d3d1'; ctx.beginPath(); ctx.arc(lock[0], lock[1], 0.028, 0, TAU); ctx.fill();
    if (inW && blade[1] > 0.4) { ctx.fillStyle = 'rgba(224,251,255,.85)'; ctx.beginPath(); ctx.ellipse(blade[0] + sd * 0.08, blade[1] + 0.05, 0.22, 0.05, 0, 0, TAU); ctx.fill(); }
  };
  const drawArm = (from, to) => {
    ctx.strokeStyle = furLo; lw(cheer ? 0.16 : 0.13); ctx.beginPath(); ctx.moveTo(from[0], from[1]); ctx.quadraticCurveTo((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 0.04, to[0], to[1]); ctx.stroke();
    ctx.strokeStyle = fur; lw(cheer ? 0.12 : 0.09); ctx.stroke();
    ctx.fillStyle = furLo; ctx.beginPath(); ctx.arc(to[0], to[1], 0.06, 0, TAU); ctx.fill();   // paw
  };

  // ── body ──
  // back feet
  ctx.fillStyle = furLo;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 0.2, 0.27, 0.11, 0.07, 0, 0, TAU); ctx.fill(); }
  const bg = ctx.createRadialGradient(-0.08, -0.12, 0.02, 0, 0, 0.42);
  bg.addColorStop(0, furHi); bg.addColorStop(0.55, fur); bg.addColorStop(1, furLo);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.moveTo(0, -0.3);
  ctx.bezierCurveTo(0.24, -0.3, 0.38, -0.05, 0.36, 0.14); ctx.bezierCurveTo(0.34, 0.3, 0.18, 0.32, 0, 0.32);
  ctx.bezierCurveTo(-0.18, 0.32, -0.34, 0.3, -0.36, 0.14); ctx.bezierCurveTo(-0.38, -0.05, -0.24, -0.3, 0, -0.3); ctx.fill();
  ctx.fillStyle = gold ? 'rgba(255,247,214,.45)' : 'rgba(222,184,135,.55)';                 // belly
  ctx.beginPath(); ctx.ellipse(0, 0.1, 0.19, 0.18, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,10,.25)'; lw(0.012);                                        // a few strokes of fur
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.25 + 0.02); ctx.lineTo(Math.cos(a) * 0.34, Math.sin(a) * 0.28 + 0.05); ctx.stroke(); }

  for (const o of oars) drawOar(o);

  // ── head ──
  const bob = Math.sin(t * 7 + 0.6) * 0.012 + (face === 'soggy' ? 0.03 : 0);
  const hx = look * 0.03, hy = -0.5 + bob;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(look * 0.06 + (face === 'focus' ? -lean * 0.05 : 0));
  // ears: up when thrilled, flat when soggy or scared; a twitch now and then
  const twitch = Math.max(0, Math.sin(t * 1.3) - 0.96) * 12;
  const earUp = face === 'thrill' || face === 'cheer' ? -0.04 : face === 'soggy' || face === 'scared' ? 0.06 : 0;
  for (const sd of [-1, 1]) {
    const ex = sd * (face === 'soggy' ? 0.25 : 0.19), ey = -0.2 + earUp - (sd > 0 ? twitch * 0.02 : 0);
    ctx.fillStyle = furLo; ctx.beginPath(); ctx.ellipse(ex, ey, 0.065, 0.055, sd * (face === 'soggy' ? 0.9 : 0.3), 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a2a14'; ctx.beginPath(); ctx.ellipse(ex, ey + 0.008, 0.035, 0.028, 0, 0, TAU); ctx.fill();
  }
  // the head: big and blocky, as a capybara's is
  const hg = ctx.createLinearGradient(0, -0.24, 0, 0.2);
  hg.addColorStop(0, furHi); hg.addColorStop(0.5, fur); hg.addColorStop(1, furLo);
  ctx.fillStyle = hg; rrect(ctx, -0.24, -0.24, 0.48, 0.42, 0.16); ctx.fill();
  // the little orange on her head (it wobbles; it hops when she is thrilled)
  const hop = face === 'thrill' || face === 'cheer' ? Math.abs(Math.sin(t * 10)) * 0.05 : 0;
  const ow = Math.sin(t * 5) * 0.03 + lean * 0.04;
  ctx.save(); ctx.translate(0.02 + ow, -0.3 - hop); ctx.rotate(ow * 2);
  ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 0, 0.075, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(-0.025, -0.025, 0.022, 0, TAU); ctx.fill();
  ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(0.04, -0.075, 0.045, 0.02, -0.5, 0, TAU); ctx.fill();
  ctx.restore();
  // the muzzle: a broad, lighter snout (turned a little toward where she looks)
  const mx = look * 0.035;
  ctx.fillStyle = muzzle; rrect(ctx, -0.17 + mx, -0.04, 0.34, 0.2, 0.09); ctx.fill();
  // cheeks
  if (face === 'happy' || face === 'thrill' || face === 'cheer' || face === 'phew') {
    ctx.fillStyle = 'rgba(244,114,182,.45)';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 0.17 + mx * 0.5, 0.0, 0.05, 0.03, 0, 0, TAU); ctx.fill(); }
  }
  // eyes
  const ex = 0.11, ey = -0.1, px = look * 0.018;
  ctx.strokeStyle = dark; ctx.fillStyle = dark;
  const wideEye = (sd, big) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(sd * ex + mx * 0.3, ey, 0.058 * big, 0.064 * big, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = dark; lw(0.01); ctx.stroke();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(sd * ex + mx * 0.3 + px, ey + 0.005, 0.028 * big, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * ex + mx * 0.3 + px - 0.01, ey - 0.012, 0.009, 0, TAU); ctx.fill();
  };
  const shut = blink > 0.5;
  for (const sd of [-1, 1]) {
    const cx = sd * ex + mx * 0.3;
    if (face === 'happy' || face === 'cheer') { lw(0.022); ctx.beginPath(); ctx.arc(cx, ey + 0.02, 0.035, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else if (face === 'ouch') { lw(0.022); ctx.beginPath(); ctx.moveTo(cx - sd * 0.035, ey - 0.03); ctx.lineTo(cx + sd * 0.02, ey); ctx.lineTo(cx - sd * 0.035, ey + 0.03); ctx.stroke(); }
    else if (shut) { lw(0.018); ctx.beginPath(); ctx.moveTo(cx - 0.035, ey + 0.005); ctx.quadraticCurveTo(cx, ey + 0.02, cx + 0.035, ey + 0.005); ctx.stroke(); }
    else if (face === 'thrill' || face === 'scared' || (face === 'phew' && faceT < 0.4)) wideEye(sd, face === 'scared' ? 1.15 : 1.05);
    else if (face === 'soggy') {
      ctx.beginPath(); ctx.arc(cx, ey + 0.01, 0.024, 0, TAU); ctx.fill();
      ctx.fillStyle = fur; ctx.fillRect(cx - 0.04, ey - 0.04, 0.08, 0.042); ctx.fillStyle = dark;   // heavy lids
      lw(0.012); ctx.beginPath(); ctx.moveTo(cx - 0.035, ey + 0.002); ctx.lineTo(cx + 0.035, ey + 0.002); ctx.stroke();
    } else if (face === 'focus') {
      ctx.beginPath(); ctx.arc(cx + px, ey + 0.005, 0.03, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + px - 0.009, ey - 0.004, 0.008, 0, TAU); ctx.fill(); ctx.fillStyle = dark;
      lw(0.018); ctx.beginPath(); ctx.moveTo(cx - 0.045, ey - 0.06 + (sd > 0 ? 0.0 : 0.015)); ctx.lineTo(cx + 0.045, ey - 0.06 + (sd > 0 ? 0.015 : 0)); ctx.stroke();   // brows down
    } else {                                                     // calm: sleepy, contented (a rounded lid over the top of the eye)
      ctx.beginPath(); ctx.arc(cx + px * 0.5, ey + 0.006, 0.03, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + px * 0.5 - 0.009, ey + 0.014, 0.008, 0, TAU); ctx.fill();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(cx, ey - 0.012, 0.042, 0.026, 0, Math.PI, TAU); ctx.lineTo(cx + 0.042, ey - 0.012); ctx.fill();
      ctx.fillStyle = dark; lw(0.014); ctx.beginPath(); ctx.ellipse(cx, ey - 0.012, 0.036, 0.014, 0, 0, Math.PI); ctx.stroke();
    }
  }
  if (face === 'phew' && faceT > 0.4) {                          // relief: a puff of breath
    ctx.fillStyle = 'rgba(255,255,255,.6)'; const u = Math.min(1, (faceT - 0.4) * 2);
    ctx.beginPath(); ctx.arc(0.22 + u * 0.12, 0.08 - u * 0.04, 0.03 + u * 0.03, 0, TAU); ctx.fill();
  }
  // nostrils
  ctx.fillStyle = dark;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 0.05 + mx, 0.01, 0.022, 0.014, sd * 0.4, 0, TAU); ctx.fill(); }
  // mouth
  const my = 0.1, mcx = mx;
  ctx.strokeStyle = dark; lw(0.016);
  const yawn = face === 'calm' && (t % 9) > 8.1 ? Math.sin(((t % 9) - 8.1) / 0.9 * Math.PI) : 0;
  if (face === 'thrill' || face === 'cheer') {                   // a big toothy grin
    ctx.fillStyle = '#5b1a12'; ctx.beginPath(); ctx.moveTo(mcx - 0.09, my - 0.02); ctx.quadraticCurveTo(mcx, my + 0.11, mcx + 0.09, my - 0.02); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(mcx - 0.028, my - 0.02, 0.026, 0.035); ctx.fillRect(mcx + 0.002, my - 0.02, 0.026, 0.035);
  } else if (face === 'scared' || face === 'ouch') {
    ctx.fillStyle = '#5b1a12'; ctx.beginPath(); ctx.ellipse(mcx, my + 0.01, 0.028, face === 'ouch' ? 0.015 : 0.032, 0, 0, TAU); ctx.fill();
  } else if (yawn > 0.05) {
    ctx.fillStyle = '#5b1a12'; ctx.beginPath(); ctx.ellipse(mcx, my + 0.02, 0.04, 0.05 * yawn, 0, 0, TAU); ctx.fill();
  } else if (face === 'happy' || face === 'phew') {
    ctx.beginPath(); ctx.arc(mcx, my - 0.03, 0.05, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(mcx - 0.022, my + 0.005, 0.02, 0.025); ctx.fillRect(mcx + 0.002, my + 0.005, 0.02, 0.025);
  } else if (face === 'soggy') {
    ctx.beginPath(); ctx.arc(mcx, my + 0.04, 0.035, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
  } else if (face === 'focus') {
    ctx.beginPath(); ctx.moveTo(mcx - 0.04, my); ctx.lineTo(mcx + 0.04, my); ctx.stroke();
    ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.ellipse(mcx + 0.03 * (lean >= 0 ? 1 : -1), my + 0.018, 0.018, 0.014, 0, 0, TAU); ctx.fill();   // tongue out
  } else {                                                       // calm: a tiny contented 'w'
    ctx.beginPath(); ctx.moveTo(mcx - 0.035, my - 0.005); ctx.quadraticCurveTo(mcx - 0.018, my + 0.02, mcx, my); ctx.quadraticCurveTo(mcx + 0.018, my + 0.02, mcx + 0.035, my - 0.005); ctx.stroke();
  }
  ctx.restore();   // head

  // sweat and drips
  if (face === 'scared') {
    const d = (t * 1.5) % 1;
    ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.ellipse(hx + 0.27, hy - 0.12 + d * 0.12, 0.022, 0.032, 0, 0, TAU); ctx.fill();
  }
  if (face === 'soggy') {
    ctx.fillStyle = 'rgba(186,230,253,.9)';
    for (let i = 0; i < 4; i++) { const d = (t * 1.2 + i * 0.27) % 1, sx = [-0.22, 0.2, -0.1, 0.25][i]; ctx.beginPath(); ctx.ellipse(hx + sx, hy + 0.1 + d * 0.5, 0.016, 0.024, 0, 0, TAU); ctx.fill(); }
  }

  // arms on top: paws on the shaft
  if (cheer) { const wv = Math.sin(t * 9) * 0.06; drawArm([-0.24, -0.12], [-0.38, -0.78 + wv]); drawArm([0.24, -0.12], [0.38, -0.78 - wv]); }
  else for (const o of oars) drawArm([o.sd * 0.24, -0.12], o.hand);
  if (gold) { ctx.fillStyle = `rgba(255,247,214,${0.3 + 0.25 * Math.sin(t * 4)})`; ctx.beginPath(); ctx.ellipse(-0.12, -0.12, 0.07, 0.04, -0.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}

/** The mood the game shows when nothing in particular is happening. */
export const restingFace = (steering, turn) => (steering && Math.abs(turn) > 0.6 ? 'focus' : 'calm');
