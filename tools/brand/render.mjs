// node tools/brand/render.mjs [--host=tcarcade.com]
// Draws TC Arcade's mascot and home share card from code (needs Playwright, like tools/smoke.mjs):
//   assets/img/iceman.png   the Iceman, drawn by Magma Escape's own art.js (About page, 404 page)
//   assets/img/og.png       the 1200×630 share card (tools/brand/og.html), with the site's address
//   retro-vault/img/        the Retro Vault's keeper (the Iceman beside an ice arcade cabinet) and insert
//                           (the Iceman holding out a cartridge)
//   assets/img/avatars/     the crown-only Shop avatars (never sold): the Crowned Iceman (the Iceman
//                           wearing the Frost Crown), the Golden Iceman and the Frost Crown itself
// --host defaults to the address in tools/build-pages.mjs (SITE), so after the move it says tcarcade.com.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../..', import.meta.url).pathname;
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const site = /const SITE = '([^']+)'/.exec(readFileSync(join(ROOT, 'tools/build-pages.mjs'), 'utf8'))?.[1] || 'https://tcarcade.com/';
const HOST = args.host || new URL(site).host;

async function loadChromium() {
  const roots = [ROOT];
  try { roots.push(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { /* no npm */ }
  for (const r of roots) {
    try { const pw = await import(pathToFileURL(createRequire(join(r, 'x.js')).resolve('playwright')).href); return (pw.chromium ? pw : pw.default).chromium; } catch { /* next */ }
  }
  console.error('Playwright not found. Install it once:\n  npm install -g playwright && npx playwright install chromium');
  process.exit(2);
}
const chromium = await loadChromium();
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(https?|all)_proxy$/i.test(k)));
const browser = await chromium.launch({ env, args: ['--no-proxy-server'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
// serve the repo to the page from a made-up address (no server needed)
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.css': 'text/css' };
await page.route('http://brand.local/**', (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  try { r.fulfill({ body: readFileSync(join(ROOT, p)), contentType: TYPES[extname(p)] || 'application/octet-stream' }); } catch { r.fulfill({ status: 404, body: '' }); }
});
await page.goto('http://brand.local/404.html');

// 1 · the Iceman, big, cropped to his outline
const big = await page.evaluate(async () => {
  const { drawIceman, PAL } = await import('/games/magma-escape/art.js');
  const c = document.createElement('canvas'); c.width = 640; c.height = 860;
  const ctx = c.getContext('2d');
  drawIceman(ctx, { x: 320, y: 700, k: 8.4, stage: 3, face: 1, mode: 'idle', phase: 0, t: 0.3, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, PAL.ice, null);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, -x0, -y0);
  const small = document.createElement('canvas'); small.width = 300; small.height = Math.round(300 * out.height / out.width);
  const sc = small.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(out, 0, 0, small.width, small.height);
  return { big: out.toDataURL('image/png'), small: small.toDataURL('image/png') };
});
writeFileSync(join(ROOT, 'assets/img/iceman.png'), Buffer.from(big.small.split(',')[1], 'base64'));

// 2 · the crown-only Shop avatars (128×128): the Iceman's head and shoulders, the Frost Crown
const avatars = await page.evaluate(async () => {
  const { drawIceman, PAL, ART_H, DRAW_H } = await import('/games/magma-escape/art.js');
  const { crownSVG } = await import('/assets/js/eggs.js');
  const img = (svg) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); });
  const crown = await img(crownSVG({ size: 480, stones: [1, 2, 3, 4, 5, 6] }));
  const jewelCrown = await img(crownSVG({ size: 480, chapter: 2, stones: [7, 8, 9, 10, 11, 12] }));   // the Jewel Crown, all six set
  const KEEP = 166 / 180;                                   // the crown without its TC LEGENDS lettering
  const S = 128, out = {};
  const square = (draw) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; draw(g); return c.toDataURL('image/png'); };
  for (const [name, pal, crowned] of [['crowned-iceman', PAL.ice, crown], ['golden-iceman', PAL.gold, null], ['jewel-crowned-iceman', PAL.ice, jewelCrown]]) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 860;
    const ctx = c.getContext('2d');
    const st = { x: 320, y: 760, k: 8.4, stage: 3, face: 1, mode: 'idle', phase: 0, t: 0.3, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 };
    drawIceman(ctx, st, pal, null);
    const a = (DRAW_H * st.k) / ART_H, top = st.y - 100 * a;   // the flat top of his head (local y = -100)
    if (crowned) { const cw = 64 * a, ch = cw * 0.75; ctx.drawImage(crowned, 0, 0, crowned.width, crowned.height * KEEP, st.x - cw / 2, top + 4 * a - ch * 0.91, cw, ch * KEEP); }
    out[name] = square((g) => g.drawImage(c, 76, 96, 488, 488, 0, 0, S, S));   // head and shoulders
  }
  out['frost-crown'] = square((g) => g.drawImage(crown, 0, 0, crown.width, crown.height * KEEP, 6, 14 + (S - 12) * 0.75 * (1 - KEEP) / 2, S - 12, (S - 12) * 0.75 * KEEP));
  return out;
});
mkdirSync(join(ROOT, 'assets/img/avatars'), { recursive: true });
for (const [name, url] of Object.entries(avatars)) writeFileSync(join(ROOT, `assets/img/avatars/${name}.png`), Buffer.from(url.split(',')[1], 'base64'));

