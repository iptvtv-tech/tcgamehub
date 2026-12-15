// ─────────────────────────────────────────────────────────────
//  The Frost Crystals (one per zone's Legends game) and the crowns: every six zones make a chapter, and a
//  chapter's six crystals win its crown. The Frost Crown (Zones 1–6): the band matches Zones 1–4
//  (diamonds, sapphires, amethysts, rubies), the Zone 5 crystal is the star emerald on top and the
//  Zone 6 crystal the fire opal in the middle of the band. Later crowns set all six as star stones, in
//  the crown's own colours. Chapter 2's prizes are JEWELS, not crystals (owner's choice, 14 Dec 2026): the
//  stones of the Fire King's crown that scattered when the Iceman took its heart, each a cut gem with a rim
//  of frost (kind: 'jewel'), won back one a zone for the Jewel Crown. (Until Nov 2026 these were the Golden Eggs and the Golden Crown; the code
//  still calls them eggs — EGGS, eggSVG, Legends.eggs() — so saved progress carries over.)
//  Drawn as inline SVG so they stay crisp at any size.
// ─────────────────────────────────────────────────────────────
import { crownOf, crownTitle, CHAPTER_ZONES } from './games.js';

export const EGGS = {
  1: { name: 'Vault Crystal', short: 'Vault Crystal', jewel: '#e0f2fe', jewel2: '#67e8f9', band: 'diamonds' },
  2: { name: 'Heist Crystal', short: 'Heist Crystal', jewel: '#60a5fa', jewel2: '#1d4ed8', band: 'sapphires' },
  3: { name: 'Crypt Crystal', short: 'Crypt Crystal', jewel: '#c084fc', jewel2: '#6b21a8', band: 'amethysts' },
  4: { name: 'Throne Crystal', short: 'Throne Crystal', jewel: '#fca5a5', jewel2: '#b91c1c', band: 'rubies' },
  5: { name: 'Beacon Crystal', short: 'Beacon Crystal', jewel: '#6ee7b7', jewel2: '#047857', band: 'star emeralds' },
  6: { name: 'Inferno Crystal', short: 'Inferno Crystal', jewel: '#fdba74', jewel2: '#c2410c', band: 'fire opals' },
  7: { name: 'Emerald Jewel', short: 'Emerald Jewel', jewel: '#6ee7b7', jewel2: '#047857', deep: '#064e3b', band: 'emeralds', kind: 'jewel' },
};
/** Chapter 1's prizes are Frost Crystals; from Chapter 2 on they are jewels. */
export const isJewel = (n) => n > CHAPTER_ZONES;
export const eggName = (n) => EGGS[n]?.name || `Zone ${n} ${isJewel(n) ? 'Jewel' : 'Crystal'}`;
/** The word for a zone's prize: 'crystal' or 'jewel'. */
export const prizeWord = (n) => (isJewel(n) ? 'jewel' : 'crystal');
/** "6 Frost Crystals", "6 Frost Crystals and 1 jewel", "1 jewel": a count of prizes by zone numbers. */
export function prizesText(zones) {
  const c = zones.filter((n) => !isJewel(n)).length, j = zones.length - c, out = [];
  if (c || !j) out.push(`${c} Frost Crystal${c === 1 ? '' : 's'}`);
  if (j) out.push(`${j} jewel${j === 1 ? '' : 's'}`);
  return out.join(' and ');
}

let uid = 0;
// A tall six-sided ice crystal; the zone's motif is frozen inside, over a glow in the zone's jewel colour.
const CRYSTAL_PATH = 'M50 4 L80 34 L74 98 L50 120 L26 98 L20 34 Z';

