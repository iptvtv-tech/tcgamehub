// node games/avalanche-run/test.mjs
// Plays the real Avalanche Run (side-on) headless (tools/lib/headless.mjs) and proves:
//   1 · every run can be finished after a real mistake: the benchmark's rider rides into a rock or
//       lands a jump on its head (a tumble), carries on and reaches the hut, with the rules checked
//       after every step
//   2 · a tumble costs ground, never a life: straight after one the sled is slow, and nothing else
//       can knock it down until 1.5 s after it is up again; knocked down in the air, it tumbles all
//       the way down and comes down slow (bug, 5 Dec 2026: a knock early in a long flight cost nothing)
//   3 · the avalanche costs exactly one life, and puts you back on plain snow ahead of it: at the
//       start line, or at the flag once you have passed it
//   4 · THE AVALANCHE IS ALWAYS THERE (owner, 21 Nov 2026: "the avalanche doesn't come near the
//       player after 11 levels"): on every run, however well the rider does, it is never more than
//       22 m behind and its front is inside the picture at every step
//   5 · CAUGHT = THE WHOLE PICTURE (owner, 21 Nov 2026: "when the avalanche catches the player it
//       swallows up the entire screen"): being caught starts the swallow, the picture is fully
//       white before you are put back, and it clears once you are
//   6 · the crystal rushes (runs 5 and 10) cannot be lost and end on their timer
//   7 · tricks: a kicker throws the sled; with the buttons let go it lands clean; one backflip or
//       front flip, let go, lands clean with a burst of speed; held upside down it is a tumble (no
//       life lost); a grab counts as a trick
//   8 · crevasses and cracks: a wide crevasse is carried by its kicker; ridden at a crawl it costs
//       exactly one life; a crack costs one life without a jump and none with one
//   9 · rocks: riding into one is a tumble; a jump clears it; a rock you crashed into does not
//       knock you down a second time
//  12 · yetis (from run 4) and the sword: riding into a yeti is a tumble, never a life, and it does
//       not knock you down twice; a swing in reach cuts it down, a swing from far away does not;
//       landing on its head flattens it; a snowball left alone is a tumble, one met with the sword is not
//  13 · a double flip's boost is bigger and longer than a single's; a swing of the sword in the air
//       is a sword spin; TUCK and JUMP held in the air and let go is a superman, held all the way
//       down is a tumble; tricks off three kickers in a row are a rush (top speed, the avalanche
//       thrown back); a rocket gives top speed; every run has a golden crystal; a rider who just
//       rides the kickers picks up all four letters
//  10 · mercy: every life lost on a run gives 4 m more room ahead of the avalanche at the restart
//       (from run 3 the avalanche starts and keeps pace 8–9 m behind: difficulty standard, 5 Dec 2026)
//  14 · ice wolves (from run 8): one joins with a howl, crouches and lunges; left alone the bite
//       bleeds speed — never a tumble, never a life — and no second bite comes within 2.5 s; the
//       sword cuts a crouching or lunging wolf down; a jump at the lunge lets it sail under; at
//       top speed the wolf is outrun; a pack already met does not come back after a lost life
//  11 · phone buttons (bug, 20 Nov 2026: on an iPhone ◀ ▶ "glitch and get stuck"): each finger
//       presses the button nearest to it; a finger that slides from ◀ to ▶ changes over at once;
//       two thumbs work together; and no button sits in the strips at the screen's side edges
//       where iPhones start their own swipes. (A finger whose lift was never reported is let go
//       by the engine for every game: tools/check-touch.mjs.)
//  16 · ice (from run 6; owner, 29 Nov 2026): on a patch the sled runs faster than on the snow, TUCK
//       does nothing, and a landing tilted more than ICE_LAND is a tumble that the snow would forgive
//  17 · ruined walls to grind (from run 3): JUMP by one pops the sled up onto its top; it grinds along
//       at the speed it came, picking up the crystals there; off the end it flies on, and a grind of
//       GRIND_MIN m or more scores with a boost; JUMP pops it off early; a crooked landing on the top
//       is a tumble down to the snow; knocked down there, it drops to the snow; ridden past it is
//       never in the way
//  18 · rolling boulders (runs 7–14): at its mark one breaks loose ahead; riding into it is a tumble,
//       never a life; the sword smashes it; a jump clears it; coming down on it shatters it with a
//       bounce; one met does not come back after a lost life; one held back past its mark by a
//       snowball stays put; one that meets a crevasse falls in; and no snowball, lunge or giant
//       comes while one is rolling
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { snowAt, MAX_GAP, MERCY_GAP, SAFE_T, TUMBLE_T, TUMBLE_V, SPIN, TAU, BONUS_LEVELS, FINAL_LEVEL, RAIL_H, GRIND_MIN, ICE_LAND, LAND_OK, STOMP_UP, BOULDER_R, BOULDER_AHEAD, pitchAt, lieAt, gradeAt } from './world.js';

const G = await loadGame('avalanche-run');
const B = (await import('./bench.mjs')).default;
const t = reporter('avalanche-run');
const expert = (level) => ({ skill: 1, rand: () => 0.5, t: 0, level, mem: {} });
/** A test about a rock, a yeti or a knock, not about the avalanche: from run 3 it keeps pace only
 *  8–9 m behind, so one tumble would let it catch the sled. Put it as far back as it ever goes, and slow. */
const roomy = (sim) => { sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.8 }; sim.az = sim.p.x - MAX_GAP; sim.gap = MAX_GAP; };
/** Start a run and keep a list of everything the rules report. */
const begin = (level, seed = 3) => {
  const s = G.start({ seed, level }), g = s.game, events = [], step = g.sim.step.bind(g.sim);
  g.sim.step = (inp, dt) => { const ev = step(inp, dt); events.push(...ev); return ev; };
  return { s, g, sim: g.sim, p: g.sim.p, sl: g.slope, events, saw: (type) => events.filter((e) => e.type === type) };
};

