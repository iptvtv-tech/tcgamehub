// ─────────────────────────────────────────────────────────────
//  THE JUKEBOX MACHINE — the glowing cabinet at the top of the Shop's Jukebox. While a track plays its record
//  spins, the neon arch cycles, the light bars bounce to the music (Sound.levels) and the display shows the
//  track. Idle, it glows softly and waits. Drawn on a canvas; with reduced motion it is drawn still.
// ─────────────────────────────────────────────────────────────
import { Sound } from './audio.js';

const W = 360, H = 440;
const NEON = ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#a78bfa'];
const ZONE_LABEL = ['#22d3ee', '#22d3ee', '#a78bfa', '#f472b6', '#facc15', '#60a5fa', '#fb923c', '#4ade80'];

/** Mount the machine on a canvas. Returns { set(track | null) } to say what's playing. */
export function jukeboxMachine(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d'); g.scale(dpr, dpr);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let track = null, spin = 0, last = performance.now(), raf = 0, started = 0, lv = new Array(8).fill(0);

  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (track) {
      spin += dt * Math.PI * 2 * (33 / 60);
      const l = Sound.levels(8);
      lv = lv.map((v, i) => Math.max(l[i], v - dt * 1.8));     // rise at once, fall gently
    } else lv = lv.map((v) => Math.max(0, v - dt * 1.5));
    draw(g, { track, spin, lv, t: now / 1000, since: (now - started) / 1000 });
    raf = still ? 0 : requestAnimationFrame(frame);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  // stop drawing while the machine is off screen
  new IntersectionObserver(([e]) => { if (e.isIntersecting) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  kick();
  return {
    set(t) { if (t?.id !== track?.id) started = performance.now(); track = t; kick(); },
  };
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

function draw(g, { track, spin, lv, t, since }) {
  g.clearRect(0, 0, W, H);
  const on = !!track, cx = W / 2;

  // the glow behind the cabinet
  const halo = g.createRadialGradient(cx, 170, 40, cx, 200, 230);
  halo.addColorStop(0, on ? '#f472b633' : '#a78bfa1a'); halo.addColorStop(1, '#0000');
  g.fillStyle = halo; g.fillRect(0, 0, W, H);

  // cabinet: an arch on a box
  const L = 40, R = W - 40, top = 30, base = H - 18, archY = 170;
  g.beginPath(); g.moveTo(L, base); g.lineTo(L, archY); g.arc(cx, archY, (R - L) / 2, Math.PI, 0); g.lineTo(R, base); g.closePath();
  const wood = g.createLinearGradient(L, 0, R, 0);
  wood.addColorStop(0, '#3b1d12'); wood.addColorStop(0.5, '#6b3420'); wood.addColorStop(1, '#3b1d12');
  g.fillStyle = wood; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#1a0c07'; g.stroke();

  // neon tubes round the arch, colours chasing while it plays
  for (let k = 0; k < 3; k++) {
    const rad = (R - L) / 2 - 8 - k * 11;
    for (let s = 0; s < 24; s++) {
      const a0 = Math.PI + (s / 24) * Math.PI, a1 = Math.PI + ((s + 1) / 24) * Math.PI;
      const ci = (s + k * 2 + Math.floor(on ? t * 6 : t * 0.8)) % NEON.length;
      g.strokeStyle = NEON[ci]; g.lineWidth = 6; g.lineCap = 'butt';
      g.shadowColor = NEON[ci]; g.shadowBlur = on ? 14 : 5;
      g.globalAlpha = on ? 0.95 : 0.45 + 0.15 * Math.sin(t * 1.5 + s * 0.3);
      g.beginPath(); g.arc(cx, archY, rad, a0, a1 + 0.002); g.stroke();
    }
    // the side tubes
    const x0 = cx - rad, x1 = cx + rad;
    for (const x of [x0, x1]) {
      const ci = (k * 2 + Math.floor(on ? t * 6 : t * 0.8)) % NEON.length;
      g.strokeStyle = NEON[ci]; g.shadowColor = NEON[ci];
      g.beginPath(); g.moveTo(x, archY); g.lineTo(x, 300); g.stroke();
    }
  }
  g.globalAlpha = 1; g.shadowBlur = 0;

  // the window and the record
  const wy = 150, wr = 84;
  g.save(); g.beginPath(); g.arc(cx, wy, wr, 0, Math.PI * 2); g.clip();
  const glass = g.createRadialGradient(cx - 30, wy - 40, 10, cx, wy, wr);
  glass.addColorStop(0, '#1e293b'); glass.addColorStop(1, '#020617');
  g.fillStyle = glass; g.fillRect(cx - wr, wy - wr, wr * 2, wr * 2);
  if (track?.album?.startsWith('cassette')) { drawCassette(g, cx, wy + 6, spin); g.restore(); }
  else {
  // record
  g.translate(cx, wy + 10); g.rotate(spin);
  g.fillStyle = '#0b0b0f'; g.beginPath(); g.arc(0, 0, 66, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff12'; g.lineWidth = 1;
  for (let r = 26; r < 64; r += 4) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  g.strokeStyle = '#ffffff30'; g.lineWidth = 2;                 // a shine line so you can see it turn
  g.beginPath(); g.arc(0, 0, 50, -0.4, 0.2); g.stroke();
  g.fillStyle = track ? ZONE_LABEL[track.zone] || '#22d3ee' : '#475569';
  g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0008'; g.font = '700 9px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('TC', 0, -6); g.fillText(track ? (track.zone ? `ZONE ${track.zone}` : 'CHIPTUNE') : 'ARCADE', 0, 8);
  g.fillStyle = '#e2e8f0'; g.beginPath(); g.arc(0, 0, 3, 0, Math.PI * 2); g.fill();
  g.restore();
  }
  // tonearm: rests off the record when idle, swings on when playing (a cassette doesn't need one)
  if (!track?.album?.startsWith('cassette')) {
  const armA = on ? 0.55 - Math.min(1, since / 0.8) * 0.25 : 0.62;
  g.save(); g.translate(cx + 70, wy - 50); g.rotate(armA);
  g.strokeStyle = '#cbd5e1'; g.lineWidth = 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 72); g.stroke();
  g.fillStyle = '#94a3b8'; g.fillRect(-5, 68, 10, 12);
  g.fillStyle = '#64748b'; g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
  g.restore();
  }
  // glass rim and gleam
  g.strokeStyle = '#facc15'; g.lineWidth = 4; g.beginPath(); g.arc(cx, wy, wr, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#ffffff22'; g.lineWidth = 8; g.beginPath(); g.arc(cx, wy, wr - 14, Math.PI * 1.1, Math.PI * 1.45); g.stroke();

  // the display
  const dy = 252;
  rr(g, L + 26, dy, R - L - 52, 40, 8); g.fillStyle = '#0f172a'; g.fill();
  g.strokeStyle = '#facc15aa'; g.lineWidth = 2; g.stroke();
  g.save(); rr(g, L + 30, dy + 2, R - L - 60, 36, 6); g.clip();
  g.textAlign = 'left'; g.font = '700 10px system-ui, sans-serif'; g.fillStyle = on ? '#f472b6' : '#64748b';
  g.fillText(on ? '♪ NOW PLAYING' : 'PICK A TRACK BELOW', L + 36, dy + 15);
  if (on) {
    g.font = '700 15px system-ui, sans-serif'; g.fillStyle = '#fde68a';
    const text = track.name, w = g.measureText(text).width, room = R - L - 72;
    const x = w <= room ? L + 36 : L + 36 - ((since * 40) % (w + 60)) + (since < 1.2 ? (1.2 - since) * 40 : 0);
    g.fillText(text, x, dy + 33); if (w > room) g.fillText(text, x + w + 60, dy + 33);
  } else { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#94a3b8'; g.fillText('🪙 Insert token', L + 36, dy + 33); }
  g.restore();

  // light bars (they bounce to the music)
  const by = 304, bh = 86, n = lv.length, bw = (R - L - 60) / n;
  rr(g, L + 22, by - 4, R - L - 44, bh + 8, 10); g.fillStyle = '#1a0c07'; g.fill();
  for (let i = 0; i < n; i++) {
    const x = L + 30 + i * bw, v = on ? Math.max(0.08, lv[i]) : 0.06 + 0.04 * Math.sin(t * 2 + i);
    const col = NEON[i % NEON.length], hgt = Math.round(v * (bh - 6));
    g.fillStyle = '#ffffff0a'; rr(g, x + 2, by + 2, bw - 4, bh - 4, 5); g.fill();
    g.shadowColor = col; g.shadowBlur = on ? 12 : 0;
    g.fillStyle = col; rr(g, x + 2, by + bh - 2 - hgt, bw - 4, hgt, 5); g.fill();
    g.shadowBlur = 0;
  }

  // the base and the coin slot
  rr(g, L + 6, H - 34, R - L - 12, 16, 4); g.fillStyle = '#2a140c'; g.fill();
  g.fillStyle = '#facc15'; rr(g, cx - 14, H - 30, 28, 6, 3); g.fill();
}

/** The Christmas Oldies cassette, seen through the window: a worn cream tape from the seventies with a striped
 *  label in old-fashioned lettering, a sprig of holly, and both reels turning with brown tape between them. */
function drawCassette(g, x, y, spin) {
  const w = 134, h = 86;
  g.save(); g.translate(x, y); g.rotate(-0.06);
  // the shell: cream plastic, gone a little yellow with age
  const shell = g.createLinearGradient(0, -h / 2, 0, h / 2);
  shell.addColorStop(0, '#efe3c4'); shell.addColorStop(1, '#d6c59c');
  rr(g, -w / 2, -h / 2, w, h, 7); g.fillStyle = shell; g.fill(); g.strokeStyle = '#6b4f2a'; g.lineWidth = 2; g.stroke();
  // the label: paper with seventies stripes across the bottom
  const lx = -w / 2 + 7, ly = -h / 2 + 6, lw = w - 14, lh = 44;
  rr(g, lx, ly, lw, lh, 4); g.fillStyle = '#fbf3dc'; g.fill();
  g.save(); rr(g, lx, ly, lw, lh, 4); g.clip();
  ['#c2410c', '#ea580c', '#d97706', '#a16207', '#7c2d12'].forEach((c, k) => { g.fillStyle = c; g.fillRect(lx, ly + 27 + k * 3.4, lw, 3.4); });
  g.restore();
  g.textAlign = 'center';
  g.fillStyle = '#7f1d1d'; g.font = 'italic 700 15px Georgia, "Times New Roman", serif';
  g.fillText('Xmas Oldies', 0, ly + 17);
  g.fillStyle = '#14532d'; g.font = '700 6.5px Georgia, serif';
  g.fillText('EDISON RECORDINGS · 1904–1925', 0, ly + 25);
  for (const hx of [-52, 52]) {                                   // holly in the label's corners
    const hy = ly + 11;
    g.fillStyle = '#166534'; g.beginPath(); g.ellipse(hx - 3.5, hy, 4.5, 2.3, -0.5, 0, Math.PI * 2); g.ellipse(hx + 3.5, hy, 4.5, 2.3, 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b91c1c'; g.beginPath(); g.arc(hx, hy + 1, 2, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fbf3dc'; g.font = '700 6px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('C-60', lx + lw - 4, ly + lh - 3);
  // the reel window, smoked plastic, with tape running between the reels
  rr(g, -36, 10, 72, 22, 11); g.fillStyle = '#2b1d12'; g.fill(); g.strokeStyle = '#6b4f2a'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#4a2c17'; g.fillRect(-22, 27, 44, 2);
  for (const [rx, wound] of [[-21, 9.5], [21, 6.5]]) {
    g.save(); g.translate(rx, 21); g.rotate(spin * 1.6);
    g.fillStyle = '#5b3a1e'; g.beginPath(); g.arc(0, 0, wound, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f1e6c8'; g.beginPath(); g.arc(0, 0, 5.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b1d12'; for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.fillRect(-0.9, 2.3, 1.8, 2.6); }
    g.restore();
  }
  // screws and the worn edge at the bottom
  g.fillStyle = '#8a6a3a'; for (const [sx, sy] of [[-w / 2 + 5, -h / 2 + 5], [w / 2 - 5, -h / 2 + 5], [-w / 2 + 5, h / 2 - 5], [w / 2 - 5, h / 2 - 5]]) { g.beginPath(); g.arc(sx, sy, 1.8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#b8a67c'; g.beginPath(); g.moveTo(-34, h / 2); g.lineTo(-28, h / 2 - 7); g.lineTo(28, h / 2 - 7); g.lineTo(34, h / 2); g.fill();
  // a warm, old-photo wash over the whole tape
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f5deb3'; rr(g, -w / 2, -h / 2, w, h, 7); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.restore();
}
