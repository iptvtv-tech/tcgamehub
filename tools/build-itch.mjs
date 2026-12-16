#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BUILD FOR ITCH.IO — one game as a stand-alone HTML5 ZIP for its itch.io page.
//
//    node tools/build-itch.mjs neon-snake            → dist/itch/neon-snake.zip
//    node tools/build-itch.mjs neon-snake --check    → build in memory and check it, write nothing
//
//  itch.io plays a ZIP with index.html at the top, from its own address (*.itch.zone), and
//  turns away absolute paths. A game page here loads the shared engine from ../../assets/,
//  so the ZIP keeps the site's folders (games/<id>/, assets/) and its index.html is the
//  game's own page with <base href="games/<id>/">: every path in the game then resolves
//  exactly as it does on tcarcade.com.
//  The page is marked <html data-build="itch" data-game="<id>">, which switches on embed
//  mode (engine.js: no links, no Tokens, no Shop) and counts plays as /itch/<id>
//  (stats.js). The page text below the game, the footer and the site's icons are left out.
//  Scores still go to the TC Arcade leaderboard (Supabase, HTTPS).
//
//  itch.io's limits (itch.io/docs/creators/html5): index.html at the top, at most 1,000
//  files, 500 MB in all, 200 MB a file, paths under 240 characters, relative paths only.
//  checkZip() below holds the build to them; tools/check-itch.mjs runs it in the tests.
//  dist/ is not part of the site (.gitignore).
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = /(\.mjs$|^og\.jpg$|^index\.html$)/;                // tests, bench, checkers, the share picture and the site page stay home

/** Every file the game's modules import, followed from games/<id>/game.js (static imports). */
function moduleGraph(id) {
  const seen = new Set(), todo = [path.join(ROOT, 'games', id, 'game.js'), path.join(ROOT, 'assets/js/theme-boot.js')];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    if (!fs.existsSync(f)) throw new Error(`missing import: ${path.relative(ROOT, f)}`);
    seen.add(f);
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g)) {
      const spec = m[1] || m[2];
      if (spec.startsWith('.')) todo.push(path.resolve(path.dirname(f), spec));
    }
  }
  return [...seen];
}

/** The files of the ZIP: { name, data } with names relative to the ZIP's top. */
export function itchFiles(id) {
  const gameDir = path.join(ROOT, 'games', id);
  if (!fs.existsSync(path.join(gameDir, 'game.js'))) throw new Error(`no game "${id}"`);
  const files = new Map();
  const add = (abs) => { const rel = path.relative(ROOT, abs).split(path.sep).join('/'); if (!files.has(rel)) files.set(rel, fs.readFileSync(abs)); };
  const addDir = (dir, noJs = false) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) addDir(p, noJs); else if (!SKIP.test(e.name) && !(noJs && /\.js$/.test(e.name))) add(p); } };

  const graph = moduleGraph(id);
  graph.forEach(add);
  // every game folder the game borrows from (Avalanche Run draws its Iceman with Magma Escape's art.js):
  // its pictures and sounds, but only the scripts the game imports (bot.js and friends stay home)
  for (const g of new Set(graph.map((f) => path.relative(path.join(ROOT, 'games'), f).split(path.sep)).filter((p) => p.length > 1 && p[0] !== '..').map((p) => p[0]))) addDir(path.join(ROOT, 'games', g), true);
  addDir(path.join(ROOT, 'assets/css'));
  addDir(path.join(ROOT, 'assets/img'));                 // avatars, wardrobe, cameos (small; the title screen shows the player's avatar)

  // index.html: the game's own page, pointed at its folder, without the site around it
  let html = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
  html = html
    .replace(/<html lang="en">/, `<html lang="en" data-build="itch" data-game="${id}">`)
    .replace(/<head>\n/, `<head>\n  <base href="games/${id}/">\n`)
    .replace(/\s*<link rel="(?:icon|manifest|apple-touch-icon)"[^>]*>/g, '')
    .replace(/\s*<link rel="canonical"[^>]*>/g, '')
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '<noscript><p style="padding:2em">This game needs JavaScript switched on.</p></noscript>')
    .replace(/\s*<section class="game-info[\s\S]*?<\/section>(?=\s*(?:<footer|<script))/, '')
    .replace(/\s*<footer[\s\S]*?<\/footer>/, '');
  files.set('index.html', Buffer.from(html));
  return files;
}