// ── 1 · every run, after a real mistake ──
let runs = 0, tumbles = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  if (BONUS_LEVELS.includes(level)) continue;
  for (const seed of [1, 2]) {
    const r = botPlay(G, B, { level, seed });
    runs++; tumbles += r.shell.game.sim.tumbles;
    t.check(r.cleared, `run ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `run ${level} seed ${seed}: the rider never managed to tumble (no mistake was made)`);
  }
}

// ── 2 · a tumble costs ground, not a life ──
for (const level of [2, 9, 15]) {
  const { s, sim, p, sl, saw } = begin(level), rock = sl.rocks[0];
  sim.place(rock.x - 12); s.hold([]);
  s.run(3, () => p.tumble > 0);
  if (!t.check(p.tumble > 0 && saw('tumble').length === 1, `run ${level}: riding into a rock was not a tumble`)) continue;
  t.check(s.livesLost === 0, `run ${level}: a tumble cost a life`);
  t.check(p.v <= sim.R.cruise * TUMBLE_V + 1e-6, `run ${level}: just after a tumble the sled still rides at ${p.v.toFixed(1)} m/s`);
  const gap0 = sim.gap;
  s.run(TUMBLE_T + 0.05);
  t.check(sim.gap < gap0 - 2, `run ${level}: a tumble cost no ground (the avalanche was ${gap0.toFixed(1)} m behind, then ${sim.gap.toFixed(1)})`);
  // put a fresh rock right in front of the sled: within the safe time it cannot knock him down again
  sl.rocks.push({ x: p.x + 4, v: 0 }); sl.rocks.sort((a, b) => a.x - b.x);
  s.run(SAFE_T * 0.5);
  t.check(saw('tumble').length === 1, `run ${level}: a second rock knocked the sled down ${(TUMBLE_T + SAFE_T * 0.5).toFixed(1)} s after the first`);
}

// knocked down in the air (bug, found 5 Dec 2026 while retuning: a snowball that hit the sled early in a
// long flight cost nothing, because the tumble ran out before the sled came down and it landed clean at
// full speed): the sled tumbles all the way down, comes down slow, and is safe for SAFE_T once it is up
for (const level of [4, 12]) {
  const { s, sim, p, sl, saw } = begin(level, 4), k = sl.kickers.find((q) => !q.big && q.size === 'big');
  sim.place(k.x - k.L - 8); roomy(sim); s.hold([]);
  s.run(4, () => p.air && p.airT > 0.15);
  if (!t.check(p.air, `run ${level}: the big kicker did not throw the sled`)) continue;
  sim.balls.push({ x: p.x + 0.3, y: p.y + 0.9, vx: p.vx, vy: p.vy });     // a snowball meets the sled in the air
  s.run(0.1);
  if (!t.check(saw('tumble').length === 1 && p.tumble > 0, `run ${level}: a snowball in the air did not knock the sled down`)) continue;
  s.run(6, () => !p.air);
  t.check(!p.air && p.tumble > 0, `run ${level}: knocked down early in a long flight, the sled came down already up again (tumble ${p.tumble.toFixed(2)} s left)`);
  s.run(3, () => p.tumble <= 0);
  t.check(p.v <= sim.R.cruise * TUMBLE_V + 0.5, `run ${level}: knocked down in the air, the sled was back up riding at ${p.v.toFixed(1)} m/s (a tumble leaves it at ${(sim.R.cruise * TUMBLE_V).toFixed(1)})`);
  t.check(p.safe >= SAFE_T - 0.05, `run ${level}: up again after a knock in the air, the sled is safe for only ${p.safe.toFixed(2)} s more (${SAFE_T})`);
  t.check(s.livesLost === 0 && saw('tumble').length === 1, `run ${level}: a knock in the air: ${saw('tumble').length} tumbles, ${s.livesLost} lives lost`);
}

// ── 3 · the avalanche costs one life and restarts you ahead of it ──
for (const level of [1, 8, 15]) {
  for (const past of [false, true]) {
    const { s, g, sim, p, sl } = begin(level);
    if (past) { sim.place(sl.flagX + 30); s.run(0.2); }
    const tag = `run ${level}${past ? ' (past the flag)' : ''}`;
    if (past) t.check(sim.flagged, `${tag}: riding past the flag did not count`);
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 3 };            // let it catch him
    s.hold([]); s.run(6, () => s.livesLost > 0);
    t.check(s.livesLost === 1, `${tag}: caught by the avalanche cost ${s.livesLost} lives`);
    sim.R = sl.R;
    s.run(4, () => s.state === 'playing');
    t.check(s.state === 'playing' && Math.abs(g.sim.p.x - (past ? sl.flagX : 0)) < 1, `${tag}: after the avalanche the sled restarts at x=${p.x.toFixed(0)} (${past ? 'the flag is at ' + sl.flagX : 'the start line is at 0'})`);
    t.check(Math.abs(sim.gap - (sl.R.start + MERCY_GAP)) < 0.5, `${tag}: at the restart the avalanche is ${sim.gap.toFixed(1)} m behind (${sl.R.start + MERCY_GAP} with one life lost)`);
    s.run(1.5);
    t.check(s.livesLost === 1 && sim.tumbles === 0, `${tag}: the restart began with ${sim.tumbles} tumbles, ${s.livesLost} lives lost`);
  }
}

// ── 4 · the avalanche is always there ──
{
  let far = 0, out = 0, steps = 0;
  for (let level = 1; level <= FINAL_LEVEL; level++) {
    if (BONUS_LEVELS.includes(level)) continue;
    const { s, g, sim } = begin(level, 5), b = expert(level);
    for (let i = 0; i < 200 / STEP && !s.cleared; i++) {
      if (s.state === 'playing') B.bot(g, s, b);
      s.tick();
      if (s.state !== 'playing' || sim.done) continue;
      steps++; far = Math.max(far, sim.gap);
      const fx = g.frontX();
      if (!(fx >= -30 && fx < 480 * 0.34)) out++;
    }
    t.check(s.cleared === 1, `run ${level}: the expert rider did not reach the hut`);
  }
  t.check(far <= MAX_GAP + 1e-6, `the avalanche fell ${far.toFixed(1)} m behind an expert rider (it should never be more than ${MAX_GAP})`);
  t.check(out === 0, `the avalanche's front was outside the picture, or ahead of the sled, on ${out} of ${steps} steps`);
}

// ── 5 · caught: it swallows the whole picture ──
for (const level of [1, 12]) {
  const { s, g, sim, sl } = begin(level);
  t.check(g.swallow < 0, `run ${level}: the swallow is running before anything happened`);
  sim.R = { ...sim.R, avalanche: sim.R.cruise * 3 };
  s.hold([]); s.run(6, () => s.livesLost > 0);
  t.check(g.swallow >= 0, `run ${level}: caught by the avalanche, but it does not roll over the picture`);
  let full = 0;                                           // how long the picture is fully white before the restart
  s.run(4, () => { if (g.swallow >= g.swallowT) full += STEP; return g.swallow < 0; });
  t.check(full > 0.05, `run ${level}: the sled was put back before the avalanche had covered the picture`);
  sim.R = sl.R;
  t.check(g.swallow < 0 && g.clearing > 0, `run ${level}: after the restart the white does not clear off the picture`);
  s.run(3, () => s.state === 'playing'); s.run(1);
  t.check(g.clearing <= 0, `run ${level}: a second after play began again the picture is still white`);
}

// ── 6 · the crystal rushes ──
for (const level of BONUS_LEVELS) {
  const { s, g } = begin(level, 1), b = expert(level);
  let bad = null;
  for (let i = 0; i < 40 / STEP && !s.cleared && !bad; i++) { if (s.state === 'playing') B.bot(g, s, b); s.tick(); if (s.state === 'playing') bad = B.invariants(g, s); }
  t.check(!bad, `run ${level} (crystal rush): rule broken — ${bad}`);
  t.check(s.cleared === 1 && s.livesLost === 0, `run ${level} (crystal rush): ${s.cleared ? '' : 'did not end on its timer; '}${s.livesLost} lives lost`);
  const got = g.slope.crystals.filter((c) => c.got).length;
  t.check(got >= 40, `run ${level} (crystal rush): the rider collected only ${got} crystals in 20 s`);
}

// ── 7 · tricks ──
for (const level of [1, 8, 14]) {
  /** Ride the first plain kicker; in the air, keys(p, airT) says what to hold. */
  const jump = (keys, size = 'mid') => {
    const r = begin(level, 4), { s, sim, p, sl } = r, k = sl.kickers.find((q) => !q.big && q.size === size);
    sim.place(k.x - k.L - 8); let flew = false, top = 0, airT = 0;
    for (let i = 0; i < 6 / STEP; i++) {
      s.hold(p.air ? keys(p, airT) : []);
      s.tick();
      if (p.air) { flew = true; airT += STEP; top = Math.max(top, p.y - snowAt(sl, p.x)); } else if (flew) break;
    }
    s.hold([]);
    return { ...r, flew, top, airT, trick: r.saw('trick')[0], boost: p.boost };
  };
  const plain = jump(() => []);
  if (!t.check(plain.flew && plain.top > 1.5, `run ${level}: a kicker threw the sled only ${plain.top.toFixed(1)} m high`)) continue;
  t.check(plain.airT > 0.7, `run ${level}: a cruising sled was in the air for only ${plain.airT.toFixed(2)} s (a flip takes ${(TAU / SPIN).toFixed(2)})`);
  t.check(plain.sim.tumbles === 0 && !plain.trick && plain.boost <= 0 && plain.s.livesLost === 0, `run ${level}: a plain flight ended with ${plain.sim.tumbles} tumbles, boost ${plain.boost.toFixed(1)}`);
  for (const [key, back] of [['left', true], ['right', false]]) {
    const flip = jump((p, a) => (a < TAU / SPIN - 0.03 ? [key] : []));
    t.check(flip.sim.tumbles === 0 && flip.trick && flip.trick.flips === 1 && flip.trick.back === back, `run ${level}: one ${back ? 'backflip' : 'front flip'}, let go, did not land as one clean ${back ? 'backflip' : 'front flip'} (${flip.sim.tumbles} tumbles, ${JSON.stringify(flip.trick || null)})`);
    t.check(flip.boost > 0, `run ${level}: a landed flip gave no burst of speed`);
  }
  const head = jump((p) => [p.turned < Math.PI ? 'left' : p.turned > Math.PI + 0.2 ? 'right' : 'left']);   // held upside down
  t.check(head.sim.tumbles === 1 && head.saw('tumble')[0]?.bad && head.s.livesLost === 0 && !head.trick, `run ${level}: landing upside down: ${head.sim.tumbles} tumbles, ${head.s.livesLost} lives lost`);
  const grab = jump((p, a) => (a < 0.5 ? ['down'] : []));
  // kickers come in sizes: a big one throws the sled for longer than a small one, long enough for two flips
  const small = jump(() => [], 'small'), bigK = jump(() => [], 'big');
  t.check(bigK.airT > small.airT * 1.5, `run ${level}: a big kicker throws the sled for ${bigK.airT.toFixed(2)} s and a small one for ${small.airT.toFixed(2)} s`);
  const two = jump((p, a) => (a < 2 * TAU / SPIN - 0.03 ? ['left'] : []), 'big');
  t.check(two.sim.tumbles === 0 && two.trick?.flips === 2, `run ${level}: two backflips off a big kicker did not land as a double (${two.sim.tumbles} tumbles, ${JSON.stringify(two.trick || null)})`);
  t.check(grab.sim.tumbles === 0 && grab.trick?.grab && grab.trick.flips === 0 && grab.boost > 0, `run ${level}: a grab did not count as a trick (${JSON.stringify(grab.trick || null)})`);
}

// ── 8 · crevasses and cracks ──
for (const level of [3, 9, 15]) {
  const big = (crawl) => {
    const r = begin(level), { s, sim, p, sl } = r, c = sl.gaps.find((q) => !q.crack);
    sim.place(c.x - 20);
    if (crawl) sim.R = { ...sim.R, cruise: sim.R.cruise * 0.15, avalanche: 0 };
    p.v = sim.R.cruise; s.hold([]);
    s.run(25, () => s.livesLost > 0 || (p.x > c.x + c.w + 1 && !p.air));
    return { ...r, c };
  };
  const over = big(false);
  t.check(over.s.livesLost === 0 && over.p.x > over.c.x + over.c.w, `run ${level}: the kicker did not carry a cruising sled over the crevasse at ${over.c.x} (${over.c.w} m)`);
  const fall = big(true);
  t.check(fall.s.livesLost === 1 && fall.saw('fell').length === 1, `run ${level}: a sled at a crawl at the crevasse: ${fall.s.livesLost} lives lost`);
}
for (const level of [6, 12, 15]) {
  const crack = (jumps) => {
    const r = begin(level), { s, sim, p, sl } = r, c = sl.gaps.find((q) => q.crack);
    sim.place(c.x - 15); let pressed = false;
    for (let i = 0; i < 4 / STEP && s.livesLost === 0 && !(p.x > c.x + c.w + 1 && !p.air); i++) {
      const now = jumps && !pressed && c.x - p.x < 1.2; if (now) pressed = true;
      s.hold(now ? ['up'] : []); s.tick();
    }
    return { ...r, c };
  };
  const no = crack(false), yes = crack(true);
  t.check(no.s.livesLost === 1 && no.saw('fell').length === 1, `run ${level}: riding into the crack at ${no.c.x} without a jump cost ${no.s.livesLost} lives`);
  t.check(yes.s.livesLost === 0 && yes.sim.tumbles === 0 && yes.p.x > yes.c.x + yes.c.w, `run ${level}: a jump at the edge did not clear the crack at ${yes.c.x} (${yes.c.w} m)`);
}

// ── 9 · rocks ──
for (const level of [2, 10 + 1, 15]) {
  const rock = (jumps) => {
    const r = begin(level), { s, sim, p, sl } = r, k = sl.rocks[0];
    sim.place(k.x - 15); roomy(sim); let pressed = false;
    for (let i = 0; i < 3 / STEP && !(p.x > k.x + 6 && !p.air); i++) {
      const now = jumps && !pressed && k.x - p.x < p.v * 0.3; if (now) pressed = true;
      s.hold(now ? ['up'] : []); s.tick();
    }
    return { ...r, k };
  };
  const hit = rock(false), hop = rock(true);
  t.check(hit.sim.tumbles === 1 && hit.s.livesLost === 0 && hit.k.hit, `run ${level}: riding into a rock: ${hit.sim.tumbles} tumbles, ${hit.s.livesLost} lives lost`);
  t.check(hop.sim.tumbles === 0 && hop.saw('cleared').length === 1, `run ${level}: a jump did not clear the rock at ${hop.k.x} (${hop.sim.tumbles} tumbles)`);
  // the rock he crashed into stays down: ride at it again
  hit.sim.place(hit.k.x - 15); hit.s.hold([]); hit.s.run(1.5);
  t.check(hit.sim.tumbles === 1, `run ${level}: a rock already crashed into knocked the sled down again`);
}

// ── 12 · yetis and the sword ──
for (const level of [4, 9, 15]) {
  /** Ride at the first yeti; act(p, d, sim) returns the keys to hold and may swing the sword. */
  const meet = (act, quietBalls = true) => {
    const r = begin(level), { s, g, sim, p, sl } = r, y = sl.yetis[0];
    sim.place(y.x - 30); roomy(sim); if (quietBalls) sim.quiet = 99;   // (no snowballs, unless the test is about them)
    for (let i = 0; i < 4 / STEP && !(p.x > y.x + 8 && !p.air); i++) {
      const out = act(p, y.x - p.x, sim) || {};
      if (out.swing) g.swing = true;
      s.hold(out.keys || []); s.tick();
    }
    return { ...r, y };
  };
  const hit = meet(() => ({}));
  t.check(hit.sim.tumbles === 1 && hit.saw('tumble')[0]?.by === 'yeti' && hit.s.livesLost === 0, `run ${level}: riding into a yeti: ${hit.sim.tumbles} tumbles, ${hit.s.livesLost} lives lost`);
  hit.sim.place(hit.y.x - 20); hit.sim.quiet = 99; hit.s.hold([]); hit.s.run(2);
  t.check(hit.sim.tumbles === 1, `run ${level}: a yeti already ridden into knocked the sled down again`);
  const cut = meet((p, d) => ({ swing: d < 6 && d > 0 }));
  t.check(cut.sim.tumbles === 0 && cut.saw('slain').length === 1 && cut.y.down, `run ${level}: a swing of the sword at a yeti in reach did not cut it down (${cut.sim.tumbles} tumbles)`);
  const early = meet((p, d) => ({ swing: d < 26 && d > 24 }));
  t.check(early.saw('slain').length === 0 && early.sim.tumbles === 1, `run ${level}: a swing from 25 m away cut the yeti down`);
  let pressed = false;
  const stomp = meet((p, d) => { const now = !pressed && d < p.v * 0.42; if (now) pressed = true; return { keys: now ? ['up'] : [] }; });
  t.check(stomp.saw('stomp').length === 1 && stomp.sim.tumbles === 0 && stomp.y.flat, `run ${level}: a jump onto a yeti's head did not flatten it (${stomp.sim.tumbles} tumbles, ${stomp.saw('stomp').length} stomps)`);
  // snowballs: one that is left alone knocks the sled down; one cut out of the air does not
  const ball = (parry) => {
    // (a yeti with plain snow before it, so the sled is on the snow when it throws)
    let r, y;
    for (let seed = 1; seed < 300 && !y; seed++) { r = begin(level, seed); const free = (q, list) => !list.some((k) => k.x > q.x - 76 && k.x < q.x); y = r.sl.yetis.find((q) => free(q, r.sl.kickers) && free(q, r.sl.rocks) && free(q, r.sl.gaps) && free(q, r.sl.yetis) && free(q, r.sl.items)); }
    const { s, g, sim, p } = r;
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.8 };
    sim.place(y.x - 74); sim.quiet = 0;
    for (let i = 0; i < 3 / STEP && !r.saw('tumble').length && !r.saw('parry').length && p.x < y.x - 8; i++) {
      const b = sim.balls[0];
      if (parry && b && b.x - p.x < 5 && p.cool <= 0) g.swing = true;
      s.hold([]); s.tick();
    }
    return r;
  };
  const left = ball(false), cutIt = ball(true);
  t.check(left.saw('throw').length >= 1, `run ${level}: the yeti never threw a snowball at a sled riding at it`);
  t.check(left.saw('tumble')[0]?.by === 'ball' && left.s.livesLost === 0, `run ${level}: a snowball left alone did not knock the sled down (${left.sim.tumbles} tumbles)`);
  t.check(cutIt.saw('parry').length === 1 && cutIt.sim.tumbles === 0, `run ${level}: a snowball met with the sword still knocked the sled down (${cutIt.sim.tumbles} tumbles, ${cutIt.saw('parry').length} cut)`);
}

