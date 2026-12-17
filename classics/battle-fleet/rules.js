// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET — the rules (no DOM: the page, the engine and the tests share them).
//  Each player hides a fleet of five ships (5, 4, 3, 3 and 2 squares long, straight, across or up and
//  down, not overlapping) on their own 10 × 10 sea, then they take turns firing one shot at a square of
//  the other sea: a miss, a hit, or (when every square of a ship is hit) a sunk ship, which is shown.
//  Sink the whole fleet to win.
//
//  A game is a list of steps, like every two-player Classic:
//    { fleet, salt?, commit? }  placing a fleet: "p" + the layout (on one device), or online "c" + a
//                               fingerprint of the layout and a secret salt, so the fleet stays hidden
//                               but can't be moved later
//    { fire }                   a shot at square 0–99 of the other sea: "fb4" (column a–j, row 1–10)
//    { report }                 online only: the answer to the other side's last shot, "rM" miss, "rH"
//                               hit, "rS2b4h" sunk ship 2 (its first square and h across or v down); the
//                               answer that sinks the last ship adds "=" + the whole layout + ":" + salt,
//                               which the other device checks against the fingerprint and every answer
//  First each side places its fleet (side 0, then side 1), then they fire in turn. On one device a shot is
//  answered at once; online the shot waits for its answer, which opens the other side's next turn.
//  Squares: index row * 10 + col, row 0 at the TOP (row 10 in the names).
// ─────────────────────────────────────────────────────────────
export const N = 10, CELLS = 100, SIZES = [5, 4, 3, 3, 2];
export const SHIP_NAMES = ['flagship', 'cruiser', 'frigate', 'sub', 'patrol boat'];
/** What a side knows of the other sea: */
export const UNKNOWN = 0, MISS = 1, HIT = 2, SUNK = 3, WAIT = 4;

