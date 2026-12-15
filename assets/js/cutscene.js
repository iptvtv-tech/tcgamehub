// ─────────────────────────────────────────────────────────────
//  THE JEWEL CUTSCENE (Iceman extras, owner's go-ahead 12 Dec 2026; both chapters, 15 Dec 2026).
//  After a Legends finale, before the crystal panel, about 6 s: the zone's crystal or jewel lifts off its
//  altar, the Iceman catches it, and presses it into its socket on the crown he keeps in a block of ice.
//  A frost burst, the socket lights, and a counter ticks ("2 of 6 jewels"). The crown is drawn with
//  crownSVG, so it shows exactly the stones the player holds, and fills up as they win more.
//
//  One module for every Legends game, driven by the chapter list: a new Legends game needs no code here.
//  Purely cosmetic: DOM and CSS only, no Math.random, no s.rng, no score or token state. Skippable (tap,
//  Enter, Space or Escape), and with reduced motion it shows its end frame straight away. Replayable from
//  the Legend's Journal (crown.js).
// ─────────────────────────────────────────────────────────────
import { chapterOf, crownTitle, chapterPrizes, CHAPTER_ZONES } from './games.js';
import { EGGS, eggSVG, eggName, crownSVG, crownSpot, isJewel } from './eggs.js';
import { icemanImg } from './keeper.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** How long the scene runs before it carries on by itself (ms). */
export const CUTSCENE_MS = 6400;

// The beats of the scene, in ms from the start.
const T = { lift: 500, catch: 1700, turn: 2200, press: 2500, set: 3500, count: 3900, done: CUTSCENE_MS };

const CSS = `
.cutscene{position:absolute;inset:0;z-index:30;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 60%,#0b2540 0%,#040a16 75%);color:#e0f2fe;overflow:hidden;font-family:system-ui,sans-serif;animation:cs-in .4s ease-out both;cursor:pointer}
.cutscene.page{position:fixed;z-index:1000}
.cs-stage{position:relative;width:min(94%,560px);aspect-ratio:4/3;max-height:94%}
.cs-title{position:absolute;top:0;left:0;right:0;text-align:center;font-weight:800;font-size:clamp(17px,4.2vw,26px);letter-spacing:.02em;text-shadow:0 2px 12px #000}
.cs-cap{position:absolute;bottom:3%;left:0;right:0;text-align:center;font-size:clamp(13px,3.2vw,16px);color:#bae6fd;min-height:1.4em;transition:opacity .3s}
.cs-floor{position:absolute;left:0;right:0;bottom:22%;height:2px;background:linear-gradient(90deg,transparent,#7dd3fc66,transparent)}
.cs-altar{position:absolute;left:4%;bottom:22%;width:18%;height:13%;border-radius:6px 6px 0 0;background:linear-gradient(#57534e,#292524);box-shadow:inset 0 3px 0 #a8a29e55}
.cs-altar.jungle{background:linear-gradient(#3f6212,#1a2e05);box-shadow:inset 0 3px 0 #a3e63555}
.cs-man{position:absolute;left:29%;bottom:21%;height:44%;transform-origin:50% 100%}
.cs-man img{height:100%;width:auto;display:block;filter:drop-shadow(0 6px 10px #0008)}
.cs-block{position:absolute;right:1%;bottom:22%;width:36%;aspect-ratio:1/1;border-radius:10px;background:linear-gradient(135deg,#e0f2fe55,#38bdf822 45%,#0c4a6e44);border:2px solid #bae6fd99;box-shadow:inset 0 0 24px #e0f2fe55,0 0 30px #38bdf833;display:grid;place-items:center;overflow:visible}
.cs-block::after{content:"";position:absolute;inset:6%;border-radius:8px;background:linear-gradient(120deg,#fff3 0 12%,transparent 13% 60%,#fff2 61% 64%,transparent 65%);pointer-events:none}
.cs-crown{width:86%;position:relative}
.cs-crown svg{width:100%;height:auto;display:block}
.cs-glow{position:absolute;border-radius:50%;background:radial-gradient(circle,transparent 0 26%,var(--j,#fde68a) 34%,transparent 68%);mix-blend-mode:screen;opacity:0;pointer-events:none}
.cs-burst{position:absolute;border-radius:50%;border:4px solid #bae6fd;box-shadow:0 0 12px #7dd3fc;opacity:0;pointer-events:none}
.cs-jewel{position:absolute;left:7%;bottom:35%;width:12%;z-index:2;filter:drop-shadow(0 0 10px #fff8)}
.cs-jewel svg{width:100%;height:auto;display:block}
.cs-count{position:absolute;left:0;right:0;top:11%;text-align:center;font-weight:800;font-size:clamp(15px,3.8vw,22px);opacity:0}
.cs-count b{color:#fde68a}
.cs-skip{position:absolute;right:10px;bottom:10px;z-index:3;font:600 13px system-ui,sans-serif;color:#e0f2fe;background:#0c4a6e99;border:1px solid #7dd3fc88;border-radius:999px;padding:6px 14px;cursor:pointer}
.cutscene.end .cs-jewel{opacity:0}
.cutscene.end .cs-count{opacity:1}
.cutscene.end .cs-glow{opacity:.75;animation:cs-pulse 1.6s ease-in-out infinite}
@keyframes cs-pulse{50%{opacity:.45}}
.cs-altar::before{content:"";position:absolute;left:-8%;right:-8%;top:-14%;height:22%;border-radius:4px;background:inherit;filter:brightness(1.35)}
@keyframes cs-in{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion: reduce){.cutscene,.cutscene.end .cs-glow{animation:none}}
`;
function styleOnce() {
  if (document.getElementById('cutscene-css')) return;
  const st = document.createElement('style');
  st.id = 'cutscene-css'; st.textContent = CSS;
  document.head.appendChild(st);
}