/** A Frost Crystal for zone n. won=false draws an empty dashed outline. */
export function eggSVG(n, { size = 64, won = true, title = '' } = {}) {
  if (isJewel(n)) return jewelSVG(n, { size, won, title });
  const e = EGGS[n] || EGGS[1], id = `egg${n}_${++uid}`;
  const h = Math.round(size * 1.2);
  if (!won) {
    return `<svg class="egg-svg empty" viewBox="0 0 100 124" width="${size}" height="${h}" role="img" aria-label="${title || eggName(n) + ' — not won yet'}">
      <path d="${CRYSTAL_PATH}" fill="rgba(186,230,253,.05)" stroke="rgba(186,230,253,.4)" stroke-width="2.5" stroke-dasharray="6 6" stroke-linejoin="round"/>
      <text x="50" y="76" text-anchor="middle" font-size="30" fill="rgba(186,230,253,.5)" font-family="system-ui">?</text></svg>`;
  }
  // a little motif frozen inside: Zone 1 a keyhole, Zone 2 a mask, Zone 3 a skull, Zone 4 a throne, Zone 5 a ringed moon and its beacon star,
  // Zone 6 a flame (fire sealed in ice)
  const motif = n === 6
    ? `<path d="M50 20 C59 31 63 38 59 48 C56 55 44 55 41 48 C37 40 45 35 50 20 Z" fill="#c2410c"/><path d="M50 30 C55 37 57 42 54 48 C52 52 48 52 46 48 C44 44 47 39 50 30 Z" fill="#fdba74"/><path d="M50 40 C52 43 53 46 51 49 C50 50 50 50 49 49 C47 46 48 43 50 40 Z" fill="#fff7ed"/>`
    : n === 5
    ? `<ellipse cx="50" cy="42" rx="17" ry="5" fill="none" stroke="#065f46" stroke-width="2.2" transform="rotate(-14 50 42)"/><circle cx="50" cy="42" r="9" fill="#065f46"/><circle cx="47" cy="39" r="2.4" fill="#6ee7b7" opacity=".8"/><path d="M50 18 l2 5 5 .4 -4 3.2 1.4 5 -4.4 -2.8 -4.4 2.8 1.4 -5 -4 -3.2 5 -.4z" fill="#f0f9ff" stroke="#065f46" stroke-width=".8"/>`
    : n === 4
    ? `<path d="M40 30 h20 v16 h3 v12 h-4 v-6 h-18 v6 h-4 v-12 h3z" fill="#7f1d1d"/><path d="M43 33 h14 v11 h-14z" fill="#dc2626"/><path d="M41 30 l3 -5 3 5 3 -6 3 6 3 -5 3 5" fill="none" stroke="#7f1d1d" stroke-width="1.6"/>`
    : n === 1
    ? `<circle cx="50" cy="40" r="6" fill="#0c4a6e"/><path d="M47 42 h6 l2 12 h-10z" fill="#0c4a6e"/>`
    : n === 2
      ? `<path d="M34 38 q16 -8 32 0 q-2 10 -10 10 q-4 0 -6 -4 q-2 4 -6 4 q-8 0 -10 -10z" fill="#1e3a8a"/><circle cx="42" cy="40" r="2.6" fill="#e0f2fe"/><circle cx="58" cy="40" r="2.6" fill="#e0f2fe"/>`
      : `<circle cx="50" cy="38" r="10" fill="#f5f5f4"/><rect x="44" y="44" width="12" height="7" rx="2" fill="#f5f5f4"/><circle cx="46" cy="37" r="2.6" fill="#3b0764"/><circle cx="54" cy="37" r="2.6" fill="#3b0764"/><path d="M47 48v3M50 48v3M53 48v3" stroke="#3b0764" stroke-width="1.2"/>`;
  return `<svg class="egg-svg won" viewBox="0 0 100 124" width="${size}" height="${h}" role="img" aria-label="${title || eggName(n)}">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0f9ff"/><stop offset=".35" stop-color="#bae6fd"/><stop offset=".7" stop-color="#38bdf8"/><stop offset="1" stop-color="#075985"/></linearGradient>
      <radialGradient id="${id}j" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${e.jewel}"/><stop offset="1" stop-color="${e.jewel2}" stop-opacity="0"/></radialGradient>
    </defs>
    <path d="${CRYSTAL_PATH}" fill="url(#${id}g)" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/>
    <path d="M50 4 L80 34 L74 98 L50 120 Z" fill="#0c4a6e" opacity=".22"/>
    <path d="M50 4 L20 34 L50 46 Z" fill="#fff" opacity=".45"/>
    <path d="M50 4 L80 34 L50 46 Z" fill="#fff" opacity=".18"/>
    <ellipse cx="50" cy="72" rx="24" ry="28" fill="url(#${id}j)" opacity=".85"/>
    <g opacity=".92" transform="translate(0 26)">${motif}</g>
    <path d="M20 34 L50 46 L80 34 M50 46 L50 120 M26 98 L50 88 L74 98" stroke="#f0f9ff" stroke-width="1.2" fill="none" opacity=".55" stroke-linejoin="round"/>
    <path d="M31 18 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" fill="#fff" opacity=".9"/>
  </svg>`;
}