// ── 13 · boosts, the rush, more tricks, things to collect ──
for (const level of [3, 8, 14]) {
  /** Ride a kicker of a size from 8 m before its run-up; in the air, act(p, airT) gives the keys, and may swing. */
  const jump = (size, act, setup) => {
    const r = begin(level, 4), { s, g, sim, p, sl } = r, k = sl.kickers.find((q) => !q.big && q.size === size);
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.8 };
    sim.place(k.x - k.L - 8); sim.quiet = 99; setup?.(r, k);
    let flew = false, airT = 0;
    for (let i = 0; i < 8 / STEP; i++) {
      const out = p.air ? act(p, airT) || {} : {};
      if (out.swing) g.swing = true;
      s.hold(out.keys || []); s.tick();
      if (p.air) { flew = true; airT += STEP; } else if (flew) break;
    }
    s.hold([]);
    return { ...r, k, trick: r.saw('trick')[0], boost: p.boost, boostK: p.boostK };
  };
  const flipFor = (n) => (p, a) => ({ keys: a < n * TAU / SPIN - 0.03 ? ['left'] : [] });
  const one = jump('big', flipFor(1)), two = jump('big', flipFor(2));
  t.check(one.trick?.tier === 1 && two.trick?.tier === 2 && two.boost > one.boost + 0.5 && two.boostK > one.boostK, `run ${level}: a double flip's boost (${two.boostK} for ${two.boost.toFixed(1)} s) is no bigger than a single's (${one.boostK} for ${one.boost.toFixed(1)} s)`);
  const spin = jump('mid', (p, a) => ({ swing: a > 0.2 && a < 0.25 }));
  t.check(spin.trick?.spin && spin.trick.flips === 0 && spin.sim.tumbles === 0 && spin.boost > 0, `run ${level}: a swing of the sword in the air did not land as a sword spin (${JSON.stringify(spin.trick || null)})`);
  const sup = jump('mid', (p, a) => ({ keys: a < 0.5 ? ['down', 'up'] : [] }));
  t.check(sup.trick?.superman && !sup.trick.grab && sup.sim.tumbles === 0, `run ${level}: TUCK and JUMP held in the air, then let go, did not land as a superman (${JSON.stringify(sup.trick || null)})`);
  const held = jump('mid', () => ({ keys: ['down', 'up'] }));
  t.check(held.sim.tumbles === 1 && held.saw('tumble')[0]?.sup && held.s.livesLost === 0, `run ${level}: a superman held all the way down: ${held.sim.tumbles} tumbles, ${held.s.livesLost} lives lost`);
  const both = jump('big', (p, a) => ({ keys: a < TAU / SPIN - 0.03 ? ['left'] : [], swing: a > 0.2 && a < 0.25 }));
  t.check(both.trick?.tier === 2 && both.trick.flips === 1 && both.trick.spin, `run ${level}: a flip with a sword spin is not a two-trick landing (${JSON.stringify(both.trick || null)})`);
  // a rush: tricks off three kickers in a row
  {
    const r = begin(level, 6), { s, sim, p, sl, saw } = r, fast = sim.R.cruise * 0.8;
    sim.R = { ...sim.R, avalanche: fast }; sl.rocks.length = 0; sl.yetis.length = 0; sl.gaps.length = 0;      // (only the kickers matter here)
    const run = (keysInAir) => { for (let i = 0; i < 60 / STEP && saw('trick').length + saw('land').length < 3 && !sim.done; i++) { s.hold(p.air && p.from === 'kicker' && p.airT < 0.45 ? keysInAir : []); s.tick(); } };
    run(['down']);
    t.check(saw('trick').length === 3 && saw('rush').length === 1, `run ${level}: grabs landed off three kickers in a row gave ${saw('rush').length} rushes (${saw('trick').length} tricks, ${sim.tumbles} tumbles)`);
    t.check(p.rush > 0 && Math.abs(sim.gap - (MAX_GAP + sim.room)) < 0.5, `run ${level}: in a rush the avalanche is ${sim.gap.toFixed(1)} m behind (thrown back to ${MAX_GAP + sim.room})`);
    s.hold([]); s.run(0.6, () => p.air);
    if (!p.air) t.check(p.v > sim.R.cruise * 1.3, `run ${level}: 0.6 s into a rush the sled rides at ${p.v.toFixed(1)} m/s (cruising is ${sim.R.cruise.toFixed(1)})`);
  }
  // a rocket, a golden crystal and the four letters
  {
    const r = begin(level, 6), { s, sim, p, sl, saw } = r, rocket = sl.items.find((q) => q.kind === 'rocket');
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.8 };
    sim.place(rocket.x - 6); sim.quiet = 99; s.hold([]); s.run(0.8, () => p.air);
    t.check(rocket.got && saw('rocket').length === 1 && p.rocket > 0, `run ${level}: riding over a rocket did not pick it up`);
    if (!p.air) t.check(p.v > sim.R.cruise * 1.25, `run ${level}: with a rocket the sled rides at ${p.v.toFixed(1)} m/s (cruising is ${sim.R.cruise.toFixed(1)})`);
    t.check(sl.crystals.some((c) => c.gold), `run ${level}: there is no golden crystal on the run`);
  }
  {
    // (the whole run, by the expert rider, who does no tricks: every letter is on a plain flight's way)
    const { s, g, sl, saw } = begin(level, 6), b = expert(level);
    for (let i = 0; i < 200 / STEP && !s.cleared; i++) { if (s.state === 'playing') B.bot(g, s, b); s.tick(); }
    const got = sl.items.filter((q) => q.kind === 'letter' && q.got).length;
    t.check(got === 4 && saw('letter').filter((e) => e.all).length === 1, `run ${level}: a rider who just rides the kickers picked up ${got} of the 4 letters`);
  }
}

