// ─────────────────────────────────────────────────────────────
//  POOL AND SNOOKER — the music, all our own, played live with Web Audio through the site's Sound
//  (audio.js), so the site's music switch turns it off. Two sets of tunes:
//    • the pool room's jukebox: Corner Pocket (a slow swing), Eight Ball Shuffle (a twelve-bar blues
//      shuffle) and Last Orders (a slow soul groove);
//    • the snooker hall's old wireless in the corner, quiet and a little crackly: Baize Waltz, Long Pot Rag
//      (a gentle stride piano) and Gaslight (a slow ballad).
//  Each tune plays its melody, then a chorus of improvising round the same chords, then the melody again,
//  and the next tune follows. Every melody is written out below, bar by bar: "note:beats", r = a rest.
// ─────────────────────────────────────────────────────────────
import { Sound } from '../audio.js';

const rnd = Math.random;   // cosmetic only
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

const TUNES = {
  pool: [
    { name: 'Corner Pocket', bpm: 84, meter: 4, swing: 0.66, feel: 'swing', lead: 'vibes',
      bars: [[43, [58, 62, 65, 69]], [48, [58, 62, 64, 69]], [41, [57, 60, 64, 67]], [50, [57, 60, 64, 65]],
             [43, [58, 62, 65, 69]], [48, [58, 61, 64, 68]], [45, [55, 60, 64, 67]], [50, [54, 60, 65, 66]]],
      scale: [65, 67, 69, 70, 72, 74, 75, 77, 79, 81],
      melody: ['r:1 70:.5 72:.5 74:1.5 72:.5', '70:1 69:1 67:2', 'r:.5 69:.5 72:.5 76:1.5 74:1', '72:2 69:1 r:1',
               'r:1 74:.5 77:.5 79:1 77:1', '76:1 73:.5 72:.5 70:2', '72:1.5 69:.5 67:1 64:1', '66:2 r:2'] },
    { name: 'Eight Ball Shuffle', bpm: 104, meter: 4, swing: 0.67, feel: 'shuffle', lead: 'horn',
      bars: [[43, [53, 59, 62, 65]], [43, [53, 59, 62, 65]], [43, [53, 59, 62, 65]], [43, [53, 59, 62, 65]],
             [48, [58, 60, 64, 67]], [48, [58, 60, 64, 67]], [43, [53, 59, 62, 65]], [43, [53, 59, 62, 65]],
             [50, [57, 60, 62, 66]], [48, [58, 60, 64, 67]], [43, [53, 59, 62, 65]], [50, [57, 60, 62, 66]]],
      scale: [67, 70, 72, 73, 74, 77, 79, 82],
      melody: ['67:.5 70:.5 71:.5 74:1.5 r:1', '74:.5 77:.5 74:.5 71:.5 67:1 r:1', '67:.5 70:.5 71:.5 74:1.5 r:1', '77:1 76:.5 74:.5 r:2',
               '72:.5 75:.5 76:.5 79:1.5 r:1', '79:.5 82:.5 79:.5 76:.5 72:1 r:1', '67:.5 70:.5 71:.5 74:1.5 r:1', '74:1 71:1 67:2',
               '74:1 78:1 81:1 78:1', '79:1 76:1 72:1 70:1', '71:.5 70:.5 67:1 r:2', '62:.5 66:.5 69:.5 72:.5 r:2'] },
    { name: 'Last Orders', bpm: 76, meter: 4, swing: 0.5, feel: 'soul', lead: 'keys',
      bars: [[51, [58, 62, 63, 67]], [50, [57, 60, 62, 65]], [48, [58, 60, 63, 67]], [53, [58, 60, 63, 65]],
             [51, [58, 62, 63, 67]], [50, [57, 60, 62, 65]], [48, [58, 60, 63, 67]], [53, [57, 60, 63, 65]]],
      scale: [65, 67, 70, 72, 74, 75, 77, 79],
      melody: ['r:1 70:.5 72:.5 74:1 75:1', '74:1.5 72:.5 69:2', 'r:1 67:.5 70:.5 72:1 75:1', '74:1 72:1 70:2',
               'r:1 74:.5 75:.5 77:1 79:1', '77:1.5 74:.5 72:2', '70:1 72:1 75:1 74:1', '72:3 r:1'] },
  ],
  hall: [
    { name: 'Baize Waltz', bpm: 100, meter: 3, swing: 0.5, feel: 'waltz', lead: 'piano',
      bars: [[39, [63, 67, 70]], [39, [63, 67, 70]], [36, [60, 63, 67]], [36, [60, 63, 67]],
             [44, [60, 63, 68]], [46, [62, 65, 68, 70]], [39, [63, 67, 70]], [46, [62, 65, 68, 70]]],
      scale: [63, 65, 67, 68, 70, 72, 74, 75],
      melody: ['70:2 67:1', '75:2 74:1', '72:1.5 70:.5 67:1', '63:3', '68:1 72:1 75:1', '74:1.5 72:.5 70:1', '67:1 70:1 75:1', '74:2 r:1'] },
    { name: 'Long Pot Rag', bpm: 92, meter: 4, swing: 0.58, feel: 'rag', lead: 'piano',
      bars: [[36, [60, 64, 67]], [36, [60, 64, 67]], [45, [61, 64, 67]], [45, [61, 64, 67]],
             [38, [60, 62, 66]], [43, [59, 62, 65]], [36, [60, 64, 67]], [43, [59, 62, 65]]],
      scale: [67, 69, 72, 74, 76, 79, 81],
      melody: ['76:.5 77:.5 76:.5 72:1 67:.5 72:1', '76:1.5 74:.5 72:2', '73:.5 76:.5 79:.5 81:1 79:.5 76:1', '73:2 r:2',
               '74:.5 78:.5 81:.5 78:1 74:.5 72:1', '71:1 74:1 77:1 79:1', '76:1.5 72:.5 67:1 64:1', '67:.5 71:.5 74:.5 77:1.5 r:1'] },
    { name: 'Gaslight', bpm: 62, meter: 4, swing: 0.5, feel: 'ballad', lead: 'piano',
      bars: [[41, [57, 60, 65]], [38, [57, 62, 65]], [46, [58, 62, 65]], [36, [58, 60, 64]],
             [41, [57, 60, 65]], [45, [57, 60, 64]], [46, [58, 62, 65]], [36, [58, 60, 64]]],
      scale: [65, 67, 69, 72, 74, 77],
      melody: ['72:2 69:1 72:1', '74:3 r:1', '74:1 72:1 70:1 69:1', '67:3 r:1', '72:2 76:1 77:1', '76:2 72:2', '74:1 70:1 69:1 67:1', '65:3 r:1'] },
  ],
};

