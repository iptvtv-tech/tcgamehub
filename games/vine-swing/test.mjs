// node games/vine-swing/test.mjs
// Plays the real Vine Swing headless (tools/lib/headless.mjs) and proves:
//   1 · levels can be finished after a real mistake (the benchmark's bot lets go into the river,
//       then plays on) with the game's rules holding at every step; a splash costs one life and
//       puts the gibbon back on the last vine it held
//   2 · after a start or a fall the vine holds itself, and a button still held from before counts:
//       letting it go flies (it used to need a fresh press, so the gibbon hung there for good)
//   3 · held on, every swing settles at the AMP height (a fast catch settles back down)
//   4 · without the button held a flight never catches a vine
//   5 · THE MONKEY KING (levels 5, 10, 15, 20): coconuts come after a wind-up, knock a gibbon in the
//       air (a life) but never one on a vine, and the treehouse chases him off
//   6 · the same seed builds the same canopy (Daily Challenge)
//   7 · THORNY VINES (from level 4): catching one pricks — the gibbon lets go and falls (a life in
//       the river); flying past one with the button up and pressing after it catches the next vine
//   8 · SNAPPING VINES (from level 7): one breaks SNAP_T s after it is caught and drops the gibbon;
//       a fall puts it back on the last vine that can't snap, and snapped vines grow back after a fall
//  10 · CROCODILES (from level 6): a flight low under one is a life; a gibbon on a vine is never taken
//  11 · BIRDS (from level 12): flying into one bumps the gibbon off course with no grip until the river
//  12 · SWAYING VINES (from level 14): the place to catch one moves with the level clock
//  13 · MONKEY RAIDS (the Monkey King's troop): it takes bananas it passes, and taken ones are gone; bananas
//       count on a vine as well as in the air
//  14 · WIND (from level 11): it pushes a flight sideways, and only from level 11
//  15 · THE PUMP: a kick as the gibbon swings through the bottom raises the swing (once each way, up to
//       EXTRA_MAX above AMP), a kick at the ends does nothing and breaks the streak, the extra fades when
//       you stop; in the game ↑ kicks, a finger on the PUMP button kicks but never counts as holding on,
//       and a pumped swing flings faster than the gibbon's own
//  16 · THE LOW ROAD (from level 3): low vines hang in some gaps; flying low catches one, the high line
//       flies over it to the next vine; swinging on from it to the next vine is a LOW ROAD bonus, and the
//       golden mango on its line scores triple
//   9 · the big tree: no vine's swing, however high, reaches past the treehouse deck's far end (a
//       level-1 canopy let a fast catch on the last vine swing the gibbon through it; found by the benchmark)
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { ROUTE_FROM, windows, AMP, EXTRA_MAX, PUMP_WIN, pumpKick, stepSwing, settled, RIVER, SNAP_T, THORN_FROM, SNAP_FROM, WIND_FROM, CROC_FROM, BIRD_FROM, SWAY_FROM, CROC_W, SWAY_A, swingPos, trace, outcome, predict, catchable, hazard } from './world.js';

const G = await loadGame('vine-swing');
const { release } = await import('./world.js');
const releaseOf = (g) => release(g.swing);
const B = (await import('./bench.mjs')).default;
const t = reporter('vine-swing');

