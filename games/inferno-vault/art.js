// ─────────────────────────────────────────────────────────────
//  INFERNO VAULT — the art (canvas, no image files). The Iceman himself, his blade, his puddle,
//  the frost shards and the fireballs are Magma Escape's own drawings (imported in game.js).
//  This file draws the vault: its stone and lava, the alcoves' shadow, the vault door, the fire
//  opals, and the Fire King's guards with their lantern beams; from section 2 the ice bridges,
//  ice statues, flame jets, heat lamps and the freeze's cold; from section 3 the cold vents, the
//  ember key and its iron gates, the locked door, brutes and sentinels. Puzzles: the crown lock (its
//  jewels, sockets and runes), levers, pressure plates and their gates, and the hidden routes'
//  cracked walls, false floors, false walls and the scratches that give them away.
// ─────────────────────────────────────────────────────────────
import { TILE, ROCK, LEDGE, LAVA, SHADOW, tileAt, GUARD_H, BEAM_Y, beamHalf, ICE_WARN, STATUE_T, JET_H, JET_P, JET_OFF, JET_WARN, LAMP_R, LAMP_HALF, lampAt, VENT_H } from './world.js';

const TAU = Math.PI * 2;
const INK = '#07050a';

// a small fixed hash, so the stone looks the same every time (cosmetic only)
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/**
 * Paint a whole level's static tiles (rock, ledges, alcoves) onto a canvas of the map's size,
 * once per level. scale = device pixels per game pixel.
 */
export function paintMap(base, scale, live = null) {
  const m = secretView(base, live);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(m.w * scale); cv.height = Math.ceil(m.h * scale);
  const g = cv.getContext('2d');
  g.scale(scale, scale);
  const gates = new Set([...(m.gates || []), ...(m.leverOn || []), ...(m.leverOff || []), ...(m.plateGates || []), ...(m.combos || []).map((g) => g.i)]);   // (switch gates too: drawSwitchGates)
  const fake = new Set(m.illusions || []), cracked = new Set(m.cracked || []), falseF = new Set(m.falseFloors || []);
  for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) {
    const i = r * m.C + c;
    if (gates.has(i) || fake.has(i)) continue;         // iron gates are drawn as they open (drawGates); false walls each frame (drawFalseWalls)
    const k = tileAt(m, c, r), x = c * TILE, y = r * TILE;
    if (k === SHADOW) drawAlcove(g, m, c, r, x, y);
    else if (k === ROCK) { drawRock(g, m, c, r, x, y); if (cracked.has(i)) drawCracks(g, c, r, x, y); else if (falseF.has(i)) drawFalseFloor(g, m, c, r, x, y); }
    else if (k === LEDGE) drawLedge(g, x, y, c, r);
  }
  for (const q of m.clues || []) drawScratch(g, q.ch, q.c * TILE + TILE / 2, q.r * TILE + TILE / 2);
  return cv;
}

/** The map as it looks now: the secrets (cracked walls, false floors) as they stand in `live` (broken
 *  ones gone), and a false wall drawn as the rock it pretends to be (so the stone round it joins up). */
function secretView(m, live) {
  if (!m.cracked?.length && !m.falseFloors?.length && !m.illusions?.length) return m;
  const t = m.t.slice();
  if (live) for (const i of [...m.cracked, ...m.falseFloors]) t[i] = live[i];
  for (const i of m.illusions) t[i] = ROCK;
  return { ...m, t };
}

// HIDDEN ROUTES (section 3): what gives a secret away to a careful eye
/** A cracked wall: the same basalt, split by a dark crack with a thread of ember light in it. */
function drawCracks(g, c, r, x, y) {
  const h = hash(c + 7, r + 3), x0 = x + 7 + h * 10;
  const pts = [[x0, y], [x0 - 4 + h * 3, y + 7], [x0 + 3, y + 12], [x0 - 2, y + 18], [x0 + 2 - h * 4, y + TILE]];
  const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const [px, py] of pts.slice(1)) g.lineTo(px, py); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  path(); g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 2.6; g.stroke();
  path(); g.strokeStyle = 'rgba(255,120,40,.35)'; g.lineWidth = 0.9; g.stroke();
  // a branch off the main crack
  g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[2][0] + 6, pts[2][1] - 3 + h * 4);
  g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 1.4; g.stroke();
}

/** A false floor: a flagstone that doesn't sit quite right (a dark seam each side, a sag in its lit edge). */
function drawFalseFloor(g, m, c, r, x, y) {
  if (tileAt(m, c, r - 1) === ROCK) return;
  g.fillStyle = 'rgba(0,0,0,.6)';
  g.fillRect(x + 1, y + 2, 1.5, TILE - 4); g.fillRect(x + TILE - 2.5, y + 2, 1.5, TILE - 4);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 4, y + 3, TILE - 8, 1.5);
  g.fillStyle = 'rgba(255,140,60,.12)'; g.fillRect(x + 5, y + 9, TILE - 10, 1);
}

/** A scratch on the back wall, left by an earlier thief: an arrow (< or >) points at a secret, a
 *  cross (?) marks a false floor. */
