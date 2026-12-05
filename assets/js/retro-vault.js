// Retro Vault page: catalogue, the player frame, and "bring your own ROM".
import { siteChrome, esc, whatsappLink, WA_ICON } from './site.js';
import { event } from './stats.js';
import { GAMES, SYSTEMS, systemForFile } from './retro-catalogue.js';
import { GLOBAL_ACHIEVEMENTS } from './games.js';
import { Store } from './storage.js';

siteChrome();

const $ = (id) => document.getElementById(id);
const screen = $('screen');
const cabinet = document.querySelector('.cabinet');
const hosted = GAMES.filter((g) => g.host === 'hosted');
const download = GAMES.filter((g) => g.host === 'download');
const paid = GAMES.filter((g) => g.host === 'paid');

$('count-hosted').textContent = hosted.length;
$('count-download').textContent = download.length;
$('count-systems').textContent = Object.keys(SYSTEMS).length;

// Remember the last system picked for "Your ROM" (convenience only).
const PREF = 'arcade:retro-system';
const pref = { get() { try { return localStorage.getItem(PREF) || ''; } catch { return ''; } },
               set(v) { try { localStorage.setItem(PREF, v); } catch { /* private mode */ } } };

// ── Play now (hosted) ───────────────────────────────────────────
$('hosted-grid').innerHTML = hosted.map((g) => `
  <button class="game-card" type="button" data-play="${g.id}" style="--c:${SYSTEMS[g.system].colour}">
    <div class="thumb shot cart cart-${g.system}">
      <span class="cart-label"><img src="img/${g.id}.png" alt="" width="320" height="240" loading="lazy"></span>
      <span class="sys">${esc(SYSTEMS[g.system].label)}</span>
    </div>
    <span class="play-cta">▶ Play</span>
    <div class="body">
      <h3>${esc(g.title)}</h3>
      <p>${esc(g.blurb)}</p>
      <div class="meta"><span><b>${esc(g.by)}</b> · ${g.year}</span><span>${esc(g.genre)}</span></div>
    </div>
  </button>`).join('');

document.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => playHosted(b.dataset.play, true)));

function setNowPlaying(title, meta, game) {
  $('np-title').textContent = title;
  $('np-meta').textContent = meta;
  $('np-stop').hidden = false;
  $('np-big').hidden = false;
  const share = $('np-share');
  if (game) {
    const url = new URL(`?play=${game.id}&from=wa`, location.href).href;
    share.innerHTML = `${WA_ICON} Share`;
    share.href = whatsappLink(`Play ${game.title} free in your browser on the Retro Vault: ${url}`);
    share.hidden = false;
  } else share.hidden = true;
  document.querySelectorAll('[data-play]').forEach((b) => b.classList.toggle('current', b.dataset.play === game?.id));
  cabinet.classList.add('playing');
}

function focusScreen(scroll) {
  if (scroll) $('player').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  // give keyboard input to the game once the frame has loaded
  const f = () => { try { screen.focus(); screen.contentWindow.focus(); } catch { /* ignore */ } };
  screen.addEventListener('load', f, { once: true });
  setTimeout(f, 400);
}

function playHosted(id, scroll) {
  const g = hosted.find((x) => x.id === id);
  if (!g) return;
  current = g.id;
  screen.src = `player.html?game=${encodeURIComponent(g.id)}`;
  setNowPlaying(g.title, `${g.by} · ${SYSTEMS[g.system].label} · ${g.tip}`, g);
  history.replaceState(null, '', `?play=${g.id}`);
  focusScreen(scroll);
  event('start', `retro-${g.id}`);
}

$('np-stop').addEventListener('click', () => {
  current = null;
  screen.src = 'player.html';
  $('np-title').textContent = 'Nothing yet';
  $('np-meta').textContent = 'Pick a game below or load your own ROM.';
  $('np-stop').hidden = true; $('np-share').hidden = true; $('np-big').hidden = true;
  exitBig();
  cabinet.classList.remove('playing');
  document.querySelectorAll('[data-play]').forEach((b) => b.classList.remove('current'));
  history.replaceState(null, '', location.pathname);
});

// ── Bring your own ROM ─────────────────────────────────────────
const sel = $('system');
sel.insertAdjacentHTML('beforeend', Object.entries(SYSTEMS)
  .map(([id, s]) => `<option value="${id}">${esc(s.label)} (.${s.ext.join(' .')})</option>`).join(''));
let romFile = null;
let picking = 0;      // ignore a slow zip check if another file was chosen meanwhile
const hint = (text) => { $('byor-hint').hidden = !text; $('byor-hint').textContent = text || ''; };

