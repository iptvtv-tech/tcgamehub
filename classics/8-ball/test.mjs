#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  POOL TEST — node classics/8-ball/test.mjs  (the table, 8-Ball's rules and the computer; 9-Ball's
//  rules are in classics/9-ball/test.mjs). Shared code: assets/js/pool/.
//    1 · the table: 300 random shots (and breaks) never leave a ball off the cloth or inside another,
//        never gain energy, and always come to rest
//    2 · the same shot always ends the same way (online play replays shots in the other browser), and a
//        pinned break ends exactly where it always has — change the physics and online games in progress
//        would come apart, so that has to be on purpose (update PIN)
//    3 · the rules: scratch, wrong ball first, no cushion, a pot keeps the table, the first pot after the
//        break picks the groups, the 8 early / in the wrong pocket / with a foul loses, the 8 on the break
//        comes back, ball in hand only on a free spot (behind the line after a break scratch)
//    4 · shots as text for online play: every shot reads back the same, and a long visit fits a move
//    5 · the computer: its shots are always allowed; Hard beats Easy; Easy vs Easy games still end
// ─────────────────────────────────────────────────────────────
import { Sim, ball, POOL, cloneBalls } from '../../assets/js/pool/physics.js';
import { newGame, cloneState, playShot, validShot, canPlace, encodeShot, decodeShot, targets } from '../../assets/js/pool/rules.js';
import { plan } from '../../assets/js/pool/ai.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const { R, W, H } = POOL;
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const energy = (bs) => bs.reduce((e, b) => e + (b.on ? b.vx * b.vx + b.vy * b.vy + 0.4 * (b.sx * b.sx + b.sy * b.sy + b.sz * b.sz) : 0), 0);

// ── 1 · the table ──
{
  const rnd = dice(7);
  let worst = 0;
  for (let k = 0; k < 300; k++) {
    let g = newGame(k % 3 ? '8ball' : '9ball', 100 + k, 0);
    if (k % 2) { // a game a few shots in
      for (let i = 0; i < 3 && !g.over; i++) g = playShot(g, plan(g, 'easy', rnd)).next;
      if (g.over) continue;
    }
    const shot = { dx: Math.round((rnd() * 2 - 1) * 10000), dy: Math.round((rnd() * 2 - 1) * 10000), power: 1 + Math.floor(rnd() * 100), top: Math.round(rnd() * 20 - 10), side: Math.round(rnd() * 20 - 10) };
    if (!shot.dx && !shot.dy) shot.dx = 1;
    const sim = new Sim(g.balls, shot);
    let e0 = Infinity, grew = false;
    while (!sim.done && sim.t < 60000) {
      sim.step(1);
      const e = energy(sim.balls);
      if (sim.t > 2 && e > e0 * 1.0001 + 1) grew = true;
      e0 = e;
    }
    check(sim.done, `shot ${k}: still moving after a minute`);
    worst = Math.max(worst, sim.t);
    check(!grew || sim.t < 3, `shot ${k}: the balls gained energy`);
    const on = sim.balls.filter((b) => b.on);
    for (const b of on) check(b.x >= R - 0.5 && b.x <= W - R + 0.5 && b.y >= R - 0.5 && b.y <= H - R + 0.5 || nearPocket(b), `shot ${k}: ball ${b.n} off the cloth at ${b.x.toFixed(1)},${b.y.toFixed(1)}`);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const d = Math.sqrt((on[i].x - on[j].x) ** 2 + (on[i].y - on[j].y) ** 2);
      check(d > 2 * R - 0.6, `shot ${k}: balls ${on[i].n} and ${on[j].n} rest inside each other (${d.toFixed(2)} mm apart)`);
    }
  }
  console.log(`  1 · 300 shots: on the cloth, apart, no energy gained, longest ${(worst / 1000).toFixed(1)} s of table time`);
}
function nearPocket(b) { return POOL.POCKETS.some((q) => (b.x - q.x) ** 2 + (b.y - q.y) ** 2 < (q.r + 3 * R) ** 2); }