/** "70:.5 r:1 …" → [{ at, n, d }] in beats from the start of the bar (rests leave a gap). */
export function parseBar(text) {
  let at = 0; const out = [];
  for (const tok of text.trim().split(/\s+/)) {
    const [n, d] = tok.split(':'); const len = Number(d);
    if (n !== 'r') out.push({ at, n: Number(n), d: len });
    at += len;
  }
  return { notes: out, beats: at };
}
export { TUNES };

/** A tune's three passes: the melody, a chorus of improvising round it, the melody again. */
const PASSES = ['head', 'solo', 'head'];

export function makeJukebox(set, { vol = 1, radio = false } = {}) {
  const list = TUNES[set];
  const parsed = list.map((t) => t.melody.map(parseBar));
  return {
    on: false, timer: 0, beat: 0, nextAt: 0, tune: Math.floor(rnd() * list.length), gap: 0,
    get name() { return list[this.tune].name; },
    start() {
      if (this.on || !Sound.musicOn) return;
      Sound.unlock();
      const now = Sound.now();
      if (now == null) { setTimeout(() => this.start(), 400); return; }
      this.on = true; this.beat = 0; this.gap = 0; this.nextAt = now + 0.1;
      this.timer = setInterval(() => this.tick(), 60);
    },
    stop() { this.on = false; clearInterval(this.timer); },
    tick() {
      const now = Sound.now(); if (now == null || !Sound.musicOn) return;
      while (this.nextAt < now + 0.35) {
        const T = list[this.tune], spb = 60 / T.bpm;
        if (this.gap > 0) { this.gap--; this.nextAt += spb; continue; }            // a breath between tunes
        const at = this.nextAt - now, perPass = T.bars.length * T.meter;
        const pass = Math.floor(this.beat / perPass), inPass = this.beat % perPass;
        const barNo = Math.floor(inPass / T.meter), inBar = inPass % T.meter;
        const [root, chord] = T.bars[barNo], [nextRoot] = T.bars[(barNo + 1) % T.bars.length];
        const ctx = { T, spb, at, root, chord, nextRoot, inBar, barNo, pass: PASSES[pass], last: barNo === T.bars.length - 1 && pass === PASSES.length - 1 };
        play(ctx, parsed[this.tune][barNo], vol);
        if (radio && rnd() < 0.5) crackle(at, spb, vol);
        this.beat++; this.nextAt += spb;
        if (this.beat >= perPass * PASSES.length) { this.beat = 0; this.tune = (this.tune + 1) % list.length; this.gap = 3; }
      }
    },
  };
}

