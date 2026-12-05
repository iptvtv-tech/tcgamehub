// ─────────────────────────────────────────────────────────────
//  THE SHARED PLAYER MODEL — what "skill" means for every benchmark bot (difficulty standard,
//  claude/difficulty-standard.md). A bot's b.skill (0..1) is turned into the same human limits in
//  every game, so "the average bot" (skill 0.55) is the same player everywhere and the zone bands
//  compare like with like. Skill 1 is the expert: no delay, no wobble, no slips, full look-ahead
//  (it proves levels can be finished, so it plays as well as the bot can).
//
//    react   seconds between something happening and the bot acting on it (0 → 0.6 s)
//    every   seconds of attention between two fresh decisions (0 → 0.5 s)
//    look    share of the bot's full planning horizon it uses (1 → 0.2)
//    aim     spread of its aim or timing, as a share of the margin that still works (0 → 1.2):
//            at the average skill about 1 in 16 aims misses, at 0.3 about 1 in 4
//    slip    chance a decision is a plain mistake (wrong lane, wrong bay, wrong key) (0 → 0.12)
//    notice  chance it spots a new threat on a given look (1 → 0.2)
//
//  At the average skill (0.55): react 0.27 s, every 0.23 s, look 64%, aim 0.54, slip 5.4%, notice 64%.
//
//  Use it in games/<id>/bench.mjs:
//    import { player, ready, delayed, aimNoise, slips, notices } from '../../tools/lib/player.mjs';
//    const P = player(b);                       // the limits for this bot (cached in b.mem)
//    if (ready(b, 'route')) { … }               // at most one fresh decision per P.every s per key
//    const seen = delayed(b, 'ball', { x, y }); // what the bot saw P.react s ago
//    x += aimNoise(b, halfWidth);               // aim off by about P.aim × the margin
//    if (slips(b)) choice = somethingWrong;     // a plain mistake now and then
//    if (notices(b)) dodge(threat);             // may not see it this time
//  Every random draw comes from b.rand(), so runs stay seeded and repeatable.
// ─────────────────────────────────────────────────────────────

const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** The human limits for a skill (0..1). Pure: the same skill always gives the same limits. */
export function limits(skill) {
  const sk = clamp01(skill ?? 1), k = 1 - sk;
  return {
    skill: sk,
    react: 0.6 * k,
    every: 0.5 * k,
    look: 1 - 0.8 * k,
    aim: 1.2 * k,
    slip: 0.12 * k,
    notice: 1 - 0.8 * k,
  };
}

/** The limits for this bot, worked out once per level and kept in b.mem. */
export function player(b) {
  const m = b.mem || (b.mem = {});
  if (!m.__player || m.__player.skill !== clamp01(b.skill ?? 1)) m.__player = limits(b.skill);
  return m.__player;
}

/** A standard normal number from the bot's own dice. */
export function gauss(b) {
  const u = Math.max(1e-9, b.rand()), v = b.rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** True when the bot has attention for a fresh decision about `key` (at most one every P.every s, a little uneven). */
export function ready(b, key = 'act') {
  const P = player(b), m = b.mem, t = b.t ?? 0, slot = (m.__ready ||= {});
  if (P.every <= 0) return true;
  if (slot[key] != null && t < slot[key]) return false;
  slot[key] = t + P.every * (0.6 + 0.8 * b.rand());
  return true;
}

/** What the bot saw P.react seconds ago: pass the true value every step, get back the old one. */
export function delayed(b, key, value) {
  const P = player(b), m = b.mem, t = b.t ?? 0, q = ((m.__seen ||= {})[key] ||= []);
  if (P.react <= 0) { q.length = 0; return value; }
  q.push({ t, v: value });
  while (q.length > 1 && q[1].t <= t - P.react) q.shift();   // keep the newest value at least P.react old
  return q[0].v;                                              // (early in a level: the oldest there is)
}

/** Aim or timing wobble: a random offset of about P.aim × `margin` (the slack that still works). */
export const aimNoise = (b, margin = 1) => gauss(b) * player(b).aim * margin;

/** A plain mistake on this decision? */
export const slips = (b) => b.rand() < player(b).slip;

/** Does the bot spot it this time? */
export const notices = (b) => b.rand() < player(b).notice;
