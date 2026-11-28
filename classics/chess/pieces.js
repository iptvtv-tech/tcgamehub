// ─────────────────────────────────────────────────────────────
//  CHESS — the pieces, drawn for TC Arcade (45 × 45 SVG). Colours come from CSS: --pf fill, --ps outline,
//  --pd details (the knight's eye, the bishop's cut), set per side and per look in classic.css.
// ─────────────────────────────────────────────────────────────
const BASE = '<rect x="10" y="33" width="25" height="5.5" rx="2.2"/>';
const SHAPES = {
  1: '<circle cx="22.5" cy="12.5" r="5.2"/><path d="M17.3 19.5h10.4l-1.6 2.6c.4 4.3 2.4 7.4 4.6 10.9H14.3c2.2-3.5 4.2-6.6 4.6-10.9z"/>' + BASE,
  2: '<path d="M15 33c0-7 3-11 6-14l-2-1c-3 1-6 3-8 3-1.5 0-2.5-1.5-1.5-3L16 11c1-2 2.5-3.5 4-4V4l3 3c7 1 11 7 11 15 0 5-2 8-3 11z"/>' + BASE + '<circle class="pd" cx="17" cy="12.8" r="1.3"/>',
  3: '<circle cx="22.5" cy="7.6" r="2.6"/><path d="M22.5 10.4c-5 4-8 9-8 13 0 4 3 6 8 6s8-2 8-6c0-4-3-9-8-13z"/><path d="M16.8 29.4h11.4l2 3.6H14.8z"/>' + BASE + '<path class="pd-line" d="M20 16.5l6 6"/>',
  4: '<path d="M12 9h4v3h3V9h7v3h3V9h4v7l-3 3v11l3 3H12l3-3V19l-3-3z"/>' + BASE,
  5: '<path d="M9 14l3.8 8 2.7-12 3.5 11 3.5-13 3.5 13 3.5-11 2.7 12 3.8-8-4 16H13z"/><circle cx="9" cy="12.6" r="2.2"/><circle cx="15.5" cy="8.6" r="2.2"/><circle cx="22.5" cy="6.6" r="2.2"/><circle cx="29.5" cy="8.6" r="2.2"/><circle cx="36" cy="12.6" r="2.2"/><path d="M13 30h19l1 3H12z"/>' + BASE,
  6: '<path d="M21 2.5h3v3h3v3h-3v4h-3v-4h-3v-3h3z"/><path d="M11.5 30c-2.5-6-2.5-11.5 1.5-13.6 3.5-1.8 7.2 0 9.5 3.2 2.3-3.2 6-5 9.5-3.2 4 2.1 4 7.6 1.5 13.6z"/><path d="M11 30h23l1 3H10z"/>' + BASE,
};
/** An SVG for piece type t (1 pawn … 6 king). */
export const pieceSVG = (t) => `<svg viewBox="0 0 45 45" aria-hidden="true"><g class="pc">${SHAPES[t]}</g></svg>`;