// ── the players ──
const syn = (o, vol) => Sound.synth({ ...o, vol: o.vol * vol });
/** Beat position inside a bar → seconds, swinging the off-beat quavers. */
const when = (pos, T, spb) => { const b = Math.floor(pos), f = pos - b; return (b + (f === 0.5 ? T.swing : f)) * spb; };

function play(c, bar, vol) {
  const { T, spb, at, root, chord, nextRoot, inBar } = c, sw = T.swing * spb;
  const last = c.last && inBar === T.meter - 1;                     // the final beat: let it ring
  // ── bass ──
  if (T.feel === 'swing') {
    const walk = [root, root + (rnd() < 0.5 ? 7 : 4), root + (rnd() < 0.5 ? 10 : 12), nextRoot + (rnd() < 0.5 ? 1 : -1)][inBar];
    syn({ freq: midi(walk), dur: spb * 0.9, type: 'triangle', vol: 0.11, delay: at, cutoff: 700, attack: 0.008, release: 0.2 }, vol);
  } else if (T.feel === 'shuffle') {
    const step = [0, 4, 7, 9][inBar];                               // the boogie: root, third, fifth, sixth
    for (const [k, t] of [[0, 0], [1, sw]]) syn({ freq: midi(root + step + (k ? 0 : 0)), dur: spb * 0.45, type: 'triangle', vol: k ? 0.07 : 0.1, delay: at + t, cutoff: 800, attack: 0.006, release: 0.1 }, vol);
  } else if (T.feel === 'soul') {
    if (inBar === 0) syn({ freq: midi(root), dur: spb * 1.4, type: 'triangle', vol: 0.12, delay: at, cutoff: 600, attack: 0.01, release: 0.3 }, vol);
    if (inBar === 1) syn({ freq: midi(root + 12), dur: spb * 0.4, type: 'triangle', vol: 0.07, delay: at + spb * 0.5, cutoff: 700, attack: 0.01 }, vol);
    if (inBar === 2) syn({ freq: midi(root + 7), dur: spb * 0.9, type: 'triangle', vol: 0.1, delay: at, cutoff: 600, attack: 0.01 }, vol);
    if (inBar === 3) syn({ freq: midi(nextRoot - 1), dur: spb * 0.4, type: 'triangle', vol: 0.06, delay: at + spb * 0.5, cutoff: 600, attack: 0.01 }, vol);
  } else if (T.feel === 'waltz') {
    if (inBar === 0) syn({ freq: midi(root), dur: spb * 0.9, type: 'triangle', vol: 0.1, delay: at, cutoff: 600, attack: 0.008 }, vol);
  } else if (T.feel === 'rag') {
    if (inBar === 0 || inBar === 2) syn({ freq: midi(inBar ? root + 7 : root), dur: spb * 0.7, type: 'triangle', vol: 0.1, delay: at, cutoff: 700, attack: 0.006 }, vol);
  } else if (T.feel === 'ballad') {
    if (inBar === 0 || inBar === 2) syn({ freq: midi(inBar ? root + 7 : root), dur: spb * 1.8, type: 'triangle', vol: 0.085, delay: at, cutoff: 500, attack: 0.02, release: spb }, vol);
  }
  // ── drums (none in the hall's piano tunes) ──
  if (T.feel === 'swing') {
    hat(at, 0.006, vol); if (inBar % 2 === 1) hat(at + sw, 0.004, vol);
  } else if (T.feel === 'shuffle') {
    if (inBar % 2 === 0) kick(at, 0.09, vol); else snare(at, 0.035, vol);
    hat(at, 0.007, vol); hat(at + sw, 0.005, vol);
  } else if (T.feel === 'soul') {
    if (inBar === 0) kick(at, 0.11, vol); if (inBar === 2) { kick(at, 0.08, vol); kick(at + spb * 0.5, 0.05, vol); }
    if (inBar % 2 === 1) rim(at, 0.03, vol);
    hat(at, 0.006, vol); hat(at + spb * 0.5, 0.004, vol);
  } else if (T.feel === 'waltz' && inBar === 0) hat(at, 0.003, vol);
  // ── chords ──
  const piano = (t, dur, v) => { for (const n of chord) { syn({ freq: midi(n), dur, type: 'sine', vol: v, delay: t, cutoff: 2200, attack: 0.006, release: dur * 0.7, send: 0.15 }, vol); syn({ freq: midi(n) * 2.003, dur: Math.min(dur, 0.3), type: 'triangle', vol: v * 0.22, delay: t, cutoff: 3000, attack: 0.003 }, vol); } };
  if (T.feel === 'swing' && (inBar === 0 || inBar === 1)) piano(inBar === 0 ? at : at + sw, inBar === 0 ? spb * 1.2 : spb * 1.9, 0.028);
  else if (T.feel === 'shuffle' && (inBar === 1 || inBar === 3)) {   // organ stabs on 2 and 4
    for (const n of chord) syn({ freq: midi(n), dur: spb * 0.5, type: 'square', vol: 0.012, delay: at, cutoff: 1400, detune: 7, attack: 0.01, release: 0.12 }, vol);
  } else if (T.feel === 'soul' && (inBar === 0 || inBar === 2)) {   // electric piano, warm and long
    for (const n of chord) syn({ freq: midi(n), dur: spb * 1.8, type: 'sine', vol: 0.026, delay: at + (inBar ? spb * 0.5 : 0), cutoff: 1800, attack: 0.02, release: spb, send: 0.3 }, vol);
  } else if (T.feel === 'waltz' && inBar > 0) piano(at, spb * 0.8, 0.02);
  else if (T.feel === 'rag' && (inBar === 1 || inBar === 3)) piano(at, spb * 0.5, 0.022);
  else if (T.feel === 'ballad' && inBar === 0) piano(at, spb * 3.6, 0.02);
  // ── the melody, or a solo round the chords ──
  if (c.pass === 'head') {
    for (const x of bar.notes) if (x.at >= inBar && x.at < inBar + 1) lead(T, at + when(x.at, T, spb) - inBar * spb, x.n, last ? spb * 3 : x.d * spb, vol);
  } else {
    const busy = T.feel === 'ballad' || T.feel === 'waltz' ? 0.35 : 0.5;
    for (const off of [0, 0.5]) if (rnd() < busy * (off ? 0.6 : 1)) {
      const pool = [...chord.map((n) => n + 12), ...T.scale].filter((n) => n >= 62 && n <= 84);
      lead(T, at + (off ? sw : 0), pool[Math.floor(rnd() * pool.length)], spb * (off ? 0.5 : 0.9), vol, 0.8);
    }
  }
}