// A step-cut gem, tall like the crystals (same box, so the two sit side by side): an octagon, its table
// (the flat top) and the steps between.
const GEM_OUT = [[32, 10], [68, 10], [84, 28], [84, 96], [68, 114], [32, 114], [16, 96], [16, 28]];
const GEM_IN = [[40, 30], [60, 30], [66, 38], [66, 86], [60, 94], [40, 94], [34, 86], [34, 38]];
const pathOf = (pts) => `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;
/** A jewel (Chapter 2's prize) for zone n, in its own colours with a rim of frost. won=false: an empty dashed outline. */
function jewelSVG(n, { size, won, title }) {
  const e = EGGS[n] || { jewel: '#e0f2fe', jewel2: '#64748b', deep: '#1e293b' }, id = `egg${n}_${++uid}`, h = Math.round(size * 1.2);
  if (!won) {
    return `<svg class="egg-svg empty jewel" viewBox="0 0 100 124" width="${size}" height="${h}" role="img" aria-label="${title || eggName(n) + ' — not won yet'}">
      <path d="${pathOf(GEM_OUT)}" fill="rgba(186,230,253,.05)" stroke="rgba(186,230,253,.4)" stroke-width="2.5" stroke-dasharray="6 6" stroke-linejoin="round"/>
      <text x="50" y="74" text-anchor="middle" font-size="30" fill="rgba(186,230,253,.5)" font-family="system-ui">?</text></svg>`;
  }
  const steps = GEM_OUT.map((p, i) => {
    const q = GEM_OUT[(i + 1) % 8], a = GEM_IN[i], b = GEM_IN[(i + 1) % 8];
    const shade = [0.42, 0.3, 0.12, 0, 0.18, 0.3, 0.05, 0.36][i];     // light from the top left
    return `<path d="M${p[0]} ${p[1]} L${q[0]} ${q[1]} L${b[0]} ${b[1]} L${a[0]} ${a[1]} Z" fill="${shade > 0.25 ? '#fff' : e.deep || e.jewel2}" opacity="${shade > 0.25 ? shade : 0.18 + shade}"/>`;
  }).join('');
  return `<svg class="egg-svg won jewel" viewBox="0 0 100 124" width="${size}" height="${h}" role="img" aria-label="${title || eggName(n)}">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0fdf4"/><stop offset=".25" stop-color="${e.jewel}"/><stop offset=".7" stop-color="${e.jewel2}"/><stop offset="1" stop-color="${e.deep || e.jewel2}"/></linearGradient>
      <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${e.jewel}"/><stop offset="1" stop-color="${e.jewel2}"/></linearGradient>
    </defs>
    <path d="${pathOf(GEM_OUT)}" fill="url(#${id}g)" stroke="#e0f2fe" stroke-width="3" stroke-linejoin="round"/>
    ${steps}
    <path d="${pathOf(GEM_IN)}" fill="url(#${id}t)" stroke="#f0fdf4" stroke-width="1" stroke-opacity=".6" stroke-linejoin="round"/>
    <path d="M40 30 L60 30 L44 70 L34 62 L34 38 Z" fill="#fff" opacity=".22"/>
    <path d="${pathOf(GEM_OUT)}" fill="none" stroke="#f0f9ff" stroke-width="1.2" stroke-dasharray="2 5" stroke-linecap="round" opacity=".85"/>
    <path d="M28 20 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" fill="#fff" opacity=".95"/>
    <path d="M66 100 l1 3 3 1 -3 1 -1 3 -1 -3 -3 -1 3 -1z" fill="#fff" opacity=".8"/>
  </svg>`;
}

/** A small ice crown for text (in place of the gold 👑 emoji): sized by the font, like an emoji. */
export const ICE_CROWN = '<svg class="ice-crown" viewBox="0 0 24 18" aria-hidden="true"><path d="M2.5 14.5 L1.5 4 L7 8.5 L12 1.5 L17 8.5 L22.5 4 L21.5 14.5 Z" fill="#7dd3fc" stroke="#0c4a6e" stroke-width="1.4" stroke-linejoin="round"/><rect x="2.3" y="13.6" width="19.4" height="3.4" rx="1" fill="#bae6fd" stroke="#0c4a6e" stroke-width="1.2"/><path d="M12 1.5 L17 8.5 L12 7 Z" fill="#0c4a6e" opacity=".25"/><path d="M1.5 4 L7 8.5 L6 13 Z" fill="#f0f9ff" opacity=".6"/><circle cx="12" cy="10.5" r="1.6" fill="#f0f9ff"/></svg>';

/** The small crown for crown `chapter` (ICE_CROWN for the Frost Crown; later crowns in their own colours):
 *  worn on a crown holder's avatar (tokens.js avatarHTML). */
export function miniCrown(chapter = 1) {
  if (chapter === 1) return ICE_CROWN;
  const cr = crownOf(chapter);
  return ICE_CROWN.replace(/#7dd3fc/g, cr.color).replace(/#bae6fd/g, cr.color).replace(/#0c4a6e/g, cr.deep).replace('class="ice-crown"', 'class="ice-crown jewel-crown"');
}

// ── The same crystal on a game's canvas (the Legends games' prize scenes) ──
const crystalImgs = {};
/** Start loading zone n's crystal picture for a canvas; call when a game starts so it's ready for the finale. */
export function preloadCrystal(n) {
  if (typeof Image === 'undefined' || crystalImgs[n]) return crystalImgs[n] || null;   // no browser (headless tests)
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(eggSVG(n, { size: 240 }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  return (crystalImgs[n] = img);
}
/** Draw zone n's crystal centred on (x, y), h pixels tall. Until the picture has loaded, a plain ice crystal stands in. */
export function drawCrystal(ctx, x, y, h, n) {
  const w = h * 100 / 124, img = preloadCrystal(n);
  if (img && img.complete && img.naturalWidth) { ctx.drawImage(img, x - w / 2, y - h / 2, w, h); return; }
  const k = h / 124, pts = [[50, 4], [80, 34], [74, 98], [50, 120], [26, 98], [20, 34]];
  ctx.beginPath();
  pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + (px - 50) * k, y + (py - 62) * k));
  ctx.closePath();
  const g = ctx.createLinearGradient(x - w / 2, y - h / 2, x + w / 2, y + h / 2);
  g.addColorStop(0, '#f0f9ff'); g.addColorStop(0.35, '#bae6fd'); g.addColorStop(0.7, '#38bdf8'); g.addColorStop(1, '#075985');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = Math.max(1, 2 * k); ctx.stroke();
}

// Where each crystal sits on its crown: [x, y, radius]. The Frost Crown's band already holds Zones 1–4.
const FROST_SPOTS = { 5: [120, 64, 13], 6: [120, 150, 12] };
const LATER_SPOTS = [[42, 116, 9], [94, 104, 9], [120, 64, 13], [146, 104, 9], [198, 116, 9], [120, 150, 12]];
const starPath = (x, y, r) => {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)} ${(y + Math.sin(a) * rr).toFixed(1)}`; }
  return `${d}Z`;
};

