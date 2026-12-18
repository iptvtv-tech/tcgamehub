// ─────────────────────────────────────────────────────────────
//  THE CLASSICS — shared bits for every game on the Classics shelf (/classics/<id>/): the look switch
//  (TC Arcade frost or the classic look), the timer, the deal of the day, records kept on the device,
//  and the result panel (time, moves, score, best, streak, tokens, the public board, share).
//  Games there have no lives or levels, so they don't use the arcade engine; each one draws its own
//  table and calls these.
// ─────────────────────────────────────────────────────────────
import { siteChrome, esc, whatsappLink, WA_ICON } from './site.js';
import { CONFIG } from './config.js';
import { Store } from './storage.js';
import { Tokens } from './tokens.js';
import { Scores } from './scores.js';
import { Legends } from './legends.js';
import { Sound } from './audio.js';
import { todayKey } from './rng.js';
import { event as statEvent } from './stats.js';
import { CLASSICS, badgeRuleMet } from './games.js';

export { esc };
/** Deal of the day #1 for every Classic. */
export const CLASSICS_FIRST_DAY = '2026-12-05';   // the release day
const DAY = 86400000;
/** Which deal of the day (0 = the first) — before the first day, the first one as a preview. */
export const dayIndex = (key = todayKey()) => Math.max(0, Math.round((Date.parse(`${key}T00:00:00Z`) - Date.parse(`${CLASSICS_FIRST_DAY}T00:00:00Z`)) / DAY));
export const live = () => todayKey() >= CLASSICS_FIRST_DAY;

// ── embed mode: ?embed=1 (Déise Media's members' cabinet frames Block Drop this way) ──
/** The Classic stands alone, as an arcade game does in embed mode (engine.js): no links, no site
 *  header, footer or text below it, no token rewards. theme-boot.js marks <html class="embed">. */
export const EMBED = /(?:^|&)embed=1(?:&|$)/.test(String(globalThis.location?.search || '').replace(/^\?/, ''));
/** deisemedia.com/members/games/ frames a game with ?embed=1&deise=<its origin>; only those origins are told. */
const DEISE_ORIGIN = (() => {
  const o = new URLSearchParams(String(globalThis.location?.search || '')).get('deise') || '';
  return EMBED && globalThis.parent !== globalThis && /^https:\/\/((www\.)?deisemedia\.com|[a-z0-9-]+\.deisemedia-site\.pages\.dev)$/.test(o) ? o : '';
})();
/** At the end of a scored game, tell the Déise cabinet (if it framed this page) the score and run ticket,
 *  the same message the arcade engine sends; their server checks the ticket. Once per ticket. */
const told = new Set();
export function tellDeise({ game, mode, score, level = 1 }, session) {
  if (!DEISE_ORIGIN || !session || told.has(session)) return;
  told.add(session);
  const msg = { type: 'tc-arcade-over', game, mode, score: Math.floor(score), level: Math.max(1, Math.min(1000, Math.floor(level))) };
  Promise.resolve(session).then((ticket) => {
    if (ticket) globalThis.parent.postMessage({ ...msg, session: ticket }, DEISE_ORIGIN);
  }).catch(() => {});
}
/** Scroll a result panel into view, but not in embed mode: there the game stays put in its frame
 *  (its cover has Play again) and the panel waits below it. */
const reveal = (el) => { if (!EMBED) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }); };
/** Takes every link out of a piece of the page (embed mode). */
const unlink = (root) => { if (EMBED) root.querySelectorAll('a').forEach((a) => a.remove()); };

// ── the look ──
/** 'frost' (TC Arcade, the default) or 'classic' (green felt, plain cards). Remembered on the device. */
export const look = () => (Store.setting('classicLook') === 'classic' ? 'classic' : 'frost');
export function setLook(v) { Store.setSetting('classicLook', v); document.documentElement.dataset.look = v; }
/** A switch button for the bar: "❄️ Frost" ⇄ "🟩 Classic". */
export function lookSwitch(onChange) {
  const b = document.createElement('button');
  b.className = 'btn small look-switch';
  const label = () => { b.innerHTML = look() === 'frost' ? '❄️ Frost look' : '🟩 Classic look'; b.title = 'Switch between the TC Arcade frost table and the classic look'; };
  b.onclick = () => { setLook(look() === 'frost' ? 'classic' : 'frost'); label(); onChange?.(); };
  label();
  return b;
}