async function chooseFile(file) {
  if (!file) return;
  const ticket = ++picking;
  if (file.size > 64 * 1024 * 1024) {
    romFile = null; $('byor-play').disabled = true; $('drop').classList.remove('has-file');
    $('drop-title').textContent = 'That file is too big for these consoles (64 MB max).';
    return;
  }
  romFile = file;
  $('drop').classList.add('has-file');
  $('drop-title').textContent = file.name;
  $('drop-sub').textContent = `${Math.max(1, Math.round(file.size / 1024)).toLocaleString('en-GB')} KB · ready`;
  // A .zip can be an arcade game or a zipped cartridge ROM: look at the names inside it.
  let guess = systemForFile(file.name);
  if (/\.zip$/i.test(file.name)) {
    const inner = systemForZip(await zipNames(file));
    if (ticket !== picking) return;
    guess = inner ?? (sel.value || 'mame');
  }
  if (guess) { sel.value = guess; hint(''); }
  else {
    // .bin (Mega Drive or Atari) or an unknown name: keep the system already picked, or the last one used
    if (!sel.value) sel.value = pref.get();
    hint(sel.value ? `Playing it as ${SYSTEMS[sel.value].label}. If that's wrong, pick the right system.` : 'Pick the system this ROM is for.');
  }
  $('byor-play').disabled = !sel.value;
}
sel.addEventListener('change', () => { $('byor-play').disabled = !(romFile && sel.value); if (romFile && sel.value) hint(''); });

/** Names of the files inside a .zip, read from its central directory ([] if it can't be read). */
async function zipNames(file) {
  try {
    const tail = Math.min(file.size, 22 + 65535);
    const end = new DataView(await file.slice(file.size - tail).arrayBuffer());
    let at = -1;
    for (let i = end.byteLength - 22; i >= 0; i--) if (end.getUint32(i, true) === 0x06054b50) { at = i; break; }
    if (at < 0) return [];
    const count = end.getUint16(at + 10, true), size = end.getUint32(at + 12, true), offset = end.getUint32(at + 16, true);
    const dir = new Uint8Array(await file.slice(offset, offset + size).arrayBuffer());
    const v = new DataView(dir.buffer), dec = new TextDecoder(), names = [];
    for (let n = 0, p = 0; n < count && p + 46 <= dir.length && v.getUint32(p, true) === 0x02014b50; n++) {
      const len = v.getUint16(p + 28, true);
      names.push(dec.decode(dir.subarray(p + 46, p + 46 + len)));
      p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return names;
  } catch { return []; }
}
/** System for a zip's contents: a cartridge ROM inside → its console; one or two .bin files → ask ('');
 *  anything else (an arcade set is many chip files) → arcade. undefined when the zip couldn't be read. */
function systemForZip(names) {
  if (!names.length) return undefined;
  const files = names.filter((n) => !n.endsWith('/') && !/\.(txt|nfo|diz|pdf|md|html?|jpe?g|png|gif)$/i.test(n));
  for (const n of files) { const s = systemForFile(n); if (s && s !== 'mame') return s; }
  if (files.length <= 2 && files.some((n) => /\.bin$/i.test(n))) return '';
  return 'mame';
}
// clear the box after reading it, so choosing the same file again still counts
$('rom-file').addEventListener('change', (e) => { chooseFile(e.target.files[0]); e.target.value = ''; });
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); chooseFile(e.dataTransfer.files[0]); });

// ── Time Traveller badge: 3 different Vault games actually started ──
// Which games have been played is kept on this browser only; the badge itself
// goes in the normal badge store, so it shows on the home page and travels with a Legend code.
const PLAYED = 'arcade:retro-played';
let current = null;   // id of what's loading: a hosted game id, or 'own' for a visitor's ROM
function playedList() { try { const v = JSON.parse(localStorage.getItem(PLAYED)); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 50) : []; } catch { return []; } }
function markPlayed(id) {
  const list = playedList();
  if (!list.includes(id)) { list.push(id); try { localStorage.setItem(PLAYED, JSON.stringify(list)); } catch { /* private mode */ } }
  if (list.length >= 3 && Store.unlockAch('g:retro3')) toast(GLOBAL_ACHIEVEMENTS.find((a) => a.id === 'retro3'));
  badgeHint();
}
function toast(a) {
  if (!a) return;
  const el = document.createElement('div');
  el.className = 'retro-toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="toast-icon">${a.icon}</span><span><small>Badge unlocked</small><b>${esc(a.title)}</b></span>`;
  document.body.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4200);
}

let pending = null;   // the ROM waiting for the player frame to say it's ready
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== screen.contentWindow || !e.data) return;
  if (e.data.retro === 'started' && current) { markPlayed(current); current = null; return; }
  if (e.data.retro === 'ready' && pending) { screen.contentWindow.postMessage({ retro: 'rom', ...pending }, location.origin); pending = null; }
});

$('byor-play').addEventListener('click', () => {
  if (!romFile || !sel.value) return;
  pref.set(sel.value);
  pending = { file: romFile, system: sel.value };
  current = 'own';
  screen.src = `player.html?byor=1&system=${encodeURIComponent(sel.value)}`;
  setNowPlaying(romFile.name.replace(/\.[^.]+$/, ''), `Your ROM · ${SYSTEMS[sel.value].label} · stays on this device`, null);
  history.replaceState(null, '', location.pathname);
  focusScreen(true);
  event('start', `retro-own-${sel.value}`);   // the system only, never the file name
});