// ── 10 · mercy ──
{
  const { s, sim, sl } = begin(12), room = [];
  for (let n = 1; n <= 4; n++) {
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 3 };
    s.hold([]); s.run(6, () => s.livesLost >= n);
    sim.R = sl.R; s.lives = 3;
    s.run(4, () => s.state === 'playing');
    room.push(Math.round(sim.gap));
  }
  const want = [1, 2, 3, 3].map((n) => Math.round(sl.R.start + n * MERCY_GAP));
  t.check(room.join() === want.join(), `after 1, 2, 3 and 4 lives lost on a run the avalanche restarts ${room.join(', ')} m behind (${want.join(', ')})`);
}

// ── 11 · phone buttons ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game, fingers = s.input.pointers;
  g.touchSeen = true; g.layout();
  const C = g.ctl, at = (k) => ({ x: C[k].x, y: C[k].y, t: 0, touch: true });
  const put = (...list) => { fingers.clear(); list.forEach((q, i) => fingers.set(i + 1, q)); return g.readInput(); };
  t.check(put().dir === 0 && !put().jump && !put().tuck, 'with no finger on the screen a button reads as held');
  t.check(put(at('left')).dir === -1, 'a finger on ◀ does not read as ◀');
  t.check(put({ ...at('right'), x: C.right.x - 4, y: C.right.y + 6 }).dir === 1, 'a finger that slid from ◀ onto ▶ does not read as ▶');
  const sw = put(at('sword'));
  t.check(sw.slash && !sw.jump && !sw.tuck && sw.dir === 0, `a finger on SWORD reads as ${JSON.stringify(sw)}`);
  const two = put(at('left'), at('jump'));
  t.check(two.dir === -1 && two.jump && !two.tuck, `two thumbs on ◀ and JUMP read as ${JSON.stringify(two)}`);
  const tk = put(at('right'), at('tuck'));
  t.check(tk.dir === 1 && tk.tuck && !tk.jump, `two thumbs on ▶ and TUCK read as ${JSON.stringify(tk)}`);
  t.check(put({ ...at('left'), x: (C.left.x + C.right.x) / 2 - 1 }).dir === -1, 'a thumb between ◀ and ▶, nearer ◀, does not read as ◀');
  const none = put();                                   // the engine has let a lost finger go
  t.check(none.dir === 0 && !none.jump && !none.tuck && !none.slash, `once the engine lets a finger go the buttons read ${JSON.stringify(none)}`);
  for (const k of ['left', 'right', 'tuck', 'jump', 'sword']) t.check(C[k].x - C[k].r >= 26 && C[k].x + C[k].r <= 480 - 26, `the ${k} button reaches to ${Math.round(Math.min(C[k].x - C[k].r, 480 - C[k].x - C[k].r))} px from the screen's side edge (iPhones start their own swipes inside 26 px)`);
  t.check(C.right.x - C.right.r - (C.left.x + C.left.r) >= 8 && C.jump.x - C.jump.r - (C.tuck.x + C.tuck.r) >= 8 && ['tuck', 'jump'].every((k) => Math.hypot(C.sword.x - C[k].x, C.sword.y - C[k].y) - C.sword.r - C[k].r >= 8), 'two buttons touch or overlap');
}