// 2b · the Retro Vault's pictures (retro-vault/img/): the Iceman as the Vault's keeper beside an
//      ice-carved arcade cabinet (keeper.png, the page's header), and holding out a cartridge
//      (insert.png, the empty screen before a game is picked)
const retro = await page.evaluate(async () => {
  const { drawIceman, PAL } = await import('/games/magma-escape/art.js');
  const man = (ctx, x, y, k, face) => drawIceman(ctx, { x, y, k, stage: 3, face, mode: 'idle', phase: 0, t: 0.3, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, PAL.ice, null);
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  function cabinet(ctx, cx, by, h) {           // base centre (cx, by), height h
    const w = h * 0.46, top = by - h;
    const body = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
    body.addColorStop(0, '#0e4a6e'); body.addColorStop(0.5, '#1b7fb3'); body.addColorStop(1, '#0b3a57');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, by); ctx.lineTo(cx - w / 2, top + h * 0.06); ctx.quadraticCurveTo(cx - w / 2, top, cx - w / 2 + 10, top);
    ctx.lineTo(cx + w / 2 - 10, top); ctx.quadraticCurveTo(cx + w / 2, top, cx + w / 2, top + h * 0.06); ctx.lineTo(cx + w / 2, by); ctx.closePath();
    ctx.fillStyle = body; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#bae6fd'; ctx.stroke();
    ctx.fillStyle = '#e0f2fe55'; ctx.fillRect(cx - w / 2 + 5, top + 12, 6, h - 24);            // frost down one edge
    rr(ctx, cx - w / 2 + 10, top + 10, w - 20, h * 0.12, 6); ctx.fillStyle = '#e0f7ff'; ctx.fill();   // the sign
    ctx.fillStyle = '#0c4a6e'; ctx.font = `900 ${Math.round(h * 0.07)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('RETRO', cx, top + 10 + h * 0.06);
    ctx.fillStyle = '#e0f7ff';                                                                    // icicles under it
    for (let i = 0; i < 7; i++) { const x = cx - w / 2 + 16 + i * (w - 32) / 6, l = 8 + ((i * 37) % 3) * 6; ctx.beginPath(); ctx.moveTo(x - 4, top + 10 + h * 0.12); ctx.lineTo(x + 4, top + 10 + h * 0.12); ctx.lineTo(x, top + 10 + h * 0.12 + l); ctx.fill(); }
    const sx = cx - w / 2 + 16, sy = top + h * 0.22, sw = w - 32, sh = h * 0.3, px = Math.max(3, Math.round(sw / 40));
    rr(ctx, sx - 6, sy - 6, sw + 12, sh + 12, 10); ctx.fillStyle = '#082f49'; ctx.fill();
    ctx.save(); rr(ctx, sx, sy, sw, sh, 6); ctx.clip();                                           // a little pixel game on the screen
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#fde68a'; ctx.fillRect(sx + sw * 0.7, sy + sh * 0.18, px * 3, px * 3);
    ctx.fillStyle = '#22d3ee'; for (let i = 0; i < 40; i++) { const hh = Math.round((Math.sin(i * 0.5) * 0.5 + 0.5) * 3 + 2) * px; ctx.fillRect(sx + i * px, sy + sh - hh - px * 2, px, hh); }
    ctx.fillStyle = '#e0f2fe'; ctx.fillRect(sx, sy + sh - px * 2, sw, px * 2);
    ctx.fillStyle = '#f472b6'; ctx.fillRect(sx + sw * 0.3, sy + sh - px * 6, px * 2, px * 3);
    ctx.fillStyle = '#ffffff22'; for (let y = sy; y < sy + sh; y += 3) ctx.fillRect(sx, y, sw, 1);
    ctx.restore();
    const cy = sy + sh + h * 0.06;                                                                // controls: stick and two buttons
    ctx.beginPath(); ctx.moveTo(cx - w / 2 - 8, cy + h * 0.08); ctx.lineTo(cx + w / 2 + 8, cy + h * 0.08); ctx.lineTo(cx + w / 2, cy); ctx.lineTo(cx - w / 2, cy); ctx.closePath();
    ctx.fillStyle = '#7dd3fc'; ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx - w * 0.22, cy + h * 0.04); ctx.lineTo(cx - w * 0.25, cy - h * 0.03); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(cx - w * 0.25, cy - h * 0.035, h * 0.022, 0, 7); ctx.fill();
    for (const [dx, col] of [[0.1, '#facc15'], [0.24, '#22d3ee']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx + w * dx, cy + h * 0.035, h * 0.02, h * 0.012, 0, 0, 7); ctx.fill(); }
    rr(ctx, cx - w * 0.16, cy + h * 0.2, w * 0.32, h * 0.12, 4); ctx.fillStyle = '#082f49'; ctx.fill();   // coin door
    ctx.fillStyle = '#facc15'; ctx.fillRect(cx - 3, cy + h * 0.23, 6, h * 0.05);
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.ellipse(cx, by, w * 0.75, h * 0.035, 0, Math.PI, 0); ctx.fill();   // snow drift
    ctx.restore();
  }
  function cart(ctx, x, y, w, a) {              // a grey cartridge, centre (x, y), width w, tilted a
    const h = w * 1.1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    rr(ctx, -w / 2, -h / 2, w, h, w * 0.06); ctx.fillStyle = '#9ca3af'; ctx.fill(); ctx.lineWidth = w * 0.03; ctx.strokeStyle = '#4b5563'; ctx.stroke();
    rr(ctx, -w * 0.38, -h * 0.4, w * 0.76, h * 0.52, w * 0.04); ctx.fillStyle = '#0c4a6e'; ctx.fill();
    ctx.fillStyle = '#7dd3fc'; ctx.font = `900 ${Math.round(w * 0.16)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('VAULT', 0, -h * 0.25);
    ctx.fillStyle = '#e0f2fe'; for (let i = 0; i < 5; i++) ctx.fillRect(-w * 0.3 + i * w * 0.13, -h * 0.05, w * 0.08, w * 0.08);
    ctx.fillStyle = '#6b7280'; for (let i = 0; i < 6; i++) ctx.fillRect(-w * 0.36 + i * w * 0.14, h * 0.2, w * 0.06, h * 0.22);
    ctx.restore();
  }
  const trim = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return o;
  };
  const fit = (c, w) => { const o = document.createElement('canvas'); o.width = w; o.height = Math.round(w * c.height / c.width); const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/png'); };
  const k = document.createElement('canvas'); k.width = 900; k.height = 760; const kc = k.getContext('2d');
  cabinet(kc, 270, 720, 640); man(kc, 640, 720, 7.6, -1);
  const s = document.createElement('canvas'); s.width = 760; s.height = 760; const sc = s.getContext('2d');
  man(sc, 330, 720, 7.6, 1); cart(sc, 560, 520, 170, 0.12);
  return { keeper: fit(trim(k), 520), insert: fit(trim(s), 360) };
});
for (const [name, url] of Object.entries(retro)) writeFileSync(join(ROOT, `retro-vault/img/${name}.png`), Buffer.from(url.split(',')[1], 'base64'));

// 3 · the share card
const html = readFileSync(join(ROOT, 'tools/brand/og.html'), 'utf8').replace('src="ICEMAN_SRC"', () => `src="${big.big}"`).replace('<b>HOST</b>', `<b>${HOST}</b>`);
await page.setContent(html);
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
await page.screenshot({ path: join(ROOT, 'assets/img/og.png') });
await browser.close();
console.log(`wrote assets/img/iceman.png, assets/img/avatars/ (${Object.keys(avatars).join(', ')}), retro-vault/img/keeper.png + insert.png and assets/img/og.png (address: ${HOST})`);