function drawScratch(g, ch, x, y) {
  g.save(); g.translate(x, y);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const stroke = (draw) => {
    for (const [col, w, dy] of [['rgba(0,0,0,.7)', 3, 1], ['rgba(200,180,170,.55)', 1.4, 0]]) {
      g.save(); g.translate(0, dy); g.beginPath(); draw(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore();
    }
  };
  if (ch === '?') stroke(() => { g.moveTo(-6, -6); g.lineTo(6, 6); g.moveTo(6, -6); g.lineTo(-6, 6); });
  else {
    const d = ch === '>' ? 1 : -1;
    stroke(() => { g.moveTo(-8 * d, 0); g.lineTo(8 * d, 0); g.moveTo(3 * d, -5); g.lineTo(8 * d, 0); g.lineTo(3 * d, 5); });
  }
  g.restore();
}

/** False walls, drawn each frame over everything: stone that breathes, very faintly, like heat haze;
 *  see-through when the Iceman is in it or beside it. */
export function drawFalseWalls(ctx, m, r0, r1, t, p) {
  if (!m.illusions?.length) return;
  if (!m._fakeView) m._fakeView = secretView(m, null);
  const v = m._fakeView;
  for (const i of m.illusions) {
    const c = i % m.C, r = Math.floor(i / m.C);
    if (r < r0 || r > r1) continue;
    const x = c * TILE, y = r * TILE;
    const near = p && Math.abs(p.x - (x + TILE / 2)) < TILE * 1.4 && p.y > y - 4 && p.y - 60 < y + TILE;
    ctx.globalAlpha = near ? 0.35 : 0.94 + 0.06 * Math.sin(t * 2.3 + c * 1.7 + r);
    drawRock(ctx, v, c, r, x, y);
    ctx.globalAlpha = 1;
  }
}

function drawRock(g, m, c, r, x, y) {
  const h = hash(c, r), shade = 14 + Math.floor(h * 8);
  g.fillStyle = `rgb(${shade + 10},${shade},${shade + 6})`;
  g.fillRect(x, y, TILE, TILE);
  // blocks of dark basalt, laid like a vault wall
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1;
  const off = r % 2 ? TILE / 2 : 0;
  g.beginPath(); g.moveTo(x, y + 0.5); g.lineTo(x + TILE, y + 0.5);
  g.moveTo(x + ((off + TILE / 2) % TILE) + 0.5, y); g.lineTo(x + ((off + TILE / 2) % TILE) + 0.5, y + TILE);
  g.stroke();
  if (h > 0.82) { g.fillStyle = 'rgba(255,120,40,.10)'; g.fillRect(x + 4, y + 6, 9, 2); }   // a seam of ember
  // the floor's top edge, lit by the fire below
  const above = tileAt(m, c, r - 1);
  if (above !== ROCK) {
    const lg = g.createLinearGradient(0, y, 0, y + 7);
    lg.addColorStop(0, 'rgba(255,140,60,.55)'); lg.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = lg; g.fillRect(x, y, TILE, 7);
    g.fillStyle = '#3a2a2c'; g.fillRect(x, y, TILE, 2);
  }
  const below = tileAt(m, c, r + 1);
  if (below !== ROCK) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y + TILE - 3, TILE, 3); }
}

function drawLedge(g, x, y, c, r) {
  g.fillStyle = '#3b2c2a'; g.fillRect(x, y, TILE, 8);
  g.fillStyle = '#5a4038'; g.fillRect(x, y, TILE, 2);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x, y + 8, TILE, 2);
  if (hash(c, r) > 0.5) { g.fillStyle = '#2a1e1c'; g.fillRect(x + 10, y + 3, 1.5, 4); }
}

function drawAlcove(g, m, c, r, x, y) {
  // a recess in the back wall, deep in shadow
  g.fillStyle = '#030206'; g.fillRect(x, y, TILE, TILE);
  const left = tileAt(m, c - 1, r) !== SHADOW, right = tileAt(m, c + 1, r) !== SHADOW, top = tileAt(m, c, r - 1) !== SHADOW;
  g.fillStyle = 'rgba(70,50,60,.55)';
  if (left) g.fillRect(x, y, 2, TILE);
  if (right) g.fillRect(x + TILE - 2, y, 2, TILE);
  if (top) {
    // an arch over the alcove
    g.fillStyle = '#1b1418'; g.fillRect(x, y, TILE, 4);
    g.fillStyle = 'rgba(255,140,60,.18)'; g.fillRect(x, y + 4, TILE, 1);
  }
}

