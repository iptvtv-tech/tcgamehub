// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET — the ship pictures (no DOM: plain SVG text, so the page and the tests can share it).
//  Each ship is drawn lying across (bow to the right) in a box `size` squares long and one square high,
//  100 units a square; a ship lying up and down is the same picture turned a quarter, bow at the bottom.
//  The colours come from CSS classes (bf-hull, bf-deck, bf-top, bf-gun, bf-win, bf-fun, bf-shine), so the
//  Frost and Classic looks set them in assets/css/duel.css.
//    0 flagship (5): four twin turrets, a tall bridge, two funnels
//    1 cruiser (4):  three turrets, a bridge, a funnel
//    2 frigate (3):  a helicopter pad at the stern, a bridge with a mast, one gun
//    3 sub (3):      a long rounded hull, a conning tower, stern fins
//    4 patrol boat (2): a cabin with a windscreen, a small gun on the bow
// ─────────────────────────────────────────────────────────────
import { SIZES } from './rules.js';

/** A warship's hull from the square stern (left) to the pointed bow (right), and its deck inset. */
const hull = (L) => `<path class="bf-hull" d="M10 26Q4 26 4 34V66Q4 74 10 74H${L - 70}Q${L - 18} 72 ${L - 4} 50Q${L - 18} 28 ${L - 70} 26Z"/>`
  + `<path class="bf-deck" d="M16 34H${L - 72}Q${L - 34} 36 ${L - 20} 50Q${L - 34} 64 ${L - 72} 66H16Z"/>`
  + `<path class="bf-shine" d="M12 30H${L - 70}Q${L - 30} 31 ${L - 12} 44"/>`;
/** A twin-gun turret at x, barrels toward the bow (face 1) or the stern (face -1). */
const turret = (x, face = 1) => {
  const bx = face > 0 ? x : x - 30;
  return `<rect class="bf-gun" x="${bx}" y="43" width="30" height="5" rx="2.5"/><rect class="bf-gun" x="${bx}" y="52" width="30" height="5" rx="2.5"/>`
    + `<circle class="bf-top" cx="${x}" cy="50" r="13"/><circle class="bf-gun" cx="${x}" cy="50" r="4"/>`;
};
const bridge = (x, w) => `<rect class="bf-top" x="${x}" y="36" width="${w}" height="28" rx="7"/>`
  + `<rect class="bf-win" x="${x + w - 10}" y="40" width="5" height="20" rx="2"/>`
  + `<rect class="bf-deck" x="${x + 8}" y="43" width="${w - 24}" height="14" rx="4"/>`;
const funnel = (x) => `<ellipse class="bf-fun" cx="${x}" cy="50" rx="12" ry="9"/><ellipse class="bf-gun" cx="${x}" cy="50" rx="6" ry="4"/>`;
const mast = (x) => `<path class="bf-gunline" d="M${x} 32V68M${x - 7} 50H${x + 7}"/><circle class="bf-gun" cx="${x}" cy="50" r="4"/>`;

function art(k) {
  const L = SIZES[k] * 100;
  if (k === 0) return hull(L) + turret(78, -1) + turret(140, -1) + bridge(250, 62) + funnel(208) + funnel(330) + turret(370) + turret(424);
  if (k === 1) return hull(L) + turret(70, -1) + funnel(140) + bridge(166, 58) + turret(272) + turret(326);
  if (k === 2) return hull(L) + `<circle class="bf-pad" cx="48" cy="50" r="17"/><path class="bf-padh" d="M42 41V59M54 41V59M42 50H54"/>`
    + bridge(92, 70) + mast(178) + turret(226);
  if (k === 3) {
    return `<path class="bf-hull" d="M12 50L2 36V64ZM14 40H${L - 60}Q${L - 6} 40 ${L - 4} 50Q${L - 6} 60 ${L - 60} 60H14Q2 60 2 50Q2 40 14 40Z"/>`
      + `<path class="bf-shine" d="M16 43H${L - 60}Q${L - 22} 43 ${L - 12} 47"/>`
      + `<rect class="bf-top" x="${L * 0.42}" y="42" width="56" height="16" rx="8"/><rect class="bf-gun" x="${L * 0.42 + 36}" y="46" width="6" height="8" rx="2"/>`
      + `<path class="bf-gunline" d="M${L * 0.42 + 14} 50H${L * 0.42 + 30}"/><path class="bf-hull" d="M20 50L8 26H16L28 46ZM20 50L8 74H16L28 54Z"/>`;
  }
  return `<path class="bf-hull" d="M10 32Q4 32 4 38V62Q4 68 10 68H${L - 56}Q${L - 14} 66 ${L - 4} 50Q${L - 14} 34 ${L - 56} 32Z"/>`
    + `<path class="bf-deck" d="M14 38H${L - 58}Q${L - 28} 40 ${L - 18} 50Q${L - 28} 60 ${L - 58} 62H14Z"/>`
    + `<rect class="bf-top" x="40" y="38" width="64" height="24" rx="6"/><rect class="bf-win" x="94" y="41" width="6" height="18" rx="2"/>`
    + `<rect class="bf-gun" x="146" y="47.5" width="22" height="5" rx="2.5"/><circle class="bf-top" cx="146" cy="50" r="8"/>`;
}

/** The SVG of ship k (an index into SIZES), across ('h') or up and down ('v'). */
export function shipSVG(k, dir = 'h', cls = '') {
  // drawn a little slimmer than a square, then stretched up and down to fill most of it
  const L = SIZES[k] * 100, body = `<g transform="matrix(1 0 0 1.4 0 -20)">${art(k)}</g>`;
  return dir === 'v'
    ? `<svg class="bf-ship ${cls}" preserveAspectRatio="none" viewBox="0 0 100 ${L}" aria-hidden="true"><g transform="translate(100 0) rotate(90)">${body}</g></svg>`
    : `<svg class="bf-ship ${cls}" preserveAspectRatio="none" viewBox="0 0 ${L} 100" aria-hidden="true">${body}</svg>`;
}
