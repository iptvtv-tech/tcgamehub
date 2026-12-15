// ─────────────────────────────────────────────────────────────
//  TC ARCADE DAILY — Ice Path, the page (/daily/). The rules and the daily puzzle maker are in
//  icepath.js; this draws the lake, takes the moves, keeps the streak and makes the share text.
//
//  Results live in localStorage under "arcade:icepath" ({ v: 1, days: { 'YYYY-MM-DD': { moves, at, route, ms } },
//  run: { key, t0 } }), an arcade: key, so they travel to tcarcade.com with the rest of the progress.
//
//  The clock: today's puzzle, until it is first solved, is the timed run. The lake stays under a cover
//  until the player presses Start, which starts the clock (run.t0, kept so a reload doesn't reset it) and
//  asks the server for a board ticket. The first solve can go on the public board (BOARD in icepath.js,
//  mode daily): its time plus OVER_PAR_S for each move over par, as a time score. Replays, older days and
//  the preview show a clock for fun (from the first move) and post nothing. Solving today's puzzle
//  for the first time pays +5 tokens (EARN.icepath). ?day=YYYY-MM-DD plays an older puzzle (never a
//  future one); it doesn't count for the streak.
// ─────────────────────────────────────────────────────────────
import { siteChrome, esc, whatsappLink, WA_ICON } from './site.js';
import { CONFIG } from './config.js';
import { Sound } from './audio.js';
import { Tokens } from './tokens.js';
import { Store } from './storage.js';
import { Scores } from './scores.js';
import { GLOBAL_ACHIEVEMENTS, builtClassics } from './games.js';
import { todayKey } from './rng.js';
import { event as statEvent } from './stats.js';
import { T, DIRS, FIRST_DAY, puzzleFor, move, startState, shareText, starsFor, addDays, BOARD, OVER_PAR_S, boardMs, iceScore, clockText } from './icepath.js';
import { drawIceman, PAL } from '../../games/magma-escape/art.js';

siteChrome();
const KEY = 'arcade:icepath';
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.days && typeof d.days === 'object') return d; } catch { /* fresh */ } return { v: 1, days: {} }; };
const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode: the streak just isn't kept */ } };

const live = todayKey() >= FIRST_DAY;                     // before Ice Path #1's day the page is a preview of #1:
const today = live ? todayKey() : FIRST_DAY;              // nothing is recorded and no tokens are paid
const asked = new URLSearchParams(location.search).get('day');
const dayKey = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked >= FIRST_DAY && asked <= today ? asked : today;
const isToday = dayKey === today;
const pz = puzzleFor(dayKey);

/** Days in a row solved, ending today (or yesterday, if today isn't solved yet). */
function streak(days) { let k = days[today] ? today : addDays(today, -1), n = 0; while (days[k]) { n++; k = addDays(k, -1); } return n; }
function bestStreak(days) { let best = 0, run = 0, prev = null; for (const k of Object.keys(days).sort()) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; } return best; }

// ── play state ──
let st = startState(pz), history = [], route = [], face = 1, anim = null, queued = null, bump = 0, wonShown = false;
const $ = (s) => document.querySelector(s);
const canvas = $('[data-board]'), ctx = canvas.getContext('2d');
$('[data-title]').innerHTML = `<b>Ice Path #${pz.number}</b> · ${pz.day}${!live ? ' <span class="pill">preview</span>' : isToday ? '' : ' <span class="pill">an older puzzle</span>'}`;
$('[data-par]').textContent = pz.par;
if (pz.crystals.length) { $('[data-crystals]').hidden = false; $('[data-need]').textContent = pz.crystals.length; }
const hud = () => { $('[data-moves]').textContent = st.moves; $('[data-got]').textContent = bitCount(st.got); tick(); };

// ── the clock ──
// ranked: this is today's timed run (live, today, not solved yet). t0: when the clock started (Date.now),
// null until it has. solvedMs: the clock stopped at the solve.
let ranked = live && isToday && !load().days[pz.key], t0 = null, solvedMs = null, session = null;
const elapsed = () => (solvedMs != null ? solvedMs : t0 == null ? 0 : Date.now() - t0);
function tick() { const el = $('[data-time]'); if (el) el.textContent = clockText(elapsed()); }
setInterval(tick, 250);
const cover = $('[data-cover]');
function startClock(at = Date.now()) {
  t0 = at;
  if (ranked) {
    session = Scores.startSession(BOARD.id, 'daily');
    const rec = load(); rec.run = { key: pz.key, t0 }; save(rec);
  }
  cover.hidden = true; canvas.style.visibility = '';
  tick();
}
if (ranked) {
  const run = load().run;
  if (run && run.key === pz.key && run.t0 <= Date.now()) startClock(run.t0);   // a reload: the clock keeps going
  else { cover.hidden = false; canvas.style.visibility = 'hidden'; }
}
$('[data-start]').onclick = () => { Sound.unlock(); startClock(); canvas.focus?.(); };
const bitCount = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };

function go(d) {
  if (st.won || !cover.hidden) return;
  if (t0 == null) startClock();   // a replay or an older puzzle: the clock starts with the first move
  if (anim) { queued = d; return; }
  const r = move(pz, st, d);
  if (!r) { bump = 0.18; face = DIRS[d][0] || face; Sound.play('bounce', 0); return; }
  Sound.unlock();
  history.push(st); route.push(d);
  if (DIRS[d][0]) face = DIRS[d][0];
  anim = { path: [{ x: st.x, y: st.y }, ...r.path], t: 0, gotBefore: st.got };
  st = r;
  if (!Store.setting('muted')) Sound.noise({ dur: 0.08 + r.path.length * 0.055, vol: 0.07, freq: 2600, to: 700, type: 'bandpass' });   // the hiss of the slide
  hud();
}
function undo() { if (anim || !history.length || st.won) return; st = history.pop(); route.pop(); hud(); Sound.play('click'); }
function restart() { if (anim) return; if (!ranked) { t0 = null; solvedMs = null; } st = startState(pz); history = []; route = []; face = 1; wonShown = false; $('[data-result]').hidden = !load().days[pz.key] || !isToday; hud(); if (!$('[data-result]').hidden) showResult(false); Sound.play('click'); }

// ── input: keys, buttons, swipes and taps ──
const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!cover.hidden) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('[data-start]').click(); } return; }
  if (e.code in KEYS) { e.preventDefault(); go(KEYS[e.code]); }
  else if (e.code === 'KeyZ' || e.code === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.code === 'KeyR') restart();
});
document.querySelectorAll('[data-dir]').forEach((b) => b.onclick = () => go(+b.dataset.dir));
$('[data-act="undo"]').onclick = undo;
$('[data-act="restart"]').onclick = restart;
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
  if (Math.hypot(dx, dy) > 24) return go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  // a tap: slide towards a square in line with him
  const b = canvas.getBoundingClientRect(), cx = Math.floor((e.clientX - b.left) / (b.width / pz.w)), cy = Math.floor((e.clientY - b.top) / (b.height / pz.h));
  if (cx === st.x && cy !== st.y) go(cy < st.y ? 0 : 2);
  else if (cy === st.y && cx !== st.x) go(cx < st.x ? 3 : 1);
});
canvas.addEventListener('pointercancel', () => { down = null; });

// ── drawing ──
let tile = 48, dpr = 1;
function size() {
  const max = Math.min(canvas.parentElement.clientWidth, 560);
  tile = Math.max(26, Math.floor(max / pz.w));
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = pz.w * tile * dpr; canvas.height = pz.h * tile * dpr;
  canvas.style.width = `${pz.w * tile}px`; canvas.style.height = `${pz.h * tile}px`;
}
addEventListener('resize', size);
const hash = (x, y) => (Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0) / 4294967296;