/** The wall behind the floors: dark stone, pillars and the glow of fire far below. Screen space. */
export function drawBackdrop(ctx, W, vh, camY, t) {
  const g = ctx.createLinearGradient(0, 0, 0, vh);
  g.addColorStop(0, '#120a10'); g.addColorStop(1, '#2a0e0a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, vh);
  // pillars, scrolling slower than the floors
  const py = -(camY * 0.4) % 160;
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  for (const x of [70, 230, 390]) ctx.fillRect(x - 18, 0, 36, vh);
  ctx.fillStyle = 'rgba(255,120,40,.05)';
  for (let y = py; y < vh; y += 160) for (const x of [70, 230, 390]) ctx.fillRect(x - 20, y, 40, 6);
  // ember motes rising
  ctx.fillStyle = 'rgba(255,150,70,.5)';
  for (let i = 0; i < 18; i++) {
    const s = hash(i, 7), x = (s * W + Math.sin(t * 0.6 + i) * 14) % W;
    const y = vh - ((t * (18 + s * 24) + i * 53 - camY * 0.2) % (vh + 40));
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

/** Lava tiles in view (world space), with a glow above them. */
export function drawLavaTiles(ctx, m, r0, r1, t, glow) {
  for (let r = Math.max(0, r0); r <= Math.min(m.R - 1, r1); r++) for (let c = 0; c < m.C; c++) {
    if (tileAt(m, c, r) !== LAVA) continue;
    const x = c * TILE, y = r * TILE, top = tileAt(m, c, r - 1) !== LAVA;
    const lg = ctx.createLinearGradient(0, y, 0, y + TILE);
    lg.addColorStop(0, '#ffd27a'); lg.addColorStop(0.25, '#ff7a1a'); lg.addColorStop(1, '#b3200a');
    ctx.fillStyle = lg; ctx.fillRect(x, y + (top ? 5 : 0), TILE, TILE - (top ? 5 : 0));
    if (top) {
      ctx.fillStyle = '#ffb060';
      ctx.beginPath(); ctx.moveTo(x, y + 6);
      for (let i = 0; i <= 4; i++) ctx.lineTo(x + i * 6, y + 5 + Math.sin(t * 3 + c * 1.7 + i) * 1.8);
      ctx.lineTo(x + TILE, y + 9); ctx.lineTo(x, y + 9); ctx.closePath(); ctx.fill();
      if (glow) { ctx.globalAlpha = 0.5; ctx.drawImage(glow, x - 12, y - 26, TILE + 24, 40); ctx.globalAlpha = 1; }
      // a bubble now and then
      const ph = (t * 0.7 + hash(c, r)) % 1;
      if (ph < 0.25) { ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(x + 6 + hash(r, c) * 12, y + 8, 1.5 + ph * 8, 0, TAU); ctx.fill(); }
    }
  }
}

/** The vault door at the bottom of the level: round, iron, its wheel glowing with heat. */
export function drawDoor(ctx, d, t, glow, open = 0, locked = false) {
  const x = d.x, y = d.y - 34, R = 30;
  ctx.save();
  if (glow) { ctx.globalAlpha = 0.6; ctx.drawImage(glow, x - 60, y - 60, 120, 120); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#1a1416'; ctx.beginPath(); ctx.arc(x, y, R + 5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a3c3a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#6a5650'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R - 6, 0, TAU); ctx.stroke();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; ctx.fillStyle = '#7a6660'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * (R - 3), y + Math.sin(a) * (R - 3), 1.6, 0, TAU); ctx.fill(); }
  // the wheel turns as the door opens
  ctx.translate(x, y); ctx.rotate(open * Math.PI * 1.5 + Math.sin(t) * 0.04);
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke(); }
  ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  ctx.restore();
  // the threshold
  ctx.fillStyle = '#2a2024'; ctx.fillRect(x - 26, d.y - 3, 52, 3);
  if (locked) drawPadlock(ctx, x, y, t);
}

/** A fire opal: a red-orange gem with a flame inside. */
export function drawOpal(ctx, x, y, t, glow) {
  const b = Math.sin(t * 3 + x * 0.1) * 2;
  ctx.save(); ctx.translate(x, y + b);
  if (glow) { ctx.globalAlpha = 0.55; ctx.drawImage(glow, -18, -18, 36, 36); ctx.globalAlpha = 1; }
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, -2); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(-7, -2); ctx.closePath();
  const g = ctx.createLinearGradient(0, -9, 0, 8); g.addColorStop(0, '#ffd27a'); g.addColorStop(0.5, '#ff5a1a'); g.addColorStop(1, '#8a1408');
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(-3, -5); ctx.lineTo(0, -7); ctx.lineTo(-1, -2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** A guard's lantern beam (world space): a warm cone out to `reach`. */
export function drawBeam(ctx, g, t, alarmed) {
  if (g.state === 'down' || g.state === 'frozen' || g.reach <= 0) return;
  const lx = g.x + g.face * 12, ly = g.y - BEAM_Y, R = g.reach, hh = beamHalf(R);
  const flick = 0.92 + Math.sin(t * 17 + g.id) * 0.05 + Math.sin(t * 7.3 + g.id * 3) * 0.03;
  ctx.save();
  const grad = ctx.createLinearGradient(lx, 0, lx + g.face * R, 0);
  const col = alarmed ? '255,80,40' : '255,190,90';
  grad.addColorStop(0, `rgba(${col},${(0.42 * flick).toFixed(3)})`); grad.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.moveTo(lx, ly - 6); ctx.lineTo(lx + g.face * R, ly - hh); ctx.lineTo(lx + g.face * R, ly + hh); ctx.lineTo(lx, ly + 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * A fire guard: living flame in dark iron, a lantern held out in front. g = { x, y (feet), face,
 * state ('patrol'|'turn'|'alert'|'hunt'|'down'), t }. walk = its walking phase.
 */
export function drawGuard(ctx, g, t, glow, walk) {
  ctx.save(); ctx.translate(g.x, g.y);
  const brute = g.kind === 'brute', sentinel = g.kind === 'sentinel', sc = brute ? 1.22 : 1;
  if (g.state === 'down') {
    if (brute) ctx.scale(1.25, 1.25);
    // put out: an empty suit of armour, slumped, smoking
    ctx.fillStyle = '#2a2226'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -6, 15, 6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(g.face * 10, -10, 6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }
  const frozen = g.state === 'frozen';
  if (frozen) { glow = null; t = g.id * 1.7; walk = 0; }       // a statue: the flame stands still
  ctx.scale(g.face * sc, sc);
  if (sentinel) {                                                // a sentinel's halberd, upright behind it
    ctx.strokeStyle = '#4a3c3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-13, -64); ctx.stroke();
    ctx.fillStyle = '#6a5650'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-13, -72); ctx.lineTo(-9, -62); ctx.lineTo(-13, -58); ctx.lineTo(-20, -62); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const bob = g.state === 'patrol' ? Math.abs(Math.sin(walk)) * 1.5 : 0;
  const step = g.state === 'patrol' ? Math.sin(walk) * 4 : 0;
  // flame body (behind the armour)
  if (glow) { ctx.globalAlpha = 0.7; ctx.drawImage(glow, -26, -GUARD_H - 18, 52, 60); ctx.globalAlpha = 1; }
  // legs
  ctx.fillStyle = '#2b2226'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillRect(-7 + step, -14, 5, 14); ctx.strokeRect(-7 + step, -14, 5, 14);
  ctx.fillRect(2 - step, -14, 5, 14); ctx.strokeRect(2 - step, -14, 5, 14);
  ctx.translate(0, -bob);
  // the flame showing between the plates
  const fl = (a) => 0.5 + 0.5 * Math.sin(t * 13 + a);
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.moveTo(-9, -14); ctx.quadraticCurveTo(-13, -30 - fl(1) * 4, -4, -40); ctx.quadraticCurveTo(4, -34 - fl(2) * 3, 9, -40); ctx.quadraticCurveTo(13, -28, 9, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.moveTo(-4, -16); ctx.quadraticCurveTo(-6, -28, 0, -34 - fl(3) * 3); ctx.quadraticCurveTo(6, -28, 4, -16); ctx.closePath(); ctx.fill();
  // breastplate
  ctx.fillStyle = '#3a2e30'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(9, -16); ctx.lineTo(7, -32); ctx.lineTo(-7, -32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5, -24); ctx.lineTo(5, -24); ctx.stroke();
  // helmet: a dark iron pot with a glowing slit
  ctx.fillStyle = '#2b2226'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -33); ctx.lineTo(8, -33); ctx.lineTo(7, -46); ctx.quadraticCurveTo(0, -50, -7, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = g.state === 'alert' || g.state === 'hunt' ? '#ffffff' : '#ffb060';
  ctx.fillRect(-1, -42, 8, 2.4);
  if (brute) {                                                   // horns and shoulder plates
    ctx.fillStyle = '#5a4a46'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-7, -44); ctx.quadraticCurveTo(-16, -48, -15, -57); ctx.quadraticCurveTo(-11, -50, -5, -47); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -44); ctx.quadraticCurveTo(16, -48, 15, -57); ctx.quadraticCurveTo(11, -50, 5, -47); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2226';
    ctx.beginPath(); ctx.ellipse(-10, -31, 6, 4, -0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(10, -31, 6, 4, 0.3, 0, TAU); ctx.fill(); ctx.stroke();
  }
  // a crest of flame on top
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.moveTo(-4, -47); ctx.quadraticCurveTo(-2, -56 - fl(4) * 4, 2, -58); ctx.quadraticCurveTo(1, -52, 5, -47); ctx.closePath(); ctx.fill();
  // arm and lantern
  const raise = g.state === 'hunt' ? -10 : 0;
  ctx.strokeStyle = '#2b2226'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(4, -28); ctx.lineTo(11, -28 + raise * 0.5); ctx.stroke();
  ctx.fillStyle = '#1a1416'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.fillRect(9, -36 + raise, 7, 10); ctx.strokeRect(9, -36 + raise, 7, 10);
  ctx.fillStyle = '#ffe2a8'; ctx.fillRect(10.5, -34 + raise, 4, 6);
  if (glow) { ctx.globalAlpha = 0.8; ctx.drawImage(glow, -4, -50 + raise, 34, 34); ctx.globalAlpha = 1; }
  if (frozen) drawIceBlock(ctx, g.t);
  ctx.restore();
  // "!" — it has seen him
  if (g.state === 'alert') {
    const a = Math.min(1, (0.55 - g.t) * 8);
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ff3a1a'; ctx.lineWidth = 2;
    const top = (g.h || GUARD_H) * (brute ? 1.08 : 1);
    ctx.beginPath(); ctx.arc(g.x, g.y - top - 18, 10, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff3a1a'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', g.x, g.y - top - 17);
    ctx.restore();
  } else if (g.state === 'hunt' && g.lost > 0) {
    ctx.save(); ctx.fillStyle = '#ffb060'; ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('?', g.x, g.y - GUARD_H - 12); ctx.restore();
  }
}

/** A puff of steam over a guard that has just gone out (seconds since). */
export function drawGuardSmoke(ctx, g, t) {
  if (g.t > 2.5) return;
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const k = (g.t * 0.8 + i * 0.2) % 1;
    ctx.globalAlpha = (1 - k) * 0.35 * Math.max(0, 1 - g.t / 2.5);
    ctx.fillStyle = '#c8c0d0';
    ctx.beginPath(); ctx.arc(g.x + Math.sin(i * 2 + t) * 6, g.y - 12 - k * 40, 4 + k * 8, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// ── Section 2: ice, jets, lamps ──────────────────────────────

/** The ice around a frozen guard (in the guard's own space, feet at 0). left: seconds until it thaws. */
function drawIceBlock(ctx, left) {
  const thaw = left < 1.2 ? 0.5 + 0.5 * Math.sin(left * 30) : 1;
  ctx.save();
  ctx.globalAlpha = 0.62 * (0.75 + 0.25 * thaw);
  const g = ctx.createLinearGradient(0, -GUARD_H - 16, 0, 0);
  g.addColorStop(0, '#e8f7ff'); g.addColorStop(1, '#7ebce6');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(-17, -GUARD_H + 4); ctx.lineTo(-9, -GUARD_H - 16); ctx.lineTo(8, -GUARD_H - 14);
  ctx.lineTo(18, -GUARD_H + 2); ctx.lineTo(16, 0); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = '#cfe8f5'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(-12, -GUARD_H + 2); ctx.moveTo(-6, -GUARD_H - 8); ctx.lineTo(3, -GUARD_H - 9); ctx.stroke();
  if (left < STATUE_T * 0.3) {                       // cracks as it starts to thaw
    ctx.strokeStyle = 'rgba(7,5,10,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(2, -GUARD_H - 10); ctx.lineTo(-3, -30); ctx.lineTo(4, -20); ctx.lineTo(-2, -8); ctx.stroke();
  }
  ctx.restore();
}

/** Ice bridges (world space): pale blue blocks where the lava was; they crack, then blink, before they melt. */
export function drawIce(ctx, m, ice, t) {
  for (const e of ice) {
    const c = e.i % m.C, r = Math.floor(e.i / m.C), x = c * TILE, y = r * TILE;
    const warn = e.t < ICE_WARN, blink = e.t < 0.5 ? 0.55 + 0.45 * Math.sin(t * 40) : 1;
    ctx.save(); ctx.globalAlpha = blink;
    const g = ctx.createLinearGradient(0, y, 0, y + TILE);
    g.addColorStop(0, '#f2fbff'); g.addColorStop(0.35, '#bfe6f7'); g.addColorStop(1, '#5f9bd0');
    ctx.fillStyle = g; ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, TILE - 1.5, TILE - 1.5);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + TILE - 6, y + 3); ctx.stroke();
    if (warn) {
      ctx.strokeStyle = 'rgba(7,5,10,.6)'; ctx.lineWidth = 1;
      const h = hash(c, r);
      ctx.beginPath(); ctx.moveTo(x + 4 + h * 8, y + 2); ctx.lineTo(x + 10, y + 11); ctx.lineTo(x + 6 + h * 10, y + TILE - 2);
      ctx.moveTo(x + 10, y + 11); ctx.lineTo(x + TILE - 3, y + 8 + h * 6); ctx.stroke();
      // the lava showing through underneath
      ctx.fillStyle = `rgba(255,122,26,${(0.35 * (1 - e.t / ICE_WARN)).toFixed(3)})`; ctx.fillRect(x, y + TILE * 0.55, TILE, TILE * 0.45);
    }
    ctx.restore();
  }
}

/** A flame jet: an iron vent in the floor; it sputters, then roars up (state from jetState). */
export function drawJet(ctx, j, state, t, glow) {
  const x = j.x, y = j.y;
  ctx.save();
  if (state === 'on' || state === 'warn') {
    const u = (((t + j.phase) % JET_P) + JET_P) % JET_P;
    const k = state === 'on' ? Math.min(1, (u - JET_OFF - JET_WARN) / 0.12) : 0;
    const h = state === 'on' ? JET_H * (0.35 + 0.65 * k) : 8 + Math.abs(Math.sin(t * 31)) * 10;
    const fl = (a) => Math.sin(t * 23 + a) * 3;
    if (glow) { ctx.globalAlpha = state === 'on' ? 0.85 : 0.4; ctx.drawImage(glow, x - 30, y - h - 20, 60, h + 30); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#ff5a1a';
    ctx.beginPath(); ctx.moveTo(x - 10, y - 2); ctx.quadraticCurveTo(x - 13 + fl(1), y - h * 0.5, x + fl(2), y - h); ctx.quadraticCurveTo(x + 13 + fl(3), y - h * 0.5, x + 10, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb060';
    ctx.beginPath(); ctx.moveTo(x - 6, y - 2); ctx.quadraticCurveTo(x - 7 + fl(4), y - h * 0.45, x + fl(5), y - h * 0.8); ctx.quadraticCurveTo(x + 7 + fl(6), y - h * 0.45, x + 6, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath(); ctx.moveTo(x - 3, y - 2); ctx.quadraticCurveTo(x - 3, y - h * 0.3, x, y - h * 0.5); ctx.quadraticCurveTo(x + 3, y - h * 0.3, x + 3, y - 2); ctx.closePath(); ctx.fill();
  }
  // the vent
  ctx.fillStyle = '#1a1416'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.fillRect(x - 12, y - 5, 24, 5); ctx.strokeRect(x - 12, y - 5, 24, 5);
  ctx.fillStyle = state === 'frozen' ? '#8fd3f0' : state === 'off' ? '#5a2410' : '#ffb060';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 9 + i * 5, y - 4, 2.5, 3);
  if (state === 'frozen') {
    ctx.fillStyle = 'rgba(191,230,247,.9)'; ctx.strokeStyle = '#cfe8f5'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 13, y - 4); ctx.lineTo(x - 8, y - 12); ctx.lineTo(x + 2, y - 14); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 13, y - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** A heat lamp's light (world space): a warm cone swinging under it. Drawn under everything that moves. */
export function drawLampLight(ctx, l, t) {
  if (l.out > 0) return;
  const { a, hx, hy } = lampAt(l, t), R = LAMP_R;
  const flick = 0.9 + Math.sin(t * 13 + l.id) * 0.06;
  ctx.save();
  const g = ctx.createRadialGradient(hx, hy, 4, hx, hy, R);
  g.addColorStop(0, `rgba(255,200,110,${(0.4 * flick).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.sin(a - LAMP_HALF) * R, hy + Math.cos(a - LAMP_HALF) * R);
  ctx.lineTo(hx + Math.sin(a + LAMP_HALF) * R, hy + Math.cos(a + LAMP_HALF) * R);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

/** A heat lamp: a brazier on a chain from the rock above (frosted over while it is out). */
export function drawLamp(ctx, l, t, glow) {
  const { a, hx, hy } = lampAt(l, t), out = l.out > 0;
  ctx.save();
  ctx.strokeStyle = '#4a3c3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#2b2226'; ctx.fillRect(l.x - 5, l.y, 10, 3);
  ctx.translate(hx, hy); ctx.rotate(-a);
  if (!out && glow) { ctx.globalAlpha = 0.85; ctx.drawImage(glow, -20, -14, 40, 40); ctx.globalAlpha = 1; }
  // the bowl
  ctx.fillStyle = out ? '#5f9bd0' : '#3a2e30'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (out) {
    ctx.fillStyle = '#e8f7ff'; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-3, -5); ctx.lineTo(3, -4); ctx.lineTo(8, 0); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#ffe2a8'; ctx.fillRect(-6, 5, 12, 4);
    ctx.fillStyle = '#ff7a1a';
    const f = Math.sin(t * 17 + l.id) * 2;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(-4, -7 - f, 0, -9); ctx.quadraticCurveTo(4, -6 + f, 6, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ── Section 3: vents, the key, gates ─────────────────────────

/** A cold vent: a grate in the floor breathing blue mist up (it freezes him back up while he stands in it). */
export function drawVent(ctx, v, t, glow) {
  const x = v.x, y = v.y;
  ctx.save();
  if (glow) { ctx.globalAlpha = 0.45; ctx.drawImage(glow, x - 26, y - VENT_H, 52, VENT_H + 8); ctx.globalAlpha = 1; }
  for (let i = 0; i < 7; i++) {
    const k = (t * 0.6 + i / 7) % 1;
    ctx.globalAlpha = (1 - k) * 0.4;
    ctx.fillStyle = i % 2 ? '#cfe8f5' : '#8fd3f0';
    ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.3 + t * 2) * 7 * k, y - 6 - k * VENT_H, 3 + k * 7, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1a2430'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.fillRect(x - 12, y - 5, 24, 5); ctx.strokeRect(x - 12, y - 5, 24, 5);
  ctx.fillStyle = '#8fd3f0';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 9 + i * 5, y - 4, 2.5, 3);
  ctx.restore();
}

/** The ember key: an iron key with a coal glowing in its bow, bobbing. */
export function drawKey(ctx, k, t, glow) {
  const b = Math.sin(t * 2.6) * 2.5;
  ctx.save(); ctx.translate(k.x, k.y + b); ctx.rotate(-0.5);
  if (glow) { ctx.globalAlpha = 0.75 + Math.sin(t * 5) * 0.15; ctx.drawImage(glow, -24, -24, 48, 48); ctx.globalAlpha = 1; }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.fillStyle = '#6a5650';
  ctx.beginPath(); ctx.arc(-6, 0, 6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillRect(0, -2, 13, 4); ctx.strokeRect(0, -2, 13, 4);
  ctx.fillRect(8, 2, 3, 4); ctx.strokeRect(8, 2, 3, 4); ctx.fillRect(12, 2, 2, 3);
  ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.arc(-6, 0, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.arc(-7, -1, 1.2, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Iron gates and hatches (X) while they are shut: bars with a glowing lock plate. */
export function drawGates(ctx, m, r0, r1, t) {
  for (const i of m.gates) {
    const c = i % m.C, r = Math.floor(i / m.C);
    if (r < r0 || r > r1) continue;
    const x = c * TILE, y = r * TILE;
    ctx.fillStyle = 'rgba(10,8,12,.85)'; ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = '#5a4a46'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 4; k < TILE; k += 8) { ctx.moveTo(x + k, y + 1); ctx.lineTo(x + k, y + TILE - 1); ctx.moveTo(x + 1, y + k); ctx.lineTo(x + TILE - 1, y + k); }
    ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, TILE - 1.5, TILE - 1.5);
    ctx.fillStyle = `rgba(255,140,50,${(0.55 + 0.25 * Math.sin(t * 4 + c)).toFixed(3)})`;
    ctx.fillRect(x + TILE / 2 - 3, y + TILE / 2 - 3, 6, 6);
  }
}

/** A padlock on the vault door until the ember key is found. */
function drawPadlock(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y + 2);
  ctx.strokeStyle = '#8a7a74'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -8, 6, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#4a3c3a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.fillRect(-9, -8, 18, 14); ctx.strokeRect(-9, -8, 18, 14);
  ctx.fillStyle = `rgba(255,140,50,${(0.7 + 0.3 * Math.sin(t * 4)).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(0, -2, 2.5, 0, TAU); ctx.fill(); ctx.fillRect(-1, -1, 2, 5);
  ctx.restore();
}

// ── The crown lock (puzzles, section 1, 6 Dec 2026) ─────────────────
/** The crown jewels' colours: [deep, bright, pale] for 1 ruby, 2 sapphire, 3 emerald. */
export const JEWEL_COL = [null, ['#7a0a24', '#ff2a55', '#ffb0c0'], ['#0a2a7a', '#2a7bff', '#b0d0ff'], ['#06502a', '#18c06a', '#a8f0c8']];
export const JEWEL_NAME = [null, 'ruby', 'sapphire', 'emerald'];

/** A rune, drawn in strokes (size s: its half-height). flame · wave · leaf · sun · moon · eye */
export function drawRune(ctx, name, x, y, s, col, w = 2) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  if (name === 'flame') { ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.9, -s * 0.1, s * 0.5, s * 0.6); ctx.quadraticCurveTo(0, s, -s * 0.5, s * 0.6); ctx.quadraticCurveTo(-s * 0.9, -s * 0.1, 0, -s); ctx.moveTo(0, -s * 0.2); ctx.lineTo(0, s * 0.6); }
  else if (name === 'wave') { for (const dy of [-s * 0.45, s * 0.35]) { ctx.moveTo(-s, dy); ctx.quadraticCurveTo(-s * 0.5, dy - s * 0.5, 0, dy); ctx.quadraticCurveTo(s * 0.5, dy + s * 0.5, s, dy); } }
  else if (name === 'leaf') { ctx.moveTo(0, s); ctx.quadraticCurveTo(-s, 0, 0, -s); ctx.quadraticCurveTo(s, 0, 0, s); ctx.moveTo(0, s); ctx.lineTo(0, -s * 0.6); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.35, -s * 0.3); ctx.moveTo(0, s * 0.35); ctx.lineTo(s * 0.35, 0); }
  else if (name === 'sun') { ctx.arc(0, 0, s * 0.42, 0, TAU); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); } }
  else if (name === 'moon') { ctx.arc(0, 0, s * 0.85, Math.PI * 0.3, Math.PI * 1.7); ctx.arc(s * 0.35, 0, s * 0.62, Math.PI * 1.55, Math.PI * 0.45, true); }
  else { ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.9, s, 0); ctx.quadraticCurveTo(0, s * 0.9, -s, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, TAU); ctx.fill(); ctx.restore(); return; }
  ctx.stroke(); ctx.restore();
}

/** A crown jewel: a faceted gem (id 1 ruby, 2 sapphire, 3 emerald), bobbing, with its rune under it. */
export function drawJewel(ctx, x, y, id, t, glow, rune = null, size = 1) {
  const [deep, bright, pale] = JEWEL_COL[id], b = Math.sin(t * 2.6 + x * 0.07) * 2 * size, s = 10 * size;
  ctx.save(); ctx.translate(x, y + b);
  if (glow) { ctx.globalAlpha = 0.7; ctx.drawImage(glow, -s * 2.4, -s * 2.4, s * 4.8, s * 4.8); ctx.globalAlpha = 1; }
  ctx.beginPath(); ctx.moveTo(-s, -s * 0.35); ctx.lineTo(-s * 0.55, -s); ctx.lineTo(s * 0.55, -s); ctx.lineTo(s, -s * 0.35); ctx.lineTo(0, s); ctx.closePath();
  const g = ctx.createLinearGradient(0, -s, 0, s); g.addColorStop(0, pale); g.addColorStop(0.45, bright); g.addColorStop(1, deep);
  ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-s, -s * 0.35); ctx.lineTo(s, -s * 0.35); ctx.moveTo(-s * 0.3, -s); ctx.lineTo(-s * 0.45, -s * 0.35); ctx.lineTo(0, s); ctx.lineTo(s * 0.45, -s * 0.35); ctx.lineTo(s * 0.3, -s); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.8); ctx.lineTo(-s * 0.2, -s * 0.8); ctx.lineTo(-s * 0.45, -s * 0.45); ctx.closePath(); ctx.fill();
  const tw = (Math.sin(t * 5 + x) + 1) / 2;                                 // a glint
  ctx.globalAlpha = tw; ctx.fillStyle = '#ffffff'; ctx.fillRect(s * 0.35 - 1, -s * 0.75 - 4, 2, 8); ctx.fillRect(s * 0.35 - 4, -s * 0.75 - 1, 8, 2); ctx.globalAlpha = 1;
  ctx.restore();
  if (rune) drawRune(ctx, rune, x, y + s + 9 * size, 5 * size, pale, 1.6);
}

/** A socket of the crown lock: a stone plaque in the wall (at chest height over its floor), its rune
 *  carved in it; the jewel sits in it once set. */
export function drawSocket(ctx, q, set, held, t, glow) {
  const x = q.x, y = q.y - 23, [, bright, pale] = JEWEL_COL[q.id];
  ctx.save();
  ctx.fillStyle = '#2a2024'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 11, y + 16); ctx.lineTo(x - 11, y - 8); ctx.quadraticCurveTo(x, y - 20, x + 11, y - 8); ctx.lineTo(x + 11, y + 16); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a3c3a'; ctx.beginPath(); ctx.arc(x, y - 2, 7, 0, TAU); ctx.fill();
  if (set) drawJewel(ctx, x, y - 2, q.id, 0, glow, null, 0.7);
  else { ctx.strokeStyle = held ? bright : '#6a5650'; ctx.lineWidth = held ? 2 : 1.4; ctx.globalAlpha = held ? 0.6 + 0.4 * Math.sin(t * 5) : 1; ctx.beginPath(); ctx.arc(x, y - 2, 7, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  drawRune(ctx, q.rune, x, y + 10, 4.2, set ? pale : '#ffb060', 1.5);
  ctx.restore();
}

/** The Fire King's crown over the vault door: its sockets (left to right: the order, from ORDER_FROM),
 *  each with the rune of the jewel that goes there, lit once that jewel is set. */
export function drawCrownLock(ctx, d, runes, setCount, t, ordered, cryptic = false) {
  const n = runes.length, x = d.x, y = d.y - 96, w = 26 + n * 26;
  ctx.save();
  ctx.fillStyle = '#3a2a1a'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - w / 2, y + 14); ctx.lineTo(x - w / 2, y - 6);
  const pts = n + 1;
  for (let i = 0; i <= pts; i++) { const px = x - w / 2 + (w * i) / pts; ctx.lineTo(px, i % 2 ? y - 18 : y - 6); }
  ctx.lineTo(x + w / 2, y + 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffb060'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - w / 2 + 3, y + 9); ctx.lineTo(x + w / 2 - 3, y + 9); ctx.stroke();
  for (let i = 0; i < n; i++) {
    const sx = x - ((n - 1) * 26) / 2 + i * 26, lit = i < setCount;
    ctx.fillStyle = lit ? 'rgba(255,210,122,.35)' : 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(sx, y + 1, 9, 0, TAU); ctx.fill();
    if (cryptic && !lit) {                              // round 2: the order is on the rune tablets, not here
      ctx.font = '900 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255,150,60,${(0.65 + 0.35 * Math.sin(t * 3 + i)).toFixed(3)})`; ctx.fillText('?', sx, y + 1.5);
    } else drawRune(ctx, runes[i], sx, y + 1, 6, lit ? '#ffd27a' : `rgba(255,150,60,${(0.65 + 0.35 * Math.sin(t * 3 + i)).toFixed(3)})`, 1.7);
    if (ordered && i < n - 1) { ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.moveTo(sx + 12, y - 2); ctx.lineTo(sx + 15, y + 1); ctx.lineTo(sx + 12, y + 4); ctx.fill(); }
  }
  ctx.restore();
}

// ── Freeze-and-switch (puzzles, section 2) ─────────────────
/** The gates that levers and plates work: iron bars where shut (sliding up out of sight as they open),
 *  a lever gate's bars banded in the colour of its lever's side (Z amber, z blue), a plate gate's in steel,
 *  a combination gate's (round 2) in violet. */
export function drawSwitchGates(ctx, m, live, r0, r1, t) {
  const kinds = [[m.leverOn, '#c98a3a'], [m.leverOff, '#5a9ad0'], [m.plateGates, '#8a8a98'], [(m.combos || []).map((g) => g.i), '#a070d0']];   // (combination gates: violet)
  for (const [list, band] of kinds) for (const i of list || []) {
    const c = i % m.C, r = Math.floor(i / m.C);
    if (r < r0 || r > r1) continue;
    const x = c * TILE, y = r * TILE, shut = live[i] === 1;
    if (!shut) { ctx.fillStyle = 'rgba(90,80,90,.35)'; ctx.fillRect(x + 2, y, TILE - 4, 3); continue; }     // open: only the slot it slid into
    ctx.fillStyle = 'rgba(10,8,12,.9)'; ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = band; ctx.lineWidth = 3; ctx.beginPath();
    for (let k = 5; k < TILE; k += 7) { ctx.moveTo(x + k, y + 1); ctx.lineTo(x + k, y + TILE - 1); }
    ctx.stroke();
    ctx.strokeStyle = '#3a3036'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 1, y + TILE / 2); ctx.lineTo(x + TILE - 1, y + TILE / 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, TILE - 1.5, TILE - 1.5);
  }
}
/** A lever in the wall: a plate with a handle, swung back (left, its z gates open) or over (right, its Z gates open). */
export function drawLever(ctx, q, on, t, left = 0, numbered = false) {
  const x = q.x, y = q.y - 22;
  ctx.save();
  ctx.fillStyle = '#2a2024'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillRect(x - 9, y - 10, 18, 20); ctx.strokeRect(x - 9, y - 10, 18, 20);
  if (numbered) {                                     // round 2: levers numbered I, II, III over their plates
    ctx.font = '700 8px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c8b8a8'; ctx.fillText(['I', 'II', 'III', 'IV'][q.id - 1] || String(q.id), x, y - 15);
  }
  if (q.timed) {                                      // a timed lever: an hourglass on its plate, and the time left as a ring
    ctx.strokeStyle = '#d8c8a0'; ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(x - 4, y - 8); ctx.lineTo(x + 4, y - 8); ctx.lineTo(x - 4, y - 2); ctx.lineTo(x + 4, y - 2); ctx.closePath(); ctx.stroke();
    if (left > 0) {
      ctx.strokeStyle = left < 0.3 && Math.floor(t * 8) % 2 ? '#ff5a2a' : '#ffd27a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y + 4, 13, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
    }
  }
  ctx.fillStyle = on ? '#c98a3a' : '#5a9ad0'; ctx.beginPath(); ctx.arc(x, y + 4, 3, 0, TAU); ctx.fill();
  ctx.translate(x, y + 4); ctx.rotate(on ? 0.7 : -0.7);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
  ctx.strokeStyle = '#8a7a74'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
  ctx.fillStyle = on ? '#ffb060' : '#8fd3f0'; ctx.beginPath(); ctx.arc(0, -17, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}
/** A pressure plate in the floor: an iron slab, sunk and glowing while something weighs it down. */
export function drawPlate(ctx, q, pressed, held, t) {
  const x = q.x, y = q.y, sink = pressed ? 2 : 0;
  ctx.save();
  ctx.fillStyle = INK; ctx.fillRect(x - 15, y - 4, 30, 5);
  ctx.fillStyle = pressed ? '#9aa0b0' : '#6a6478'; ctx.fillRect(x - 13, y - 4 + sink, 26, 4 - sink);
  ctx.fillStyle = held ? '#cfe8f5' : pressed ? '#ffd27a' : `rgba(255,150,60,${(0.4 + 0.3 * Math.sin(t * 3)).toFixed(3)})`;
  ctx.fillRect(x - 3, y - 3 + sink, 6, 2);
  ctx.restore();
}

// ── Round 2: rune tablets ──────────────────────────────────
/** A clue as a picture: 'before' rune → rune; 'first' the rune in the first of three places; 'last' in
 *  the last. (x, y) its middle; s its scale; col the runes' colour. */
export function drawCluePicto(ctx, clue, runes, x, y, s, col) {
  const r = (id) => runes[id - 1];
  ctx.save();
  if (clue.kind === 'before') {
    drawRune(ctx, r(clue.a), x - 9 * s, y, 4 * s, col, 1.3 * s);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x - 3 * s, y); ctx.lineTo(x + 3 * s, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 3.5 * s, y); ctx.lineTo(x + 1 * s, y - 2 * s); ctx.lineTo(x + 1 * s, y + 2 * s); ctx.closePath(); ctx.fill();
    drawRune(ctx, r(clue.b), x + 9 * s, y, 4 * s, col, 1.3 * s);
  } else {
    const at = clue.kind === 'first' ? 0 : 2;
    for (let i = 0; i < 3; i++) {
      const px = x + (i - 1) * 8 * s;
      if (i === at) drawRune(ctx, r(clue.a), px, y, 3.6 * s, col, 1.3 * s);
      else { ctx.fillStyle = col; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(px, y, 1.1 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    }
  }
  ctx.restore();
}
/** A rune tablet on the back wall: a slab of dark stone with its clue carved in it; once read, the
 *  carving glows. */
export function drawTablet(ctx, q, runes, read, t, glow) {
  const x = q.x, y = q.y - 26, w = 28, h = 34;
  ctx.save();
  if (read && glow) { ctx.globalAlpha = 0.35; ctx.drawImage(glow, x - 26, y - 26, 52, 52); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#2a2226'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - w / 2, y + h / 2); ctx.lineTo(x - w / 2, y - h / 2 + 6); ctx.quadraticCurveTo(x, y - h / 2 - 4, x + w / 2, y - h / 2 + 6); ctx.lineTo(x + w / 2, y + h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2 + 3, y - h / 2 + 7, w - 6, h - 10);
  const col = read ? '#ffd27a' : `rgba(200,180,170,${(0.55 + 0.15 * Math.sin(t * 2 + x)).toFixed(3)})`;
  drawCluePicto(ctx, q.clue, runes, x, y + 2, 1, col);
  ctx.restore();
}