/** itch.io's HTML5 rules, as a list of problems (empty = fine). */
export function checkZip(files) {
  const out = [];
  const names = [...files.keys()];
  if (!files.has('index.html')) out.push('no index.html at the top');
  if (names.length > 1000) out.push(`${names.length} files (itch.io takes at most 1,000)`);
  const total = [...files.values()].reduce((a, b) => a + b.length, 0);
  if (total > 500e6) out.push(`${(total / 1e6).toFixed(0)} MB in all (at most 500 MB)`);
  for (const [n, d] of files) {
    if (d.length > 200e6) out.push(`${n} is over 200 MB`);
    if (n.length >= 240) out.push(`path too long: ${n}`);
    if (/[^\x20-\x7e]/.test(n)) out.push(`non-ASCII file name: ${n}`);
  }
  // every path the pages and modules use must be relative and inside the ZIP
  for (const [n, d] of files) {
    if (!/\.(html|js|css)$/.test(n)) continue;
    const src = d.toString('utf8'), base = n === 'index.html' ? (src.match(/<base href="([^"]+)"/) || [])[1] || '' : path.posix.dirname(n) + '/';
    const refs = [];
    if (n.endsWith('.html')) for (const m of src.matchAll(/\s(?:src|href)="([^"#]+)"/g)) refs.push(m[1]);
    if (n.endsWith('.js')) for (const m of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]/g)) refs.push(m[1]);
    for (const r of refs) {
      if (/^(https?:|data:|mailto:)/.test(r)) continue;
      if (r.startsWith('/')) { out.push(`${n}: absolute path ${r}`); continue; }
      if (n === 'index.html' && r === `games/${files.__id}/`) continue;   // the <base> itself
      const target = path.posix.normalize(path.posix.join(base, r));
      if (target.startsWith('..')) out.push(`${n}: ${r} leaves the ZIP`);
      else if (!files.has(target) && !files.has(target.replace(/\/$/, '') + '/index.html')) out.push(`${n}: ${r} is not in the ZIP`);
    }
  }
  if (/<a\s[^>]*href=/i.test(files.get('index.html')?.toString() || '')) out.push('index.html still has a link');
  return out;
}

// ── a small ZIP writer (deflate, fixed dates so the same game gives the same file) ──
export function zip(files) {
  const local = [], central = [];
  let offset = 0;
  const DOS_TIME = 0, DOS_DATE = (2026 - 1980) << 9 | 1 << 5 | 1;
  for (const [name, data] of [...files].sort(([a], [b]) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a < b ? -1 : 1))) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = zlib.deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const crc = zlib.crc32(data) >>> 0;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(useDeflate ? 8 : 0, 8); head.writeUInt16LE(DOS_TIME, 10); head.writeUInt16LE(DOS_DATE, 12);
    head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26); head.writeUInt16LE(0, 28);
    local.push(head, nameBuf, body);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
    c.writeUInt16LE(useDeflate ? 8 : 0, 10); c.writeUInt16LE(DOS_TIME, 12); c.writeUInt16LE(DOS_DATE, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(nameBuf.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nameBuf);
    offset += head.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, cd, end]);
}

export function build(id) {
  const files = itchFiles(id);
  Object.defineProperty(files, '__id', { value: id });
  return { files, problems: checkZip(files) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [id, ...flags] = process.argv.slice(2);
  if (!id) { console.error('Usage: node tools/build-itch.mjs <game-id> [--check]'); process.exit(2); }
  const { files, problems } = build(id);
  if (problems.length) { console.error(`✗ ${id}:\n  ${problems.join('\n  ')}`); process.exit(1); }
  const size = [...files.values()].reduce((a, b) => a + b.length, 0);
  if (flags.includes('--check')) { console.log(`✓ ${id}: ${files.size} files, ${(size / 1024).toFixed(0)} KB`); process.exit(0); }
  const out = path.join(ROOT, 'dist/itch', `${id}.zip`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const z = zip(files);
  fs.writeFileSync(out, z);
  console.log(`✓ ${path.relative(ROOT, out)}: ${files.size} files, ${(size / 1024).toFixed(0)} KB unpacked, ${(z.length / 1024).toFixed(0)} KB zipped`);
}