// ── 2 · the same every time ──
const PIN = 'd015202e';   // the pinned break's resting place
{
  const g = newGame('8ball', 12345, 0);
  const shot = { dx: 10000, dy: 23, power: 100, top: 0, side: 0, place: { x: 440, y: 560 } };
  const a = playShot(g, shot), b = playShot(g, shot);
  const sig = (r) => r.sim.balls.map((x) => `${x.n}:${x.on ? `${x.x.toFixed(6)},${x.y.toFixed(6)}` : 'in'}`).join(' ');
  check(sig(a) === sig(b) && a.sim.t === b.sim.t, 'the same break ended two different ways');
  // the pin: a short hash of where every ball came to rest
  let h = 2166136261; for (const ch of sig(a)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const pin = h.toString(16);
  check(!PIN || pin === PIN, `the pinned break has moved (was ${PIN}, now ${pin}): the physics changed — update PIN on purpose`);
  console.log(`  2 · the same shot, the same result (pinned break ${pin}, ${a.sim.t} ms, potted ${a.report.potted.join(',') || 'none'})`);
}

// ── 3 · the rules ──
const table = (balls, extra = {}) => ({ ...newGame('8ball', 1, 0), balls: balls.map(([n, x, y]) => ball(n, x, y)), isBreak: false, inHand: null, ...extra });
const straight = (g, n, p = 40, more = {}) => { const c = g.balls.find((b) => b.n === 0), t = g.balls.find((b) => b.n === n); const dx = t.x - c.x, dy = t.y - c.y, d = Math.sqrt(dx * dx + dy * dy); return { dx: Math.round(dx / d * 10000), dy: Math.round(dy / d * 10000), power: p, top: 0, side: 0, ...more }; };
{
  // a solid straight into the bottom-right corner pocket: kept table, groups picked
  let g = table([[0, 1500, 600], [1, 1900, 860], [9, 600, 300], [8, 900, 900]]);
  // aim 1 at the corner (W, H): cue behind it on the same line
  const aimAt = (g0, n, pocket) => { const t = g0.balls.find((b) => b.n === n), q = POOL.POCKET_AIM[pocket]; let ex = q.x - t.x, ey = q.y - t.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const c = g0.balls.find((b) => b.n === 0); c.x = t.x - ex * 400; c.y = t.y - ey * 400; return { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: 45, top: 0, side: 0 }; };
  let s = aimAt(g, 1, 5); let r = playShot(g, s);
  check(r.report.potted.includes(1) && !r.report.foul, 'a straight pot did not drop');
  check(r.next.groups[0] === 'solids' && r.next.groups[1] === 'stripes' && r.next.turn === 0, 'the first pot did not give the solids and keep the table');
  // scratch: cue ball straight into a pocket
  g = table([[0, 300, 300], [1, 1500, 600], [9, 1600, 300], [8, 900, 900]]);
  r = playShot(g, { dx: -7071, dy: -7071, power: 40 });
  check(r.report.foul === 'scratch' && r.next.turn === 1 && r.next.inHand === 'anywhere', 'a scratch was not a foul with ball in hand');
  // wrong ball first (stripes player hits a solid)
  g = table([[0, 1000, 560], [1, 1400, 560], [9, 600, 300], [8, 900, 900]], { groups: ['stripes', 'solids'] });
  r = playShot(g, straight(g, 1));
  check(r.report.foul === 'wrong' && r.next.turn === 1 && r.next.inHand, 'hitting the other group first was not a foul');
  // no cushion after contact (a dead-soft touch)
  g = table([[0, 1000, 560], [1, 1060, 560], [9, 600, 300], [8, 900, 900]], { groups: ['solids', 'stripes'] });
  r = playShot(g, straight(g, 1, 2));
  check(r.report.foul === 'rail', `a touch that reached no cushion was not a foul (${r.report.foul})`);
  // the 8 too soon loses
  g = table([[0, 1500, 600], [8, 1900, 860], [1, 600, 300], [9, 900, 900]], { groups: ['solids', 'stripes'] });
  s = aimAt(g, 8, 5); r = playShot(g, { ...s, call: 5 });
  check(r.next.over?.winner === 1 && /eight-(early|foul)/.test(r.next.over.why), 'the 8 potted before the group was cleared did not lose');
  // …and potted off one of your own balls first (a legal hit) too
  g = table([[0, 1100, 600], [1, 1500, 730], [8, 1900, 860], [2, 600, 300], [9, 900, 900]], { groups: ['solids', 'stripes'] });
  { const c = g.balls[0], o = g.balls[1], e = g.balls[2]; let ex = e.x - o.x, ey = e.y - o.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const gx = o.x - ex * 2 * R, gy = o.y - ey * 2 * R; let ux = gx - c.x, uy = gy - c.y; const l = Math.sqrt(ux * ux + uy * uy); r = playShot(g, { dx: Math.round(ux / l * 10000), dy: Math.round(uy / l * 10000), power: 70 }); }
  if (r.report.potted.includes(8)) check(r.next.over?.winner === 1 && r.next.over.why === 'eight-early', `the 8 potted early off a solid did not lose (${r.next.over?.why})`);
  // the 8 in its called pocket wins; in another pocket loses
  g = table([[0, 1500, 600], [8, 1900, 860], [9, 900, 900]], { groups: ['solids', 'stripes'] });
  s = aimAt(g, 8, 5);
  check(onEight(g) && !validShot(g, { ...s, call: null }), 'a shot on the 8 without a call was allowed');
  r = playShot(g, { ...s, call: 5 });
  check(r.next.over?.winner === 0 && r.next.over.why === 'eight', 'the 8 in the called pocket did not win');
  r = playShot(g, { ...s, call: 0 });
  check(r.next.over?.winner === 1 && r.next.over.why === 'eight-pocket', 'the 8 in another pocket did not lose');
  // the 8 and the cue ball both down: loses
  g = table([[0, 1500, 600], [8, 1700, 730], [9, 900, 900]], { groups: ['solids', 'stripes'] });
  { const c = g.balls[0], e = g.balls[1]; let ex = W - e.x, ey = H - e.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; c.x = e.x - ex * 300; c.y = e.y - ey * 300;
    r = playShot(g, { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: 70, top: 10, call: 5 }); }
  if (r.report.scratch && r.report.potted.includes(8)) check(r.next.over?.winner === 1 && r.next.over.why === 'eight-foul', 'the 8 down with a scratch did not lose');
  // the 8 on the break comes back to the foot spot
  let found = 0;
  for (let seed = 1; seed < 400 && found < 2; seed++) {
    const b0 = newGame('8ball', seed, 0);
    const br = playShot(b0, { dx: 10000, dy: (seed * 37) % 400 - 200, power: 100, place: { x: 440, y: 560 } });
    if (br.report.potted.includes(8)) { found++; check(br.next.balls.find((b) => b.n === 8).on && !br.next.over, `seed ${seed}: the 8 on the break did not come back`); }
  }
  // ball in hand: free spots only, and behind the line after a break scratch
  g = newGame('8ball', 3, 0);
  check(canPlace(g, 300, 560) && !canPlace(g, 1400, 560), 'ball in hand for the break was not kept behind the line');
  check(!validShot(g, { dx: 10000, dy: 0, power: 50 }), 'a break without placing the cue ball was allowed');
  const gAny = { ...table([[0, 1000, 560], [1, 1400, 560], [9, 600, 300], [8, 900, 900]]), inHand: 'anywhere' };
  check(canPlace(gAny, 1800, 200) && !canPlace(gAny, 1405, 565) && !canPlace(gAny, 10, 10), 'ball in hand anywhere allowed a ball on another or in a pocket');
  console.log('  3 · fouls, groups, the 8 (early, wrong pocket, with a scratch, on the break) and ball in hand');
}
function onEight(g) { return targets(g)[0] === 8; }

// ── 4 · shots as text ──
{
  const rnd = dice(9);
  for (let k = 0; k < 2000; k++) {
    const s = { dx: Math.round(rnd() * 20000 - 10000) || 1, dy: Math.round(rnd() * 20000 - 10000), power: 1 + Math.floor(rnd() * 100), top: Math.round(rnd() * 20 - 10), side: Math.round(rnd() * 20 - 10), place: rnd() < 0.3 ? { x: Math.round(rnd() * W * 10) / 10, y: Math.round(rnd() * H * 10) / 10 } : null, call: rnd() < 0.2 ? Math.floor(rnd() * 6) : null };
    const t = encodeShot(s), back = decodeShot(t);
    if (!check(back && JSON.stringify(back) === JSON.stringify(s), `shot ${JSON.stringify(s)} read back as ${JSON.stringify(back)} (${t})`)) break;
  }
  // the longest visit there can be: ball in hand, then all 15 balls potted one a shot, the 8 called
  const longest = Array.from({ length: 16 }, (_, i) => encodeShot({ dx: -9999, dy: 9999, power: 100, top: -10, side: 10, place: i ? null : { x: 2211.4, y: 1091.4 }, call: i === 15 ? 5 : null })).join(' ');
  check(/^[A-Za-z0-9=.:,+ -]{1,255}$/.test(longest), `a visit of 16 shots doesn't fit one online move (${longest.length} characters)`);
  check(decodeShot('zzz') === null && decodeShot('') === null, 'nonsense read as a shot');
  console.log(`  4 · 2000 shots read back as sent; 16 shots with ball in hand fit a move (${longest.length} characters)`);
}

// ── 5 · the computer ──
{
  const match = (l0, l1, n, variant = '8ball') => {
    const wins = [0, 0]; let shots = 0, bad = 0;
    for (let k = 0; k < n; k++) {
      let g = newGame(variant, 500 + k, k % 2), i = 0;
      const rnd = dice(900 + k);
      while (!g.over && i < 400) {
        const s = plan(g, g.turn === 0 ? l0 : l1, rnd);
        if (!validShot(g, s)) { bad++; break; }
        g = playShot(g, s).next; i++;
      }
      shots += i;
      if (g.over) wins[g.over.winner]++;
      else check(false, `${variant} ${l0} v ${l1}, game ${k}: no end after ${i} shots`);
    }
    check(!bad, `the computer played ${bad} shot(s) the rules don't allow`);
    return { wins, shots: shots / n };
  };
  const hv = match('hard', 'easy', 6);
  check(hv.wins[0] >= 5, `Hard won only ${hv.wins[0]} of 6 against Easy`);
  const ee = match('easy', 'easy', 4);
  console.log(`  5 · Hard v Easy ${hv.wins[0]}–${hv.wins[1]} (${hv.shots.toFixed(0)} shots a game); Easy v Easy ends (${ee.shots.toFixed(0)} shots a game)`);
}

void cloneState; void cloneBalls;
console.log(fails.length ? `\n✗ ${fails.length} problem(s):\n  ${fails.slice(0, 20).join('\n  ')}` : `\n✓ pool: all good (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails.length ? 1 : 0);