export const sq = (i) => 'abcdefghij'[i % N] + (N - Math.floor(i / N));
export function unsq(t) {
  const m = /^([a-j])(10|[1-9])$/.exec(t || '');
  return m ? (N - Number(m[2])) * N + (m[1].charCodeAt(0) - 97) : -1;
}
/** A ship's squares from its first square and direction, or null if it leaves the sea. */
export function shipCells(start, dir, size) {
  const r = Math.floor(start / N), c = start % N, out = [];
  for (let k = 0; k < size; k++) {
    const rr = dir === 'v' ? r + k : r, cc = dir === 'h' ? c + k : c;
    if (rr >= N || cc >= N) return null;
    out.push(rr * N + cc);
  }
  return out;
}
/** A fleet: [{ start, dir }] for the five ships in SIZES order → [{ size, cells, start, dir }] or null. */
export function makeFleet(spec) {
  if (!Array.isArray(spec) || spec.length !== SIZES.length) return null;
  const used = new Set(), out = [];
  for (let k = 0; k < SIZES.length; k++) {
    const { start, dir } = spec[k];
    if (!(start >= 0 && start < CELLS) || (dir !== 'h' && dir !== 'v')) return null;
    const cells = shipCells(start, dir, SIZES[k]);
    if (!cells || cells.some((i) => used.has(i))) return null;
    for (const i of cells) used.add(i);
    out.push({ size: SIZES[k], cells, start, dir });
  }
  return out;
}
export const layoutText = (fleet) => fleet.map((s) => sq(s.start) + s.dir).join('.');
export function parseLayout(t) {
  const parts = String(t).split('.');
  if (parts.length !== SIZES.length) return null;
  return makeFleet(parts.map((p) => ({ start: unsq(p.slice(0, -1)), dir: p.slice(-1) })));
}
/** A random fleet (rng: () => 0..1). */
export function randomFleet(rng) {
  for (;;) {
    const spec = [], used = new Set();
    let ok = true;
    for (const size of SIZES) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const dir = rng() < 0.5 ? 'h' : 'v', start = Math.floor(rng() * CELLS), cells = shipCells(start, dir, size);
        if (!cells || cells.some((i) => used.has(i))) continue;
        for (const i of cells) used.add(i);
        spec.push({ start, dir }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return makeFleet(spec);
  }
}

// ── the fingerprint: SHA-256 (a small synchronous copy, so a commit can be made and checked anywhere) ──
const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
export function sha256(text) {
  const bytes = new TextEncoder().encode(text), len = bytes.length;
  const total = Math.ceil((len + 9) / 64) * 64, m = new Uint8Array(total);
  m.set(bytes); m[len] = 0x80;
  const bits = len * 8; for (let k = 0; k < 4; k++) m[total - 1 - k] = (bits >>> (8 * k)) & 0xff;
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64), rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < total; o += 64) {
    for (let t = 0; t < 16; t++) w[t] = (m[o + 4 * t] << 24) | (m[o + 4 * t + 1] << 16) | (m[o + 4 * t + 2] << 8) | m[o + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rot(w[t - 15], 7) ^ rot(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = rot(w[t - 2], 17) ^ rot(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
  }
  return [...H].map((x) => x.toString(16).padStart(8, '0')).join('');
}
export const fingerprint = (fleet, salt) => sha256(`${layoutText(fleet)}:${salt}`).slice(0, 32);

// ── the game ──
export function start(opts = {}) {
  return {
    phase: 'setup', turn: 0, plies: 0, winner: -1, online: opts.online === true || opts.online === '1',
    fleets: [null, null], salts: [null, null], commits: [null, null], placed: [false, false],
    seen: [new Array(CELLS).fill(UNKNOWN), new Array(CELLS).fill(UNKNOWN)],   // seen[s]: what s knows of the other sea
    sunk: [[], []],          // sunk[s]: the other side's ships s has sunk: [{ id, cells }]
    shots: [0, 0], owe: null, lastShot: [-1, -1],
  };
}
export function clone(s) {
  return {
    ...s, fleets: s.fleets.slice(), salts: s.salts.slice(), commits: s.commits.slice(), placed: s.placed.slice(),
    seen: s.seen.map((x) => x.slice()), sunk: s.sunk.map((x) => x.slice()), shots: s.shots.slice(), owe: s.owe && { ...s.owe }, lastShot: s.lastShot.slice(),
  };
}
/** What a shot at `cell` of `fleet` finds, given the squares already hit (seen). */
function judge(fleet, seen, cell) {
  const k = fleet.findIndex((sh) => sh.cells.includes(cell));
  if (k < 0) return { res: 'M' };
  const sh = fleet[k];
  if (sh.cells.every((i) => i === cell || seen[i] === HIT || seen[i] === SUNK)) return { res: 'S', ship: k };
  return { res: 'H' };
}
const reportText = (fleet, j, last, salt) => (j.res !== 'S' ? `r${j.res}` : `rS${j.ship}${sq(fleet[j.ship].start)}${fleet[j.ship].dir}${last ? `=${layoutText(fleet)}:${salt}` : ''}`);

/** The steps the side to move can take (placing a fleet is made by the page or the computer, not listed). */
export function moves(s) {
  if (s.winner >= 0 || s.phase === 'setup') return [];
  if (s.owe && s.owe.side === s.turn) return s.owe.text ? [{ report: s.owe.text, auto: true }] : [];
  const out = [];
  for (let i = 0; i < CELLS; i++) if (s.seen[s.turn][i] === UNKNOWN) out.push({ fire: i });
  return out;
}
export function enc(m) {
  if (m.fleet) return m.commit ? `c${m.commit}` : `p${layoutText(m.fleet)}`;
  if (m.commit) return `c${m.commit}`;
  if (m.fire !== undefined) return `f${sq(m.fire)}`;
  if (m.report) return m.report;
  return '?';
}
/** A step from its text, checked against the position (null when it breaks the rules). `mine`: this
 *  device's own { fleet, salt } for the side to move, if it has one (online, to fill in its own commit). */
export function parse(s, t, mine = null) {
  if (s.winner >= 0 || typeof t !== 'string') return null;
  if (s.phase === 'setup') {
    if (t[0] === 'p') { const fleet = parseLayout(t.slice(1)); return fleet ? { fleet } : null; }
    if (t[0] === 'c' && /^c[0-9a-f]{32}$/.test(t)) {
      const commit = t.slice(1);
      if (mine?.fleet && fingerprint(mine.fleet, mine.salt) === commit) return { fleet: mine.fleet, salt: mine.salt, commit };
      return { commit };
    }
    return null;
  }
  if (t[0] === 'f') { const i = unsq(t.slice(1)); return moves(s).some((m) => m.fire === i) ? { fire: i } : null; }
  if (t[0] === 'r') {
    const o = s.owe;
    if (!o || o.side !== s.turn) return null;
    if (o.text) return t === o.text ? { report: t, auto: true } : null;
    return checkReport(s, t) ? { report: t } : null;
  }
  return null;
}
/** An answer from a device whose fleet this one can't see: does it fit everything known so far? */
function checkReport(s, t) {
  const shooter = 1 - s.turn, seen = s.seen[shooter], cell = s.lastShot[shooter];
  if (t === 'rM' || t === 'rH') return true;
  const m = /^rS([0-4])([a-j](?:10|[1-9]))([hv])(?:=(.+):([0-9a-z]{6,16}))?$/.exec(t);
  if (!m) return false;
  const id = Number(m[1]), cells = shipCells(unsq(m[2]), m[3], SIZES[id]);
  if (!cells || !cells.includes(cell) || s.sunk[shooter].some((x) => x.id === id)) return false;
  if (!cells.every((i) => i === cell || seen[i] === HIT)) return false;
  const last = s.sunk[shooter].length === SIZES.length - 1;
  if (last !== !!m[4]) return false;
  if (last) {
    const fleet = parseLayout(m[4]);
    if (!fleet || fingerprint(fleet, m[5]) !== s.commits[s.turn]) return false;
    // every answer must match the fleet now shown
    const after = seen.slice(); after[cell] = HIT;
    for (let i = 0; i < CELLS; i++) {
      const on = fleet.some((sh) => sh.cells.includes(i));
      if ((after[i] === MISS && on) || ((after[i] === HIT || after[i] === SUNK) && !on)) return false;
    }
    for (const x of s.sunk[shooter]) if (fleet[x.id].cells.join() !== x.cells.join()) return false;
    if (fleet[id].cells.join() !== cells.join()) return false;
  }
  return true;
}
/** Play a step. Returns { fire, res, ship, cells } for shots and answers; { placed } for a fleet. */
export function play(s, m) {
  const side = s.turn;
  if (s.winner >= 0) throw new Error('the game is over');
  if (s.phase === 'setup') {
    if (!m.fleet && !m.commit) throw new Error('place a fleet first');
    if (m.fleet && !makeFleet(m.fleet.map((x) => ({ start: x.start, dir: x.dir })))) throw new Error('a fleet that does not fit');
    s.fleets[side] = m.fleet || null; s.salts[side] = m.salt || null; s.commits[side] = m.commit || null; s.placed[side] = true;
    s.plies++; s.turn = 1 - side;
    if (s.placed[0] && s.placed[1]) s.phase = 'play';
    return { placed: side };
  }
  if (m.report) {
    const o = s.owe;
    if (!o || o.side !== side) throw new Error('nothing to answer');
    const shooter = 1 - side, cell = o.cell, seen = s.seen[shooter];
    let res = m.report[1], ship = -1, cells = null;
    if (res === 'S') {
      ship = Number(m.report[2]);
      const p = /^rS\d([a-j](?:10|[1-9]))([hv])/.exec(m.report);
      cells = shipCells(unsq(p[1]), p[2], SIZES[ship]);
      for (const i of cells) seen[i] = SUNK;
      s.sunk[shooter].push({ id: ship, cells });
      if (s.sunk[shooter].length === SIZES.length) s.winner = shooter;
    } else seen[cell] = res === 'H' ? HIT : MISS;
    s.owe = null; s.plies++;
    return { report: true, fire: cell, res, ship, cells, shooter };
  }
  if (m.fire === undefined || s.seen[side][m.fire] !== UNKNOWN || (s.owe && s.owe.side === side)) throw new Error('not a shot');
  const cell = m.fire, target = 1 - side, seen = s.seen[side];
  s.shots[side]++; s.lastShot[side] = cell; s.plies++;
  s.turn = target;
  const fleet = s.fleets[target];
  if (!s.online) {
    const j = judge(fleet, seen, cell);
    if (j.res === 'S') {
      const cells = fleet[j.ship].cells;
      for (const i of cells) seen[i] = SUNK;
      s.sunk[side].push({ id: j.ship, cells });
      if (s.sunk[side].length === SIZES.length) s.winner = side;
      return { fire: cell, res: 'S', ship: j.ship, cells, shooter: side };
    }
    seen[cell] = j.res === 'H' ? HIT : MISS;
    return { fire: cell, res: j.res, ship: -1, shooter: side };
  }
  // online: the answer comes from the device that holds the fleet
  seen[cell] = WAIT;
  let text = null;
  if (fleet) {
    const j = judge(fleet, seen, cell), last = j.res === 'S' && s.sunk[side].length === SIZES.length - 1;
    text = reportText(fleet, j, last, s.salts[target]);
  }
  s.owe = { side: target, cell, text };
  return { fire: cell, res: '?', ship: -1, shooter: side };
}
export function result(s) {
  return s.winner >= 0 ? `win${s.winner}` : null;
}
/** Squares of a side's fleet hit so far (for the page and the badges). */
export const hitsOn = (s, side) => s.seen[1 - side].filter((v) => v === HIT || v === SUNK).length;
/** What both devices of an online game share (each fleet, and the answers only its own device can
 *  work out, stay on that device): the tests compare the two screens by this. */
export const shared = (s) => ({ phase: s.phase, turn: s.turn, plies: s.plies, winner: s.winner, commits: s.commits, seen: s.seen, sunk: s.sunk, shots: s.shots, lastShot: s.lastShot, owe: s.owe && { side: s.owe.side, cell: s.owe.cell } });
