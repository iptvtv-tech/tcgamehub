// ─────────────────────────────────────────────────────────────
//  ARCADE ENGINE — the shared "shell" every game runs inside.
//
//  It gives each game: a crisp auto-scaling canvas, a fixed-step game loop,
//  keyboard/mouse/touch/swipe input, sound, particles & screen shake,
//  levels + bonus rounds, combos, lives, checkpoints, pause, the daily
//  challenge, badges, and the game-over / high-score screen.
//
//  A game only has to describe itself and draw — see games/_template/game.js
// ─────────────────────────────────────────────────────────────
import { CONFIG } from './config.js';
import { staleFingers } from './touch.js';
import { GAMES, GLOBAL_ACHIEVEMENTS, gameById, zoneOf, chapterOf, chapterById, crownTitle, crownBadgeId, chapterPrizes, CHAPTER_ZONES } from './games.js';
import { eggSVG, eggName, crownSVG, ICE_CROWN } from './eggs.js';
import { Store } from './storage.js';
import { Sound } from './audio.js';
import { Scores, cleanName, nameProblem } from './scores.js';
import { makeRng, hashString, todayKey } from './rng.js';
import { whatsappLink, WA_ICON } from './site.js';
import { Legends, applyTheme } from './legends.js';
import { event as statEvent } from './stats.js';
import { Tokens } from './tokens.js';
import { keeperHTML } from './keeper.js';
import { playJewelCutscene, playCrownCeremony } from './cutscene.js';
import { reactionHTML } from './reactions.js';
import { ZoneLock } from './zones.js';

/** Embed mode (?embed=1): the page that game directories put in their frame (NoAdsGames, itch.io).
 *  They turn away a game that leads players to token sales, promotions or the rest of an arcade,
 *  so here the game stands alone: no link on any screen (arcade, shop, leaderboard, sharing, other
 *  games), no Tokens chip and no token rewards, and none of the page below the game.
 *  theme-boot.js marks <html class="embed"> before the page paints; game.css hides the rest. */
// The itch.io build (tools/build-itch.mjs) marks its page data-build="itch" and plays the same way:
// no links out, no tokens, nothing below the game.
export const ITCH = globalThis.document?.documentElement?.dataset?.build === 'itch' || /\.itch\.zone$/.test(String(globalThis.location?.hostname || ''));
export const EMBED = ITCH || /(?:^|&)embed=1(?:&|$)/.test(String(globalThis.location?.search || '').replace(/^\?/, ''));
/** Déise Media's members' cabinet (deisemedia.com/members/games/) frames a game with ?embed=1&deise=<its origin>.
 *  At game over the game tells that page its score and run ticket, so the score counts for the signed-in
 *  member; their server checks the ticket. Only those origins are told (postMessage checks it for us). */
const DEISE_ORIGIN = (() => {
  const o = new URLSearchParams(String(globalThis.location?.search || '')).get('deise') || '';
  return EMBED && globalThis.parent !== globalThis && /^https:\/\/((www\.)?deisemedia\.com|[a-z0-9-]+\.deisemedia-site\.pages\.dev)$/.test(o) ? o : '';
})();
/** Takes every link out of a piece of the page (embed mode), then any row or box left empty. */
function unlink(root) {
  root.querySelectorAll('a').forEach((a) => a.remove());
  root.querySelectorAll('.row, .try-more').forEach((el) => { if (!el.querySelector('button, input')) el.remove(); });
}

const STEP = 1 / 120; // physics runs at a fixed 120 updates per second
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.floor(n).toLocaleString('en-GB');

// Started on the next microtask so a game file can call runGame() at the top
// and declare its class further down.
export function runGame(def) { queueMicrotask(() => { window.shell = new Shell(def); }); }