function lead(T, t, n, dur, vol, k = 1) {
  if (T.lead === 'vibes') {
    syn({ freq: midi(n), dur: Math.max(0.6, dur), type: 'sine', vol: 0.034 * k, delay: t, cutoff: 4000, attack: 0.004, release: 0.8, send: 0.25 }, vol);
    syn({ freq: midi(n) * 4, dur: 0.15, type: 'sine', vol: 0.005 * k, delay: t, cutoff: 8000, attack: 0.002 }, vol);
  } else if (T.lead === 'horn') {   // a breathy saxophone-ish line
    syn({ freq: midi(n), dur, type: 'sawtooth', vol: 0.022 * k, delay: t, cutoff: 1500, q: 1.2, detune: 6, attack: 0.03, release: dur * 0.4, send: 0.2 }, vol);
  } else if (T.lead === 'keys') {
    syn({ freq: midi(n), dur: dur * 1.1, type: 'sine', vol: 0.04 * k, delay: t, cutoff: 2600, attack: 0.008, release: dur * 0.7, send: 0.35 }, vol);
    syn({ freq: midi(n) * 2, dur: 0.25, type: 'triangle', vol: 0.006 * k, delay: t, cutoff: 3500, attack: 0.003 }, vol);
  } else {                          // piano
    syn({ freq: midi(n), dur: Math.max(0.4, dur * 1.2), type: 'triangle', vol: 0.036 * k, delay: t, cutoff: 3000, attack: 0.004, release: Math.max(0.3, dur), send: 0.2 }, vol);
    syn({ freq: midi(n) * 2.002, dur: 0.3, type: 'sine', vol: 0.008 * k, delay: t, cutoff: 5000, attack: 0.002 }, vol);
  }
}
const hat = (t, v, vol) => syn({ freq: 7000 + rnd() * 500, dur: 0.05, type: 'square', vol: v, delay: t, cutoff: 9000, attack: 0.002 }, vol);
const kick = (t, v, vol) => { syn({ freq: 62, dur: 0.18, type: 'sine', vol: v, delay: t, cutoff: 400, attack: 0.003, release: 0.15 }, vol); };
const snare = (t, v, vol) => syn({ freq: 3200 + rnd() * 400, dur: 0.12, type: 'sawtooth', vol: v * 0.4, delay: t, cutoff: 5200, detune: 40, attack: 0.002, release: 0.1 }, vol);
const rim = (t, v, vol) => syn({ freq: 1800, dur: 0.04, type: 'square', vol: v * 0.3, delay: t, cutoff: 3500, attack: 0.001 }, vol);
/** The old wireless: a faint tick of static now and then. */
const crackle = (at, spb, vol) => { for (let i = 0; i < 2; i++) if (rnd() < 0.5) syn({ freq: 3000 + rnd() * 6000, dur: 0.012, type: 'square', vol: 0.002 + rnd() * 0.003, delay: at + rnd() * spb, cutoff: 10000, attack: 0.001 }, vol); };