// ── Free to download ────────────────────────────────────────────
function dlCard(g) {
  const s = SYSTEMS[g.system];
  const get = g.host === 'paid'
    ? `<a class="btn primary" href="${g.url}" target="_blank" rel="noopener">Buy it ↗</a>`
    : `<a class="btn primary" href="${g.url}" target="_blank" rel="noopener">Get it ↗</a>`;
  return `
  <article class="dl-card${g.host === 'paid' ? ' paid' : ''}" data-system="${g.system}" style="--c:${s.colour}">
    <div class="top"><h3>${esc(g.title)}</h3><span class="sys">${esc(s.label)}</span></div>
    <p class="by">${esc(g.by)} · ${g.year} · ${esc(g.genre)}</p>
    <p class="blurb">${esc(g.blurb)}</p>
    <p class="lic">${esc(g.licence)}</p>
    <div class="acts">${get}<button class="btn" type="button" data-load="${g.id}">Load it ▶</button></div>
  </article>`;
}
const systemsInList = [...new Set(download.map((g) => g.system))];
$('filters').innerHTML = ['all', ...systemsInList].map((id, i) =>
  `<button class="tab" role="tab" type="button" data-filter="${id}" aria-selected="${i === 0}">${id === 'all' ? 'All' : esc(SYSTEMS[id].label)}</button>`).join('');
function renderDownloads(filter) {
  const list = filter === 'all' ? download : download.filter((g) => g.system === filter);
  $('download-grid').innerHTML = list.map(dlCard).join('');
}
$('filters').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  $('filters').querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t === b)));
  renderDownloads(b.dataset.filter);
});
renderDownloads('all');
$('paid-grid').innerHTML = paid.map(dlCard).join('');

// "Load it" → jump to Your ROM with the system already chosen
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-load]');
  if (!b) return;
  const g = GAMES.find((x) => x.id === b.dataset.load);
  sel.value = g.system;
  $('byor-play').disabled = !romFile;
  const hint = $('byor-hint');
  hint.hidden = false;
  hint.textContent = g.system === 'mame'
    ? `${g.title}: download the zip from mamedev.org, keep its name (${g.id}.zip), then drop it here.`
    : `${g.title}: download it from the creator's page, then drop the file here.`;
  $('byor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('rom-file').focus({ preventScroll: true });
});

// ── Credits table ──────────────────────────────────────────────
$('credit-rows').innerHTML = hosted.map((g) => `
  <tr><td><b>${esc(g.title)}</b> (${g.year})</td><td>${esc(g.by)}</td><td>${esc(g.licence)}</td>
  <td><a href="${g.source}" download>Download source</a> · <a href="${g.upstream}" target="_blank" rel="noopener">Project page ↗</a>${g.manual ? ` · <a href="${g.manual}" target="_blank" rel="noopener">Manual (PDF)</a>` : ''}<br><span class="muted small">${g.manual ? 'ROM as released by the creators; source from' : 'Built from'} commit ${g.commit}</span></td></tr>`).join('');

// ── Deep link: ?play=<id> loads that game ───────────────────────
const deep = new URLSearchParams(location.search).get('play');
if (deep && hosted.some((g) => g.id === deep)) playHosted(deep, false);

// Badge progress line under the controls
function badgeHint() {
  const el = $('badge-hint');
  if (Store.hasAch('g:retro3')) { el.innerHTML = '📼 You have the <b>Time Traveller</b> badge.'; return; }
  const n = Math.min(3, playedList().length);
  if (n) el.innerHTML = `📼 <b>Time Traveller</b> badge: ${n} of 3 Vault games played.`;
}
badgeHint();

// ── Big screen ──────────────────────────────────────────────────
// Real fullscreen where the browser allows it (computers, Android, iPad); iPhones don't
// allow it for web pages, so there the game just fills the visible screen instead.
const wrap = $('player');
let big = false;
function enterBig() {
  if (big) return;
  big = true;
  wrap.classList.add('big');
  document.documentElement.classList.add('big-screen');
  const fs = wrap.requestFullscreen || wrap.webkitRequestFullscreen;
  if (fs) { try { const r = fs.call(wrap); if (r?.catch) r.catch(() => {}); } catch { /* not allowed here: the CSS version is enough */ } }
  try { history.pushState({ retroBig: true }, ''); } catch { /* ignore */ }
  focusScreen(false);
}
function exitBig(fromHistory) {
  if (!big) return;
  big = false;
  wrap.classList.remove('big');
  document.documentElement.classList.remove('big-screen');
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  if (fsEl) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch { /* ignore */ } }
  if (!fromHistory && history.state?.retroBig) { try { history.back(); } catch { /* ignore */ } }
}
$('np-big').addEventListener('click', enterBig);
$('big-exit').addEventListener('click', () => exitBig());
window.addEventListener('popstate', () => exitBig(true));          // phone back button leaves big screen
const onFs = () => { if (big && !(document.fullscreenElement || document.webkitFullscreenElement)) exitBig(); };
document.addEventListener('fullscreenchange', onFs);
document.addEventListener('webkitfullscreenchange', onFs);
