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
const rightCliff = (edge, top) => [[edge, top], [W + 4, top], [W + 4, DEEP], [edge, DEEP]];
const pillar = (x0, x1, top) => [[x0, top], [x1, top], [x1, DEEP], [x0, DEEP]];
/** A ledge of rock jutting out over the chasm from the side of the picture, high above the road (the cart drives under it). */
const ledgeL = (edge, top, bottom) => [[-1, top], [edge, top], [edge, bottom], [-1, bottom]];
const ledgeR = (edge, top, bottom) => [[edge, top], [W + 1, top], [W + 1, bottom], [edge, bottom]];

const level = (o) => ({
  w: W, lava: LAVA, startX: 0.8, flagX: W - 2.2, cart: { mass: 400 }, mats: ['road', 'beam'], ...o,
  startY: o.rock[0][0][1],
  ours: o.ours.map(([x1, y1, x2, y2, mat]) => ({ a: [x1, y1], b: [x2, y2], mat })),
});

/** A road along grid points [[x,y]…] (one beam between each pair). */
const road = (...pts) => pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0], p[1], 'road']);
/** Struts between each pair of points listed. */
const struts = (...pairs) => pairs.map(([a, b]) => [a[0], a[1], b[0], b[1], 'beam']);
const ice = (...pairs) => pairs.map(([a, b]) => [a[0], a[1], b[0], b[1], 'ice']);
const ropes = (...pairs) => pairs.map(([a, b]) => [a[0], a[1], b[0], b[1], 'rope']);
const ALL = ['road', 'beam', 'ice', 'rope'];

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
  // 6 · ice struts: cheap and light, and safe this high above the lava
  level({
    name: 'Ice Struts',
    rock: [leftCliff(4, 7), rightCliff(12, 7)],
    anchors: [[4, 7], [12, 7], [4, 9], [12, 9]],
    mats: ['road', 'beam', 'ice'],
    budget: 1500,
    ours: [
      ...road([4, 7], [6, 7], [8, 7], [10, 7], [12, 7]),
      ...ice([[4, 9], [5, 8]], [[4, 7], [5, 8]], [[5, 8], [6, 7]], [[6, 7], [7, 8]], [[7, 8], [8, 7]], [[8, 7], [9, 8]], [[9, 8], [10, 7]], [[10, 7], [11, 8]], [[11, 8], [12, 7]], [[12, 9], [11, 8]],
        [[5, 8], [7, 8]], [[7, 8], [9, 8]], [[9, 8], [11, 8]]),
    ],
  }),
  // 7 · the road runs close to the lava: ice underneath would melt, so the truss goes over the top
  level({
    name: 'Too Hot',
    rock: [leftCliff(4, 11), rightCliff(12, 11)],
    anchors: [[4, 11], [12, 11], [4, 13], [12, 13]],
    mats: ['road', 'beam', 'ice'],
    budget: 1650,
    ours: [
      ...road([4, 11], [6, 11], [8, 11], [10, 11], [12, 11]),
      ...ice([[4, 11], [5, 9]], [[5, 9], [6, 11]], [[6, 11], [7, 9]], [[7, 9], [8, 11]], [[8, 11], [9, 9]], [[9, 9], [10, 11]], [[10, 11], [11, 9]], [[11, 9], [12, 11]],
        [[5, 9], [7, 9]], [[7, 9], [9, 9]], [[9, 9], [11, 9]]),
    ],
  }),
  // 8 · ten metres, and ledges of rock overhead: hang the road from them on ropes
  level({
    name: 'Rope Bridge',
    rock: [leftCliff(3, 8), rightCliff(13, 8), ledgeL(6, 2, 4), ledgeR(10, 2, 4)],
    anchors: [[3, 8], [13, 8], [6, 4], [10, 4], [5, 4], [11, 4]],
    mats: ALL,
    budget: 1700,
    ours: [
      ...road([3, 8], [5, 8], [7, 8], [9, 8], [11, 8], [13, 8]),
      ...ropes([[6, 4], [5, 8]], [[6, 4], [7, 8]], [[10, 4], [9, 8]], [[10, 4], [11, 8]], [[5, 4], [3, 8]], [[11, 4], [13, 8]]),
    ],
  }),
  // 9 · twelve metres: ropes from the ledges, and a pillar to lean on in the middle
  level({
    name: 'Long Reach',
    startX: 0.5,
    rock: [leftCliff(2, 8), rightCliff(14, 8), ledgeL(5, 2, 4), ledgeR(11, 2, 4), pillar(7.5, 8.5, 11)],
    anchors: [[2, 8], [14, 8], [5, 4], [11, 4], [8, 11], [2, 10], [14, 10]],
    mats: ALL,
    budget: 2200,
    ours: [
      ...road([2, 8], [4, 8], [6, 8], [8, 8], [10, 8], [12, 8], [14, 8]),
      ...ropes([[5, 4], [4, 8]], [[5, 4], [6, 8]], [[11, 4], [10, 8]], [[11, 4], [12, 8]]),
      ...ice([[8, 11], [7, 9]], [[8, 11], [9, 9]], [[7, 9], [6, 8]], [[7, 9], [8, 8]], [[9, 9], [8, 8]], [[9, 9], [10, 8]], [[7, 9], [9, 9]]),
    ],
  }),
  // 10 · low and long, close to the lava: ropes from on high, and the truss over the road
  level({
    name: 'Hot and High',
    rock: [leftCliff(3, 11), rightCliff(13, 11), ledgeL(6, 3, 6), ledgeR(10, 3, 6)],
    anchors: [[3, 11], [13, 11], [6, 6], [10, 6], [3, 13], [13, 13]],
    mats: ALL,
    budget: 2300,
    ours: [
      ...road([3, 11], [5, 11], [7, 11], [9, 11], [11, 11], [13, 11]),
      ...ice([[3, 11], [4, 9]], [[4, 9], [5, 11]], [[5, 11], [6, 9]], [[6, 9], [7, 11]], [[7, 11], [8, 9]], [[8, 9], [9, 11]], [[9, 11], [10, 9]], [[10, 9], [11, 11]], [[11, 11], [12, 9]], [[12, 9], [13, 11]],
        [[4, 9], [6, 9]], [[6, 9], [8, 9]], [[8, 9], [10, 9]], [[10, 9], [12, 9]]),
      ...ropes([[6, 6], [6, 9]], [[10, 6], [10, 9]], [[6, 6], [8, 9]], [[10, 6], [8, 9]]),
    ],
  }),
  // 11 · a cart loaded with ice blocks: a deeper truss
  level({
    name: 'Heavy Load',
    rock: [leftCliff(4, 8), rightCliff(12, 8)],
    anchors: [[4, 8], [12, 8], [4, 10], [12, 10]],
    startX: 2.4, mats: ALL, carts: [{ mass: 650, load: true }],
    budget: 2350,
    ours: [
      ...road([4, 8], [6, 8], [8, 8], [10, 8], [12, 8]),
      ...struts([[4, 10], [5, 10]], [[4, 8], [5, 10]], [[5, 10], [6, 8]], [[6, 8], [7, 10]], [[7, 10], [8, 8]], [[8, 8], [9, 10]], [[9, 10], [10, 8]], [[10, 8], [11, 10]], [[11, 10], [12, 8]], [[12, 10], [11, 10]]),
      ...ice([[5, 10], [7, 10]], [[7, 10], [9, 10]], [[9, 10], [11, 10]]),
    ],
  }),
  // 12 · two carts, one close behind the other
  level({
    name: 'Two Carts',
    rock: [leftCliff(4, 8), rightCliff(14, 8)],
    anchors: [[4, 8], [14, 8], [4, 10], [14, 10]],
    startX: 2.4, flagX: 14.4, mats: ALL, carts: [{ mass: 400 }, { mass: 400, load: true }],
    budget: 2900,
    ours: [
      ...road([4, 8], [6, 8], [8, 8], [10, 8], [12, 8], [14, 8]),
      ...struts([[4, 10], [5, 10]], [[4, 8], [5, 10]], [[5, 10], [6, 8]], [[6, 8], [7, 10]], [[7, 10], [8, 8]], [[8, 8], [9, 10]], [[9, 10], [10, 8]], [[10, 8], [11, 10]], [[11, 10], [12, 8]], [[12, 8], [13, 10]], [[13, 10], [14, 8]], [[14, 10], [13, 10]]),
      ...ice([[5, 10], [7, 10]], [[7, 10], [9, 10]], [[9, 10], [11, 10]], [[11, 10], [13, 10]]),
    ],
  }),
  // 13 · a deep drop and a heavy load: hang it from the ledges, and an ice truss over the road
  level({
    name: 'Deep Drop',
    rock: [leftCliff(4, 8), rightCliff(14, 8), ledgeL(6, 2, 4), ledgeR(12, 2, 4)],
    anchors: [[4, 8], [14, 8], [6, 4], [12, 4], [5, 4], [13, 4]],
    startX: 2.4, flagX: 14.4, mats: ALL, carts: [{ mass: 650, load: true }],
    budget: 2300,
    ours: [
      ...road([4, 8], [6, 8], [8, 8], [10, 8], [12, 8], [14, 8]),
      ...ice([[4, 8], [5, 6]], [[5, 6], [6, 8]], [[6, 8], [7, 6]], [[7, 6], [8, 8]], [[8, 8], [9, 6]], [[9, 6], [10, 8]], [[10, 8], [11, 6]], [[11, 6], [12, 8]], [[12, 8], [13, 6]], [[13, 6], [14, 8]],
        [[5, 6], [7, 6]], [[7, 6], [9, 6]], [[9, 6], [11, 6]], [[11, 6], [13, 6]]),
      ...ropes([[6, 4], [5, 6]], [[6, 4], [7, 6]], [[12, 4], [11, 6]], [[12, 4], [13, 6]], [[6, 4], [9, 6]], [[12, 4], [9, 6]]),
    ],
  }),
  // 14 · two pillars, and two carts (the second loaded)
  level({
    name: 'Twin Pillars',
    rock: [leftCliff(4, 8), rightCliff(14, 8), pillar(6.5, 7.5, 10), pillar(10.5, 11.5, 10)],
    anchors: [[4, 8], [14, 8], [4, 10], [14, 10], [7, 10], [11, 10]],
    startX: 2.4, flagX: 14.4, mats: ALL, carts: [{ mass: 400 }, { mass: 650, load: true }],
    budget: 3000,
    ours: [
      ...road([4, 8], [6, 8], [8, 8], [10, 8], [12, 8], [14, 8]),
      ...struts([[4, 10], [5, 9]], [[4, 8], [5, 9]], [[5, 9], [6, 8]], [[6, 8], [7, 10]], [[7, 10], [8, 8]], [[8, 8], [9, 9]], [[9, 9], [10, 8]], [[10, 8], [11, 10]], [[11, 10], [12, 8]], [[12, 8], [13, 9]], [[13, 9], [14, 8]], [[14, 10], [13, 9]],
        [[7, 10], [9, 9]], [[9, 9], [11, 10]], [[5, 9], [7, 10]], [[11, 10], [13, 9]]),
    ],
  }),
  // 15 · the Fire King's gate: low over the lava, two loaded carts; everything you have
  level({
    name: 'The Fire King\'s Gate',
    rock: [leftCliff(4, 10), rightCliff(14, 10), ledgeL(6, 2, 5), ledgeR(12, 2, 5), pillar(8.5, 9.5, 12)],
    anchors: [[4, 10], [14, 10], [6, 5], [12, 5], [9, 12], [4, 12], [14, 12]],
    startX: 2.4, flagX: 14.4, mats: ALL, carts: [{ mass: 650, load: true }, { mass: 650, load: true }],
    budget: 2500,
    ours: [
      ...road([4, 10], [6, 10], [8, 10], [10, 10], [12, 10], [14, 10]),
      ...ice([[4, 10], [5, 8]], [[5, 8], [6, 10]], [[6, 10], [7, 8]], [[7, 8], [8, 10]], [[8, 10], [9, 8]], [[9, 8], [10, 10]], [[10, 10], [11, 8]], [[11, 8], [12, 10]], [[12, 10], [13, 8]], [[13, 8], [14, 10]],
        [[5, 8], [7, 8]], [[7, 8], [9, 8]], [[9, 8], [11, 8]], [[11, 8], [13, 8]]),
      ...ropes([[6, 5], [5, 8]], [[6, 5], [7, 8]], [[12, 5], [11, 8]], [[12, 5], [13, 8]]),
      ...struts([[9, 12], [8, 10]], [[9, 12], [10, 10]]),
    ],
  }),
];
export const FINAL_LEVEL = 15;