// ── Particles, floating text, rings, shake, flash ───────────────
class FX {
  constructor() { this.clear(); }
  clear() { this.parts = []; this.texts = []; this.rings = []; this.shakeT = 0; this.shakeMag = 0; this.flashA = 0; this.flashColor = '#fff'; }
  burst(x, y, { count = 16, color = '#fff', colors = null, speed = 180, life = 0.6, size = 3, gravity = 0, angle = 0, spread = Math.PI * 2 } = {}) {
    // The equipped effect pack (Token Shop) re-dresses every burst, in every game.
    const pk = Tokens.fxPack();
    if (pk === 'fx-embers') gravity -= 80;
    if (pk === 'fx-bubbles') { gravity = -55; speed *= 0.65; }
    if (pk === 'fx-frost') { gravity = gravity * 0.35 + 45; speed *= 0.8; life *= 1.3; }   // shards that drift down like snow
    if (pk === 'fx-snow') { gravity = 28; speed *= 0.45; life *= 2; }   // flakes that float down
    if (pk === 'fx-leaves') { gravity = gravity * 0.3 + 40; speed *= 0.6; life *= 1.7; }   // leaves that flutter down
    if (pk === 'fx-diamond') { gravity = gravity * 0.2 + 12; speed *= 0.7; life *= 1.6; }   // stars of ice that hang in the air
    const frost = ['#f0f9ff', '#bae6fd', '#7dd3fc', '#e0f2fe'];
    const diamond = ['#ffffff', '#e0f2fe', '#c7d2fe', '#a5f3fc'];
    const leaves = ['#4ade80', '#22c55e', '#a3e635', '#15803d', '#facc15'];
    const party = ['#f472b6', '#22d3ee', '#fbbf24', '#a3e635', '#c084fc'];
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.65);
      const col = pk === 'fx-confetti' && i % 2 ? party[i % party.length] : pk === 'fx-frost' && i % 3 ? frost[i % frost.length]
        : pk === 'fx-diamond' && i % 4 ? diamond[i % diamond.length] : pk === 'fx-snow' ? (i % 3 ? '#ffffff' : '#dbeafe') : pk === 'fx-leaves' ? leaves[i % leaves.length] : colors ? colors[i % colors.length] : color;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.4), max: life, size: size * (0.6 + Math.random() * 0.7), color: col, gravity, pk, sd: Math.random() * 360 });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  }
  confetti(W, H) {
    const colors = ['#f472b6', '#22d3ee', '#fbbf24', '#a3e635', '#c084fc', '#fb7185'];
    for (let i = 0; i < 4; i++) this.burst(W * (0.2 + i * 0.2), H * 0.45, { count: 22, colors, speed: 420, life: 1.3, size: 4, gravity: 600, angle: -Math.PI / 2, spread: 1.6 });
  }
  text(x, y, str, { color = '#fff', size = 22, life = 0.9, rise = 55 } = {}) { this.texts.push({ x, y, str, color, size, life, max: life, rise }); }
  ring(x, y, { color = '#fff', radius = 40, life = 0.45, width = 3 } = {}) { this.rings.push({ x, y, color, radius, life, max: life, width }); }
  shake(mag = 6, dur = 0.25) {
    if (REDUCED_MOTION) mag *= 0.25;
    this.shakeMag = Math.max(this.shakeMag, mag); this.shakeT = Math.max(this.shakeT, dur);
  }
  // Photosensitivity safety: full-screen flashes are soft (max 30% opacity), never more than
  // ~2 per second (WCAG 2.3.1 allows up to 3), and switched off entirely for players whose
  // device is set to "reduce motion".
  flash(color = '#fff', a = 0.45) {
    if (REDUCED_MOTION) return;
    const now = performance.now();
    if (now - (this.lastFlash || 0) < 450) return;
    this.lastFlash = now;
    this.flashColor = color; this.flashA = Math.min(a, 0.3);
  }
  update(dt) {
    for (const p of this.parts) { p.life -= dt; p.vy += p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= t.rise * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const r of this.rings) r.life -= dt;
    this.rings = this.rings.filter((r) => r.life > 0);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.shakeT === 0) this.shakeMag = 0;
    this.flashA = Math.max(0, this.flashA - dt * 2.2);
  }
  offset() {
    if (!this.shakeT) return [0, 0];
    const m = this.shakeMag * Math.min(1, this.shakeT * 4);
    return [(Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m];
  }
  render(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      const k = Math.max(0, p.life / p.max);
      ctx.globalAlpha = k;
      switch (p.pk) {
        case 'fx-confetti': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.sd + (1 - k) * 7);
          ctx.fillStyle = p.color; ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
          ctx.restore(); break;
        }
        case 'fx-pixel': {
          ctx.globalAlpha = k > 0.66 ? 1 : k > 0.33 ? 0.6 : 0.3;
          const s4 = Math.max(3, Math.round(p.size * 1.5)), gx = Math.round(p.x / 3) * 3, gy = Math.round(p.y / 3) * 3;
          ctx.fillStyle = p.color; ctx.fillRect(gx - s4 / 2, gy - s4 / 2, s4, s4); break;
        }
        case 'fx-rainbow':
          ctx.fillStyle = `hsl(${(p.sd + (1 - k) * 320) % 360}, 95%, 65%)`;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
        case 'fx-embers':
          ctx.fillStyle = `hsl(${Math.round(45 * k)}, 95%, ${Math.round(45 + 25 * k)}%)`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, Math.PI * 2); ctx.fill(); break;
        case 'fx-frost': {
          // a thin ice shard, or every third particle a little six-armed snowflake, turning as it falls
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.sd + (1 - k) * 2.5);
          const r = p.size * 1.6;
          if (Math.round(p.sd) % 3) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.32, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.32, 0); ctx.closePath(); ctx.fill(); }
          else { ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.size * 0.3); ctx.beginPath(); for (let j = 0; j < 3; j++) { const q = j * Math.PI / 3; ctx.moveTo(-Math.cos(q) * r, -Math.sin(q) * r); ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); } ctx.stroke(); }
          ctx.restore(); break;
        }
        case 'fx-snow': {
          // a soft round flake that sways side to side as it drifts
          const sx = p.x + Math.sin(p.sd + (1 - k) * 6) * p.size * 2.5;
          ctx.fillStyle = p.color; ctx.globalAlpha = k * 0.9;
          ctx.beginPath(); ctx.arc(sx, p.y, p.size * 1.1, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = k * 0.35; ctx.beginPath(); ctx.arc(sx, p.y, p.size * 2, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'fx-leaves': {
          // a pointed leaf that rocks side to side as it flutters down
          const sx = p.x + Math.sin(p.sd + (1 - k) * 5) * p.size * 2;
          ctx.save(); ctx.translate(sx, p.y); ctx.rotate(Math.sin(p.sd + (1 - k) * 5) * 0.9);
          const r = p.size * 1.7; ctx.fillStyle = p.color; ctx.globalAlpha = Math.min(1, k * 1.5);
          ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.7, 0, 0, r); ctx.quadraticCurveTo(-r * 0.7, 0, 0, -r); ctx.fill();
          ctx.restore(); break;
        }
        case 'fx-diamond': {
          // a four-point star that twinkles as it hangs (each one on its own beat)
          const tw = 0.55 + 0.45 * Math.sin(p.sd + (1 - k) * 18), r = p.size * (1.3 + 0.9 * tw);
          ctx.globalAlpha = k * (0.5 + 0.5 * tw);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * 0.22, p.y - r * 0.22); ctx.lineTo(p.x + r, p.y); ctx.lineTo(p.x + r * 0.22, p.y + r * 0.22);
          ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * 0.22, p.y + r * 0.22); ctx.lineTo(p.x - r, p.y); ctx.lineTo(p.x - r * 0.22, p.y - r * 0.22); ctx.closePath(); ctx.fill();
          break;
        }
        case 'fx-bubbles':
          ctx.strokeStyle = p.color; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.5 - 0.7 * k), 0, Math.PI * 2); ctx.stroke(); break;
        default:
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    for (const r of this.rings) {
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.color; ctx.lineWidth = r.width;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.radius * (0.3 + k), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const k = t.life / t.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      const s = t.size * (k > 0.85 ? 1 + (k - 0.85) * 2 : 1);
      ctx.font = `800 ${s}px system-ui, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();
  }
}

// ── Keyboard, mouse, touch and swipe ────────────────────────────
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'action', Enter: 'action',
};

class Input {
  constructor(shell) {
    this.shell = shell;
    this.down = new Set();
    this.pointer = { x: shell.W / 2, y: shell.H / 2, down: false, used: false };
    /** Every finger / button currently down, by pointerId: Map<id, {x, y, t}> in logical px.
     *  `pointer` above keeps the one-finger behaviour every game was written for; games that
     *  need two thumbs (Pinball Blast flippers, Neon Beat holds) read this instead. */
    this.pointers = new Map();
    this.swipe = null;

    addEventListener('keydown', (e) => this.onKey(e));
    addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) this.down.delete(a); });
    addEventListener('blur', () => this.down.clear());

    const el = shell.canvas;
    el.addEventListener('pointerdown', (e) => this.onPointer(e, 'down'));
    addEventListener('pointermove', (e) => this.onPointer(e, 'move'));
    addEventListener('pointerup', (e) => this.onPointer(e, 'up'));
    addEventListener('pointercancel', (e) => { this.pointer.down = false; this.swipe = null; this.pointers.delete(e.pointerId); });
    addEventListener('blur', () => this.letGo());
    addEventListener('pagehide', () => this.letGo());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.letGo(); });
    // Phones: a finger's "up" does not always arrive (an iPhone can drop or cancel it during a long press
    // near the screen's edge, and holding an on-screen button is a long press). Every touch event carries
    // the phone's own list of fingers on the canvas, so a moment after each one the two are compared and
    // any finger the phone no longer lists is let go (touch.js). The moment's wait lets a pointer "up"
    // that is merely late arrive first, so taps are never lost.
    this.touches = null; this.touchTimer = 0;
    const onTouch = (e) => {
      this.touches = Array.from(e.targetTouches, (q) => { const [x, y] = this.toLogical(q); return { x, y }; });
      if (e.cancelable && shell.state === 'playing') e.preventDefault();     // no magnifier, double-tap zoom or scroll under the thumbs
      clearTimeout(this.touchTimer); this.touchTimer = setTimeout(() => this.reconcile(), 90);
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) el.addEventListener(type, onTouch, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  isDown(action) { return this.down.has(action); }
  /** Let go of every finger (the page lost focus or was hidden: no "up" will come). */
  letGo() { for (const id of [...this.pointers.keys()]) this.drop(id); this.pointer.down = false; this.swipe = null; }
  /** Let go of the fingers the phone no longer lists (see the constructor). */
  reconcile() {
    if (!this.touches) return;
    const held = [];
    for (const [id, q] of this.pointers) if (q.touch) held.push({ id, x: q.x, y: q.y });
    for (const id of staleFingers(held, this.touches)) this.drop(id);
  }
  /** One finger is gone without an "up": tell everyone who follows fingers themselves (the engine's own
   *  list, and the games that keep a stick or a drag by pointer id) with a cancel. */
  drop(id) {
    this.pointers.delete(id);
    try { dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', bubbles: true })); } catch { this.pointer.down = false; this.swipe = null; }
  }

  onKey(e) {
    const s = this.shell;
    const typing = e.target instanceof HTMLInputElement;
    if (e.code === 'Escape' || (e.code === 'KeyP' && !typing)) { s.togglePause(); e.preventDefault(); return; }
    if (typing) return;
    if (e.code === 'KeyM') { s.toggleMute(); return; }
    const a = KEYMAP[e.code];
    const onControl = e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement;
    // On menus, let a focused button/link handle Enter/Space itself.
    if (onControl && !['playing', 'banner', 'clear', 'dying'].includes(s.state)) {
      if (s.state === 'over' && !s.overReady && a === 'action') e.preventDefault(); // avoid instant accidental restart
      return;
    }
    if (a) e.preventDefault();
    if (e.repeat) { if (a) this.down.add(a); return; }
    if (s.state === 'title' && a === 'action') { if (!s.locked) s.startRun(s.chosenStart); return; }
    if (s.state === 'over' && (a === 'action' || e.code === 'KeyR') && s.overReady) { s.restart(); return; }
    if (!a) return;
    this.down.add(a);
    if (s.state === 'playing') s.game.onAction?.(a);
    else if (s.state === 'banner' && s.def.pressDuringBanner) s.game.onAction?.(a);
  }

  toLogical(e) {
    const r = this.shell.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * this.shell.W, (e.clientY - r.top) / r.height * this.shell.H - this.shell.bands.top];
  }

  onPointer(e, type) {
    const s = this.shell, p = this.pointer;
    if (type === 'up') this.pointers.delete(e.pointerId);
    else if (type === 'down' || this.pointers.has(e.pointerId)) {
      const [px, py] = this.toLogical(e);
      const q = this.pointers.get(e.pointerId) || { t: performance.now(), touch: e.pointerType === 'touch' };
      q.x = px; q.y = py; this.pointers.set(e.pointerId, q);
    }
    if (type !== 'down' && !p.down && e.pointerType !== 'mouse') return;
    const [x, y] = this.toLogical(e);
    p.x = x; p.y = y;
    if (type === 'down') {
      e.preventDefault();
      // throws while the mouse is locked (Void Breaker, TC Pixel Craft): skip it then, so the tap still counts
      if (!document.pointerLockElement) { try { s.canvas.setPointerCapture?.(e.pointerId); } catch { /* not capturable */ } }
      p.down = true; p.used = true;
      this.swipe = { x, y, t: performance.now(), moved: false };
      Sound.unlock();
      if (s.state === 'playing') s.game.onAction?.('press', x, y);
    } else if (type === 'move') {
      if (s.state === 'playing') s.game.onPointerMove?.(x, y, p.down);
      const sw = this.swipe;
      if (p.down && sw) {
        const dx = x - sw.x, dy = y - sw.y;
        const min = 26 * (s.W / 500);
        if (Math.hypot(dx, dy) > min) {
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          if (s.state === 'playing') s.game.onAction?.(dir);
          this.swipe = { x, y, t: performance.now(), moved: true };
        }
      }
    } else if (type === 'up') {
      const sw = this.swipe;
      p.down = false;
      if (s.state === 'playing') {
        s.game.onAction?.('release', x, y);
        if (sw && !sw.moved && performance.now() - sw.t < 350) s.game.onAction?.('tap', x, y);
      }
      this.swipe = null;
    }
  }
}

// ── The shell ───────────────────────────────────────────────────
class Shell {
  constructor(def) {
    this.def = def;
    this.id = def.id;
    this.meta = gameById(def.id) || { title: def.title || def.id, tagline: '', controls: '', color: '#22d3ee', achievements: [] };
    this.W = def.width; this.H = def.height;
    /** Portrait bands (opt-in def.extend = { maxH }): on a tall screen the logical height grows
     *  up to maxH, the game's own def.width × def.height box stays centred, and the extra space
     *  becomes top/bottom bands (shell.bands = { top, bottom }, 0 on desktop). The game keeps
     *  drawing in box coordinates; a game may draw into the bands (y < 0 or y > boxH), or set
     *  def.drawBands(ctx, bands) for its own band chrome — handy for moving touch controls off
     *  the playfield. Pointer events in the bands reach the game in the same coordinates. */
    this.boxW = def.width; this.boxH = def.height;
    this.bands = { top: 0, bottom: 0 };
    this.glLayers = [];   // WebGL canvases shown under the 2D canvas (glLayer below)
    this.gold = false; // set after meta is known (below)
    const params = new URLSearchParams(location.search);
    this.daily = params.get('daily') === '1' && !def.noDaily;   // noDaily: fixed-layout games where the Daily seed changes nothing
    this.mode = this.daily ? 'daily' : 'normal';
    this.glCopy = params.get('glcopy') === '1';   // ?glcopy=1: copy 3D pictures into the 2D canvas the old way (for timing)
    this.showFps = params.get('fps') === '1';      // ?fps=1: a frames-per-second readout in the corner (for phone tests)
    this.checkpoints = this.computeCheckpoints();
    this.gold = !!this.meta.gold && Legends.goldOn(this.id);
    // "Beat my score" links: ?beat=12450&by=Sam
    const beat = parseInt(params.get('beat'), 10), by = cleanName(params.get('by') || '');
    this.challenge = beat > 0 && beat < 1e9 ? { score: beat, by: by && !nameProblem(by) ? by : 'A friend' } : null;
    if (this.challenge) statEvent('arrive', 'challenge');   // anonymous: no score or name sent
    const wanted = parseInt(params.get('start'), 10);
    this.chosenStart = this.checkpoints.includes(wanted) ? wanted : 1;

    this.state = 'title';
    this.score = 0; this.level = 1; this.lives = def.lives || 1; this.bonus = false; this.bonusLeft = 0;
    this.comboCount = 0; this.comboTimer = 0; this.multiplier = 1;
    this.time = 0; this.playTime = 0; this.timers = [];
    this.rng = makeRng(hashString(todayKey() + this.id));
    this.sound = Sound;
    this.fx = new FX();

    this.buildDom();
    this.input = new Input(this);
    /** true on touch-first devices (checked once; games read s.coarse instead of matchMedia every frame) */
    this.coarse = matchMedia('(pointer: coarse)').matches;
    this.measureRafCap();
    this.ctx = this.canvas.getContext('2d');
    this.fit();
    new ResizeObserver(() => this.fit()).observe(this.stageEl);

    this.game = def.create(this);
    this.showTitle();

    document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
    addEventListener('blur', () => this.autoPause());

    this.last = performance.now(); this.acc = 0;
    requestAnimationFrame((t) => this.frame(t));
  }

  // ── Helpers games use ────────────────────────────────────────
  /** Difficulty multiplier: grows `perLevel` (7%) each level, capped. */
  speed(perLevel = 0.07, cap = 2.4, level = this.level) { return Math.min(cap, Math.pow(1 + perLevel, level - 1)); }
  isBonusLevel(level) {
    if (this.def.secretLevel && level >= this.def.secretLevel) return false;
    if (this.def.bonusLevels) return this.def.bonusLevels.includes(level);
    return level % CONFIG.bonusEvery === 0;
  }
  isSecretLevel(level = this.level) { return !!this.def.secretLevel && level === this.def.secretLevel; }
  /** Flawless = started at level 1 and never lost a life. */
  isFlawless() { return this.startLevel === 1 && !this.livesLost; }

  /** Add points. With {chain:true} it counts toward the combo and gets multiplied. */
  award(base, x, y, { chain = false, color = '#fff', size = 20 } = {}) {
    if (chain) this.comboHit();
    const pts = Math.round(base * (chain ? this.multiplier : 1));
    this.addScore(pts);
    if (x !== undefined) this.fx.text(x, y, `+${fmt(pts)}`, { color, size });
    return pts;
  }
  addScore(pts) {
    this.score += pts;
    for (const a of this.meta.achievements || []) {
      const m = /^score(\d+)k$/.exec(a.id);
      if (m && this.score >= +m[1] * 1000) this.unlock(a.id);
    }
    this.updateHud();
  }
  comboHit() {
    this.comboCount++;
    this.comboTimer = this.def.comboWindow || 0;
    const m = Math.min(this.def.maxMultiplier || 5, 1 + Math.floor((this.comboCount - 1) / (this.def.comboStep || 3)));
    if (m > this.multiplier) {
      this.multiplier = m;
      this.sound.play('combo', m);
      this.fx.text(this.W / 2, this.boxH * 0.28, `x${m} COMBO!`, { color: '#fbbf24', size: 34, life: 1.1, rise: 30 });
      this.def.onCombo?.(m);
      for (const a of this.meta.achievements || []) {
        const mm = /^combo(\d+)$/.exec(a.id);
        if (mm && m >= +mm[1]) this.unlock(a.id);
      }
    }
    this.updateHud();
    return this.multiplier;
  }
  resetCombo() {
    if (this.comboCount === 0) return;
    this.comboCount = 0; this.multiplier = 1; this.updateHud();
  }

  /** Call when the player finishes the level (or the engine does, when a bonus timer ends). */
  completeLevel() {
    if (this.state !== 'playing') return;
    this.state = 'clear';
    const pts = this.def.levelClearPoints ? this.def.levelClearPoints(this.level, this.bonus) : this.level * 100;
    this.addScore(pts);
    this.sound.play('levelup');
    this.fx.confetti(this.W, this.boxH);
    this.after(0.5, () => this.reward(this.bonus ? 'bonus' : 'level'));
    this.fx.text(this.W / 2, this.boxH * 0.42, this.bonus ? 'BONUS COMPLETE!' : (this.def.clearText || 'LEVEL CLEAR!'), { color: '#a3e635', size: 38, life: 1.3, rise: 20 });
    this.fx.text(this.W / 2, this.boxH * 0.52, `+${fmt(pts)}`, { color: '#fff', size: 28, life: 1.3, rise: 20 });
    this.game.onLevelClear?.();
    const fin = this.def.finalLevel;
    if (fin && this.level >= fin) {
      if (this.def.secretLevel && this.level === fin && this.isFlawless()) this.after(1.6, () => this.beginLevel(this.def.secretLevel));
      else this.after(1.4, () => this.finishRun());
    } else this.after(1.3, () => {
      // a game can hold the next level back for a moment (Crown Heist: sealing your progress with a code)
      const hold = this.game.beforeNextLevel?.(this.level);
      if (hold && typeof hold.then === 'function') hold.then(() => { if (this.state === 'clear') this.beginLevel(this.level + 1); });
      else this.beginLevel(this.level + 1);
    });
  }

  /** Call when the player is hit. Loses a life, or ends the game on the last one. */
  hurt() {
    if (this.state !== 'playing') return;
    this.lives--;
    this.livesLost = (this.livesLost || 0) + 1;
    this.resetCombo();
    this.updateHud();
    if (this.lives <= 0) return this.gameOver();
    this.state = 'dying';
    this.sound.play('lose');
    this.fx.shake(8, 0.3); this.fx.flash('#ff3355', 0.35);
    this.after(0.9, () => {
      this.game.onLifeLost?.();
      this.showBanner('Get ready!', `${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left`);
      this.state = 'banner';
      this.after(1.1, () => { this.hideBanner(); this.state = 'playing'; });
    });
  }

  /** Unlock one of this game's badges (ids from assets/js/games.js). */
  unlock(id, global = false) {
    const list = global ? GLOBAL_ACHIEVEMENTS : this.meta.achievements || [];
    const a = list.find((x) => x.id === id);
    if (!a) return;
    if (Store.unlockAch(global ? `g:${id}` : `${this.id}:${id}`)) { this.toast(a); this.reward('badge'); }
  }

  // ── Shared render caches (E3). A game draws its static scenery once into an offscreen
  //    canvas and blits it each frame, instead of rebuilding gradients and shadowBlur passes.
  /** Blit a cached full-stage layer. `key` must change whenever the drawing would (level, theme,
   *  LOW/HIGH, a brick breaking…): a new key paints once via `paint(c2)` in logical coordinates. */
  layer(ctx, key, paint) {   // NOTE: layers span the whole canvas; in a def.extend game call it outside the band translate (or don't combine the two)
    this._layers ??= new Map();
    const cw = ctx.canvas.width, ch = ctx.canvas.height, k = `${key}|${cw}x${ch}`;
    if (!this._layers.has(k)) {
      if (this._layers.size > 12) this._layers.clear();
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const c2 = cv.getContext('2d'); c2.scale(cw / this.W, ch / this.H); paint(c2);
      this._layers.set(k, cv);
    }
    ctx.drawImage(this._layers.get(k), 0, 0, this.W, this.H);
  }
  /** A soft radial glow as a cached sprite (replaces per-frame createRadialGradient).
   *  Draw with: const g = s.glowSprite(col); ctx.drawImage(g, x - r, y - r, r * 2, r * 2). */
  glowSprite(col, px = 64) {
    this._glows ??= new Map();
    let cv = this._glows.get(col);
    if (!cv) {
      if (this._glows.size > 24) this._glows.clear();
      cv = document.createElement('canvas'); cv.width = cv.height = px;
      const c2 = cv.getContext('2d');
      const g = c2.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      c2.fillStyle = g; c2.fillRect(0, 0, px, px);
      this._glows.set(col, cv);
    }
    return cv;
  }
  /** Drop every cached layer (a game calls this when its scenery changes wholesale). */
  dropLayers() { this._layers?.clear(); }

  /** Show a game's WebGL canvas under the 2D canvas instead of copying it in with drawImage every
   *  frame (in headless Chromium the copy was 87–97% of Void Breaker's and Lunar Delivery's render time). `opts.x/y/w/h`
   *  is the part of the game box it covers, in box coordinates (default: the whole box);
   *  `opts.pixelated` scales it without smoothing. The game calls layer.show() on every frame it
   *  rendered the canvas; a frame without show() hides it (a fallback renderer, a lost context).
   *  The 2D canvas still draws the HUD, particles and flashes over it, and screen shake moves both.
   *  Returns null with ?glcopy=1 (the old copy, for side-by-side timing): then use drawImage. */
  glLayer(canvas, opts = {}) {
    if (this.glCopy || !canvas) return null;
    const L = { canvas, rect: { x: opts.x ?? 0, y: opts.y ?? 0, w: opts.w ?? this.boxW, h: opts.h ?? this.boxH }, used: false, shown: false, tf: '' };
    L.show = () => { L.used = true; };
    canvas.className = 'gl-layer';
    canvas.setAttribute('aria-hidden', 'true');
    // z-index -1 inside an isolated wrap: above the page, under the 2D canvas (which stays the
    // wrap's first canvas, so taps and document.querySelector('.canvas-wrap canvas') still find it)
    Object.assign(canvas.style, { position: 'absolute', zIndex: '-1', pointerEvents: 'none', visibility: 'hidden', margin: '0' });
    if (opts.pixelated) canvas.style.imageRendering = 'pixelated';
    this.wrap.style.isolation = 'isolate';
    this.canvas.after(canvas);
    this.glLayers.push(L);
    this.placeGlLayers();
    return L;
  }
  /** Line every 3D layer up with its box (on resize and when the bands change). */
  placeGlLayers() {
    if (!this.glLayers.length) return;
    const kx = parseFloat(this.wrap.style.width) / this.W, ky = parseFloat(this.wrap.style.height) / this.H;
    this.glK = [kx, ky];
    for (const L of this.glLayers) {
      const r = L.rect, st = L.canvas.style;
      st.left = r.x * kx + 'px'; st.top = (r.y + this.bands.top) * ky + 'px';
      st.width = r.w * kx + 'px'; st.height = r.h * ky + 'px';
    }
  }
  /** After each draw: show the layers the game drew this frame, hide the rest, and shake them
   *  with the 2D canvas. Style writes only on change (they're cheap for the compositor). */
  syncGlLayers(ox, oy) {
    const [kx, ky] = this.glK || [1, 1];
    for (const L of this.glLayers) {
      if (L.used !== L.shown) { L.shown = L.used; L.canvas.style.visibility = L.used ? 'visible' : 'hidden'; }
      const tf = L.used && (ox || oy) ? `translate(${(ox * kx).toFixed(1)}px,${(oy * ky).toFixed(1)}px)` : '';
      if (tf !== L.tf) { L.tf = tf; L.canvas.style.transform = tf; }
    }
  }

  /** Arcade tokens for an event (see tokens.js); shows "+n 🪙" and updates the HUD. */
  reward(what) {
    if (EMBED) return 0;
    const n = Tokens.earn(what);
    if (!n) return 0;
    this.fx.text(this.W / 2, this.boxH * 0.16, `+${n} 🪙`, { color: '#fbbf24', size: 24, life: 1.4, rise: 24 });
    if (this.hud?.tokens) { this.hud.tokens.textContent = Tokens.balance().toLocaleString('en-GB'); this.hud.tokens.parentElement.classList.add('hot'); setTimeout(() => this.hud.tokens?.parentElement.classList.remove('hot'), 900); }
    return n;
  }

  after(sec, fn) { this.timers.push({ t: sec, fn }); }
  /** "level 7" — or the game's own wording, e.g. "day 6" (def.levelLabel / def.levelName) */
  reachedText(lower) { const n = this.def.levelName || 'Level'; const v = this.def.levelLabel ? this.def.levelLabel(this.level, this.bonus) : this.level; return `${lower ? n.toLowerCase() : n} ${v}`; }

  // ── Run flow ─────────────────────────────────────────────────
  computeCheckpoints() {
    if (this.daily || this.def.noCheckpoints) return [1];
    if (this.def.checkpoints) return this.def.checkpoints(Store.maxLevel(this.id));   // a game's own list (Crown Heist: any floor reached)
    const max = Math.min(Store.maxLevel(this.id), this.def.finalLevel || Infinity), list = [1];
    for (let l = CONFIG.bonusEvery + 1; l <= max; l += CONFIG.bonusEvery) list.push(l);
    return list;
  }

  startRun(startLevel = 1) {
    Sound.unlock();
    this.timers = [];
    this.fx.clear();
    this.startLevel = startLevel;
    this.score = 0; this.lives = this.def.lives || 1; this.playTime = 0;
    this.comboCount = 0; this.multiplier = 1;
    this.livesLost = 0; this.won = false;
    this.gold = !!this.meta.gold && Legends.goldOn(this.id);
    const seed = this.daily ? hashString(todayKey() + ':' + this.id) : (Math.random() * 4294967296) >>> 0;
    this.rng = makeRng(seed);
    this.session = Scores.startSession(this.id, this.mode);
    statEvent(this.daily ? 'daily' : 'start', this.id);     // one-time ticket; the server times the game
    Store.addPlay(this.id);
    this.unlock('first', true);
    { // playing the last unplayed game of a zone completes it: +50 tokens, once
      const z = zoneOf(this.id);
      if (z && ZoneLock.complete(z.n) && Store.unlockAch(`zone:${z.n}`)) this.after(1.6, () => { this.reward('zone'); this.fx.text(this.W / 2, this.boxH * 0.5, `ZONE ${z.n} COMPLETE!`, { color: '#a3e635', size: 30, life: 2, rise: 20 }); });
    }
    if (GAMES.every((g) => Store.plays(g.id) > 0)) this.unlock('all', true);
    if (Store.totalPlays() >= 10) this.unlock('plays10', true);
    if (Store.totalPlays() >= 50) this.unlock('plays50', true);
    if (this.daily) {
      this.unlock('daily', true);
      const firstToday = !Store.dailyStreak().today;
      const streak = Store.markDaily();
      if (firstToday) this.after(1.4, () => this.reward('daily'));
      if (streak >= 3) this.unlock('streak3', true);
      if (streak >= 7) this.unlock('streak7', true);
      if (streak >= 30) this.unlock('streak30', true);
    }
    this.hideOverlay();
    this.game.reset?.();
    if (Sound.musicOn && this.def.music !== false) Sound.startMusic(this.def.music || {});
    this.beginLevel(startLevel);
  }
  restart() { this.startRun(this.startLevel || 1); }

  beginLevel(level) {
    this.level = level;
    this.bonus = this.isBonusLevel(level);
    this.bonusLeft = this.bonus ? (this.def.bonusTime || 15) : 0;
    this.lastTick = Math.ceil(this.bonusLeft);
    if (this.bonus) this.unlock('bonus', true);
    Store.reachLevel(this.id, Math.min(level, this.def.finalLevel || level));
    for (const a of this.meta.achievements || []) {
      const m = /^level(\d+)$/.exec(a.id);
      if (m && level >= +m[1]) this.unlock(a.id);
    }
    this.game.startLevel(level, this.bonus);
    this.updateHud();
    const info = this.def.levelInfo ? this.def.levelInfo(level, this.bonus) : '';
    const secret = this.isSecretLevel(level);
    this.showBanner(secret ? (this.def.secretTitle || '??? SECRET LEVEL ???') : this.bonus ? '★ BONUS ROUND ★' : (this.def.levelTitle ? this.def.levelTitle(level) : `Level ${level}`), info, this.bonus || secret);
    this.sound.play(this.bonus || secret ? 'bonus' : 'go');
    if (this.def.music?.bpm) Sound.setTempo(this.def.music.bpm * Math.min(1.45, 1 + (level - 1) * 0.025));
    this.state = 'banner';
    this.after(this.bonus ? 1.7 : 1.35, () => { this.hideBanner(); this.state = 'playing'; });
  }

  /** Reached the end of a game with a fixed number of levels (def.finalLevel). */
  finishRun() {
    this.state = 'dying';
    this.won = true;
    this.sound.play('highscore');
    this.fx.confetti(this.W, this.boxH);
    this.after(1.2, () => this.showGameOver());
  }

  /** Legend games call this when the secret reward is revealed. */
  legendFound() {
    if (this.state === 'legend') return;
    this.state = 'legend';
    this.won = true;
    this.unlock('legend', true);
    this.reward('egg');
    const crownsBefore = Legends.crownsHeld(), eggsBefore = Legends.eggs();
    statEvent('egg', this.id);   // a Frost Crystal won (anonymous)
    Legends.grant(this.id);
    Legends.noteRun(this.id, { score: this.score, ms: this.playTime * 1000 });   // for the Legend's Journal
    for (const n of Legends.eggs()) this.unlock(`crown${n}`, true);   // the zone's Frost Crystal
    // the chapter whose crown this crystal completed (its six crystals are all in), or 0
    this.crownWon = Legends.crownsHeld().find((c) => !crownsBefore.includes(c)) || 0;
    if (this.crownWon) this.unlock(crownBadgeId(this.crownWon), true);   // "grand" = the Frost Crown
    Legends.syncCrowns();
    if (this.crownWon) applyTheme();                  // the arcade turns to ice
    if (this.def.legendBadge) this.unlock(this.def.legendBadge);
    Sound.stopMusic();
    this.after(this.def.legendRevealDelay ?? 6, () => this.playCutscene(eggsBefore));
  }

  /** The jewel cutscene (cutscene.js): the Iceman sets the zone's crystal or jewel in its crown, then the
   *  finale panel. Cosmetic only; a game that isn't a zone's Legends game goes straight to the panel. */
  playCutscene(eggsBefore) {
    const zone = zoneOf(this.id);
    if (!zone || zone.legendGame !== this.id) return this.showLegendPanel();
    const play = (n) => this.sound.play(n);
    playJewelCutscene({ zone: zone.n, before: eggsBefore, mount: this.wrap, play })
      .then(() => {
        // the stone that completed a crown: the crown ceremony, once per crown per player
        const ch = this.crownWon;
        if (!ch || Legends.ceremonySeen(ch)) return;
        Legends.markCeremony(ch);
        return playCrownCeremony({ chapter: ch, name: Legends.myName() || 'Legend', avatar: Tokens.avatarFace(Tokens.avatar()), stones: Legends.eggs(), mount: this.wrap, play });
      })
      .then(() => this.showLegendPanel());
  }

  /** Tell the Déise cabinet (if it framed this game) how the run ended. Once per run. */
  tellDeise(score) {
    if (!DEISE_ORIGIN || !this.session || this.deiseTold === this.session) return;
    const session = this.session; this.deiseTold = session;
    const msg = { type: 'tc-arcade-over', game: this.id, mode: this.mode, score: Math.floor(score), level: this.level };
    Promise.resolve(session).then((ticket) => {
      if (ticket) globalThis.parent.postMessage({ ...msg, session: ticket }, DEISE_ORIGIN);
    }).catch(() => {});
  }

  gameOver() {
    this.state = 'dying';
    this.sound.play('die');
    this.fx.shake(12, 0.45); this.fx.flash('#ff3355', 0.5);
    this.game.onGameOver?.();
    this.after(1.0, () => this.showGameOver());
  }

  togglePause() {
    if (this.state === 'paused') return this.resume();
    if (['playing', 'banner', 'clear', 'dying'].includes(this.state)) {
      this.prevState = this.state; this.state = 'paused';
      Sound.stopMusic();
      this.showPause();
    }
  }
  autoPause() { if (['playing', 'banner'].includes(this.state)) this.togglePause(); }

  // ── Graphics detail (games that set `detail: true` in their def read shell.lowDetail) ──
  /** true when the player (or the automatic check) chose LOW graphics. Shared by every game. */
  get lowDetail() { return Store.setting('lowDetail') === true; }
  detailChip() { return this.def.detail ? `<p><button class="chip${this.lowDetail ? '' : ' on'}" data-detail>🖥 Graphics: ${this.lowDetail ? 'LOW (smoother)' : 'HIGH'}</button></p>` : ''; }
  wireDetailChip(o, focus) {
    const b = o.querySelector('[data-detail]');
    if (!b) return;
    b.onclick = () => {
      Store.setSetting('lowDetail', !this.lowDetail);
      Store.setSetting('detailChosen', true);                      // the player picked: the watchdog leaves it alone
      b.classList.toggle('on', !this.lowDetail); b.textContent = `🖥 Graphics: ${this.lowDetail ? 'LOW (smoother)' : 'HIGH'}`;
      this.game.onDetailChange?.(this.lowDetail);
      Sound.play('click');
      focus?.focus({ preventScroll: true });
    };
  }
  /** Before play, measure the raw rAF rate on the title screen (nothing heavy is drawn). If the
   *  browser itself delivers ~30 fps (iOS Low Power Mode, some 30 Hz displays) the fps rules below
   *  would wrongly switch every capable phone to LOW for good, so they stand down. */
  measureRafCap() {
    const d = []; let prev = 0, t0 = 0;
    const tick = (t) => {
      if (!t0) t0 = t;
      if (prev) d.push(t - prev);
      prev = t;
      if (t - t0 < 1500) { requestAnimationFrame(tick); return; }
      if (d.length < 10) return;
      // A capped display delivers very regular ~33 ms frames; a device that is merely slow delivers
      // irregular ones — only the regular case is a cap.
      const sorted = [...d].sort((a, b) => a - b), med = sorted[sorted.length >> 1];
      const regular = d.filter((x) => Math.abs(x - med) < 4).length / d.length;
      this.rafCapped = med > 27 && med < 37 && regular > 0.8;
    };
    requestAnimationFrame(tick);
  }
  /** Watch the frame rate for a few seconds of play; if this device struggles, switch to LOW once (the player can switch back). */
  checkFrameRate(dt) {
    if (!this.def.detail) return;
    this.watchFrameRate(dt);
    if (this.rafCapped) return;                                    // the display itself runs at ~30 fps (iOS Low Power Mode): not a slow device
    if (this.perfDone || Store.setting('lowDetail') !== undefined) return;
    this.perfT = (this.perfT || 0) + dt;
    if (this.perfT < 2) return;                                    // let the level settle first
    this.perfN = (this.perfN || 0) + 1; this.perfS = (this.perfS || 0) + dt;
    if (this.perfS < 5) return;
    this.perfDone = true;
    if (this.perfN / this.perfS < 40) {
      Store.setSetting('lowDetail', true);
      this.game.onDetailChange?.(true);
      this.fx.text(this.W / 2, this.boxH * 0.3, '🖥 Low graphics on for smoother play', { color: '#e2e8f0', size: 16, life: 2.6 });
    }
  }
  /** Frame-rate watchdog (audit P2): on HIGH, if play drops below 25 fps for 3 seconds in a row,
   *  switch to LOW — unless the player chose HIGH themselves. */
  watchFrameRate(dt) {
    if (this.rafCapped || this.lowDetail || Store.setting('detailChosen') || this.state !== 'playing') { this.wdT = this.wdN = this.wdBad = 0; return; }
    if (dt > 0.5) return;                                          // a tab switch or a hitch, not a slow device
    this.wdT = (this.wdT || 0) + dt; this.wdN = (this.wdN || 0) + 1;
    if (this.wdT < 1) return;
    this.wdBad = this.wdN / this.wdT < 25 ? (this.wdBad || 0) + 1 : 0;
    this.wdT = this.wdN = 0;
    if (this.wdBad >= 3) {
      this.wdBad = 0; this.perfDone = true;
      Store.setSetting('lowDetail', true);
      this.game.onDetailChange?.(true);
      this.fx.text(this.W / 2, this.boxH * 0.3, '🖥 Low graphics on for smoother play', { color: '#e2e8f0', size: 16, life: 2.6 });
    }
  }
  resume() {
    if (this.state !== 'paused') return;
    this.hideOverlay();
    this.state = this.prevState;
    if (this.state === 'banner') this.bannerEl.hidden = false;
    this.last = performance.now();
    if (Sound.musicOn && this.def.music !== false) Sound.startMusic(this.def.music || {});
  }
  toggleMute() { Sound.setMuted(!Sound.muted); this.updateButtons(); }
  toggleMusic() {
    Sound.setMusic(!Sound.musicOn);
    if (Sound.musicOn && ['playing', 'banner', 'clear'].includes(this.state) && this.def.music !== false) Sound.startMusic(this.def.music || {});
    this.updateButtons();
  }

  // ── Main loop ────────────────────────────────────────────────
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.state === 'paused') { this.draw(); return; }
    this.time += dt;

    for (const t of this.timers) t.t -= dt;
    const due = this.timers.filter((t) => t.t <= 0);
    this.timers = this.timers.filter((t) => t.t > 0);
    due.forEach((t) => t.fn());

    if (this.state === 'playing') {
      this.checkFrameRate(dt);
      this.acc += dt;
      while (this.acc >= STEP) {
        this.acc -= STEP;
        this.tick(STEP);
        if (this.state !== 'playing') { this.acc = 0; break; }
      }
    } else {
      this.game.idle?.(dt);
    }
    this.fx.update(dt);
    this.draw();
  }

  tick(dt) {
    this.playTime += dt;
    if (this.comboTimer > 0) { this.comboTimer -= dt; if (this.comboTimer <= 0) this.resetCombo(); }
    if (this.bonus) {
      this.bonusLeft -= dt;
      const c = Math.ceil(this.bonusLeft);
      if (c !== this.lastTick) { this.lastTick = c; if (c <= 3 && c > 0) this.sound.play('tick'); this.updateHud(); }
      if (this.bonusLeft <= 0) { this.bonusLeft = 0; this.completeLevel(); return; }
    }
    this.game.update(dt);
  }

  draw() {
    // While a round is in play the page must not scroll (the "about" section sits under the stage).
    const inPlay = this.state === 'playing' || this.state === 'banner' || this.state === 'dying';
    if (inPlay !== this._inPlay) { this._inPlay = inPlay; document.body.classList.toggle('in-play', inPlay); if (inPlay) window.scrollTo(0, 0); }
    const ctx = this.ctx, s = this.scale;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    const [ox, oy] = this.fx.offset();
    if (this.bands.top || this.bands.bottom) this.drawBands(ctx);
    for (const L of this.glLayers) L.used = false;
    ctx.save();
    ctx.translate(ox, oy + this.bands.top);
    this.game.render(ctx);
    this.fx.render(ctx);
    ctx.restore();
    if (this.glLayers.length) this.syncGlLayers(ox, oy);
    if (this.fx.flashA > 0) {
      ctx.globalAlpha = this.fx.flashA; ctx.fillStyle = this.fx.flashColor;
      ctx.fillRect(0, 0, this.W, this.H); ctx.globalAlpha = 1;
    }
    if (this.showFps) this.drawFps(ctx);
  }
  /** ?fps=1: frames drawn in the last second, bottom right ("layer" / "copy" for the 3D games). */
  drawFps(ctx) {
    const now = performance.now();
    this.fpsN = (this.fpsN || 0) + 1; this.fpsT ||= now;
    if (now - this.fpsT >= 1000) { this.fpsVal = Math.round(this.fpsN * 1000 / (now - this.fpsT)); this.fpsN = 0; this.fpsT = now; }
    const how = this.glLayers.length ? ' · layer' : this.glCopy ? ' · copy' : '';
    ctx.save();
    ctx.font = '700 12px system-ui'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    const txt = `${this.fpsVal ?? '…'} fps${how}`, w = ctx.measureText(txt).width + 12;
    ctx.fillStyle = '#000b'; ctx.fillRect(this.W - w - 30, this.H - 24, w, 18);
    ctx.fillStyle = '#4ade80'; ctx.fillText(txt, this.W - 36, this.H - 15);
    ctx.restore();
  }

  /** The space above and below the game box on tall screens: a quiet frame in the game's accent
   *  colour. A game takes the bands over by defining def.drawBands(ctx, bands) — it draws in box
   *  coordinates (top band: y in [-bands.top, 0]; bottom band: y in [boxH, boxH + bands.bottom]). */
  drawBands(ctx) {
    const b = this.bands, col = this.meta.color || '#22d3ee';
    ctx.save();
    ctx.fillStyle = '#05050f';
    if (b.top) ctx.fillRect(0, 0, this.W, b.top);
    if (b.bottom) ctx.fillRect(0, b.top + this.boxH, this.W, b.bottom);
    ctx.fillStyle = col; ctx.globalAlpha = 0.35;
    if (b.top) ctx.fillRect(0, b.top - 1, this.W, 1);
    if (b.bottom) ctx.fillRect(0, b.top + this.boxH, this.W, 1);
    ctx.restore();
    if (this.def.drawBands) {
      ctx.save(); ctx.translate(0, b.top);
      this.def.drawBands.call(this.game, ctx, b, this);
      ctx.restore();
    }
  }

  // ── DOM: HUD, overlays ───────────────────────────────────────
  buildDom() {
    const m = this.meta;
    // The page's <title> is written by tools/build-pages.mjs (search-friendly); only the Daily Challenge changes it.
    if (this.daily) document.title = `Daily Challenge · ${m.title} · ${CONFIG.siteName}`;
    document.documentElement.style.setProperty('--game-color', m.color || '#22d3ee');
    const app = document.getElementById('app');
    if (EMBED) document.querySelectorAll('body > :not(#app):not(script)').forEach((el) => el.remove());
    app.innerHTML = `
      <header class="hud">
        ${EMBED ? '' : '<a class="hud-home" href="../../" title="Back to the arcade">←<span> Arcade</span></a>'}
        <div class="hud-title">${esc(m.title)}${this.daily ? ' <span class="pill daily">Daily</span>' : ''}</div>
        <div class="hud-stats">
          <div class="stat"><small>${esc(this.def.levelName || 'Level')}</small><b data-hud="level">1</b></div>
          <div class="stat score"><small>Score</small><b data-hud="score">0</b></div>
          <div class="stat combo" data-hud="combo-wrap"><small>Combo</small><b data-hud="combo">x1</b></div>
          <div class="stat" data-hud="lives-wrap" hidden><small>Lives</small><b data-hud="lives"></b></div>
          <div class="stat timer" data-hud="timer-wrap" hidden><small>Bonus</small><b data-hud="timer">15</b></div>
          <div class="stat best"><small>Best</small><b data-hud="best">0</b></div>
          ${EMBED ? '' : '<a class="stat tokens" href="../../shop/" title="Arcade tokens — spend them in the shop"><small>🪙 Tokens</small><b data-hud="tokens">0</b></a>'}
        </div>
        <div class="hud-buttons">
          <button class="icon-btn" data-btn="pause" title="Pause (P)" aria-label="Pause">⏸</button>
          <button class="icon-btn" data-btn="music" title="Music" aria-label="Toggle music">🎵</button>
          <button class="icon-btn" data-btn="mute" title="Sound (M)" aria-label="Toggle sound">🔊</button>
        </div>
      </header>
      <main class="stage">
        <div class="canvas-wrap">
          <canvas role="img" aria-label="${esc(m.title)} — ${esc((m.tagline || 'arcade game').replace(/[.!?]+$/, ''))}. Controls: ${esc(m.controls || 'keyboard, mouse or touch')}. Press Enter or Space to start, P to pause, M to mute."></canvas>
          <div class="banner" hidden><div class="banner-title"></div><div class="banner-sub"></div></div>
          <div class="overlay" hidden></div>
          <div class="toasts" aria-live="polite"></div>
        </div>
      </main>`;
    this.stageEl = app.querySelector('.stage');
    this.wrap = app.querySelector('.canvas-wrap');
    this.canvas = app.querySelector('canvas');
    this.overlayEl = app.querySelector('.overlay');
    this.bannerEl = app.querySelector('.banner');
    this.toastsEl = app.querySelector('.toasts');
    this.hud = {};
    app.querySelectorAll('[data-hud]').forEach((el) => { this.hud[el.dataset.hud] = el; });
    app.querySelector('[data-btn="pause"]').onclick = (e) => { e.currentTarget.blur(); this.togglePause(); };
    app.querySelector('[data-btn="mute"]').onclick = (e) => { e.currentTarget.blur(); this.toggleMute(); };
    app.querySelector('[data-btn="music"]').onclick = (e) => { e.currentTarget.blur(); this.toggleMusic(); };
    this.updateButtons();
  }

  fit() {
    // Size to the stage's content box: its padding (4px on phones, 10px on desktop) must stay
    // clear, or the canvas runs off the right/bottom edge of the screen by that much.
    const b = this.stageEl.getBoundingClientRect(), cs = getComputedStyle(this.stageEl);
    const r = {
      width: b.width - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0),
      height: b.height - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0),
    };
    if (this.def.extend && r.width > 0) {
      // how tall (in logical px) the stage is at full width; grow into it, up to maxH
      const ideal = Math.round(this.boxH * (r.height / Math.max(1, r.width)) * (this.boxW / this.boxH));
      const H = Math.max(this.boxH, Math.min(this.def.extend.maxH || Math.round(this.boxH * 1.2), ideal));
      const extra = H - this.boxH;
      const topShare = this.def.extend.topShare ?? 0.3;
      this.H = H;
      this.bands = { top: Math.round(extra * topShare), bottom: extra - Math.round(extra * topShare) };
      this.game?.onBandsChange?.(this.bands);
    }
    const k = Math.min(r.width / this.W, r.height / this.H);
    const w = Math.max(1, Math.floor(this.W * k)), h = Math.max(1, Math.floor(this.H * k));
    this.wrap.style.width = w + 'px'; this.wrap.style.height = h + 'px';
    this.wrap.style.fontSize = Math.max(11, Math.min(18, w / 30)) + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.scale = this.canvas.width / this.W;
    this.placeGlLayers();
  }

  updateHud() {
    const h = this.hud;
    h.level.textContent = this.isSecretLevel() ? '???' : this.def.levelLabel ? this.def.levelLabel(this.level, this.bonus) : this.bonus ? `${this.level}★` : this.level;
    h.score.textContent = fmt(this.score);
    h.best.textContent = fmt(Math.max(Store.best(this.id), this.state === 'title' ? 0 : this.score));
    if (h.tokens) h.tokens.textContent = Tokens.balance().toLocaleString('en-GB');
    h.combo.textContent = `x${this.multiplier}`;
    h['combo-wrap'].classList.toggle('hot', this.multiplier > 1);
    const lives = this.def.lives || 1;
    h['lives-wrap'].hidden = lives <= 1;
    h.lives.textContent = '♥'.repeat(Math.max(0, this.lives));
    h['timer-wrap'].hidden = !this.bonus;
    h.timer.textContent = Math.ceil(this.bonusLeft);
  }
  updateButtons() {
    const q = (b) => document.querySelector(`[data-btn="${b}"]`);
    q('mute').textContent = Sound.muted ? '🔇' : '🔊';
    q('music').classList.toggle('off', !Sound.musicOn);
  }

  showBanner(title, sub = '', gold = false) {
    this.bannerEl.querySelector('.banner-title').textContent = title;
    this.bannerEl.querySelector('.banner-sub').textContent = sub;
    this.bannerEl.classList.toggle('gold', gold);
    this.bannerEl.hidden = false;
    this.bannerEl.style.animation = 'none'; void this.bannerEl.offsetWidth; this.bannerEl.style.animation = '';
  }
  hideBanner() { this.bannerEl.hidden = true; }

  showOverlay(html) {
    this.overlayEl.className = 'overlay';
    this.overlayEl.innerHTML = `<div class="panel">${html}</div>`;
    if (EMBED) unlink(this.overlayEl);   // also catches a game's own extras (Crown Heist's "Enter it here")
    this.overlayEl.hidden = false;
    return this.overlayEl;
  }
  hideOverlay() { this.overlayEl.hidden = true; this.overlayEl.innerHTML = ''; this.hideBanner(); }

  toast(a) {
    this.sound.play('achieve');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-icon">${a.icon}</span><span><small>Badge unlocked</small><b>${esc(a.title)}</b></span>`;
    this.toastsEl.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2800);
    setTimeout(() => el.remove(), 3300);
  }

  showTitle() {
    this.state = 'title';
    this.updateHud();
    const m = this.meta;
    this.locked = false;   // every game is open; zones are the recommended order
    const best = Store.best(this.id);
    const cps = this.checkpoints;
    const o = this.showOverlay(`
      <div class="title-art" style="--c:${m.color}">${esc(m.title)}</div>
      ${this.daily ? `<p class="pill daily big">📅 Daily Challenge · ${todayKey()}</p><p class="muted">Same level layout for everyone today. Own leaderboard.</p>${streakNote()}` : `<p class="tagline">${esc(m.tagline || '')}</p>`}
      ${this.challenge ? `<p class="challenge">🎯 <b>${esc(this.challenge.by)}</b> challenged you: beat <b>${fmt(this.challenge.score)}</b>!</p>` : ''}
      <p class="controls">🎮 ${esc(m.controls || '')}</p>
      ${this.def.titleHint ? `<p class="legend-hint">${esc(this.def.titleHint)}</p>` : ''}
      ${this.def.titleExtra ? this.def.titleExtra() : ''}
      ${m.gold && Legends.goldUnlocked(this.id) ? `<p><button class="chip gold-chip${Legends.goldOn(this.id) ? ' on' : ''}" data-gold>✨ ${esc(m.gold)}: ${Legends.goldOn(this.id) ? 'ON' : 'OFF'}</button></p>` : ''}
      ${this.detailChip()}
      ${cps.length > 1 ? `<div class="checkpoints"><small>Start from</small>${cps.map((l) => `<button class="chip${l === this.chosenStart ? ' on' : ''}" data-start="${l}">${esc(this.def.levelName || 'Level')} ${l}</button>`).join('')}</div>` : ''}
      <button class="btn primary big" data-act="play">▶ Play</button>
      <p class="muted small">Press <kbd>Enter</kbd> or <kbd>Space</kbd> · <kbd>P</kbd> pause · <kbd>M</kbd> mute</p>
      <div class="title-foot">
        <span>${Tokens.avatarHTML()} ${best ? `Your best: <b>${fmt(best)}</b>` : 'No best score yet — go!'}</span>
        <span data-top>…</span>
      </div>
      <p class="small">${EMBED || this.def.noDaily ? '' : this.daily ? `<a href="./">Play normal mode instead</a>` : `<a href="./?daily=1">Try today's Daily Challenge seed →</a>`}${!EMBED && document.getElementById('about') ? ' · <a href="#about" class="about-link">ⓘ How to play</a>' : ''}</p>
    `);
    o.querySelector('[data-act="play"]').onclick = () => this.startRun(this.chosenStart);
    const gb = o.querySelector('[data-gold]');
    if (gb) gb.onclick = () => {
      const on = !Legends.goldOn(this.id);
      Legends.setGold(this.id, on); this.gold = on;
      gb.classList.toggle('on', on); gb.textContent = `✨ ${m.gold}: ${on ? 'ON' : 'OFF'}`;
      Sound.play(on ? 'powerup' : 'click');
      o.querySelector('[data-act="play"]').focus({ preventScroll: true }); // so Enter starts the game
    };
    this.wireDetailChip(o, o.querySelector('[data-act="play"]'));
    o.querySelectorAll('[data-start]').forEach((b) => b.onclick = () => {
      this.chosenStart = +b.dataset.start; Sound.play('click');
      o.querySelectorAll('[data-start]').forEach((x) => x.classList.toggle('on', x === b));
      o.querySelector('[data-act="play"]').focus({ preventScroll: true });
    });
    o.querySelector('[data-act="play"]').focus({ preventScroll: true });
    Promise.all([Scores.top(this.id, 'today', this.mode, 1), Legends.crownNames().catch(() => null)]).then(([rows]) => {
      const el = o.querySelector('[data-top]'); if (!el) return;
      el.innerHTML = rows[0] ? `Today's top: <b>${esc(rows[0].name)}</b>${Tokens.flairHTML(rows[0].flair, rows[0].name)}${Legends.crownMark(rows[0].name)} ${fmt(rows[0].score)}` : 'Be first on today\'s board!';
    }).catch(() => { const el = o.querySelector('[data-top]'); if (el) el.textContent = ''; });
  }

  showPause() {
    const o = this.showOverlay(`
      <h2>Paused</h2>
      <p class="muted">${esc(this.reachedText(false))} · Score ${fmt(this.score)}</p>
      <button class="btn primary big" data-act="resume">▶ Resume</button>
      <div class="row"><button class="btn" data-act="restart">↻ Restart</button><a class="btn" href="../../">⌂ Arcade</a></div>
      ${this.detailChip()}
      ${this.def.pauseExtra ? this.def.pauseExtra(this) : ''}`);
    o.querySelector('[data-act="resume"]').onclick = () => this.resume();
    this.wireDetailChip(o, o.querySelector('[data-act="resume"]'));
    this.def.wirePause?.(o, this);   // a game can add its own controls to the pause panel
    o.querySelector('[data-act="restart"]').onclick = () => { this.state = 'title'; this.restart(); };
    o.querySelector('[data-act="resume"]').focus({ preventScroll: true });
  }

  /** Under "X Crystal won!": the crown this crystal just completed, the crown it was set in, or how
   *  many of its chapter's six crystals the player now holds. */
  crownPrizeHTML(zone) {
    const ch = zone ? chapterById(chapterOf(zone.n)) : null;
    if (!ch) return '';
    const have = Legends.chapterEggs(ch.n).length, crown = crownTitle(ch.n), zones = `Zones ${ch.from}–${ch.to}`, word = chapterPrizes(ch.n);
    const art = () => crownSVG({ size: 150, cls: 'spin', chapter: ch.n, stones: Legends.eggs() });
    if (this.crownWon === ch.n) return `<div class="crown-won">${art()}<b>…and that's all ${CHAPTER_ZONES} ${word} of ${zones}: ${esc(crown.toUpperCase())} is yours!</b>
        <p class="muted small">${this.crownWon === 1 ? `The Crown Room is open, the whole arcade can turn to ice, and an ${ICE_CROWN} ice crown now follows your name on the leaderboards.` : `A new shelf in the Crown Room, and your ${ICE_CROWN} on the leaderboards now counts your crowns.`}</p>
        <a class="btn gold-btn" href="../../crown-room/">${ICE_CROWN} Enter the Crown Room</a></div>`;
    if (Legends.hasChapterCrown(ch.n)) return `<div class="crown-won">${art()}<b>The ${esc(eggName(zone.n))} is set in your ${esc(crown.replace(/^the /, ''))}: ${have} of ${CHAPTER_ZONES} ${word}${have === CHAPTER_ZONES ? ' — every stone is in!' : ''}</b>
        <a class="btn gold-btn" href="../../crown-room/">${ICE_CROWN} See it in the Crown Room</a></div>`;
    return `<p class="muted small">${word.charAt(0).toUpperCase() + word.slice(1)} of ${zones}: <b>${have} / ${CHAPTER_ZONES}</b>${ch.complete ? ` — win all ${CHAPTER_ZONES} for ${esc(crown)}.` : ` — the rest of ${zones} is still being built, and ${esc(crown)} comes with it.`}</p>`;
  }

  /** The finale panel for a Legend game (shown over the reward animation). */
  showLegendPanel() {
    this.state = 'over';
    this.overReady = true;
    const score = Math.floor(this.score);
    this.tellDeise(score);
    if (Store.submitBest(this.id, score)) this.unlock('pb', true);
    const zone = zoneOf(this.id);
    const unlocks = Legends.unlocks().filter((u) => u.zone === zone?.n);
    const shareText = `❄️ I found the secret at ${CONFIG.siteName}: ${location.origin}/?from=wa … can you? Only true Legends get in.`;
    const o = this.showOverlay(`
      ${zone ? `<div class="legend-prize">${eggSVG(zone.n, { size: 84 })}</div>` : ''}
      <h2 class="legend-title">${zone ? `${esc(eggName(zone.n))} won!` : `${ICE_CROWN} You are a Legend`}</h2>
      ${this.crownPrizeHTML(zone)}
      ${keeperHTML('crystal', { cls: 'mini' })}
      ${this.def.legendLore ? `<p class="legend-hint">${esc(this.def.legendLore)}</p>` : ''}
      <p class="muted">Final score <b>${fmt(score)}</b> · ${this.def.legendLine ? esc(this.def.legendLine(this)) : `${this.def.finalLevel || ''} levels · not a single life lost`}</p>
      <div class="gold-unlocks"><small>Golden characters unlocked${zone ? ` in Zone ${zone.n}` : ''}</small>
        <div>${unlocks.map((u) => `<span class="gold-pill">✨ ${esc(u.gold)}${unlocks.filter((q) => q.gold === u.gold).length > 1 ? ` · ${esc(u.title)}` : ''}</span>`).join('')}</div>
      </div>
      <div class="rank-box" data-legend>
        <p class="rank-msg">Sign the <b>Hall of Legends</b>:</p>
        <form class="name-form" autocomplete="off">
          <input name="n" maxlength="12" placeholder="Your name" value="${esc(Legends.myName())}" aria-label="Your name" enterkeyhint="done">
          <button class="btn primary" type="submit">Sign</button>
        </form>
        <p class="form-msg" aria-live="polite"></p>
      </div>
      <div class="row">
        <a class="btn gold-btn" href="../../hall-of-legends/">🏛️ Hall of Legends</a>
        <a class="btn wa" href="${whatsappLink(shareText)}" target="_blank" rel="noopener">${WA_ICON} Share</a>
        <a class="btn" href="../../">⌂ Arcade</a>
      </div>`);
    o.classList.add('legend-overlay');
    const box = o.querySelector('[data-legend]'), form = box.querySelector('form'), input = form.n, msg = box.querySelector('.form-msg');
    input.focus({ preventScroll: true }); input.select();
    input.addEventListener('input', () => { const c = cleanName(input.value); if (c !== input.value.trim() || input.value.length > 12) input.value = c; msg.textContent = ''; });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = cleanName(input.value);
      const problem = nameProblem(name);
      if (problem) { msg.textContent = problem; msg.className = 'form-msg err'; return; }
      form.querySelector('button').disabled = true; msg.textContent = 'Signing…'; msg.className = 'form-msg';
      try {
        const { code } = await Legends.claim(this.id, name, this.playTime * 1000);
        Scores.submit({ game: this.id, name, score, level: this.level, mode: this.mode, session: this.session, flair: Tokens.flair() }).catch(() => {});
        this.unlock('famous', true);
        this.sound.play('achieve');
        box.innerHTML = `<p class="rank-msg saved">✅ <b>${esc(name)}</b> is in the Hall of Legends.</p>
          <p class="legend-code">Your Legend code: <b>${esc(code)}</b></p>
          <p class="muted small">Keep it safe. Enter it on the Hall of Legends page to get your crystals and golden characters back on another phone or computer. Sign with the same name each time and one code holds all your eggs.</p>`;
      } catch (err) {
        form.querySelector('button').disabled = false;
        msg.textContent = err.message || 'Could not sign — try again.'; msg.className = 'form-msg err';
      }
    };
  }

  async showGameOver() {
    this.state = 'over';
    statEvent(this.won ? 'won' : 'over', this.id, this.level);
    this.overReady = false;
    setTimeout(() => { this.overReady = true; }, 450);
    const score = Math.floor(this.score);
    this.tellDeise(score);
    const prevBest = Store.best(this.id);
    const isPB = Store.submitBest(this.id, score);
    if (isPB && prevBest > 0) { this.unlock('pb', true); this.reward('best'); }
    let pbLine;
    if (isPB && score > 0) pbLine = `<p class="pb">🎉 New personal best!</p>`;
    else if (prevBest - score > 0 && prevBest - score <= Math.max(50, prevBest * 0.25)) pbLine = `<p class="near">So close! Only <b>${fmt(prevBest - score)}</b> off your best (${fmt(prevBest)})</p>`;
    else pbLine = `<p class="muted">Your best: ${fmt(prevBest)}</p>`;
    const others = GAMES.filter((g) => g.id !== this.id);
    const boardUrl = `../../leaderboard/?game=${this.id}&period=${this.daily ? 'daily' : 'today'}`;
    const gameUrl = location.origin + location.pathname + (this.daily ? '?daily=1' : '');
    // built when tapped, so it carries the name the player just saved
    const makeShare = () => {
      const me = Store.name();
      const q = new URLSearchParams({ ...(this.daily ? { daily: '1' } : {}), beat: String(score), ...(me ? { by: me } : {}) });
      return score > 0
        ? `🎮 ${me ? `${me} scored` : 'I scored'} ${fmt(score)} on ${this.meta.title} at ${CONFIG.siteName}${this.daily ? " (today's Daily Challenge)" : ''} and reached ${this.reachedText(true)}! Can you beat me? ${location.origin}${location.pathname}?${q}`
        : `🎮 Come play ${this.meta.title} with me at ${CONFIG.siteName}, free in your browser: ${gameUrl}${gameUrl.includes('?') ? '&' : '?'}from=wa`;
    };
    const shareText = makeShare();

    let wonLine = '';
    if (this.won && this.def.sealedHint) {
      wonLine = `<p class="legend-hint">${esc(this.startLevel === 1 ? this.def.sealedHint : (this.def.sealedHintCheckpoint || this.def.sealedHint))}</p>`;
    }
    // the Iceman's reaction (reactions.js): cheering a best, or a puddle, a shrug and a line
    const zone = zoneOf(this.id), legend = zone?.legendGame && gameById(zone.legendGame);
    const tip = !zone || !legend || Legends.hasEgg(zone.n) ? ''
      : legend.id === this.id ? (legend.legendHow ? `Psst… ${legend.legendHow}` : '')
        : `Psst… the ${eggName(zone.n)} is hidden in ${legend.title}.`;
    const react = reactionHTML({ kind: isPB && score > 0 ? 'best' : this.won ? 'won' : 'over', score, level: this.level, tip,
      golden: !!zone && Legends.hasEgg(zone.n), on: Store.setting('reactions') !== false });
    const o = this.showOverlay(`
      <h2 class="over-title">${this.won ? esc(this.def.winTitle || 'You made it!') : 'Game Over'}</h2>
      <div class="final-score">${fmt(score)}</div>
      <p class="muted">${this.won ? `${this.def.wonText ? esc(this.def.wonText(this.level)) : `All ${this.def.finalLevel || this.level} levels complete`} · ${this.livesLost ? `${this.livesLost} ${this.livesLost === 1 ? 'life' : 'lives'} lost` : 'no lives lost'}` : `Reached ${esc(this.reachedText(true))}`}${this.daily ? ' · Daily Challenge' : ''}</p>
      ${this.daily ? streakNote(true) : ''}
      ${this.challenge ? (score > this.challenge.score
        ? `<p class="challenge won">🏆 You beat <b>${esc(this.challenge.by)}</b>'s ${fmt(this.challenge.score)}! Send it back to them 👇</p>`
        : `<p class="challenge">🎯 <b>${fmt(this.challenge.score - score + 1)}</b> more to beat <b>${esc(this.challenge.by)}</b>'s ${fmt(this.challenge.score)} — try again!</p>`) : ''}
      ${wonLine}
      ${pbLine}
      ${react}
      <div class="rank-box" data-rank><span class="muted">Checking the leaderboard…</span></div>
      <button class="btn primary big" data-act="again">↻ Play again</button>
      <a class="btn wa" href="${whatsappLink(shareText)}" target="_blank" rel="noopener">${WA_ICON} Challenge a friend on WhatsApp</a>
      <div class="row">
        <button class="btn" data-act="menu">☰ Menu</button>
        <a class="btn" href="${boardUrl}">🏆 Leaderboard</a>
        <a class="btn" href="../../">⌂ Arcade</a>
      </div>
      <div class="try-more"><small>Try another game</small>
        <div class="mini-cards">${others.map((g) => `<a class="mini-card" href="../${g.id}/" style="--c:${g.color}"><img src="../${g.id}/thumb.svg" alt="" width="44" height="44">${esc(g.title)}</a>`).join('')}</div>
      </div>`);
    const again = o.querySelector('[data-act="again"]');
    again.onclick = () => this.restart();
    const wa = o.querySelector('.btn.wa');
    wa?.addEventListener('click', () => { wa.href = whatsappLink(makeShare()); });
    o.querySelector('[data-act="menu"]').onclick = () => { this.checkpoints = this.computeCheckpoints(); this.showTitle(); };
    again.focus({ preventScroll: true });

    const box = o.querySelector('[data-rank]');
    let rows;
    try { rows = await Scores.top(this.id, 'today', this.mode, CONFIG.boardSize); }
    catch { box.innerHTML = `<span class="muted">Leaderboard is offline right now.</span>`; return; }
    if (this.state !== 'over' || !box.isConnected) return;
    const rank = 1 + rows.filter((r) => r.score > score).length;
    const qualifies = score > 0 && (rows.length < CONFIG.boardSize || score > rows[rows.length - 1].score);
    if (!qualifies) {
      const cut = rows.length ? rows[rows.length - 1].score : 0;
      const gap = cut - score + 1;
      box.innerHTML = score === 0 ? `<span class="muted">Score some points to get on the board!</span>`
        : `<span class="muted">Top ${CONFIG.boardSize} today needs <b>${fmt(cut + 1)}</b>${gap <= Math.max(100, cut * 0.2) ? ` — just ${fmt(gap)} more!` : ''}</span>`;
      return;
    }
    this.sound.play('highscore');
    box.innerHTML = `
      <p class="rank-msg">${rank === 1 ? '🏆 That\'s the <b>#1</b> score today!' : `That's <b>#${rank}</b> today!`} Enter your name:</p>
      <form class="name-form" autocomplete="off">
        <input name="n" maxlength="12" placeholder="Your name" value="${esc(Store.name())}" aria-label="Your name" enterkeyhint="done">
        <button class="btn primary" type="submit">Save</button>
      </form>
      <p class="form-msg" aria-live="polite"></p>`;
    const form = box.querySelector('form'), input = form.n, msg = box.querySelector('.form-msg');
    input.focus({ preventScroll: true }); input.select();
    input.addEventListener('input', () => { const c = cleanName(input.value); if (c !== input.value.trim() || input.value.length > 12) input.value = c; msg.textContent = ''; });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = cleanName(input.value);
      const problem = nameProblem(name);
      if (problem) { msg.textContent = problem; msg.className = 'form-msg err'; return; }
      form.querySelector('button').disabled = true; msg.textContent = 'Saving…'; msg.className = 'form-msg';
      try {
        const r = await Scores.submit({ game: this.id, name, score, level: this.level, mode: this.mode, session: this.session, flair: Tokens.flair() });
        Store.setName(name);
        this.unlock('famous', true);
        box.innerHTML = `<p class="rank-msg saved">✅ Saved! <b>${esc(name)}</b> is <b>#${r.rank}</b> today.${EMBED ? '' : ` <a href="${boardUrl}">See the board →</a>`}</p>`;
        again.focus({ preventScroll: true });
      } catch (err) {
        form.querySelector('button').disabled = false;
        msg.textContent = err.message || 'Could not save — try again.'; msg.className = 'form-msg err';
      }
    };
  }
}

/** "🔥 4-day streak" line for daily-challenge screens (the streak lives only in this browser). */
function streakNote(after = false) {
  const { streak, best, today } = Store.dailyStreak();
  if (after) return `<p class="streak">🔥 <b>${streak}-day</b> daily streak${streak > 1 ? '!' : ''} <span class="muted">Come back tomorrow to make it ${streak + 1}.${best > streak ? ` Best: ${best}.` : ''}</span></p>`;
  if (today) return `<p class="streak">🔥 <b>${streak}-day</b> streak — today's counted ✓</p>`;
  if (streak) return `<p class="streak">🔥 <b>${streak}-day</b> streak — play today to make it ${streak + 1}!</p>`;
  return `<p class="streak muted">🔥 Play every day to build a streak${best ? ` (your best: ${best} days)` : ''}.</p>`;
}

// ── Small drawing helpers games can import ──────────────────────
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function progressBar(ctx, x, y, w, h, frac, color = '#fff', label = '') {
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color; roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
  if (label) {
    ctx.font = `700 ${h * 0.8}px system-ui, sans-serif`; ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  }
  ctx.restore();
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