// ── the timer ──
export const clock = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export class Timer {
  constructor(el) { this.el = el; this.t0 = 0; this.ms = 0; this.on = false; setInterval(() => this.paint(), 500); }
  start() { if (!this.on) { this.t0 = performance.now() - this.ms; this.on = true; } }
  stop() { if (this.on) { this.ms = performance.now() - this.t0; this.on = false; } this.paint(); return this.ms; }
  reset() { this.on = false; this.ms = 0; this.paint(); }
  get elapsed() { return this.on ? performance.now() - this.t0 : this.ms; }
  paint() { if (this.el) this.el.textContent = clock(this.elapsed); }
}

// ── records on the device: best times, wins, deals of the day ──
const recKey = (id) => `arcade:classic-${id}`;   // an arcade: key, so it travels to tcarcade.com
export function records(id) {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(recKey(id))); } catch { /* fresh */ }
  r = r && typeof r === 'object' ? r : {};
  r.best ??= {}; r.days ??= {}; r.wins ??= 0;
  return r;
}
export const saveRecords = (id, r) => { try { localStorage.setItem(recKey(id), JSON.stringify(r)); } catch { /* private mode */ } };
export function streak(days, today = todayKey()) {
  const prev = (k) => new Date(Date.parse(`${k}T00:00:00Z`) - DAY).toISOString().slice(0, 10);
  let k = days[today] ? today : prev(today), n = 0;
  while (days[k]) { n++; k = prev(k); }
  return n;
}

/** Start a game's leaderboard ticket (the server times the game on its own clock). */
export const ticket = (id, mode) => Scores.startSession(id, mode);

/** The score for a time: faster is more (30,000 less 10 a second; never under 1,000). */
export const timeScore = (ms) => Math.max(1000, 30000 - Math.floor(ms / 1000) * 10);

/**
 * Record a win and show the result panel in `el`.
 * win = { id, title, mode ('daily'|'normal'), ms, moves, label ('Deal #123 · Draw 1'), board (post to
 * the public board?), session (ticket promise), shareLine (one line for the share text), dayNumber }
 */
