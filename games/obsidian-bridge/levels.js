// ─────────────────────────────────────────────────────────────
//  OBSIDIAN BRIDGE — the levels. Each is a chasm in the Fire King's volcano: the rock (polygons in
//  metres, y down), the anchors (fixed joints on the rock), the budget, the materials you may use,
//  the cart, and OUR OWN BRIDGE (`ours`): check.mjs proves it crosses (with a heavier cart too) on
//  every level, its cost is the level's par, and the benchmark bot builds it through the controls.
//
//  Beams in `ours` are written [x1, y1, x2, y2, material].
// ─────────────────────────────────────────────────────────────

const W = 16, LAVA = 15, DEEP = 17;
/** A cliff from the picture's left edge to x = edge, its top at y = top (the cart rides on it). */
const leftCliff = (edge, top) => [[-1, top], [edge, top], [edge, DEEP], [-1, DEEP]];
const rightCliff = (edge, top) => [[edge, top], [W + 1, top], [W + 1, DEEP], [edge, DEEP]];
const pillar = (x0, x1, top) => [[x0, top], [x1, top], [x1, DEEP], [x0, DEEP]];

const level = (o) => ({
  w: W, lava: LAVA, startX: 0.8, flagX: W - 2.2, cart: { mass: 400 }, mats: ['road', 'beam'], ...o,
  startY: o.rock[0][0][1],
  ours: o.ours.map(([x1, y1, x2, y2, mat]) => ({ a: [x1, y1], b: [x2, y2], mat })),
});

/** A road along grid points [[x,y]…] (one beam between each pair). */
const road = (...pts) => pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1], 'road']);
/** Struts between each pair of points listed. */
const struts = (...pairs) => pairs.map(([a, b]) => [a[0], a[1], b[0], b[1], 'beam']);

export const LEVELS = [
  null,
  // 1 · a short gap: a road, held up by a triangle at each side (shown as a ghost to trace)
  level({
    name: 'First Crossing',
    rock: [leftCliff(6, 8), rightCliff(10, 8)],
    anchors: [[6, 8], [10, 8], [6, 10], [10, 10]],
    budget: 1400,
    ghost: true,
    ours: [
      ...road([6, 8], [8, 8], [10, 8]),
      ...struts([[6, 10], [7, 9]], [[6, 8], [7, 9]], [[7, 9], [8, 8]], [[10, 10], [9, 9]], [[10, 8], [9, 9]], [[9, 9], [8, 8]], [[7, 9], [9, 9]]),
    ],
  }),
  // 2 · too far for a road alone: triangles underneath
  level({
    name: 'Triangles',
    rock: [leftCliff(5, 8), rightCliff(11, 8)],
    anchors: [[5, 8], [11, 8], [5, 10], [11, 10]],
    budget: 1800,
    ghost: true,
    ours: [
      ...road([5, 8], [7, 8], [9, 8], [11, 8]),
      ...struts([[5, 10], [6, 9]], [[5, 8], [6, 9]], [[6, 9], [7, 8]], [[7, 8], [8, 9]], [[8, 9], [9, 8]], [[9, 8], [10, 9]], [[10, 9], [11, 8]], [[11, 10], [10, 9]], [[6, 9], [8, 9]], [[8, 9], [10, 9]]),
    ],
  }),
  // 3 · a pillar of rock in the lava to lean on
  level({
    name: 'The Pillar',
    rock: [leftCliff(4, 8), rightCliff(12, 8), pillar(7.5, 8.5, 10)],
    anchors: [[4, 8], [12, 8], [4, 10], [12, 10], [8, 10]],
    budget: 2300,
    ours: [
      ...road([4, 8], [6, 8], [8, 8], [10, 8], [12, 8]),
      ...struts([[4, 10], [5, 9]], [[4, 8], [5, 9]], [[5, 9], [6, 8]], [[6, 8], [7, 9]], [[7, 9], [8, 8]], [[8, 8], [9, 9]], [[9, 9], [10, 8]], [[10, 8], [11, 9]], [[11, 9], [12, 8]], [[12, 10], [11, 9]],
        [[5, 9], [7, 9]], [[9, 9], [11, 9]], [[7, 9], [8, 10]], [[9, 9], [8, 10]]),
    ],
  }),
  // 4 · up to a higher cliff
  level({
    name: 'The Climb',
    rock: [leftCliff(5, 9), rightCliff(11, 7)],
    anchors: [[5, 9], [11, 7], [5, 11], [11, 9]],
    budget: 2000,
    ours: [
      ...road([5, 9], [7, 8], [9, 8], [11, 7]),
      ...struts([[5, 11], [6, 10]], [[5, 9], [6, 10]], [[6, 10], [7, 8]], [[6, 10], [8, 10]], [[8, 10], [7, 8]], [[8, 10], [9, 8]], [[9, 8], [11, 9]]),
    ],
  }),
  // 5 · ten metres across: a truss over the road (the cart drives through it)
  level({
    name: 'Through Truss',
    rock: [leftCliff(3, 9), rightCliff(13, 9)],
    anchors: [[3, 9], [13, 9], [3, 11], [13, 11]],
    budget: 3000,
    ours: [
      ...road([3, 9], [5, 9], [7, 9], [9, 9], [11, 9], [13, 9]),
      ...struts([[3, 9], [4, 7]], [[4, 7], [5, 9]], [[5, 9], [6, 7]], [[6, 7], [7, 9]], [[7, 9], [8, 7]], [[8, 7], [9, 9]], [[9, 9], [10, 7]], [[10, 7], [11, 9]], [[11, 9], [12, 7]], [[12, 7], [13, 9]],
        [[4, 7], [6, 7]], [[6, 7], [8, 7]], [[8, 7], [10, 7]], [[10, 7], [12, 7]]),
    ],
  }),
];
export const FINAL_LEVEL = 5;