// ── 14 · ice wolves (from run 8) ──
for (const level of [8, 14]) {
  /** Ride with a wolf on the chase; act(p, w, sim) may hold keys or swing. A slope and a spot
   *  where the wolf's whole hunt plays out over plain snow (no kickers, rocks, cracks or yetis). */
  const chase = (act, secs = 14) => {
    let r, w;
    for (let seed = 1; seed < 300 && !w; seed++) {
      r = begin(level, seed);
      // (clear of anything that tumbles or kills — and of kicker lips in the attack window,
      //  so the hunt is not interrupted by a flight mid-lunge)
      const clear = (a, b) => ![...r.sl.rocks, ...r.sl.yetis].some((q) => q.x > a - 14 && q.x < b) && !r.sl.gaps.some((c) => c.x + c.w > a - 6 && c.x < b);
      w = r.sl.wolves.find((q) => clear(q.at - 25, q.at + 130) && !r.sl.kickers.some((k) => k.x > q.at + 5 && k.x < q.at + 95));
    }
    const { s, g, sim, p } = r;
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.75 };           // (this is about the wolf, not the avalanche)
    sim.place(w.at - 20);                                           // (quiet stays at its natural 1.5 s: wolves honour it too)
    for (const q of r.sl.wolves) if (q !== w) q.gone = true;        // (one wolf at a time: this is its test)
    for (let i = 0; i < secs / STEP && !sim.done; i++) {
      if (r.saw('bite').length + r.saw('wolfSlain').length >= 1) break;                 // (at once: the bite's cost is read right here)
      if (r.saw('wolfUnder').length >= 1 && !p.air) break;
      const out = act(p, w, sim) || {};
      if (out.swing) g.swing = true;
      s.hold(out.keys || []); s.tick();
    }
    return { ...r, w };
  };
  // left alone it joins, growls and bites: speed bleeds, never a tumble, never a life
  const bit = chase(() => ({ keys: ['down'] }));
  t.check(bit.saw('howl').length === 1 && bit.saw('growl').length >= 1, `run ${level}: the wolf never joined or never growled`);
  t.check(bit.saw('bite').length === 1, `run ${level}: the wolf never bit a sled that did nothing`);
  t.check(bit.sim.tumbles === 0 && bit.s.livesLost === 0, `run ${level}: a bite cost a tumble or a life`);
  t.check(bit.p.v <= bit.sim.R.cruise * 0.8, `run ${level}: just after a bite the sled still rides at ${bit.p.v.toFixed(1)} m/s`);
  // … and no second bite comes within 2.5 s
  let again = 0;
  for (let i = 0; i < 2.2 / STEP; i++) { bit.s.hold(['down']); bit.s.tick(); again = bit.saw('bite').length; }
  t.check(again === 1, `run ${level}: ${again} bites within 2.2 s of the first`);
  // the sword, swung as it comes, cuts it down
  const cut = chase((p, w) => ({ swing: (w.state === 'crouch' || w.state === 'lunge') && Math.abs(w.wx - p.x) < 5 }));
  t.check(cut.saw('wolfSlain').length === 1 && cut.w.gone && cut.saw('bite').length === 0, `run ${level}: a swing of the sword did not cut the lunging wolf down`);
  // a jump, taken as it springs, lets the lunge sail under
  const hop = chase((p, w) => ({ keys: w.state === 'lunge' ? ['up'] : [] }));
  t.check(hop.saw('wolfUnder').some((e) => e.dodged) && hop.saw('bite').length === 0, `run ${level}: a jump did not dodge the lunge (${hop.saw('bite').length} bites)`);
  // at top speed (a rocket) the wolf cannot keep up and is outrun (its lunge held off: this is a footrace)
  if (level === 8) {                                   // (the footrace needs open road: one level proves the cap rule, which is the same on all)
    const run = chase((p, w, sim) => { sim.p.rocket = 6; w.rest = 99; return { keys: ['down'] }; }, 26);
    t.check(run.saw('wolfLost').length === 1 && run.saw('bite').length === 0, `run ${level}: a sled at top speed did not shake the wolf off (it falls behind — and the avalanche is there)`);
  }
  // a pack already met does not come back after a lost life
  const back = chase(() => ({ keys: ['down'] }));
  back.sim.flagged = true; back.sim.place(back.sl.flagX);
  t.check(back.sl.wolves.filter((q) => q.at < back.sl.flagX).every((q) => q.gone), `run ${level}: a wolf already met came back after a lost life`);
}
{
  const { runFor } = await import('./world.js');
  t.check(runFor(7).wolves === 0 && runFor(8).wolves === 1 && runFor(11).wolves === 2 && runFor(14).wolves === 3, 'the runs do not call for wolves as 0 to run 7, 1 from run 8, 2 from 11, 3 from 14');
}