// ── 1 · finishable after a real mistake ──
let runs = 0;
for (let level = 1; level <= 19; level++) {
  if (level % 5 === 0) continue;
  for (let seed = 1; seed <= 3; seed++) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `level ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `level ${level} seed ${seed}: the mistake never happened`);
  }
}

// ── 2 · a held button after a fall lets go when released ──
{
  const s = G.start({ seed: 3, level: 2 }), g = s.game;
  s.hold(['action']); s.run(1);
  s.hold([]); s.run(0.05);                              // let go on a small swing: into the river
  t.check(!!g.fly, 'letting go did not fly');
  s.hold(['action']);                                   // ...and keep holding through the fall
  s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
  t.check(s.livesLost === 1, `the fall cost ${s.livesLost} lives (wanted 1)`);
  t.check(!!g.swing && g.swing.vine === g.lastVine, 'not back on the last vine after the fall');
  s.run(0.5);
  t.check(!g.ready, 'still holding itself with the button held down');
  s.hold([]); s.run(0.05);
  t.check(!!g.fly, 'letting go of a button held through the fall did not fly');
  // and with nothing pressed the vine holds itself
  const s2 = G.start({ seed: 4, level: 1 });
  s2.run(5);
  t.check(!!s2.game.swing && !s2.game.fly, 'the gibbon let go at the start of a level before any press');
}

// ── 3 · swings settle at AMP ──
{
  const s = G.start({ seed: 9, level: 6 }), g = s.game;
  s.hold(['action']); s.run(8);
  let top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.06, `the settled swing reaches ${top.toFixed(3)} rad (AMP ${AMP})`);
  g.swing.om *= 2.2;                                    // a very fast catch
  s.run(10);
  top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.08, `after a fast catch the swing settles at ${top.toFixed(3)} rad`);
}

// ── 4 · no catch without the button ──
{
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = G.start({ seed, level: 3 }), g = s.game;
    s.hold(['action']); s.run(4);
    s.hold([]);
    s.run(4, () => { if (g.swing && g.swing.vine.i > 0) caught++; return s.state !== 'playing'; });
  }
  t.check(caught === 0, `${caught} flights caught a vine with the button up`);
}

// ── 5 · the Monkey King ──
{
  for (const level of [5, 10, 15, 20]) {
    const s = G.start({ seed: 2, level }), g = s.game;
    t.check(!s.bonus && !!g.king, `level ${level} is not the Monkey King's`);
    t.check(g.vines.every((v) => !v.snap && !v.sway), `level ${level}: a snapping or swaying vine on a boss level`);
    // every coconut comes after a wind-up, and a gibbon holding on is never knocked off
    s.hold(['action']);
    let wound = false, bad = false;
    s.run(9, () => { if (g.king.wind > 0) wound = true; if (g.king.nuts.length && !wound) bad = true; return false; });
    t.check(wound && !bad, `level ${level}: a coconut without a wind-up`);
    t.check(s.livesLost === 0 && !!g.swing, `level ${level}: a coconut knocked a gibbon off its vine`);
  }
  // a coconut hits a gibbon in the air: knocked, no grip, a life in the river
  const s = G.start({ seed: 3, level: 5 }), g = s.game;
  s.hold(['action']); s.run(0.1);
  g.swing = null; g.fly = { x: 600, y: 300, vx: 0, vy: 0, t: 0, from: null }; g.T0 = g.t;
  g.king.nuts.push({ x: 600, y: 270, vy: 300 });
  s.run(0.2, () => g.knocked);
  t.check(g.knocked, 'a falling coconut did not knock the gibbon');
  s.run(4, (sh) => sh.livesLost > 0);
  t.check(s.livesLost === 1, `the coconut cost ${s.livesLost} lives`);
  // the treehouse chases him off
  const s2 = G.start({ seed: 3, level: 5 }), g2 = s2.game;
  s2.hold([]); s2.run(0.1);
  g2.swing = null; g2.fly = { x: g2.goal.x0 + 40, y: g2.goal.y - 30, vx: 0, vy: 50, t: 0, from: null }; g2.T0 = g2.t;
  s2.run(1, (sh) => sh.cleared > 0);
  t.check(s2.cleared === 1 && g2.king.fled, 'reaching the treehouse did not chase the Monkey King off');
}

// ── 6 · seeded ──
{
  const a = G.start({ seed: 77, level: 8 }).game, b = G.start({ seed: 77, level: 8 }).game;
  t.check(JSON.stringify(a.vines) === JSON.stringify(b.vines) && JSON.stringify(a.goal) === JSON.stringify(b.goal), 'the same seed built two different canopies');
  t.check(a.vines.every((v) => v.y + v.L < RIVER), 'a vine hangs into the river');
}