export function showWin(el, win) {
  const r = records(win.id), key = todayKey(), bestKey = win.bestKey || win.mode;
  const prevBest = r.best[bestKey];
  r.wins++;
  if (!prevBest || win.ms < prevBest) r.best[bestKey] = win.ms;
  let firstToday = false;
  if (win.mode === 'daily' && live() && !r.days[key]) { r.days[key] = { ms: win.ms, moves: win.moves }; firstToday = true; }
  saveRecords(win.id, r);
  const tokens = EMBED ? 0 : Tokens.earn('classic');
  statEvent('won', win.id);
  Sound.play('powerup');
  const score = timeScore(win.ms), host = location.host;
  const shareText = [`${CONFIG.siteName} · ${win.title}${win.mode === 'daily' ? ` · deal of the day #${win.dayNumber}` : ''}`, `❄️ ${clock(win.ms)} · ${win.moves} moves`, win.shareLine || '', `${host}${location.pathname}${win.mode === 'daily' ? '?daily=1' : ''}`].filter(Boolean).join('\n');
  el.hidden = false;
  el.innerHTML = `<div class="hall-card classic-win">
      <h2>🏆 You won!</h2>
      <p class="classic-win-stats"><span>⏱ <b>${clock(win.ms)}</b></span><span>Moves <b>${win.moves}</b></span>${win.board ? `<span>Score <b>${score.toLocaleString('en-GB')}</b></span>` : ''}</p>
      <p class="muted">${esc(win.label)} · ${!prevBest ? 'your first win here' : win.ms < prevBest ? `a new best (was ${clock(prevBest)})` : `your best: ${clock(prevBest)}`}${win.mode === 'daily' && live() ? ` · 🔥 streak ${streak(r.days)}` : ''}${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}</p>
      ${win.board ? `<form class="name-form classic-board" autocomplete="off">
        <input name="n" maxlength="12" placeholder="Your name" value="${esc(Store.name() || Legends.myName?.() || '')}" aria-label="Your name" enterkeyhint="done">
        <button class="btn primary" type="submit">Save to the ${win.mode === 'daily' ? 'deal of the day' : ''} board</button>
        <p class="small muted" data-board-msg></p>
      </form>` : `<p class="muted small">${esc(win.noBoard || '')}</p>`}
      <pre class="ice-share">${esc(shareText)}</pre>
      <p class="ice-share-btns"><button class="btn" data-share>📤 Share</button> <a class="btn wa" href="${whatsappLink(shareText)}" target="_blank" rel="noopener">${WA_ICON} WhatsApp</a> <a class="btn" href="../../leaderboard/">🏆 Boards</a></p>
    </div>`;
  wire(el, shareText, win, score);
  unlink(el);
  reveal(el);
  return { firstToday, tokens, score };
}

/**
 * A grid finished with squares filled for the player (Mini Crossword reveals, Sudoku hints that place a
 * digit): solved, but not a win. No trophy, tokens, win count, best time, streak day, badges or board.
 * res = { id, ms, label, stat (e.g. "💡 3 revealed"), note (why it doesn't count) }
 */
export function showHelped(el, res) {
  statEvent('helped', res.id);
  Sound.play('pass');
  el.hidden = false;
  el.innerHTML = `<div class="hall-card classic-win classic-helped">
      <h2>✅ Solved with help</h2>
      <p class="classic-win-stats"><span>⏱ <b>${clock(res.ms)}</b></span><span>${esc(res.stat)}</span></p>
      <p class="muted">${esc(res.label)}</p>
      <p class="muted small">${esc(res.note)}</p>
    </div>`;
  reveal(el);
}

/** The share button and the board form inside a result panel. */
function wire(el, shareText, win, score) {
  el.querySelector('[data-share]').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ text: shareText }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(shareText); } catch { prompt('Copy this:', shareText); }
  };
  const form = el.querySelector('.classic-board');
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = form.querySelector('[data-board-msg]'), btn = form.querySelector('button');
    btn.disabled = true; msg.textContent = 'Saving…';
    try {
      const name = form.n.value.trim();
      const res = await Scores.submit({ game: win.id, name, score, level: win.moves ?? 1, mode: win.mode, session: win.session, flair: Tokens.flair() });
      Store.setName(name);
      msg.textContent = `Saved — #${res.rank} on today's board.`;
    } catch (err) { msg.textContent = err.message || 'Could not save — try again.'; btn.disabled = false; }
  };
}
const boardFormHTML = (win, label) => `<form class="name-form classic-board" autocomplete="off">
        <input name="n" maxlength="12" placeholder="Your name" value="${esc(Store.name() || Legends.myName?.() || '')}" aria-label="Your name" enterkeyhint="done">
        <button class="btn primary" type="submit">${esc(label)}</button>
        <p class="small muted" data-board-msg></p>
      </form>`;

/**
 * A result scored in points rather than time (Video Poker's Daily 10): higher is better.
 * res = { id, title, mode, score, unit ('chips'), label, headline, board, session, shareLines: [..],
 *         noBoard, dayNumber, tokens (earn the Classics' tokens?) }
 */