// ── 15 · the giant yeti (run 15) ──
{
  const { GIANT_H } = await import('./world.js');
  /** The careful rider: tucks, jumps rocks and cracks, answers creatures with the sword —
   *  with `tuckOff(sim)` able to stand the sled up at the wrong moment. */
  const rideOn = (r, secs, until, tuckOff = () => false) => {
    const { s, g, sim, p, sl } = r;
    let pressed = false;
    for (let i = 0; i < secs / STEP && !sim.done; i++) {
      const rock = sl.rocks.find((q) => q.x > p.x), crack = sl.gaps.find((c) => c.crack && c.x > p.x);
      const want = !p.air && ((rock && rock.x - p.x < Math.max(2.4, p.v * 0.3)) || (crack && crack.x - p.x < Math.max(1.2, p.v * 0.1)));
      const jump = want && !pressed; pressed = !!want;
      const yeti = sl.yetis.find((y) => !y.down && y.x > p.x - 1), ball = sim.balls.find((b) => b.x - p.x < 6 && b.x > p.x - 1);
      const wolf = sl.wolves.find((w) => w.joined && !w.gone && (w.state === 'crouch' || w.state === 'lunge') && w.wx - p.x < 6 && w.wx > p.x - 1);
      if ((yeti && yeti.x - p.x < 5) || ball || wolf) g.swing = true;
      const keys = tuckOff(sim) ? [] : ['down'];
      if (jump) keys.push('up');
      s.hold(keys); s.tick();
      if (until(r)) return true;
    }
    return false;
  };
  // it leaps with its warning and lands; a tucked sled shoots the gap under it — no tumble, no life
  const a = begin(15);
  a.sim.R = { ...a.sim.R, avalanche: a.sim.R.cruise * 0.75 };
  const under = rideOn(a, 60, (r) => r.saw('giantUnder').length >= 1);
  t.check(a.saw('giantLeap').length >= 1 && a.saw('giantLand').length >= 1, 'run 15: the giant never leapt and landed');
  t.check(under, 'run 15: a tucked sled never passed under the giant');
  t.check(!a.saw('tumble').some((e) => e.by === 'giant'), 'run 15: the giant tumbled a tucked sled');
  // standing up into it is a tumble — never a life
  const b = begin(15);
  b.sim.R = { ...b.sim.R, avalanche: b.sim.R.cruise * 0.75 };
  const lives0 = b.s.livesLost;
  const hitIt = rideOn(b, 60, (r) => r.saw('tumble').some((e) => e.by === 'giant'),
    (sim) => sim.giant.state === 'standing' && Math.abs(sim.giant.x - sim.p.x) < 30);
  t.check(hitIt, 'run 15: an upright sled rode through the giant untouched');
  t.check(b.s.livesLost === lives0, 'run 15: the giant cost a life (it must only ever tumble)');
  // coming down on its head off a flight dazes it for good: no more leaps
  const c = begin(15);
  c.sim.R = { ...c.sim.R, avalanche: c.sim.R.cruise * 0.75 };
  rideOn(c, 40, (r) => r.sim.giant.state === 'standing');
  if (c.sim.giant.state === 'standing') {
    const gx = c.sim.giant.x, snow = snowAt(c.sl, gx);
    Object.assign(c.p, { air: true, x: gx - 0.3, y: snow + GIANT_H * 0.8, vx: 4, vy: -2, airT: 0.4, from: 'kicker' });
    c.s.hold([]); c.s.run(0.2);
    t.check(c.saw('giantDazed').length === 1 && c.sim.giant.state === 'dazed', `run 15: coming down on the giant's head did not daze it (${c.sim.giant.state})`);
    const leaps = c.saw('giantLeap').length;
    c.s.hold(['down']); c.s.run(8);
    t.check(c.saw('giantLeap').length === leaps, 'run 15: a dazed giant leapt again');
  } else t.check(false, 'run 15: the giant never stood for the head-landing test');
}