/** Where zone n's stone sits on its chapter's crown, as [x, y, radius] in the crown's 240×180 box, or
 *  null for the Frost Crown's Zones 1–4 (their stones are part of the band). The jewel cutscene flies to it. */
export function crownSpot(n) {
  if (n <= CHAPTER_ZONES) return FROST_SPOTS[n] || null;
  return LATER_SPOTS[(n - 1) % CHAPTER_ZONES];
}

/** A crown. chapter: whose crown (1 = the Frost Crown). stones: zone numbers of the crystals the
 *  player holds (Legends.eggs()) — each of the chapter's crystals is set as a star stone, or shows an
 *  empty socket until it is won. */
export function crownSVG({ size = 240, cls = '', chapter = 1, stones = [] } = {}) {
  const id = `crown_${++uid}`, cr = crownOf(chapter), frost = chapter === 1;
  const first = (chapter - 1) * CHAPTER_ZONES + 1;
  const spots = frost ? Object.entries(FROST_SPOTS).map(([n, p]) => [Number(n), p]) : LATER_SPOTS.map((p, i) => [first + i, p]);
  const set = spots.map(([n, [x, y, r]], i) => {
    if (!stones.includes(n)) return `<path d="${starPath(x, y, r)}" fill="#05131d" stroke="${frost ? '#bae6fd' : cr.color}" stroke-width="1.4" stroke-dasharray="3 2" stroke-linejoin="round" opacity=".9"><title>${eggName(n)} — still to win</title></path>`;
    const e = EGGS[n] || EGGS[1];
    return `<radialGradient id="${id}x${i}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${e.jewel}"/><stop offset="1" stop-color="${e.jewel2}"/></radialGradient><path d="${starPath(x, y, r)}" fill="url(#${id}x${i})" stroke="#fef3c7" stroke-width="1.6" stroke-linejoin="round"/>`;
  }).join('');
  const ice = frost ? ['#f0f9ff', '#bae6fd', '#38bdf8', '#075985'] : ['#f8fafc', cr.color, cr.color, cr.deep], edge = frost ? '#0c4a6e' : cr.deep;
  const tip = (x, y) => `<path d="M${x} ${y} l7 12 -7 12 -7 -12z" fill="url(#${id}g)" stroke="${edge}" stroke-width="2.5" stroke-linejoin="round"/>`;
  return `<svg class="crown-svg ${cls}" viewBox="0 0 240 180" width="${size}" height="${Math.round(size * 0.75)}" role="img" aria-label="${crownTitle(chapter, true)}">
    <defs>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ice[0]}"/><stop offset=".3" stop-color="${ice[1]}"/><stop offset=".7" stop-color="${ice[2]}"/><stop offset="1" stop-color="${ice[3]}"/></linearGradient>
      <radialGradient id="${id}r" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#f87171"/><stop offset="1" stop-color="#991b1b"/></radialGradient>
      <radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#60a5fa"/><stop offset="1" stop-color="#1e3a8a"/></radialGradient>
      <radialGradient id="${id}p" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#c084fc"/><stop offset="1" stop-color="#581c87"/></radialGradient>
    </defs>
    <path d="M30 140 L18 50 L66 92 L92 30 L120 84 L148 30 L174 92 L222 50 L210 140 Z" fill="url(#${id}g)" stroke="${edge}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="26" y="136" width="188" height="28" rx="6" fill="url(#${id}g)" stroke="${edge}" stroke-width="4"/>
    ${tip(18, 34)}${tip(92, 14)}${tip(148, 14)}${tip(222, 34)}
    ${frost ? `<circle cx="78" cy="150" r="8" fill="url(#${id}b)"/><circle cx="162" cy="150" r="8" fill="url(#${id}p)"/>
    <circle cx="44" cy="150" r="5" fill="#e0f2fe"/><circle cx="196" cy="150" r="5" fill="#e0f2fe"/>
    <path d="M120 96 l9 13 -9 13 -9 -13z" fill="url(#${id}r)" stroke="#e0f2fe" stroke-width="1.5"/>
    <path d="M66 112 l6 9 -6 9 -6 -9z" fill="url(#${id}b)"/><path d="M174 112 l6 9 -6 9 -6 -9z" fill="url(#${id}p)"/>` : ''}
    <path d="M40 136 Q120 120 200 136" stroke="#f0f9ff" stroke-width="2" fill="none" opacity=".8"/>
    <text x="120" y="177" text-anchor="middle" font-size="10" font-weight="800" fill="${frost ? '#bae6fd' : cr.color}" font-family="system-ui" letter-spacing="2">TC LEGENDS</text>
    ${set}
  </svg>`;
}