// ── 7 · thorny vines ──
{
  let found = 0, pricked = 0, passed = 0;
  for (let seed = 1; seed <= 60 && found < 8; seed++) {
    for (const level of [THORN_FROM, 9, 13]) {
      const probe = G.start({ seed, level }).game;
      for (const th of probe.thorns) {
        const i = probe.vines.findIndex((v) => v.x > th.x) - 1;          // the vine before the thorn
        if (i < 0) continue;
        for (const holdThrough of [true, false]) {
          const s = G.start({ seed, level }), g = s.game, v = g.vines[i], thorn = g.thorns.find((x) => x.x === th.x);
          g.hang(v); s.hold(['action']);
          // swing until letting go now flies past the thorny vine and on to the next vine
          let r = null;
          for (let k = 0; k < 120 * 15 && !r; k++) {
            s.tick();
            if (!g.swing || g.swing.vine !== v || g.swing.om <= 0) continue;
            const tr = trace(g, releaseOf(g));
            const o = outcome(tr, i);
            const ts = tr.spans.find((x) => x.v === thorn);
            if (o.to === i + 1 && ts && ts.t1 <= o.h0 + 1e-9 && !tr.spans.some((x) => x.v.low && x.t0 <= ts.t0)) r = o;   // (a low vine first would be caught first)
          }
          if (!r) continue;
          if (holdThrough) found++;
          s.hold([]); s.tick();                                         // let go
          t.check(!!g.fly, 'letting go did not fly');
          if (holdThrough) {
            s.hold(['action']);                                         // ...and grab at once: the thorny vine is first
            s.run(4, () => g.pricks > 0 || s.livesLost > 0 || !!g.swing);
            if (g.pricks === 1) pricked++;
            else t.fail(`seed ${seed} level ${level}: holding through a thorny vine did not prick it`);
          } else {
            s.run(3, (sh) => { if (g.fly && g.fly.t >= (r.h0 + r.h1) / 2) sh.hold(['action']); return !!g.swing || sh.livesLost > 0; });
            if (g.swing && g.swing.vine.i === i + 1 && g.pricks === 0) passed++;
            else t.fail(`seed ${seed} level ${level}: pressing after the thorny vine did not catch vine ${i + 1}`);
          }
        }
        break;
      }
    }
  }
  t.check(found >= 6 && pricked === found && passed === found, `thorn cases: ${found} found, ${pricked} pricked, ${passed} passed`);
  t.check(G.start({ seed: 5, level: THORN_FROM - 1 }).game.thorns.length === 0, `thorny vines before level ${THORN_FROM}`);
}

// ── 8 · snapping vines ──
{
  let checked = 0;
  for (let seed = 1; seed <= 80 && checked < 4; seed++) {
    const s = G.start({ seed, level: 12 }), g = s.game;
    const v = g.vines.find((x) => x.snap);
    if (!v) continue;
    checked++;
    const safe = g.vines[v.i - 1];
    // catch the snapping vine by flying into it from just to its left, then just hang on
    g.lastVine = safe;
    g.swing = null; g.ready = false;
    g.fly = { x: v.x - 10, y: v.y + v.L * 0.8, vx: 200, vy: 0, t: 1, from: safe };
    s.hold(['action']);
    s.run(0.1);
    t.check(g.swing && g.swing.vine === v && Math.abs(g.snapT - SNAP_T) < 0.2, `seed ${seed}: did not catch the snapping vine`);
    s.run(SNAP_T + 0.1, () => v.broken);
    t.check(v.broken && !!g.fly, `seed ${seed}: the snapping vine did not snap after ${SNAP_T} s`);
    s.hold([]);                                                   // let it fall (a low vine below could catch it)
    s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
    t.check(s.livesLost === 1, `seed ${seed}: the fall after the snap cost ${s.livesLost} lives`);
    t.check(g.swing && g.swing.vine === safe, `seed ${seed}: after the fall the gibbon is not back on the last safe vine`);
    t.check(!v.broken, `seed ${seed}: the snapped vine did not grow back after the fall`);
  }
  t.check(checked >= 4, `only ${checked} levels with a snapping vine found`);
  t.check(G.start({ seed: 7, level: SNAP_FROM - 1 }).game.vines.every((v) => !v.snap), `snapping vines before level ${SNAP_FROM}`);
}

// ── 9 · the big tree ──
{
  for (let seed = 1; seed <= 60; seed++) for (const level of [1, 2, 3, 7, 14]) {
    const g = G.start({ seed, level }).game, last = g.vines[g.vines.length - 1];
    t.check(last.x + last.L < g.goal.x1, `seed ${seed} level ${level}: the last vine can swing into the big tree`);
  }
}