// ── 16 · ice (from run 6) ──
for (const level of [6, 13]) {
  const r0 = begin(level), ice = r0.sl.ice[0];
  /** Ride over the patch from its start, tucked or not, with or without the ice: the speed at its end. */
  const over = (tuck, noIce = false) => {
    const r = begin(level), { s, sim, p } = r;
    if (noIce) sim.sl.ice = [];
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.5 };
    sim.place(ice.x + 0.5); sim.quiet = 9; p.v = sim.R.cruise;
    s.hold(tuck ? ['down'] : []);
    for (let i = 0; i < 3 / STEP && p.x < ice.x + ice.w - 1; i++) s.tick();
    return { v: p.v, r };
  };
  const tucked = over(true), upright = over(false), snow = over(false, true);
  t.check(tucked.r.saw('ice').length === 1, `run ${level}: riding onto the ice at ${ice.x} did not say so`);
  t.check(Math.abs(tucked.v - upright.v) < 1e-6, `run ${level}: on ice TUCK changed the speed (${tucked.v.toFixed(2)} tucked, ${upright.v.toFixed(2)} upright)`);
  t.check(upright.v > snow.v + 0.5, `run ${level}: the ice is not faster than the snow (${upright.v.toFixed(2)} on ice, ${snow.v.toFixed(2)} on the snow there)`);
  // a landing tilted 0.65 rad (between ICE_LAND and LAND_OK): a tumble on the ice, forgiven on the snow
  const landing = (noIce) => {
    const r = begin(level), { s, sim, p, sl } = r;
    if (noIce) sim.sl.ice = [];
    sim.place(ice.x + ice.w / 2); sim.quiet = 9;
    const x = ice.x + ice.w / 2, ang = Math.atan(pitchAt(sl, x));
    const vx = sim.R.cruise * 0.9;      // (coming down onto the snow: faster than it falls away)
    Object.assign(p, { air: true, y: snowAt(sl, x) + 0.01, vx, vy: vx * gradeAt(sl, x) - 3, airT: 0.5, from: 'hop', rot: ang - 0.69, turned: 0 });      // (it rights itself a little before it lands)
    s.hold([]); s.run(0.3);
    return r;
  };
  const onIce = landing(false), onSnow = landing(true);
  t.check(ICE_LAND < 0.65 && LAND_OK > 0.65, `ice wants a landing within ${ICE_LAND} rad and the snow within ${LAND_OK}: a 0.65 rad landing should split them`);
  t.check(onIce.saw('tumble').some((e) => e.bad), `run ${level}: a landing tilted 0.65 rad on ice did not tumble`);
  t.check(!onSnow.saw('tumble').length, `run ${level}: the same landing on the snow tumbled`);
  t.check(onIce.s.livesLost === 0, `run ${level}: a tumble on ice cost a life`);
}

// ── 17 · ruined walls to grind (from run 3) ──
for (const level of [3, 9, 14]) {
  /** Ride at the first wall, pressing JUMP when the sled reaches x = jumpAt (and again at popAt). */
  const atWall = (jumpAt, popAt = null, secs = 4) => {
    const r = begin(level), { s, sim, p, sl } = r, w = sl.ruins[0];
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.5 };
    sim.place(w.x - 8); sim.quiet = 9;
    for (const q of sl.yetis) q.down = true;
    let held = 0, sawTop = true, v0 = null, vMin = 1e9, vMax = 0;
    for (let i = 0; i < secs / STEP; i++) {
      const press = (jumpAt != null && held === 0 && !p.air && p.x >= jumpAt) || (popAt != null && held === 1 && p.grind && p.x >= popAt);
      if (press) held++;
      s.hold(press ? ['up'] : []); s.tick();
      if (p.grind) { if (Math.abs(p.y - snowAt(sl, p.x) - RAIL_H) > 1e-6) sawTop = false; v0 ??= p.v; vMin = Math.min(vMin, p.v); vMax = Math.max(vMax, p.v); }
      if (p.x > w.x + w.w + 40) break;
    }
    return { ...r, w, sawTop, v0, vMin, vMax };
  };
  const g1 = atWall(begin(level).sl.ruins[0].x - 1);
  const on = g1.saw('grindOn'), done = g1.saw('grind');
  t.check(on.length === 1 && on[0].r === g1.w, `run ${level}: JUMP by the wall at ${g1.w.x} did not pop the sled onto it`);
  t.check(g1.sawTop, `run ${level}: grinding, the sled left the top of the wall`);
  t.check(g1.v0 != null && g1.vMax - g1.vMin < 1e-6, `run ${level}: grinding changed the sled's speed`);
  t.check(done.length === 1 && done[0].len >= GRIND_MIN, `run ${level}: grinding the wall to its end did not count (${done.map((e) => e.len.toFixed(1)).join(', ')})`);
  t.check(g1.sim.grinds === 1 && g1.sim.tumbles === 0 && g1.s.livesLost === 0, `run ${level}: a grind ended with ${g1.sim.tumbles} tumbles, ${g1.s.livesLost} lives lost`);
  t.check(g1.sl.crystals.filter((c) => c.x > g1.w.x && c.x < g1.w.x + g1.w.w && c.y - snowAt(g1.sl, c.x) > RAIL_H).every((c) => c.got), `run ${level}: grinding the wall missed crystals along its top`);
  // a grind gives a boost (seen straight after the end)
  { const r = begin(level), { s, sim, p, sl } = r, w = sl.ruins[0]; sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.5 }; sim.place(w.x - 8); sim.quiet = 9; for (const q of sl.yetis) q.down = true;
    let pressed = false, boosted = false;
    for (let i = 0; i < 4 / STEP && !boosted; i++) { const press = !pressed && p.x >= w.x - 1; if (press) pressed = true; s.hold(press ? ['up'] : []); s.tick(); if (r.saw('grind').length) boosted = p.boost > 0; }
    t.check(boosted, `run ${level}: a grind gave no boost`); }
  // JUMP pops off early: the grind counts for what was ground
  const g2 = atWall(begin(level).sl.ruins[0].x - 1, begin(level).sl.ruins[0].x + 8);
  t.check(g2.saw('grindOn').length === 1 && g2.saw('grind').length === 1 && g2.saw('grind')[0].len < g2.w.w - 2, `run ${level}: JUMP did not pop the sled off the wall early`);
  t.check(g2.sim.tumbles === 0, `run ${level}: popping off the wall was a tumble`);
  // ridden past on the snow, it is never in the way
  const g3 = atWall(null);
  t.check(!g3.saw('grindOn').length && g3.sim.tumbles === 0, `run ${level}: riding past the wall without a jump: ${g3.sim.tumbles} tumbles`);
  // a crooked landing on its top: a tumble, down to the snow, no life lost
  { const r = begin(level), { s, sim, p, sl } = r, w = sl.ruins[0], x = w.x + 3;
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.5 }; sim.place(x); sim.quiet = 9;
    const vx = sim.R.cruise * 0.9;
    Object.assign(p, { air: true, y: snowAt(sl, x) + RAIL_H + 0.02, vx, vy: vx * gradeAt(sl, x) - 3, airT: 0.5, from: 'hop', rot: Math.atan(gradeAt(sl, x)) - 1.2, turned: 0 });
    s.hold([]); s.run(1.2);
    t.check(r.saw('tumble').some((e) => e.bad) && !r.saw('grindOn').length, `run ${level}: a crooked landing on the wall did not tumble`);
    t.check(!p.grind && !p.air && Math.abs(p.y - snowAt(sl, p.x)) < 1e-6 && s.livesLost === 0, `run ${level}: after a crooked landing on the wall the sled is not back on the snow`); }
  // knocked down while grinding: it drops to the snow
  { const r = atWall(begin(level).sl.ruins[0].x - 1, null, 0.9), { s, sim, p, sl } = r;
    if (p.grind) { sim.tumbleNow([], { by: 'test' }); s.hold([]); s.run(1); t.check(!p.grind && !p.air && Math.abs(p.y - snowAt(sl, p.x)) < 1e-6 && s.livesLost === 0, `run ${level}: knocked down on the wall, the sled did not drop to the snow`); }
    else t.check(false, `run ${level}: the sled was not grinding for the knock-down test`); }
}