export function showScore(el, res) {
  const r = records(res.id), key = todayKey(), prev = r.bestScore || 0;
  if (res.score > prev) r.bestScore = res.score;
  if (res.mode === 'daily' && live() && !r.days[key]) r.days[key] = { score: res.score };
  saveRecords(res.id, r);
  const tokens = res.tokens && !EMBED ? Tokens.earn('classic') : 0;
  statEvent('won', res.id);
  Sound.play('powerup');
  const shareText = [`${CONFIG.siteName} · ${res.title}${res.mode === 'daily' ? ` · day #${res.dayNumber}` : ''}`, ...(res.shareLines || []), `${location.host}${location.pathname}${res.mode === 'daily' ? '?daily=1' : ''}`].filter(Boolean).join('\n');
  el.hidden = false;
  el.innerHTML = `<div class="hall-card classic-win">
      <h2>${esc(res.headline)}</h2>
      <p class="classic-win-stats"><span>${esc(res.unit[0].toUpperCase() + res.unit.slice(1))} <b>${res.score.toLocaleString('en-GB')}</b></span></p>
      <p class="muted">${esc(res.label)} · ${!prev ? 'your first score here' : res.score > prev ? `a new best (was ${prev.toLocaleString('en-GB')})` : `your best: ${prev.toLocaleString('en-GB')}`}${res.mode === 'daily' && live() ? ` · 🔥 streak ${streak(r.days)}` : ''}${tokens ? ` · <b>+${tokens} 🪙</b>` : ''}</p>
      ${res.board ? boardFormHTML(res, 'Save to today\'s board') : `<p class="muted small">${esc(res.noBoard || '')}</p>`}
      <pre class="ice-share">${esc(shareText)}</pre>
      <p class="ice-share-btns"><button class="btn" data-share>📤 Share</button> <a class="btn wa" href="${whatsappLink(shareText)}" target="_blank" rel="noopener">${WA_ICON} WhatsApp</a> <a class="btn" href="../../leaderboard/">🏆 Boards</a></p>
    </div>`;
  wire(el, shareText, res, res.score);
  unlink(el);
  reveal(el);
  return { tokens };
}

// ── badges (a Classic's own, listed in games.js CLASSICS[].achievements; the /badges/ page shows them) ──
/** Unlock badge `badgeId` of Classic `gameId` (once): a toast and the badge's tokens. Returns true if new. */
export function classicBadge(gameId, badgeId, list = []) {
  if (!Store.unlockAch(`${gameId}:${badgeId}`)) return false;
  const a = list.find((x) => x.id === badgeId) || { icon: '🏅', title: badgeId };
  const tokens = EMBED ? 0 : Tokens.earn('badge');
  const el = document.createElement('div');
  el.className = 'classic-toast'; el.setAttribute('role', 'status');
  el.style.marginTop = `${document.querySelectorAll('.classic-toast:not(.out)').length * 64}px`;   // two at once stack, not overlap
  el.innerHTML = `<span class="toast-icon">${a.icon}</span><span><small>Badge unlocked${tokens ? ` · +${tokens} 🪙` : ''}</small><b>${esc(a.title)}</b></span>`;
  document.body.appendChild(el);
  Sound.play('powerup');
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4200);
  return true;
}

/**
 * A win (or, in Video Poker, a hand) in a Classic: unlock every badge of `gameId` whose rule (`when` in
 * games.js CLASSICS) these facts meet. tools/check-classic-badges.mjs checks the rules and the facts.
 */
export function classicFacts(gameId, facts) {
  const list = CLASSICS.find((c) => c.id === gameId)?.achievements || [];
  return list.filter((a) => a.when && badgeRuleMet(a.when, facts) && classicBadge(gameId, a.id, list)).map((a) => a.id);
}

/** Page start-up for a Classic: the site chrome and the remembered look. */
export function classicPage() {
  siteChrome();
  document.documentElement.dataset.look = look();
  if (EMBED) {
    document.querySelectorAll('body > :not(main):not(script), .classic-page > .crumbs, .classic-page > .classic-info').forEach((el) => el.remove());
    unlink(document.querySelector('main') || document.body);
    // one slim bar across the top, as the arcade games have: title, stats and the tool buttons together
    const bar = document.querySelector('.classic-bar'), tools = document.querySelector('.classic-tools');
    if (bar && tools) bar.append(tools);
  }
}
