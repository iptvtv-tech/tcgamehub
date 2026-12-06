// ─────────────────────────────────────────────────────────────
//  DUNE SKIFF — its own music and sounds (the Zone 3+ rule: nothing borrowed).
//
//  MUSIC (chord runs 'dunes', 'sirocco' and 'mirage' in assets/js/audio.js):
//    dunes    E Phrygian dominant over a loping bass: hot wind over the sand (courses 1–9)
//    sirocco  A Phrygian dominant on the synth kit with a hook: the deep desert (courses 11–15)
//    mirage   a bright quick run for the mirage rushes
//  The tempo climbs a little each course and, on top of that, as the clock runs down.
//
//  SOUNDS are all made here from tones and filtered noise: the wheels hissing on the sand, the
//  wind in the sail, a flight off a crest and the thump of the landing, a spin-out, the soft sand,
//  an ice block crunched, the splash of an oasis, the sizzle of a melting Iceman, the quicksand's
//  pull, an arch rushing past, an old wall crumbling, the checkpoint chime, the clock ticking down,
//  the finish. The rivals: a whoosh past one, the thump of a bump, the rush of a slipstream. Tricks:
//  a barrel roll's swoosh, the chime of one landed, the crunch of a wipe-out. Sandstorms: the gusts.
//  Treasure: the chink of gold.
// ─────────────────────────────────────────────────────────────
export const MUSIC = {
  dunes: { bpm: 126, style: 'dunes', lead: 'triangle', arp: [0, 1, 2, 1, 0, 2, 1, 2], oct: [12, 12, 12, 24, 12, 12, 24, 12], bass: 'drive' },
  sirocco: { bpm: 134, style: 'sirocco', lead: 'sawtooth', kit: 'synth', arp: [0, 2, 1, 2, 0, 2, 1, 0], oct: [12, 12, 12, 12, 24, 12, 12, 12],
    hook: [3, null, 2, 1, 0, null, 1, null, 3, null, 4, 3, 2, null, 1, null] },
  mirage: { bpm: 150, style: 'mirage', lead: 'square', arp: [0, 1, 2, 1, 2, 1, 0, 1], oct: [12, 12, 12, 24, 12, 12, 24, 12], bass: 'drive' },
};
/** Which tune a course plays. */
export const tuneFor = (level, bonus) => (bonus ? MUSIC.mirage : level >= 11 ? MUSIC.sirocco : MUSIC.dunes);