// ── 18 · rolling boulders (runs 7–14) ──
for (const level of [7, 12]) {
  /** The run, made plain snow at its own pitch with one boulder (its mark at 200 m) and nothing
   *  else on it, so the meeting is only about the boulder. */
  const plainRun = (seed = 3) => {
    const r = begin(level, seed), R = r.sl.R;
    const sl = { ...r.sl, H: r.sl.H.map((_, i) => -R.grade * i), P: r.sl.P.map(() => -R.grade), kickers: [], gaps: [], rocks: [], yetis: [], wolves: [], items: [], crystals: [], ice: [], ruins: [], boulders: [{ at: 200 }], flagX: 1e9 };
    r.sim.sl = sl; r.g.slope = sl; r.sl = sl;
    return r;
  };
  /** Ride at the boulder's mark; act(p, b, sim) returns keys and may swing. */
  const meet = (act = () => ({}), secs = 6, setup = () => {}) => {
    const r = plainRun(), { s, g, sim, p, sl } = r, b = sl.boulders[0];
    sim.R = { ...sim.R, avalanche: sim.R.cruise * 0.5 };
    sim.place(b.at - 3); sim.quiet = 0;
    setup(r, b);
    for (let i = 0; i < secs / STEP && !sim.done; i++) {
      const out = act(p, b, sim) || {};
      if (out.swing) g.swing = true;
      s.hold(out.keys || []); s.tick();
      if (b.gone) { s.hold([]); s.run(0.3); break; }
    }
    return { ...r, b };
  };
  const into = meet();
  t.check(into.saw('boulder').length === 1, `run ${level}: no boulder broke loose at the mark ${into.b.at}`);
  t.check(into.saw('tumble').some((e) => e.by === 'boulder') && into.s.livesLost === 0, `run ${level}: riding into a boulder: ${into.sim.tumbles} tumbles, ${into.s.livesLost} lives lost`);
  const cut = meet((p, b) => ({ swing: b.joined && !b.gone && b.bx - p.x < 4.5 }));
  t.check(cut.saw('smash').length === 1 && !cut.saw('smash')[0].stomp && cut.sim.tumbles === 0, `run ${level}: the sword did not smash the boulder (${cut.sim.tumbles} tumbles)`);
  let pressed = false;
  const hop = meet((p, b, sim) => { const want = !p.air && b.joined && !b.gone && (b.bx - p.x - BOULDER_R) / (p.v - sim.R.cruise * 0.3) < 0.4, jump = want && !pressed; pressed = want; return { keys: jump ? ['up'] : [] }; });
  t.check((hop.saw('boulderOver').length === 1 || hop.saw('smash').some((e) => e.stomp)) && hop.sim.tumbles === 0, `run ${level}: a jump did not clear the boulder (${hop.sim.tumbles} tumbles)`);
  // coming down on top of it shatters it, with a bounce
  { const r = plainRun(), { s, sim, p, sl } = r, b = sl.boulders[0];
    sim.place(b.at - 3); sim.quiet = 0;
    s.hold([]); for (let i = 0; i < 1 / STEP && !b.joined; i++) s.tick();
    const top = b.by + 2 * BOULDER_R;
    Object.assign(p, { air: true, x: b.bx - 0.2, y: top - 0.6, vx: 1, vy: -1, airT: 0.6, from: 'kicker', rot: Math.atan(pitchAt(sl, b.bx)) });
    s.run(0.05);
    const st = r.saw('smash').find((e) => e.stomp);
    t.check(!!st && sim.tumbles === 0, `run ${level}: coming down on a boulder did not shatter it`);
    t.check(!st || p.vy > STOMP_UP - 2, `run ${level}: coming down on a boulder did not bounce the sled`); }
  // met once (crashed into), it does not come back after a lost life
  { into.sim.place(into.b.at - 30); into.sim.quiet = 0; const n = into.saw('boulder').length; into.s.hold(['down']); into.s.run(4);
    t.check(into.saw('boulder').length === n, `run ${level}: a boulder already met broke loose again`); }
  // held back past its mark by a snowball in the air: it stays put
  const held = meet(() => ({}), 2, (r) => { r.sim.balls.push({ x: 1e9, y: 1e9, vx: 0, vy: 0 }); });
  t.check(!held.saw('boulder').length && held.b.gone, `run ${level}: a boulder held back past its mark still broke loose`);
  // one that meets a crevasse falls in
  const drop = meet((p, b, sim) => { if (b.joined && !b.fake) { b.fake = true; sim.sl.gaps = [...sim.sl.gaps, { x: b.bx + 3, w: 8, crack: false }]; } return { keys: ['down'] }; }, 2);
  t.check(drop.saw('boulderGone').length === 1, `run ${level}: a boulder rolled across a crevasse`);
}
// one thing at a time: no snowball thrown, no wolf crouching or lunging, while a boulder rolls
{
  let busy = 0, clash = 0;
  for (let level = 7; level <= 14; level++) {
    if (BONUS_LEVELS.includes(level)) continue;
    for (const seed of [1, 2, 3]) {
      const { s, g, sim, events } = begin(level, seed), b = expert(level);
      for (let i = 0; i < 200 / STEP && !s.cleared; i++) {
        if (s.state === 'playing') B.bot(g, s, b);
        const n = events.length; s.tick();
        if (sim.boulderBusy) { busy++; if (events.slice(n).some((e) => e.type === 'throw' || e.type === 'growl')) clash++; }
      }
    }
  }
  t.check(busy > 0, 'no boulder ever rolled in the bot runs (runs 7–14)');
  t.check(clash === 0, `a snowball or a wolf came while a boulder was rolling (${clash} times)`);
}

t.done(`${runs} runs finished after a real tumble (${tumbles} tumbles in all); a tumble costs ground, not a life; the avalanche costs one life and restarts you on plain snow ahead of it; it is never more than ${MAX_GAP} m behind and always in the picture, on every run; caught, it covers the whole picture before you are put back; crystal rushes cannot be lost; flips and grabs land clean with a burst of speed, upside down is a tumble; kickers come in sizes and a big one has room for a double; crevasses, cracks and rocks do what the rules say; a yeti is a tumble to ride into, is cut down by the sword in reach or flattened from above, and its snowballs can be cut out of the air; an ice wolf's bite bleeds speed but never costs a tumble or a life, the sword cuts it down, a jump dodges its lunge, top speed shakes it off, and a pack met once stays away; the giant yeti leaps where the ring warns, tumbles an upright sled but never costs a life, lets a tucked sled shoot the gap under its stamp, and is dazed for good by a landing on its head; phone buttons read each finger; bigger tricks give bigger boosts, three kickers of tricks running is a rush, sword spins and supermen count, rockets and letters can be picked up; ice is faster, ignores TUCK and wants a level landing; JUMP by a wall grinds it at speed for points and a boost, never a fall; a boulder is a tumble to ride into, never a life, and the sword, a jump or a landing on top deals with it`);