// ── 10 · crocodiles ──
{
  let found = 0;
  for (let seed = 1; seed <= 20 && found < 3; seed++) {
    const s = G.start({ seed, level: CROC_FROM + 2 }), g = s.game;
    if (!g.crocs.length) continue;
    found++;
    const c = g.crocs[0];
    s.hold([]); s.run(0.1);
    g.swing = null; g.fly = { x: c.x, y: c.reach + 30, vx: 0, vy: 40, t: 0, from: null };
    s.run(1, (sh) => sh.livesLost > 0);
    t.check(s.livesLost === 1, `seed ${seed}: flying under a crocodile cost ${s.livesLost} lives`);
    // the same flight above its reach is not taken
    const s2 = G.start({ seed, level: CROC_FROM + 2 }), g2 = s2.game;
    t.check(hazard(g2, { x: c.x, y: c.reach - 20 }) === null && hazard(g2, { x: c.x + CROC_W + 2, y: c.reach + 20 }) === null, `seed ${seed}: a crocodile reaches too far`);
    // hanging and swinging is safe: hold on for a long while
    s2.hold(['action']); s2.run(12);
    t.check(s2.livesLost === 0, `seed ${seed}: a crocodile took a gibbon on its vine`);
  }
  t.check(found >= 3, `only ${found} levels with a crocodile found`);
  t.check(G.start({ seed: 3, level: CROC_FROM - 1 }).game.crocs.length === 0, `crocodiles before level ${CROC_FROM}`);
}

// ── 11 · birds ──
{
  let found = 0;
  for (let seed = 1; seed <= 40 && found < 3; seed++) {
    const s = G.start({ seed, level: BIRD_FROM + 1 }), g = s.game;
    if (!g.birds.length) continue;
    found++;
    const b = g.birds[0];
    s.hold(['action']); s.run(0.1);
    g.swing = null; g.fly = { x: b.x - 40, y: b.y, vx: 300, vy: 0, t: 0, from: null }; g.T0 = g.t;
    s.run(0.3, () => g.knocked);
    t.check(g.knocked, `seed ${seed}: flying into a bird did not bump the gibbon`);
    s.run(4, (sh) => sh.livesLost > 0 || !!g.swing);
    t.check(s.livesLost === 1 && !(g.swing && g.swing.vine !== g.lastVine), `seed ${seed}: a bumped gibbon caught a vine (button held)`);
  }
  t.check(found >= 3, `only ${found} levels with a bird found`);
  t.check(G.start({ seed: 3, level: BIRD_FROM - 1 }).game.birds.length === 0, `birds before level ${BIRD_FROM}`);
}

// ── 12 · swaying vines ──
{
  let found = 0;
  for (let seed = 1; seed <= 20 && found < 3; seed++) {
    const g = G.start({ seed, level: SWAY_FROM + 2 }).game, v = g.vines.find((u) => u.sway);
    if (!v) continue;
    found++;
    const lv = { vines: [v], grab: 10 }, y = v.y + v.L - 4;
    let left = 0, right = 0;
    for (let T = 0; T < 6; T += 0.05) {
      const ex = SWAY_A * Math.sin(1.4 * T + v.ph) * (y - v.y) / v.L;
      if (ex < -SWAY_A * 0.6) { left++; t.check(catchable({ ...lv, T0: T }, { x: v.x + ex, y, t: 0 }) === v && catchable({ ...lv, T0: T }, { x: v.x - ex, y, t: 0 }) === null, `seed ${seed}: catching a swaying vine at T ${T.toFixed(2)}`); }
      if (ex > SWAY_A * 0.6) right++;
    }
    t.check(left > 0 && right > 0, `seed ${seed}: the vine did not sway both ways`);
  }
  t.check(found >= 3, `only ${found} levels with a swaying vine found`);
  t.check(G.start({ seed: 3, level: SWAY_FROM - 1 }).game.vines.every((v) => !v.sway), `swaying vines before level ${SWAY_FROM}`);
}