function drawTile(x, y) {
  const c = pz.grid[y * pz.w + x], px = x * tile, py = y * tile, s = tile;
  const g = ctx.createLinearGradient(px, py, px + s, py + s);
  g.addColorStop(0, '#e2f4fc'); g.addColorStop(1, '#a9d6ee');
  ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
  const h = hash(x, y);
  ctx.beginPath(); ctx.moveTo(px + s * (0.15 + h * 0.3), py + s * 0.2); ctx.lineTo(px + s * (0.55 + h * 0.3), py + s * 0.45); ctx.stroke();
  ctx.strokeStyle = 'rgba(74,140,200,0.18)'; ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  if (c === T.ROCK) {
    ctx.fillStyle = 'rgba(20,40,60,0.25)'; ctx.beginPath(); ctx.ellipse(px + s / 2, py + s * 0.8, s * 0.42, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    const rg = ctx.createRadialGradient(px + s * 0.4, py + s * 0.35, s * 0.05, px + s / 2, py + s / 2, s * 0.5);
    rg.addColorStop(0, '#9aa7b4'); rg.addColorStop(1, '#46505c');
    ctx.fillStyle = rg; ctx.strokeStyle = '#05050a'; ctx.lineWidth = Math.max(1.5, s * 0.04);
    ctx.beginPath(); ctx.moveTo(px + s * 0.12, py + s * 0.78); ctx.lineTo(px + s * 0.2, py + s * 0.38); ctx.lineTo(px + s * 0.45, py + s * 0.16); ctx.lineTo(px + s * 0.78, py + s * 0.26); ctx.lineTo(px + s * 0.9, py + s * 0.62); ctx.lineTo(px + s * 0.78, py + s * 0.82); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.moveTo(px + s * 0.3, py + s * 0.34); ctx.lineTo(px + s * 0.46, py + s * 0.22); ctx.lineTo(px + s * 0.6, py + s * 0.27); ctx.lineTo(px + s * 0.42, py + s * 0.33); ctx.fill();   // snow cap
  } else if (c === T.SNOW) {
    ctx.fillStyle = '#f8fcff'; ctx.strokeStyle = 'rgba(74,140,200,0.45)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(px + s / 2, py + s * 0.62, s * 0.44, s * 0.26, 0, Math.PI, 0); ctx.lineTo(px + s * 0.94, py + s * 0.7); ctx.lineTo(px + s * 0.06, py + s * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(169,214,238,0.6)'; ctx.beginPath(); ctx.ellipse(px + s * 0.62, py + s * 0.5, s * 0.14, s * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  }
}
/** The hut at the exit: its door glows once every crystal is held; until then it's frozen shut. */
function drawHut(t) {
  const { x, y } = pz.exit, px = x * tile, py = y * tile, s = tile, open = bitCount(st.got) === pz.crystals.length;
  ctx.save(); ctx.lineJoin = 'round';
  ctx.fillStyle = '#7c4a2a'; ctx.strokeStyle = '#05050a'; ctx.lineWidth = Math.max(1.5, s * 0.04);
  ctx.fillRect(px + s * 0.16, py + s * 0.42, s * 0.68, s * 0.46); ctx.strokeRect(px + s * 0.16, py + s * 0.42, s * 0.68, s * 0.46);
  ctx.fillStyle = '#f8fcff'; ctx.beginPath(); ctx.moveTo(px + s * 0.06, py + s * 0.46); ctx.lineTo(px + s / 2, py + s * 0.1); ctx.lineTo(px + s * 0.94, py + s * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
  const glow = open ? 0.75 + Math.sin(t * 4) * 0.2 : 0;
  ctx.fillStyle = open ? `rgba(255,190,90,${glow})` : '#3a2414';
  ctx.fillRect(px + s * 0.38, py + s * 0.56, s * 0.24, s * 0.32); ctx.strokeRect(px + s * 0.38, py + s * 0.56, s * 0.24, s * 0.32);
  if (!open) { ctx.fillStyle = 'rgba(207,240,255,0.75)'; ctx.fillRect(px + s * 0.36, py + s * 0.54, s * 0.28, s * 0.36); ctx.fillStyle = '#1e3a5f'; ctx.font = `700 ${Math.round(s * 0.22)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('❄', px + s / 2, py + s * 0.72); }
  ctx.restore();
}
function drawCrystal(c, t) {
  const px = c.x * tile + tile / 2, py = c.y * tile + tile / 2 + Math.sin(t * 2.4 + c.x) * tile * 0.04, r = tile * 0.26;
  ctx.save();
  ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = tile * 0.35;
  const g = ctx.createLinearGradient(px, py - r, px, py + r); g.addColorStop(0, '#f0f9ff'); g.addColorStop(0.5, '#7dd3fc'); g.addColorStop(1, '#0369a1');
  ctx.fillStyle = g; ctx.strokeStyle = '#05050a'; ctx.lineWidth = Math.max(1.2, tile * 0.03);
  ctx.beginPath(); ctx.moveTo(px, py - r * 1.3); ctx.lineTo(px + r * 0.7, py - r * 0.3); ctx.lineTo(px + r * 0.5, py + r); ctx.lineTo(px - r * 0.5, py + r); ctx.lineTo(px - r * 0.7, py - r * 0.3); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.stroke();
  ctx.restore();
}

let last = performance.now(), clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  let ix = st.x, iy = st.y, gotShown = st.got;
  if (anim) {
    const steps = anim.path.length - 1, dur = 0.06 + steps * 0.055;
    anim.t = Math.min(1, anim.t + dt / dur);
    const k = 1 - (1 - anim.t) ** 2, f = k * steps, i = Math.min(steps - 1, Math.floor(f)), a = anim.path[i], b = anim.path[i + 1];
    ix = a.x + (b.x - a.x) * (f - i); iy = a.y + (b.y - a.y) * (f - i);
    // crystals disappear as he passes over them
    gotShown = anim.gotBefore;
    pz.crystals.forEach((c, n) => { const at = anim.path.findIndex((p) => p.x === c.x && p.y === c.y); if (at > 0 && at <= f + 0.5) gotShown |= 1 << n; });
    if (gotShown !== anim.shown) { if (anim.shown !== undefined && gotShown > anim.shown) Sound.play('gem', bitCount(gotShown)); anim.shown = gotShown; }
    if (anim.t >= 1) { anim = null; if (st.won) win(); else if (queued !== null) { const q = queued; queued = null; go(q); } }
  }
  bump = Math.max(0, bump - dt);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let y = 0; y < pz.h; y++) for (let x = 0; x < pz.w; x++) drawTile(x, y);
  // the trail of moves so far
  if (history.length) {
    ctx.strokeStyle = 'rgba(30,58,95,0.28)'; ctx.lineWidth = Math.max(2, tile * 0.08); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.setLineDash([tile * 0.12, tile * 0.18]);
    ctx.beginPath(); ctx.moveTo((pz.start.x + 0.5) * tile, (pz.start.y + 0.5) * tile);
    for (const h of [...history.slice(1), anim ? { x: ix, y: iy } : st]) ctx.lineTo((h.x + 0.5) * tile, (h.y + 0.5) * tile);
    ctx.stroke(); ctx.setLineDash([]);
  }
  drawHut(clock);
  pz.crystals.forEach((c, n) => { if (!(gotShown & (1 << n))) drawCrystal(c, clock); });
  const shake = bump ? Math.sin(bump * 90) * tile * 0.05 : 0;
  drawIceman(ctx, { x: (ix + 0.5) * tile + shake, y: (iy + 0.92) * tile, k: (tile * 0.86) / 55, stage: 3, face, mode: anim ? 'run' : 'idle', phase: clock * 14, t: clock, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, PAL.ice, null);
  requestAnimationFrame(frame);
}

// ── the result ──
function win() {
  if (wonShown) return;
  wonShown = true;
  solvedMs = elapsed(); tick();
  Sound.play('powerup');
  let earned = 0;
  if (isToday && live) {
    const rec = load(), had = rec.days[pz.key];
    // the day keeps its fewest-moves solve, with that solve's route and time (a replay's clock runs from its first move)
    if (!had || st.moves < had.moves) rec.days[pz.key] = { moves: st.moves, at: had?.at || Date.now(), route: route.join(''), ms: solvedMs };
    if (rec.run?.key === pz.key) delete rec.run;
    save(rec);
    if (!had) { earned = Tokens.earn('icepath'); statEvent('solved', 'ice-path'); }   // the event is anonymous: just that someone solved today's
    badges = newBadges(rec);
  }
  showResult(true, earned, ranked);
  ranked = false;   // from here on, today's puzzle is a replay
}
/** Ice Path badges (GLOBAL_ACHIEVEMENTS in games.js): each pays the usual +10 tokens once. */
let badges = [];
function newBadges(rec) {
  const at = st.moves <= pz.par, got = [];
  const want = { icepath: true, icepar: at, icesunday: at && pz.day === 'Sunday', icestreak: streak(rec.days) >= 7 };
  for (const [id, ok] of Object.entries(want)) {
    if (ok && Store.unlockAch(`g:${id}`)) { const a = GLOBAL_ACHIEVEMENTS.find((x) => x.id === id); got.push({ ...a, tokens: Tokens.earn('badge') }); }
  }
  return got;
}
const until = () => { const now = new Date(), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1); const s = Math.max(0, Math.floor((next - now) / 1000)); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`; };
let timer = null;
function showResult(justNow, earned = 0, toBoard = false) {
  const rec = load(), mine = rec.days[pz.key];
  const moves = justNow ? st.moves : mine.moves, myRoute = justNow ? route : String(mine.route || '').split('').map(Number);
  const ms = justNow ? solvedMs : mine.ms ?? null;
  const stars = starsFor(moves, pz.par), text = shareText(pz, myRoute.length === moves ? myRoute : [], { site: CONFIG.siteName, host: location.host, ms });
  const over = Math.max(0, moves - pz.par), score = toBoard ? iceScore(ms, moves, pz.par) : 0;
  const el = $('[data-result]');
  el.hidden = false;
  el.innerHTML = `<div class="hall-card ice-win">
      <p class="ice-stars" aria-label="${stars} of 3 stars">${'★'.repeat(stars)}<span>${'★'.repeat(3 - stars)}</span></p>
      <h2>${justNow ? 'Solved!' : 'Today\'s puzzle: solved'} ${moves} move${moves === 1 ? '' : 's'}${ms != null ? ` in ${clockText(ms)}` : ''} <small>· par ${pz.par}</small></h2>
      <p>${moves <= pz.par ? (moves < pz.par ? 'Under par — that should be impossible. Tell us how!' : 'Par! Nobody can do it in fewer.') : `${moves - pz.par} over par — par is ${pz.par}. Try again for three stars?`}</p>
      ${!live ? '<p class="muted small">A preview: Ice Path #1 goes live on 1 December, and results count from then.</p>' : isToday ? `<p class="ice-streak">🔥 Streak <b>${streak(rec.days)}</b> day${streak(rec.days) === 1 ? '' : 's'} · best ${bestStreak(rec.days)}${earned ? ` · <b>+${earned} 🪙</b>` : ''}</p>` : '<p class="muted small">An older puzzle: it doesn\'t count for your streak.</p>'}
      ${toBoard ? `<form class="name-form ice-board" autocomplete="off">
        <p class="ice-board-time">Board time <b>${clockText(boardMs(ms, moves, pz.par))}</b>${over ? ` <small class="muted">(${clockText(ms)} + ${over * OVER_PAR_S} s for ${over} move${over === 1 ? '' : 's'} over par)</small>` : ''}</p>
        <input name="n" maxlength="12" placeholder="Your name" value="${esc(Store.name() || '')}" aria-label="Your name" enterkeyhint="done">
        <button class="btn primary" type="submit">Save to today's board</button>
        <p class="small muted" data-board-msg></p>
      </form>` : ''}
      ${justNow && badges.length ? `<p class="ice-badges">${badges.map((a) => `<span class="pill">${a.icon} New badge: <b>${esc(a.title)}</b>${a.tokens ? ` +${a.tokens} 🪙` : ''}</span>`).join(' ')}</p>` : ''}
      <pre class="ice-share" aria-label="Your share text">${esc(text)}</pre>
      <p class="ice-share-btns"><button class="btn primary" data-share>📤 Share</button> <button class="btn" data-copy>📋 Copy</button> <a class="btn wa" href="${whatsappLink(text)}" target="_blank" rel="noopener">${WA_ICON} WhatsApp</a> <button class="btn" data-picture>🖼️ Picture</button>${live && isToday ? ` <a class="btn" href="../leaderboard/?game=${BOARD.id}&period=daily">🏆 Board</a>` : ''}</p>
      <img class="ice-picture" data-picture-img alt="Your Ice Path result" hidden>
      ${yesterdayLink()}
      ${isToday ? `<p class="muted small">Next puzzle in <b data-until>${until()}</b> (midnight UTC).${justNow ? '' : ' You can play it again for fun — your result is kept.'}</p>` : `<p class="muted small"><a href="./">Play today's puzzle →</a></p>`}
    </div>`;
  const msg = (b, t) => { const o = b.textContent; b.textContent = t; setTimeout(() => { b.textContent = o; }, 1600); };
  el.querySelector('[data-copy]').onclick = async (e) => { try { await navigator.clipboard.writeText(text); msg(e.currentTarget, '✅ Copied'); } catch { prompt('Copy this:', text); } };
  el.querySelector('[data-share]').onclick = async (e) => {
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(text); msg(e.currentTarget, '✅ Copied to share'); } catch { prompt('Copy this:', text); }
  };
  el.querySelector('[data-picture]').onclick = (e) => makePicture(e.currentTarget, moves, myRoute, stars, ms);
  const form = el.querySelector('.ice-board');
  if (form) form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = form.querySelector('[data-board-msg]'), btn = form.querySelector('button');
    btn.disabled = true; msg.textContent = 'Saving…';
    try {
      const name = form.n.value.trim();
      const res = await Scores.submit({ game: BOARD.id, name, score, level: moves, mode: 'daily', session, flair: Tokens.flair() });
      Store.setName(name);
      msg.innerHTML = `Saved — <b>#${res.rank}</b> on today's board. <a href="../leaderboard/?game=${BOARD.id}&period=daily">See the board →</a>`;
    } catch (err) { msg.textContent = err.message || 'Could not save — try again.'; btn.disabled = false; }
  };
  clearInterval(timer);
  if (isToday) timer = setInterval(() => { const u = el.querySelector('[data-until]'); if (u) u.textContent = until(); }, 30000);
  if (justNow) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
}

/** "Missed yesterday's?" — an older puzzle, for fun (it doesn't count for the streak). */
function yesterdayLink() {
  const y = addDays(today, -1);
  if (!live || !isToday || y < FIRST_DAY || load().days[y]) return '';
  const yp = puzzleFor(y);
  return `<p class="small"><a href="?day=${y}">Missed yesterday's? Play Ice Path #${yp.number} (${yp.day}) →</a></p>`;
}

/** A 1200×630 picture of the result: stars, moves and par, the route in arrows, the Iceman (never the lake). */
function makePicture(btn, moves, myRoute, stars, ms = null) {
  const W = 1200, H = 630, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0b2a40'); bg.addColorStop(1, '#030b12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const frost = g.createLinearGradient(0, 0, W, H); frost.addColorStop(0, '#e0f2fe'); frost.addColorStop(0.5, '#38bdf8'); frost.addColorStop(1, '#e0f2fe');
  g.strokeStyle = frost; g.lineWidth = 10; g.strokeRect(22, 22, W - 44, H - 44);
  drawIceman(g, { x: 220, y: 500, k: 6.2, stage: 3, face: 1, mode: 'idle', phase: 0, t: 0.3, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, PAL.ice, null);
  g.textAlign = 'left'; g.fillStyle = '#a8cfe3'; g.font = '700 30px Georgia, "Times New Roman", serif';
  g.fillText(`${CONFIG.siteName} Daily`, 430, 110);
  g.fillStyle = frost; g.font = '900 68px Georgia, "Times New Roman", serif'; g.fillText(`Ice Path #${pz.number}`, 430, 185);
  g.fillStyle = '#e0f2fe'; g.font = '700 34px system-ui, sans-serif'; g.fillText(`${pz.day} · ${moves} moves${ms != null ? ` · ${clockText(ms)}` : ''} · par ${pz.par}`, 430, 240);
  g.font = '60px system-ui, sans-serif'; g.fillStyle = '#fde047'; g.fillText('★'.repeat(stars), 430, 315); g.fillStyle = '#ffffff33'; g.fillText('★'.repeat(3 - stars), 430 + g.measureText('★'.repeat(stars)).width, 315);
  // the route: arrows, ten a row
  const ARROW = ['↑', '→', '↓', '←'];
  g.fillStyle = '#7dd3fc'; g.font = '700 40px system-ui, sans-serif';
  myRoute.slice(0, 30).forEach((d, i) => g.fillText(ARROW[d], 430 + (i % 10) * 52, 385 + Math.floor(i / 10) * 52));
  g.fillStyle = '#a8cfe3'; g.font = '600 24px system-ui, sans-serif'; g.fillText(`${location.host}/daily/`, 430, 560);
  const url = c.toDataURL('image/png');
  const img = document.querySelector('[data-picture-img]'); img.src = url; img.hidden = false;
  const a = document.createElement('a'); a.href = url; a.download = `ice-path-${pz.number}.png`; a.className = 'btn'; a.textContent = '⬇️ Save picture';
  btn.replaceWith(a); a.click();
}

// More deals of the day: the Classics that have one (classics/<id>/?daily=1), once they're built
{
  const deals = builtClassics().filter((c) => c.daily);
  if (deals.length) {
    const sec = document.createElement('section');
    sec.className = 'hall-card ice-how';
    sec.innerHTML = `<h2>More deals of the day</h2><ul>${deals.map((c) => `<li><a href="../classics/${c.id}/?daily=1">${c.icon} Today's ${esc(c.title)}</a></li>`).join('')}</ul><p class="small"><a href="../classics/">All the classic games →</a></p>`;
    document.querySelector('.ice-how')?.after(sec);
  }
}

size(); hud();
if (isToday && load().days[pz.key]) showResult(false);
requestAnimationFrame(frame);
window.icePath = { pz, get state() { return st; }, get ranked() { return ranked; }, elapsed, go, undo, restart };   // for tests
