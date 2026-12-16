// ─────────────────────────────────────────────────────────────
//  PLAYER CARD — a 1200×630 picture of your arcade: name, avatar (with its frame), rank, flair, the Iceman in
//  your outfit, badges, crystals, crowns and how much of the Shop you've collected. Drawn in the browser
//  from what this browser knows (nothing is sent anywhere); saved or shared as a PNG from the Shop.
//  Its background is a Shop item (CARDS in tokens.js).
// ─────────────────────────────────────────────────────────────
import { Tokens, SETS, FLAIR } from './tokens.js';
import { Store } from './storage.js';
import { Legends } from './legends.js';

const W = 1200, H = 630;
const IMG = (p) => new URL(`../img/${p}`, import.meta.url).href;
const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const FRAME_RING = { 'f-neon': ['#22d3ee'], 'f-pixel': ['#c084fc', '#7c3aed'], 'f-vine': ['#16a34a', '#4ade80'], 'f-flame': ['#f97316', '#fbbf24'],
  'f-rainbow': ['#f472b6', '#facc15', '#4ade80', '#22d3ee', '#a78bfa'], 'f-jewel': ['#10b981', '#60a5fa', '#f43f5e'] };

function background(g, card) {
  const [a, b, c] = card.swatch;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, a); bg.addColorStop(1, '#000'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, y, r, col) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, col); rg.addColorStop(1, 'transparent'); g.fillStyle = rg; g.fillRect(0, 0, W, H); };
  glow(180, 80, 520, `${b}44`); glow(1050, 560, 520, `${c}33`);
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);   // the same sprinkle every time
  if (card.id === 'c-starfield') for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.8})`; g.fillRect(r() * W, r() * H, r() < 0.1 ? 2.5 : 1.3, r() < 0.1 ? 2.5 : 1.3); }
  if (card.id === 'c-jungle') {
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() < 0.5 ? r() * 90 : H - r() * 90, s = 30 + r() * 50; g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillStyle = `rgba(22,${120 + r() * 80 | 0},60,.55)`; g.beginPath(); g.ellipse(0, 0, s, s * 0.38, 0, 0, 7); g.fill(); g.restore(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(253,224,71,.8)'; g.beginPath(); g.arc(r() * W, r() * H, 1.5 + r() * 2, 0, 7); g.fill(); }
  }
  if (card.id === 'c-lava') for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(249,115,22,${0.25 + r() * 0.4})`; g.lineWidth = 2 + r() * 4; g.beginPath(); let x = r() * W, y = H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 90; y -= 40 + r() * 50; g.lineTo(x, y); } g.stroke(); }
  if (card.id === 'c-ice') for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H, s = 10 + r() * 26; g.strokeStyle = 'rgba(224,242,254,.35)'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 3; k++) { const q = k * Math.PI / 3; g.moveTo(x - Math.cos(q) * s, y - Math.sin(q) * s); g.lineTo(x + Math.cos(q) * s, y + Math.sin(q) * s); } g.stroke(); }
  g.strokeStyle = `${b}aa`; g.lineWidth = 4; g.beginPath(); g.roundRect(14, 14, W - 28, H - 28, 26); g.stroke();
}

/** Draw the card into canvas (1200×630). Resolves when it's done (pictures loaded). */
export async function drawPlayerCard(canvas) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d'), card = Tokens.card(), [, accent, accent2] = card.swatch;
  background(g, card);
  const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.textBaseline = 'alphabetic';

  // the avatar, in its frame
  const a = Tokens.avatar(), f = Tokens.frame(), cx = 150, cy = 180, R = 86;
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#ffffff14'; g.fill(); g.clip();
  if (a.img) { const im = await load(IMG(`avatars/${a.img}.png`)); if (im) g.drawImage(im, cx - R, cy - R, 2 * R, 2 * R); }
  else { g.fillStyle = '#ffffff'; g.font = font(400, 100); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.emoji, cx, cy + 6); g.textBaseline = 'alphabetic'; }
  g.restore();
  const ring = f ? FRAME_RING[f.id] : [accent];
  ring.forEach((col, i) => { g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, R + 6, (i / ring.length) * Math.PI * 2, ((i + 1) / ring.length) * Math.PI * 2); g.stroke(); });

  // name, flair, rank
  const name = Store.name() || 'Player', fl = FLAIR.find((x) => x.id === Tokens.flair()), { rank } = Tokens.rank();
  g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = font(800, 72); g.fillText(name, 270, 170);
  if (fl && !fl.crown) { const w = g.measureText(name).width; g.font = font(400, 54); g.fillText(fl.emoji, 270 + w + 18, 166); }
  g.font = font(700, 32); g.fillStyle = accent; g.fillText(`${rank.emoji} ${rank.name}`, 272, 222);
  const crowns = Legends.crownsHeld().length;
  if (crowns) { g.fillStyle = '#7dd3fc'; g.fillText(`👑 ${crowns === 1 ? 'Frost Crown holder' : `${crowns} crowns`}`, 272 + g.measureText(`${rank.emoji} ${rank.name}`).width + 30, 222); }

  // the stats
  const sets = SETS.map((s) => Tokens.setProgress(s)), have = sets.reduce((n, p) => n + p.have, 0), all = sets.reduce((n, p) => n + p.items.length, 0);
  const stats = [
    ['🏅', Store.achCount(), 'badges'],
    ['💎', Legends.eggs().length, 'crystals & jewels'],
    ['📖', `${all ? Math.round(100 * have / all) : 0}%`, 'Shop collected'],
    ['🪙', Tokens.earned().toLocaleString('en-GB'), 'tokens earned'],
  ];
  stats.forEach(([ico, n, label], i) => {
    const x = 70 + i * 190, y = 330;
    g.fillStyle = '#ffffff10'; g.beginPath(); g.roundRect(x, y, 174, 150, 18); g.fill();
    g.strokeStyle = `${accent}55`; g.lineWidth = 2; g.stroke();
    g.textAlign = 'center'; g.font = font(400, 34); g.fillStyle = '#fff'; g.fillText(ico, x + 87, y + 46);
    g.font = font(800, 42); g.fillText(String(n), x + 87, y + 100);
    g.font = font(600, 19); g.fillStyle = '#ffffffb0'; g.fillText(label, x + 87, y + 132);
  });

  // the Iceman, dressed in your outfit
  const o = Tokens.outfit(), man = await load(o ? IMG(`wardrobe/${o.id}.png`) : IMG('iceman.png'));
  if (man) { const h = 380, w = h * man.width / man.height; g.drawImage(man, 1160 - w, 560 - h, w, h); }

  g.textAlign = 'left'; g.font = font(800, 30); g.fillStyle = '#fff'; g.fillText('TC ARCADE', 70, 560);
  g.font = font(500, 22); g.fillStyle = accent2; g.fillText('tcarcade.com · free browser games', 70, 590);
  return canvas;
}

/** Save the card as a PNG, or share it where the browser can share files. */
export async function shareCard(canvas, share) {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  const file = new File([blob], 'tc-arcade-card.png', { type: 'image/png' });
  if (share && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My TC Arcade card', text: 'My arcade at tcarcade.com' }); return 'shared'; } catch { return 'cancelled'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'tc-arcade-card.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