// ── 13 · monkey raids ──
{
  const s = G.start({ seed: 4, level: 5 }), g = s.game;
  t.check(!!g.raid, 'no monkey troop on level 5');
  s.hold(['action']); s.run(12);
  const stolen = g.fruit.filter((f) => f.stolen);
  t.check(stolen.length > 0 && g.raid.stolen === stolen.length, `the troop took ${stolen.length} fruit`);
  t.check(stolen.every((f) => !f.got && f.x <= g.raid.x), 'the troop took fruit it had not reached, or fruit already got');
  const f = stolen[0];
  g.swing = null; g.fly = { x: f.x, y: f.y, vx: 0, vy: 0, t: 0, from: null }; g.T0 = g.t;
  s.run(0.02);
  t.check(!f.got, 'a stolen fruit could still be picked up');
  t.check(!G.start({ seed: 4, level: 6 }).game.raid, 'a raid on an ordinary level');
  // a banana on a swing's arc is picked up from the vine
  const s3 = G.start({ seed: 5, level: 2 }), g3 = s3.game;
  s3.hold(['action']); s3.run(0.5);
  const p = swingPos(g3.swing), fr = { x: p.x, y: p.y, got: false };
  g3.fruit.push(fr);
  const before = s3.score;
  s3.run(0.05);
  t.check(fr.got && s3.score > before, 'a banana swung through on a vine was not picked up');
}

// ── 14 · wind ──
{
  for (let seed = 1; seed <= 10; seed++) {
    t.check(G.start({ seed, level: WIND_FROM - 1 }).game.wind === 0, `seed ${seed}: wind before level ${WIND_FROM}`);
    const g = G.start({ seed, level: WIND_FROM + 1 }).game;
    t.check(Math.abs(g.wind) >= 90, `seed ${seed}: no wind on level ${WIND_FROM + 1}`);
  }
  const s = G.start({ seed: 2, level: WIND_FROM + 1 }), g = s.game;
  s.hold(['action']); s.run(0.1);
  g.swing = null; g.fly = { x: 500, y: 100, vx: 0, vy: -400, t: 0, from: null }; g.T0 = g.t;
  s.run(0.5);
  t.check(Math.sign(g.fly.vx) === Math.sign(g.wind) && Math.abs(g.fly.vx) > 30, `the wind did not push the flight (vx ${g.fly.vx.toFixed(0)})`);
}

// ── 15 · the pump ──
{
  const s = G.start({ seed: 3, level: 2 }), g = s.game;
  s.hold(['action']); s.run(2.5);                       // slide down and swing up to the AMP height
  const toBottom = () => { for (let k = 0; k < 600 && !(Math.abs(g.swing.th) < 0.1 && Math.abs(g.swing.om) > 0.5); k++) s.run(1 / 120); };
  const peak = () => { let m = 0; for (let k = 0; k < 240; k++) { s.run(1 / 120); m = Math.max(m, Math.abs(g.swing.th)); } return m; };
  const base = peak();
  t.check(Math.abs(base - AMP) < 0.08, `the gibbon's own swing peaks at ${base.toFixed(2)} rad, not AMP`);
  // a kick at the end of the swing does nothing
  for (let k = 0; k < 400 && Math.abs(g.swing.th) < AMP - 0.1; k++) s.run(1 / 120);
  s.hold(['action', 'up']); s.run(1 / 120); s.hold(['action']);
  t.check(!(g.swing.extra > 0) && g.pumpStreak === 0, 'a kick at the end of the swing pumped it');
  // kicks at the bottom, once each way
  for (let n = 0; n < 8; n++) { toBottom(); s.hold(['action', 'up']); s.run(1 / 120); s.hold(['action']); s.run(1 / 120); s.hold(['action', 'up']); s.run(1 / 120); s.hold(['action']); s.run(0.15); }
  t.check(g.pumpStreak === 8, `8 kicks in time made a streak of ${g.pumpStreak} (a second kick on the same pass must not count, nor break it)`);
  t.check(g.swing.extra > 0.25 && g.swing.extra <= EXTRA_MAX + 1e-9, `the pumped swing is ${g.swing.extra.toFixed(2)} rad up`);
  const high = peak();
  t.check(high > AMP + 0.2, `a pumped swing peaks at ${high.toFixed(2)} rad, hardly above AMP`);
  // left alone the extra fades and the swing settles back
  s.run(12);
  t.check(!(g.swing.extra > 0.01) && Math.abs(peak() - AMP) < 0.08, 'the pumped swing did not settle back after the kicks stopped');
  // a pumped swing flings faster: the same vine at the bottom, with and without the extra
  const v = g.swing.vine, plain = settled(v, 0);
  const pumped = { ...settled(v, 0), extra: EXTRA_MAX };
  for (let k = 0; k < 240; k++) { stepSwing(plain); stepSwing(pumped); }
  const sp = (o) => Math.abs(o.om) * o.r;
  let mp = 0, mq = 0; for (let k = 0; k < 240; k++) { stepSwing(plain); stepSwing(pumped); mp = Math.max(mp, sp(plain)); mq = Math.max(mq, sp(pumped)); }
  t.check(mq > mp * 1.1, `a pumped swing is no faster at the bottom (${mq.toFixed(0)} vs ${mp.toFixed(0)} px/s)`);
  t.check(pumpKick({ vine: v, r: v.L - 5, th: 0, om: 3 }) === 'miss', 'a kick counted while still sliding down the vine');
  // on a phone: the PUMP button kicks, and a finger on it alone is not holding on
  const c = G.start({ seed: 3, level: 2 }), h = c.game;
  c.coarse = true;
  c.hold(['action']); c.run(2.5);
  for (let k = 0; k < 600 && !(Math.abs(h.swing.th) < 0.1 && Math.abs(h.swing.om) > 0.5); k++) c.run(1 / 120);
  const b = h.pumpBtn();
  c.pointerDown(b.x, b.y); c.run(1 / 120);
  t.check(h.pumpStreak === 1 && h.swing, 'the PUMP button did not kick (or let go of the vine)');
  c.hold([]); c.run(1 / 120);
  t.check(!h.swing && h.fly, 'a finger on the PUMP button alone kept the gibbon holding on');
  c.pointerUp(b.x, b.y);
  t.check(b.x + b.r <= 480 - 26, 'the PUMP button is closer than 26 px to the screen edge');
}

