#!/usr/bin/env node
// The shared player model (tools/lib/player.mjs): the expert has no limits, every limit gets worse
// as skill falls, the average player (0.55) has the documented numbers, and the helpers keep to
// them (delayed sees the past, ready spaces decisions out, aimNoise and slips scale with skill).
import { limits, player, ready, delayed, aimNoise, slips, notices } from './lib/player.mjs';
import { reporter } from './lib/headless.mjs';

const t = reporter('check-player');
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
function dice(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

const ex = limits(1);
t.check(ex.react === 0 && ex.every === 0 && ex.aim === 0 && ex.slip === 0 && ex.look === 1 && ex.notice === 1, 'the expert has no limits');
const av = limits(0.55);
t.check(near(av.react, 0.27) && near(av.every, 0.225) && near(av.look, 0.64) && near(av.aim, 0.54) && near(av.slip, 0.054) && near(av.notice, 0.64), `the average player has the documented limits (${JSON.stringify(av)})`);
for (let s = 0; s < 1; s += 0.05) {
  const a = limits(s), b = limits(s + 0.05);
  t.check(a.react >= b.react && a.every >= b.every && a.aim >= b.aim && a.slip >= b.slip && a.look <= b.look && a.notice <= b.notice, `limits get worse as skill falls (${s.toFixed(2)})`);
}
t.check(limits(-1).react === limits(0).react && limits(2).react === 0, 'skill is clamped to 0..1');

// delayed: what was there P.react seconds ago
{
  const b = { skill: 0.55, rand: dice(1), t: 0, mem: {} };
  let seen = null;
  for (let i = 0; i <= 120; i++) { b.t = i / 120; seen = delayed(b, 'x', b.t); }
  t.check(near(seen, 1 - 0.27, 1 / 120 + 1e-9), `delayed returns the value from 0.27 s ago at the average skill (got ${seen.toFixed(3)})`);
  const e = { skill: 1, rand: dice(1), t: 0.5, mem: {} };
  t.check(delayed(e, 'x', 42) === 42, 'the expert sees the present');
}
// ready: decisions spaced about P.every apart (0.6–1.4 ×), and every step for the expert
{
  const count = (skill) => { const b = { skill, rand: dice(7), t: 0, mem: {} }; let n = 0; for (let i = 0; i < 1200; i++) { b.t = i / 120; if (ready(b, 'k')) n++; } return n; };
  t.check(count(1) === 1200, 'the expert can decide every step');
  const n = count(0.55);
  t.check(n >= 10 / (0.225 * 1.4) - 2 && n <= 10 / (0.225 * 0.6) + 2, `about one decision per 0.225 s at the average skill (${n} in 10 s)`);
}
// aim and slips scale with skill
{
  const spread = (skill) => { const b = { skill, rand: dice(3), mem: {} }; let s2 = 0; for (let i = 0; i < 4000; i++) s2 += aimNoise(b, 1) ** 2; return Math.sqrt(s2 / 4000); };
  t.check(spread(1) === 0, 'the expert aims true');
  t.check(Math.abs(spread(0.55) - 0.54) < 0.05, `aim spread about 0.54 of the margin at the average skill (${spread(0.55).toFixed(3)})`);
  const rate = (f, skill) => { const b = { skill, rand: dice(5), mem: {} }; let n = 0; for (let i = 0; i < 20000; i++) if (f(b)) n++; return n / 20000; };
  t.check(rate(slips, 1) === 0 && Math.abs(rate(slips, 0.55) - 0.054) < 0.01, 'slips: never for the expert, about 5% at the average skill');
  t.check(rate(notices, 1) === 1 && Math.abs(rate(notices, 0.55) - 0.64) < 0.02, 'notices: always for the expert, about 64% at the average skill');
  t.check(player({ skill: 0.3, mem: {} }).skill === 0.3, 'player() works out the limits for the bot');
}
t.done();