/** All the game's sounds, made on the shell's sound object (which does nothing when muted or headless). */
export function makeSfx(S) {
  const on = () => !S.muted, n = (o) => S.noise(o), t = (o) => S.tone(o), note = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const play = (fn) => (...a) => { if (on()) try { fn(...a); } catch { /* audio not ready */ } };
  return {
    // ── the skiff
    wheels: play((k) => n({ dur: 0.16, vol: 0.01 + 0.025 * k, freq: 500 + 1800 * k, to: 400 + 1000 * k, type: 'bandpass' })),          // the hiss of the sand under the wheels, by speed (0..1)
    sail: play((k) => n({ dur: 0.34, vol: 0.02 + 0.03 * k, freq: 300 + 500 * k, to: 900 + 900 * k, type: 'bandpass' })),               // the wind in the sail
    carve: play((pan) => n({ dur: 0.12, vol: 0.05, freq: 1900, to: 700, type: 'bandpass', pan })),
    hop: play(() => { t({ freq: 280, to: 560, dur: 0.1, type: 'sine', vol: 0.07 }); n({ dur: 0.07, vol: 0.05, freq: 1800, to: 700 }); }),
    launch: play(() => { n({ dur: 0.4, vol: 0.12, freq: 500, to: 2600, type: 'bandpass' }); t({ freq: 196, to: 523, dur: 0.34, type: 'triangle', vol: 0.06 }); }),
    land: play(() => { n({ dur: 0.18, vol: 0.16, freq: 900, to: 180 }); t({ freq: 130, to: 60, dur: 0.14, type: 'sine', vol: 0.11 }); }),
    air: play((secs) => [0, 3, 7, 10].slice(0, 2 + Math.min(2, Math.floor(secs))).forEach((s, i) => t({ freq: note(76 + s), dur: 0.12, type: 'triangle', vol: 0.1, delay: i * 0.06 }))),
    spin: play(() => { n({ dur: 0.34, vol: 0.22, freq: 1300, to: 150 }); t({ freq: 220, to: 70, dur: 0.3, type: 'square', vol: 0.08 }); n({ dur: 0.2, vol: 0.08, freq: 3000, to: 900, type: 'bandpass', delay: 0.12 }); }),
    soft: play(() => { n({ dur: 0.32, vol: 0.16, freq: 420, to: 120 }); n({ dur: 0.2, vol: 0.06, freq: 1600, to: 700, type: 'bandpass', delay: 0.04 }); }),
    near: play((pan) => n({ dur: 0.16, vol: 0.08, freq: 1000, to: 3000, type: 'bandpass', pan })),
    cleared: play(() => t({ freq: 494, to: 831, dur: 0.09, type: 'sine', vol: 0.08 })),
    crystal: play((combo = 0) => { const p = Math.min(14, combo); t({ freq: note(83 + p), dur: 0.09, type: 'sine', vol: 0.1 }); t({ freq: note(90 + p), dur: 0.14, type: 'triangle', vol: 0.06, delay: 0.04 }); }),
    // ── the sun (section 2)
    chill: play(() => { n({ dur: 0.12, vol: 0.12, freq: 5200, to: 2600, type: 'highpass' }); t({ freq: note(88), to: note(95), dur: 0.14, type: 'sine', vol: 0.08 }); t({ freq: note(100), dur: 0.1, type: 'triangle', vol: 0.04, delay: 0.06 }); }),   // an ice block, crunched
    splash: play(() => { n({ dur: 0.5, vol: 0.2, freq: 1800, to: 300 }); n({ dur: 0.3, vol: 0.08, freq: 4000, to: 1200, type: 'bandpass', delay: 0.08 }); [0, 5, 9].forEach((s, i) => t({ freq: note(79 + s), dur: 0.12, type: 'sine', vol: 0.06, delay: 0.1 + i * 0.05 })); }),
    sizzle: play(() => { n({ dur: 0.6, vol: 0.07, freq: 6000, to: 4000, type: 'highpass' }); t({ freq: 330, to: 220, dur: 0.4, type: 'sawtooth', vol: 0.03 }); }),     // too hot
    shade: play(() => n({ dur: 0.35, vol: 0.05, freq: 600, to: 250, type: 'bandpass' })),
    // ── quicksand and ruins (section 3)
    sink: play(() => { for (let i = 0; i < 4; i++) t({ freq: 140 - i * 15, to: 70, dur: 0.16, type: 'sine', vol: 0.09, delay: i * 0.12 }); n({ dur: 0.5, vol: 0.1, freq: 400, to: 120 }); }),   // the sand sucking at the wheels
    free: play(() => { n({ dur: 0.18, vol: 0.08, freq: 700, to: 1800, type: 'bandpass' }); t({ freq: 220, to: 440, dur: 0.12, type: 'triangle', vol: 0.05 }); }),
    arch: play(() => { n({ dur: 0.3, vol: 0.08, freq: 300, to: 1400, type: 'bandpass' }); [0, 7].forEach((s, i) => t({ freq: note(74 + s), dur: 0.14, type: 'triangle', vol: 0.08, delay: 0.05 + i * 0.07 })); }),
    crumble: play(() => { n({ dur: 0.5, vol: 0.26, freq: 900, to: 80 }); for (let i = 0; i < 5; i++) n({ dur: 0.08, vol: 0.08, freq: 1400 - i * 150, to: 300, delay: 0.08 + i * 0.07 }); }),
    // ── desert creatures (section 4)
    scuttle: play((pan) => { for (let i = 0; i < 4; i++) n({ dur: 0.025, vol: 0.05, freq: 3800 - i * 300, to: 2600, type: 'bandpass', pan, delay: i * 0.05 }); }),
    sting: play(() => { n({ dur: 0.22, vol: 0.12, freq: 5000, to: 2500, type: 'highpass' }); t({ freq: 880, to: 440, dur: 0.12, type: 'square', vol: 0.05 }); }),
    rumble: play((pan) => { n({ dur: 1.6, vol: 0.22, freq: 160, to: 60, type: 'lowpass', pan: pan * 0.7 }); t({ freq: 55, to: 45, dur: 1.4, type: 'sine', vol: 0.12 }); }),
    roar: play((pan) => { n({ dur: 0.9, vol: 0.28, freq: 900, to: 120, pan: pan * 0.7 }); t({ freq: 110, to: 52, dur: 0.8, type: 'sawtooth', vol: 0.09 }); t({ freq: 165, to: 70, dur: 0.6, type: 'square', vol: 0.04, delay: 0.05 }); }),
    chomp: play(() => { [0, 0.16].forEach((d) => { n({ dur: 0.14, vol: 0.2, freq: 600, to: 90, delay: d }); t({ freq: 90, to: 45, dur: 0.14, type: 'sine', vol: 0.12, delay: d }); }); }),
    dodge: play((pan) => { n({ dur: 0.3, vol: 0.1, freq: 400, to: 2400, type: 'bandpass', pan }); t({ freq: note(79), to: note(86), dur: 0.14, type: 'triangle', vol: 0.06, delay: 0.08 }); }),
    // ── speed (more to do, section 1)
    boost: play(() => { n({ dur: 0.5, vol: 0.16, freq: 600, to: 4200, type: 'bandpass' }); [0, 4, 7, 12].forEach((s, i) => t({ freq: note(72 + s), dur: 0.1, type: 'square', vol: 0.05, delay: i * 0.035 })); }),
    landBoost: play(() => { n({ dur: 0.3, vol: 0.1, freq: 900, to: 3200, type: 'bandpass' }); t({ freq: note(79), to: note(91), dur: 0.16, type: 'triangle', vol: 0.07 }); }),
    // ── rivals (more to do, section 2)
    overtake: play((place = 3) => { n({ dur: 0.35, vol: 0.12, freq: 2600, to: 500, type: 'bandpass' }); [0, 5, 9].slice(0, 4 - Math.min(3, place)).forEach((s, i) => t({ freq: note(81 + s), dur: 0.1, type: 'triangle', vol: 0.08, delay: 0.06 + i * 0.05 })); }),
    bump: play((pan) => { n({ dur: 0.16, vol: 0.2, freq: 700, to: 140, pan }); t({ freq: 160, to: 90, dur: 0.12, type: 'square', vol: 0.06 }); n({ dur: 0.06, vol: 0.08, freq: 2400, to: 1200, type: 'bandpass', delay: 0.05, pan }); }),
    draft: play(() => { n({ dur: 0.45, vol: 0.12, freq: 300, to: 3000, type: 'bandpass' }); t({ freq: note(67), to: note(79), dur: 0.3, type: 'sawtooth', vol: 0.04 }); }),
    roarPast: play((pan) => n({ dur: 0.4, vol: 0.06, freq: 1400, to: 500, type: 'bandpass', pan })),           // a rival overtaking you
    // ── tricks (more to do, section 3)
    roll: play((k = 1) => { n({ dur: 0.45, vol: 0.09, freq: 500, to: 2200, type: 'bandpass' }); t({ freq: note(64 + 5 * k), to: note(76 + 5 * k), dur: 0.4, type: 'triangle', vol: 0.05 }); }),
    trick: play((k = 1) => [0, 4, 7, 12, 16, 19].slice(0, 2 + Math.min(4, k)).forEach((s, i) => t({ freq: note(79 + s), dur: 0.1, type: 'square', vol: 0.05, delay: i * 0.05 }))),
    // ── sandstorms and treasure (more to do, section 4)
    gust: play((k = 1, pan = 0) => n({ dur: 0.5, vol: 0.05 + 0.08 * k, freq: 500 + 300 * k, to: 1400, type: 'bandpass', pan: pan * 0.6 })),
    chest: play((all) => { [0, 7, 12, 16].forEach((s, i) => t({ freq: note(84 + s), dur: 0.08, type: 'triangle', vol: 0.07, delay: i * 0.04 })); for (let i = 0; i < 5; i++) n({ dur: 0.04, vol: 0.05, freq: 7000, to: 4000, type: 'highpass', delay: 0.05 + i * 0.05 }); if (all) [0, 4, 7, 12].forEach((s, i) => t({ freq: note(72 + s), dur: 0.18, type: 'square', vol: 0.05, delay: 0.25 + i * 0.08 })); }),
    wipe: play(() => { n({ dur: 0.5, vol: 0.22, freq: 900, to: 90 }); t({ freq: 300, to: 60, dur: 0.4, type: 'sawtooth', vol: 0.06 }); }),
    // ── the clock
    gate: play(() => [0, 4, 7, 12].forEach((s, i) => t({ freq: note(76 + s), dur: 0.16, type: 'triangle', vol: 0.12, delay: i * 0.06 }))),
    tick: play((hi) => t({ freq: hi ? 1760 : 1320, dur: 0.05, type: 'square', vol: hi ? 0.06 : 0.04 })),
    timeout: play(() => { [0, -1, -3, -5].forEach((s, i) => t({ freq: note(64 + s), dur: 0.26, type: 'sawtooth', vol: 0.09, delay: i * 0.18 })); n({ dur: 0.6, vol: 0.12, freq: 600, to: 90, delay: 0.6 }); }),
    finish: play(() => { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => t({ freq: note(69 + s), dur: 0.2, type: 'triangle', vol: 0.13, delay: i * 0.1 })); n({ dur: 0.3, vol: 0.08, freq: 3000, to: 6000, type: 'highpass', delay: 0.72 }); }),
  };
}