// ── 16 · the low road ──
{
  let tried = 0;
  t.check(!G.start({ seed: 1, level: ROUTE_FROM - 1 }).game.lows.length, `low vines before level ${ROUTE_FROM}`);
  for (let seed = 1; seed <= 30 && tried < 3; seed++) {
    const s = G.start({ seed, level: ROUTE_FROM + 1 }), g = s.game;
    const low = g.lows[0];
    if (!low) continue;
    const k = Math.floor(low.i), prev = g.vines[k];
    const ws = windows(g, prev);
    const wl = ws.find((w) => w.to === low.i), wh = ws.find((w) => w.to === k + 1);
    if (!wl || !wh) { t.check(false, `seed ${seed}: no low or high road from vine ${k}`); continue; }
    tried++;
    const fly = (from, th, target) => {
      s.hold(['action']); s.run(0.05);
      g.ready = false; g.best = Math.min(g.best, from.i); g.swing = settled(from, th); g.fly = null;
      s.hold([]); s.run(1 / 60); s.hold(['action']);
      s.run(2.5, () => g.swing && g.swing.vine !== from);
      return g.swing && g.swing.vine.i === target;
    };
    // the high road flies over the low vine
    t.check(fly(prev, (wh.lo + wh.hi) / 2, k + 1), `seed ${seed}: the high road did not reach vine ${k + 1}`);
    // the low road: catch the low vine, then swing on to the next for the bonus
    t.check(fly(prev, (wl.lo + wl.hi) / 2, low.i), `seed ${seed}: the low road did not catch the low vine`);
    g.best = low.i;
    const won = windows(g, low).find((w) => w.to === k + 1 || w.to === 'goal');
    const before = s.score, runs0 = g.lowRuns;
    if (won && won.to === k + 1) {
      t.check(fly(low, (won.lo + won.hi) / 2, k + 1), `seed ${seed}: no way on from the low vine`);
      t.check(g.lowRuns === runs0 + 1 && s.score > before, `seed ${seed}: the low road scored no bonus`);
    }
  }
  t.check(tried >= 3, `only ${tried} canopies with a low vine found`);
  // a golden mango scores triple
  const s = G.start({ seed: 2, level: ROUTE_FROM }), g = s.game;
  s.hold(['action']); s.run(0.3);
  const gold = { x: 0, y: 0, got: false, gold: true }, plain = { x: 0, y: 0, got: false };
  g.fruit.push(gold); const a = s.score; g.pickFruit(0, 0); const da = s.score - a;
  g.fruit.push(plain); const b = s.score; g.pickFruit(0, 0); const db = s.score - b;
  t.check(gold.got && da === 3 * db, `a golden mango scored ${da}, a banana ${db}`);
}

t.done(`${runs} levels finished after a real mistake; the held button, the swing height, catching, the Monkey King, the seed, crocodiles, birds, swaying vines, monkey raids, wind, the pump and the low road all check out`);