/** The scene's words, worked out from the zone and the stones held after it: a pure function (tested). */
export function cutsceneText(zone, after) {
  const ch = chapterOf(zone), have = after.filter((n) => chapterOf(n) === ch).length;
  const word = chapterPrizes(ch), crown = crownTitle(ch);
  return {
    title: `The ${eggName(zone)}!`,
    lift: isJewel(zone) ? 'The jewel the Fire King lost…' : 'A Frost Crystal, cold as the Iceman himself…',
    press: `…goes back where it belongs: ${crown}.`,
    count: `${have} of ${CHAPTER_ZONES}`,
    countWord: word,
    done: have >= CHAPTER_ZONES ? 'Every stone is in!' : `${CHAPTER_ZONES - have} still to find.`,
    have,
  };
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Play the cutscene for zone `zone`'s prize.
 *   mount   the element to cover (a game's canvas wrap), or document.body for a full-page replay
 *   before  stones held before this win (Legends.eggs() before grant); after = before + zone
 *   play    optional sound hook: play('powerup' | 'achieve' | 'highscore')
 * Returns a Promise that resolves when the scene ends (played out, skipped or dismissed).
 */
export function playJewelCutscene({ zone, before = [], mount = document.body, play = () => {} } = {}) {
  styleOnce();
  const ch = chapterOf(zone);
  const prior = before.filter((n) => n !== zone);
  const after = [...prior, zone];
  const txt = cutsceneText(zone, after);
  const el = document.createElement('div');
  el.className = `cutscene${mount === document.body ? ' page' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `${txt.title} ${txt.press} ${txt.count} ${txt.countWord}.`);
  el.innerHTML = `
    <div class="cs-stage">
      <div class="cs-title">${esc(txt.title)}</div>
      <div class="cs-floor"></div>
      <div class="cs-altar${ch > 1 ? ' jungle' : ''}"></div>
      <div class="cs-man">${icemanImg('cs-iceman')}</div>
      <div class="cs-block"><div class="cs-crown">${crownSVG({ size: 240, chapter: ch, stones: prior })}</div></div>
      <div class="cs-count">${esc(txt.count)} <small>${esc(txt.countWord)}</small></div>
      <div class="cs-jewel">${eggSVG(zone, { size: 100 })}</div>
      <div class="cs-cap" aria-live="polite"></div>
    </div>
    <button class="cs-skip" type="button">Skip ▶</button>`;
  mount.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const jewel = $('.cs-jewel'), man = $('.cs-man'), crownBox = $('.cs-crown'), cap = $('.cs-cap'), count = $('.cs-count');
  const timers = [], anims = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const anim = (node, frames, opts) => { if (node.animate) { const a = node.animate(frames, { fill: 'forwards', ...opts }); anims.push(a); return a; } return null; };

  /** Where (in px, relative to the stage) the stone's socket is on the crown. */
  const stage = $('.cs-stage');
  const socket = () => {
    const s = stage.getBoundingClientRect(), c = crownBox.getBoundingClientRect(), sp = crownSpot(zone) || [120, 96, 14];
    const k = c.width / 240;
    return { x: c.left - s.left + sp[0] * k, y: c.top - s.top + sp[1] * k, r: Math.max(8, sp[2] * k) };
  };
  /** The jewel's untransformed centre (its place on the altar), relative to the stage. */
  const home = () => ({ x: jewel.offsetLeft + jewel.offsetWidth / 2, y: jewel.offsetTop + jewel.offsetHeight / 2, w: jewel.offsetWidth });
  const centreOf = (node) => { const s = stage.getBoundingClientRect(), r = node.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, h: r.height }; };

  const setCrown = () => {
    crownBox.innerHTML = crownSVG({ size: 240, chapter: ch, stones: after });
    const p = socket();
    const glow = document.createElement('div'); glow.className = 'cs-glow';
    glow.style.setProperty('--j', (EGGS[zone] || {}).jewel || '#fde68a');
    Object.assign(glow.style, { left: `${p.x - p.r * 2.4}px`, top: `${p.y - p.r * 2.4}px`, width: `${p.r * 4.8}px`, height: `${p.r * 4.8}px` });
    stage.appendChild(glow);
    return { glow, p };
  };

  let finished = false, resolve;
  const done = new Promise((r) => { resolve = r; });
  const endFrame = () => {
    timers.forEach(clearTimeout); anims.forEach((a) => { try { a.cancel(); } catch { /* gone */ } });
    if (!el.querySelector('.cs-glow')) setCrown();
    el.classList.add('end');
    cap.textContent = `${txt.press} ${txt.done}`;
    count.innerHTML = `<b>${esc(txt.count)}</b> <small>${esc(txt.countWord)}</small>`;
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    endFrame();
    removeEventListener('keydown', onKey, true);
    el.style.transition = 'opacity .3s'; el.style.opacity = '0';
    setTimeout(() => { el.remove(); resolve(); }, reduced() ? 0 : 300);
  };
  const onKey = (e) => {
    if (['Enter', 'Space', 'Escape', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); finish(); }
  };
  addEventListener('keydown', onKey, true);
  el.addEventListener('click', finish);
  $('.cs-skip').focus?.({ preventScroll: true });

  if (reduced()) {                                   // reduced motion: the end frame, and a tap / key carries on
    endFrame();
    $('.cs-skip').textContent = 'Continue ▶';
    return done;
  }

  // ── the beats ──
  cap.textContent = '';
  at(T.lift, () => {
    cap.textContent = txt.lift;
    play('powerup');
    const from = home(), to = centreOf(man);
    const dx = to.x - from.x, dy = (to.y - to.h * 0.05) - from.y;
    anim(jewel, [
      { transform: 'translate(0,0) rotate(0deg) scale(1)' },
      { transform: `translate(${dx * 0.45}px,${dy - 70}px) rotate(160deg) scale(1.15)`, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) rotate(360deg) scale(.85)` },
    ], { duration: T.catch - T.lift, easing: 'cubic-bezier(.3,.6,.4,1)' });
  });
  at(T.catch, () => {
    anim(man, [{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(0) scaleY(.92)', offset: 0.2 }, { transform: 'translateY(-14%) scaleY(1.04)', offset: 0.55 }, { transform: 'translateY(0) scaleY(1)' }], { duration: 520, easing: 'ease-out' });
  });
  at(T.turn, () => {                                   // he turns to the crown in its block of ice
    anim(man, [{ transform: 'translateX(0) rotate(0deg)' }, { transform: 'translateX(14%) rotate(6deg)' }], { duration: 320, easing: 'ease-in-out' });
  });
  at(T.press, () => {
    cap.textContent = txt.press;
    const from = home(), sock = socket();
    // from where he caught it (the last frame of the lift) to the socket
    const st = getComputedStyle(jewel).transform, m = typeof DOMMatrix === 'function' && st && st !== 'none' ? new DOMMatrix(st) : { e: 0, f: 0 };
    const sx = m.e, sy = m.f, tx = sock.x - from.x, ty = sock.y - from.y;
    const shrink = Math.max(0.15, (sock.r * 2.4) / from.w);
    anims.splice(0).forEach((a) => { if (a.effect?.target === jewel) a.cancel(); else anims.push(a); });
    anim(jewel, [
      { transform: `translate(${sx}px,${sy}px) scale(.85)` },
      { transform: `translate(${(sx + tx) / 2}px,${Math.min(sy, ty) - 50}px) scale(.6) rotate(180deg)`, offset: 0.5 },
      { transform: `translate(${tx}px,${ty}px) scale(${shrink}) rotate(360deg)` },
    ], { duration: T.set - T.press, easing: 'cubic-bezier(.4,0,.6,1)' });
  });
  at(T.set, () => {
    play('achieve');
    const { glow, p } = setCrown();
    anim(jewel, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
    anim(glow, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.3)', offset: 0.3 }, { opacity: 0.75, transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
    for (let i = 0; i < 2; i++) {                    // the frost burst: two rings
      const b = document.createElement('div'); b.className = 'cs-burst';
      const r = p.r * 2;
      Object.assign(b.style, { left: `${p.x - r}px`, top: `${p.y - r}px`, width: `${r * 2}px`, height: `${r * 2}px` });
      stage.appendChild(b);
      anim(b, [{ opacity: 0.95, transform: 'scale(.4)' }, { opacity: 0, transform: `scale(${4 + i * 2})` }], { duration: 800 + i * 250, delay: i * 120, easing: 'ease-out' });
    }
    anim($('.cs-block'), [{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,1px)' }, { transform: 'translate(3px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 260 });
  });
  at(T.count, () => {
    // the counter ticks up from the stones held before to the new count
    const from = txt.have - 1;
    count.innerHTML = `<b>${from} of ${CHAPTER_ZONES}</b> <small>${esc(txt.countWord)}</small>`;
    anim(count, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 300 });
    at(T.count + 500, () => {
      count.innerHTML = `<b>${esc(txt.count)}</b> <small>${esc(txt.countWord)}</small>`;
      anim(count, [{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 400, easing: 'ease-out' });
      cap.textContent = `${txt.press} ${txt.done}`;
      play('highscore');
    });
  });
  at(T.done, finish);
  return done;
}

// ─────────────────────────────────────────────────────────────
//  THE CROWN CEREMONY (sixth stone of a chapter): about 16 s, once per crown per player, replayable from
//  the Crown Room. The crown glows in its block of ice, the Iceman thaws it (cracks, drips, steam, the
//  gold shining through), carries it across and sets it on the player's own avatar, and their name is
//  carved into the Hall of Legends and the Ice Wall. "Seen" is kept as a hidden mark in the badges list
//  (Store ach 'seen:crown<n>'), so it travels with the Legend code (max-merge) and doesn't replay on
//  every device. Cosmetic only, like the cutscene.
// ─────────────────────────────────────────────────────────────
export const CEREMONY_MS = 16500;
const C = { glow: 800, crack: 2400, thaw: 3000, thawEnd: 8200, walk: 8400, carry: 9400, crown: 11600, carve: 13000, done: CEREMONY_MS };

/** The hidden mark that says this player has seen crown `chapter`'s ceremony. */
export const ceremonyKey = (chapter) => `seen:crown${chapter}`;
/** The crowns held whose ceremony hasn't been seen yet, oldest first: a pure function (tested). */
export const ceremoniesDue = (held, seen) => held.filter((c) => !seen(c)).sort((a, b) => a - b);

const CSS2 = `
.ceremony .cs-stage{aspect-ratio:4/3}
.cr-man{position:absolute;left:2%;bottom:21%;height:40%;transform-origin:50% 100%}
.cr-man img{height:100%;width:auto;display:block;filter:drop-shadow(0 6px 10px #0008)}
.cr-block{position:absolute;left:31%;bottom:21%;width:36%;aspect-ratio:1/1;display:grid;place-items:center}
.cr-crown{width:86%;position:relative;z-index:2;filter:grayscale(.75) brightness(.6) blur(1.5px);transition:filter 5s ease-in}
.cr-crown svg{width:100%;height:auto;display:block}
.cr-ice{position:absolute;inset:0;z-index:3;border-radius:10px;background:linear-gradient(135deg,#e0f2fecc,#7dd3fc88 45%,#0c4a6eaa);border:2px solid #bae6fd;box-shadow:inset 0 0 30px #fff8,0 0 30px #38bdf855}
.cr-ice svg{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .6s}
.cr-ice.cracked svg{opacity:1}
.cr-drip{position:absolute;width:5px;height:8px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#bae6fd;opacity:0;z-index:4}
.thawing .cr-drip{animation:cr-drip 1.1s ease-in infinite}
@keyframes cr-drip{0%{opacity:0;transform:translateY(0)}15%{opacity:1}100%{opacity:0;transform:translateY(60px)}}
.cr-steam{position:absolute;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle,#fff9,transparent 70%);opacity:0;z-index:4}
.thawing .cr-steam{animation:cr-steam 2.2s ease-out infinite}
@keyframes cr-steam{0%{opacity:0;transform:translateY(0) scale(.6)}25%{opacity:.8}100%{opacity:0;transform:translateY(-90px) scale(2)}}
.cr-me{position:absolute;right:2%;bottom:21%;width:24%;text-align:center}
.cr-face{width:100%;aspect-ratio:1/1;border-radius:50%;background:radial-gradient(circle at 50% 40%,#1e3a5f,#0b1426);border:3px solid #7dd3fc;display:grid;place-items:center;font-size:clamp(34px,10vw,64px);position:relative;box-shadow:0 0 24px #38bdf855}
.cr-face .avatar-img{width:80%;height:80%;border-radius:50%}
.cr-name{margin-top:6px;font-weight:800;font-size:clamp(13px,3.4vw,18px);color:#fde68a;white-space:nowrap}
.cr-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:5}
.cr-spark{position:absolute;width:8px;height:8px;background:#fde68a;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);opacity:0;z-index:5}
.cr-carve{position:absolute;left:0;right:0;bottom:0;text-align:center;opacity:0}
.cr-carve .slab{display:inline-block;padding:6px 16px;border-radius:8px;background:linear-gradient(#e0f2fe22,#38bdf811);border:1px solid #bae6fd66;font:800 clamp(16px,4.6vw,26px) Georgia,'Times New Roman',serif;letter-spacing:.12em;color:#e0f2fe;text-shadow:0 1px 0 #0c4a6e,0 0 12px #7dd3fc}
.cr-carve .slab span{opacity:0;display:inline-block}
.cr-carve.on .slab span{animation:cr-letter .25s ease-out forwards}
@keyframes cr-letter{from{opacity:0;transform:scale(1.8)}to{opacity:1;transform:scale(1)}}
.cr-carve small{display:block;margin-top:4px;color:#bae6fd;font-size:clamp(11px,2.8vw,13px)}
.ceremony.end .cr-ice{opacity:0}
.ceremony.end .cr-crown{filter:none}
.ceremony.end .cr-carve{opacity:1}
.ceremony.end .cs-cap,.ceremony .cs-cap.gone{opacity:0}
.ceremony.end .cr-carve .slab span{opacity:1;animation:none}
.ceremony.end .cr-drip,.ceremony.end .cr-steam{display:none}
@media (prefers-reduced-motion: reduce){.cr-crown{transition:none}.thawing .cr-drip,.thawing .cr-steam,.cr-carve.on .slab span{animation:none}}
`;

/**
 * Play the crown ceremony for chapter `chapter`'s crown.
 *   name     the player's name (carved in the Hall)
 *   avatar   the player's avatar face as HTML (the Shop's avatarFace, passed in by the caller)
 *   stones   the stones held (Legends.eggs()), for the crown's art
 *   mount, play  as for playJewelCutscene
 * Resolves when the player carries on (Continue, a tap or a key at the end, or Skip at any time).
 */
export function playCrownCeremony({ chapter, name = 'Legend', avatar = '🕹️', stones = [], mount = document.body, play = () => {} } = {}) {
  styleOnce();
  if (!document.getElementById('ceremony-css')) {
    const st = document.createElement('style'); st.id = 'ceremony-css'; st.textContent = CSS2; document.head.appendChild(st);
  }
  const crown = crownTitle(chapter), Crown = crownTitle(chapter, true), fireKing = chapter > 1;
  const el = document.createElement('div');
  el.className = `cutscene ceremony${mount === document.body ? ' page' : ''}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `${Crown}: the crowning of ${name}.`);
  // a few fixed drips and puffs of steam (no randomness: the same every time)
  const drips = [12, 26, 41, 55, 68, 83].map((x, i) => `<i class="cr-drip" style="left:${x}%;bottom:${-2 + (i % 3) * 3}%;animation-delay:${(i * 0.37).toFixed(2)}s"></i>`).join('');
  const steam = [18, 38, 58, 76].map((x, i) => `<i class="cr-steam" style="left:${x}%;top:${-6 + (i % 2) * 6}%;animation-delay:${(i * 0.55).toFixed(2)}s"></i>`).join('');
  const letters = [...name].map((ch, i) => `<span style="animation-delay:${(i * 0.12).toFixed(2)}s">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('');
  el.innerHTML = `
    <div class="cs-stage">
      <div class="cs-title">${esc(Crown)}</div>
      <div class="cr-carve"><div class="slab">${letters}</div><small>carved into the Hall of Legends and the Ice Wall</small></div>
      <div class="cs-floor"></div>
      <div class="cr-man">${icemanImg('cs-iceman')}</div>
      <div class="cr-block">
        <div class="cr-crown">${crownSVG({ size: 240, chapter, stones })}</div>
        <div class="cr-ice"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0 L46 22 L55 36 L44 58 L52 74 L47 100 M46 22 L28 30 L18 48 M55 36 L74 40 L88 30 M44 58 L26 66 M52 74 L72 80 L90 92" stroke="#f0f9ff" stroke-width="1.2" fill="none" opacity=".9"/></svg></div>
        ${drips}${steam}
      </div>
      <div class="cr-me"><div class="cr-face">${avatar}</div><div class="cr-name">${esc(name)}</div></div>
      <div class="cr-flash"></div>
      <div class="cs-cap" aria-live="polite"></div>
    </div>
    <button class="cs-skip" type="button">Skip ▶</button>`;
  mount.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const stage = $('.cs-stage'), cap = $('.cs-cap'), man = $('.cr-man'), crownEl = $('.cr-crown'), ice = $('.cr-ice'), face = $('.cr-face'), carve = $('.cr-carve');
  const timers = [], anims = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const anim = (node, frames, opts) => { if (node.animate) { const a = node.animate(frames, { fill: 'forwards', ...opts }); anims.push(a); return a; } return null; };
  const rel = (node) => { const s = stage.getBoundingClientRect(), r = node.getBoundingClientRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; };
  const lines = {
    glow: `Every stone is in. The Iceman has kept ${crown} safe in the ice…`,
    thaw: fireKing ? '…now he thaws it, and the Fire King\'s gold shines through.' : '…now he thaws it, and the frost-blue crown shines through.',
    carry: `He carries it to you, ${name}…`,
    crown: `${name}, holder of ${crown}!`,
  };

  let finished = false, resolve, ended = false;
  const done = new Promise((r) => { resolve = r; });
  const endFrame = () => {
    timers.forEach(clearTimeout); anims.forEach((a) => { try { a.cancel(); } catch { /* gone */ } });
    el.classList.remove('thawing'); el.classList.add('end');
    // the crown sits on the avatar
    const f = rel(face), b = rel($('.cr-block'));
    const cw = f.w * 0.9, k = cw / crownEl.offsetWidth;
    crownEl.style.transition = 'none';
    crownEl.style.transformOrigin = '0 0';
    crownEl.style.transform = `translate(${f.x + (f.w - cw) / 2 - b.x - crownEl.offsetLeft}px,${f.y - cw * 0.52 - b.y - crownEl.offsetTop}px) scale(${k})`;
    man.style.transform = `translateX(${Math.max(0, f.x - rel(man).x - rel(man).w * 1.05)}px)`;
    cap.textContent = lines.crown;
    $('.cs-skip').textContent = 'Continue ▶';
    ended = true;
  };
  const finish = () => {
    if (finished) return;
    finished = true;
    removeEventListener('keydown', onKey, true);
    el.style.transition = 'opacity .3s'; el.style.opacity = '0';
    setTimeout(() => { el.remove(); resolve(); }, reduced() ? 0 : 300);
  };
  // Skip jumps to the end frame; once there, a tap or key carries on
  const next = () => { if (ended) finish(); else endFrame(); };
  const onKey = (e) => {
    if (['Enter', 'Space', 'Escape', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); next(); }
  };
  addEventListener('keydown', onKey, true);
  el.addEventListener('click', next);
  $('.cs-skip').focus?.({ preventScroll: true });
  if (reduced()) { endFrame(); return done; }

  at(C.glow, () => {
    cap.textContent = lines.glow;
    play('powerup');
    anim(ice, [{ boxShadow: 'inset 0 0 30px #fff8,0 0 30px #38bdf855' }, { boxShadow: 'inset 0 0 50px #fff,0 0 70px #fde68acc' }, { boxShadow: 'inset 0 0 30px #fff8,0 0 40px #fde68a88' }], { duration: 1600, easing: 'ease-in-out' });
  });
  at(C.crack, () => { ice.classList.add('cracked'); play('achieve'); anim($('.cr-block'), [{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,1px)' }, { transform: 'translate(3px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 300 }); });
  at(C.thaw, () => {
    cap.textContent = lines.thaw;
    el.classList.add('thawing');
    crownEl.style.filter = 'none';
    anim(ice, [{ opacity: 1, transform: 'scaleY(1)' }, { opacity: 0.55, transform: 'scaleY(.9)', offset: 0.5 }, { opacity: 0, transform: 'scaleY(.35)' }], { duration: C.thawEnd - C.thaw, easing: 'ease-in', transformOrigin: '50% 100%' });
    ice.style.transformOrigin = '50% 100%';
  });
  at(C.thawEnd, () => el.classList.remove('thawing'));
  at(C.walk, () => {                                    // he walks up to the crown
    const m = rel(man), b = rel($('.cr-block'));
    anim(man, [{ transform: 'translateX(0)' }, { transform: `translateX(${b.x - m.x - m.w * 0.55}px)` }], { duration: C.carry - C.walk, easing: 'ease-in-out' });
  });
  at(C.carry, () => {                                   // lifts it, and carries it over to the player
    cap.textContent = lines.carry;
    const m = rel(man), b = rel($('.cr-block')), f = rel(face);
    const cw = f.w * 0.9, k = cw / crownEl.offsetWidth;
    const tx = f.x + (f.w - cw) / 2 - b.x - crownEl.offsetLeft, ty = f.y - cw * 0.52 - b.y - crownEl.offsetTop;
    crownEl.style.transformOrigin = '0 0';
    anim(crownEl, [
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(0,${-b.h * 0.35}px) scale(1)`, offset: 0.25 },
      { transform: `translate(${tx}px,${ty - f.h * 0.6}px) scale(${k})`, offset: 0.8 },
      { transform: `translate(${tx}px,${ty}px) scale(${k})` },
    ], { duration: C.crown - C.carry, easing: 'ease-in-out' });
    const cur = new DOMMatrix(getComputedStyle(man).transform === 'none' ? undefined : getComputedStyle(man).transform).e;
    anims.forEach((a) => { if (a.effect?.target === man) a.cancel(); });
    anim(man, [{ transform: `translateX(${cur}px)` }, { transform: `translateX(${Math.max(cur, f.x - m.x + cur - m.w * 1.05)}px)` }], { duration: (C.crown - C.carry) * 0.8, easing: 'ease-in-out', delay: (C.crown - C.carry) * 0.15 });
  });
  at(C.crown, () => {                                   // on it goes: a flash, sparkles, the name
    cap.textContent = lines.crown;
    play('highscore');
    anim($('.cr-flash'), [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], { duration: 500 });
    anim(face, [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
    const f = rel(face);
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('i'); s.className = 'cr-spark';
      const a = (i / 12) * Math.PI * 2, d = f.w * (0.7 + (i % 3) * 0.18);
      Object.assign(s.style, { left: `${f.x + f.w / 2}px`, top: `${f.y + f.h * 0.2}px` });
      stage.appendChild(s);
      anim(s, [{ opacity: 1, transform: 'translate(0,0) scale(1)' }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.4) rotate(180deg)` }], { duration: 900 + (i % 4) * 120, easing: 'ease-out' });
    }
  });
  at(C.carve, () => { cap.classList.add('gone'); carve.classList.add('on'); anim(carve, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); play('achieve'); });
  at(C.done, () => { el.classList.add('end'); ended = true; $('.cs-skip').textContent = 'Continue ▶'; });
  return done;
}
