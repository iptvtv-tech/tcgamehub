// node tools/brand/wardrobe.mjs
// Draws the Iceman's Shop outfits (assets/img/wardrobe/<id>.png): the Iceman from Magma Escape's own
// art.js, the same pose and scale as assets/img/iceman.png, with each outfit from tools/brand/outfits.js
// drawn on top. Every picture is 300 px wide at his own scale, so only the hat's height changes.
// Needs Playwright, like tools/smoke.mjs and tools/brand/render.mjs. Re-run it after changing his art
// or an outfit, and after adding one to WARDROBE in assets/js/tokens.js.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../..', import.meta.url).pathname;
const only = process.argv.find((a) => a.startsWith('--sheet='))?.slice(8);   // --sheet=<file>: also save a contact sheet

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
const page = await browser.newPage();
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.css': 'text/css' };
await page.route('http://brand.local/**', (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  try { r.fulfill({ body: readFileSync(join(ROOT, p)), contentType: TYPES[extname(p)] || 'application/octet-stream' }); } catch { r.fulfill({ status: 404, body: '' }); }
});
await page.goto('http://brand.local/404.html');

const out = await page.evaluate(async () => {
  const { drawIceman, PAL, ART_H, DRAW_H } = await import('/games/magma-escape/art.js');
  const { drawOutfit, OUTFIT_IDS } = await import('/tools/brand/outfits.js');
  const st = { x: 320, y: 940, k: 8.4, stage: 3, face: 1, mode: 'idle', phase: 0, t: 0.3, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 };
  const a = (DRAW_H * st.k) / ART_H;
  const draw = (id) => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 1200;
    const ctx = c.getContext('2d');
    drawIceman(ctx, st, PAL.ice, null);
    if (id) drawOutfit(ctx, id, st.x, st.y, a);
    return c;
  };
  const box = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1 };
  };
  const plain = box(draw(null)), scale = 300 / (plain.x1 - plain.x0 + 1);
  const pics = {};
  for (const id of OUTFIT_IDS) {
    const c = draw(id), b = box(c);
    const x0 = Math.min(b.x0, plain.x0), x1 = Math.max(b.x1, plain.x1), y0 = Math.min(b.y0, plain.y0), y1 = plain.y1;
    const o = document.createElement('canvas'); o.width = Math.round((x1 - x0 + 1) * scale); o.height = Math.round((y1 - y0 + 1) * scale);
    const g = o.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, o.width, o.height);
    pics[id] = { url: o.toDataURL('image/png'), w: o.width, h: o.height };
  }
  return pics;
});
mkdirSync(join(ROOT, 'assets/img/wardrobe'), { recursive: true });
for (const [id, p] of Object.entries(out)) writeFileSync(join(ROOT, `assets/img/wardrobe/${id}.png`), Buffer.from(p.url.split(',')[1], 'base64'));
if (only) {
  await page.setContent(`<body style="margin:0;background:#0b0b1a;display:flex;gap:18px;padding:18px;align-items:flex-end">${Object.entries(out).map(([id, p]) => `<figure style="margin:0;text-align:center;color:#e0f2fe;font:14px system-ui"><img src="${p.url}" width="150"><figcaption>${id}</figcaption></figure>`).join('')}</body>`);
  await page.setViewportSize({ width: 1500, height: 320 });
  await page.screenshot({ path: only, fullPage: true });
}
await browser.close();
console.log(`wrote assets/img/wardrobe/ (${Object.entries(out).map(([id, p]) => `${id} ${p.w}×${p.h}`).join(', ')})`);
