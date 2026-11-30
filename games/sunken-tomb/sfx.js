// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — its own music and sounds (the Zone 3+ rule: nothing borrowed).
//
//  MUSIC (chord runs in assets/js/audio.js): 'tomb' (chambers 1–5) E minor turning to F and B
//  diminished, slow, with a plucked arpeggio and a hollow bass: a tomb under the sand, by torchlight;
//  'tombtrap' (6–10) D minor with a diminished sting and a driving bass, ticking like the traps;
//  'tombsun' (11–15) E major opening up, soft and bright: sunlight at the bottom of the tomb.
//
//  SOUNDS are made here from tones and filtered noise: a footstep on stone, a bump into a wall,
//  stone scraping as it is pushed, a slide across ice, water freezing, a stone sinking with a
//  splash, a plate clicking down, a door grinding open, an undo, and the escape up the stairs.
//  Section 2 adds the tomb's beat (a soft drum every move, a deep one when the traps strike), the
//  spikes, a dart, the flagstone giving way, a boulder rolling and stopping, the flood, and a sting
//  for each way of being caught. Section 3 adds a mirror swinging round, ice melting in the sun,
//  and a crystal lighting up (and going dark).
// ─────────────────────────────────────────────────────────────
export const MUSIC = {
  tomb: { bpm: 92, style: 'tomb', lead: 'triangle', arp: [0, 2, 1, 2, 0, 1, 2, 1], oct: [12, 12, 24, 12, 12, 24, 12, 12], bass: 'half' },
  traps: { bpm: 108, style: 'tombtrap', lead: 'square', arp: [0, 1, 0, 2, 0, 1, 2, 1], oct: [12, 12, 12, 24, 12, 12, 24, 12], bass: 'drive' },
  sun: { bpm: 78, style: 'tombsun', lead: 'sine', arp: [0, 1, 2, 4, 2, 1, 0, 2], oct: [12, 12, 12, 12, 24, 12, 12, 12], bass: 'half' },
};
/** Which tune a chamber plays: the tomb (1–5), the traps (6–10), the sunlight (11–15). */
export const tuneFor = (level) => (level <= 5 ? MUSIC.tomb : level <= 10 ? MUSIC.traps : MUSIC.sun);

export function makeSfx(S) {
  const on = () => !S.muted, n = (o) => S.noise(o), t = (o) => S.tone(o), note = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const play = (fn) => (...a) => { if (on()) try { fn(...a); } catch { /* audio not ready */ } };
  return {
    step: play((k = 0) => { n({ dur: 0.05, vol: 0.05, freq: 900 + 200 * (k % 2), to: 400, type: 'bandpass' }); }),
    bump: play(() => { t({ freq: 110, to: 80, dur: 0.08, type: 'sine', vol: 0.08 }); n({ dur: 0.05, vol: 0.05, freq: 400, to: 200 }); }),
    push: play(() => { n({ dur: 0.22, vol: 0.12, freq: 260, to: 180, type: 'bandpass' }); t({ freq: 70, to: 55, dur: 0.2, type: 'sawtooth', vol: 0.04 }); }),
    slide: play((k = 1) => { n({ dur: 0.12 + 0.06 * k, vol: 0.06, freq: 4200, to: 2600, type: 'highpass' }); }),
    freeze: play((k = 1) => { for (let i = 0; i < Math.min(4, k); i++) t({ freq: note(88 + i * 3), dur: 0.08, type: 'sine', vol: 0.05, delay: i * 0.04 }); n({ dur: 0.12, vol: 0.05, freq: 6000, to: 3500, type: 'highpass' }); }),
    sink: play(() => { n({ dur: 0.45, vol: 0.16, freq: 1400, to: 200 }); t({ freq: 180, to: 60, dur: 0.35, type: 'sine', vol: 0.1 }); }),
    plate: play((down) => t({ freq: down ? 330 : 220, to: down ? 220 : 330, dur: 0.08, type: 'square', vol: 0.05 })),
    door: play((open) => { n({ dur: 0.4, vol: 0.12, freq: open ? 200 : 300, to: open ? 400 : 150, type: 'bandpass' }); t({ freq: open ? 60 : 80, to: open ? 90 : 50, dur: 0.35, type: 'sawtooth', vol: 0.04 }); }),
    undo: play(() => t({ freq: 520, to: 390, dur: 0.07, type: 'triangle', vol: 0.05 })),
    restart: play(() => [0, -5].forEach((s, i) => t({ freq: note(64 + s), dur: 0.1, type: 'triangle', vol: 0.06, delay: i * 0.08 }))),
    escape: play(() => { [0, 3, 7, 12, 15, 19].forEach((s, i) => t({ freq: note(64 + s), dur: 0.2, type: 'triangle', vol: 0.11, delay: i * 0.09 })); n({ dur: 0.4, vol: 0.05, freq: 3000, to: 6000, type: 'highpass', delay: 0.5 }); }),
    tick: play((left = 2) => { t({ freq: left === 1 ? 130 : 95, to: 60, dur: 0.07, type: 'sine', vol: left === 1 ? 0.09 : 0.05 }); if (left === 1) n({ dur: 0.04, vol: 0.03, freq: 2500, to: 1800, type: 'bandpass' }); }),
    beat: play(() => { t({ freq: 80, to: 40, dur: 0.22, type: 'sine', vol: 0.16 }); n({ dur: 0.12, vol: 0.07, freq: 300, to: 120 }); }),
    spikes: play(() => { n({ dur: 0.18, vol: 0.09, freq: 7000, to: 3000, type: 'highpass' }); t({ freq: 1320, to: 1760, dur: 0.06, type: 'square', vol: 0.03 }); }),
    dart: play(() => { n({ dur: 0.22, vol: 0.09, freq: 1800, to: 5200, type: 'bandpass' }); t({ freq: 220, to: 160, dur: 0.05, type: 'triangle', vol: 0.05, delay: 0.2 }); }),
    trip: play(() => { t({ freq: 300, to: 180, dur: 0.06, type: 'square', vol: 0.05 }); n({ dur: 0.6, vol: 0.1, freq: 120, to: 90, type: 'lowpass', delay: 0.05 }); }),
    roll: play(() => { n({ dur: 0.22, vol: 0.1, freq: 140, to: 100, type: 'lowpass' }); t({ freq: 48, to: 44, dur: 0.2, type: 'sine', vol: 0.07 }); }),
    thud: play(() => { t({ freq: 70, to: 35, dur: 0.18, type: 'sine', vol: 0.14 }); n({ dur: 0.1, vol: 0.08, freq: 400, to: 150 }); }),
    flood: play(() => { n({ dur: 0.35, vol: 0.06, freq: 900, to: 400, type: 'bandpass' }); t({ freq: note(57), to: note(52), dur: 0.2, type: 'sine', vol: 0.04 }); }),
    caught: play((kind) => {
      if (kind === 'boulder') { t({ freq: 60, to: 28, dur: 0.4, type: 'sine', vol: 0.2 }); n({ dur: 0.3, vol: 0.16, freq: 600, to: 100 }); }
      else if (kind === 'dart') { t({ freq: 880, to: 440, dur: 0.12, type: 'sawtooth', vol: 0.05 }); n({ dur: 0.08, vol: 0.06, freq: 3000, to: 1500, type: 'bandpass' }); }
      else { n({ dur: 0.16, vol: 0.12, freq: 6000, to: 2500, type: 'highpass' }); t({ freq: 660, to: 330, dur: 0.15, type: 'square', vol: 0.04 }); }
      [0, -3, -6].forEach((k, i) => t({ freq: note(64 + k), dur: 0.12, type: 'triangle', vol: 0.06, delay: 0.15 + i * 0.1 }));
    }),
    mirror: play(() => { n({ dur: 0.18, vol: 0.08, freq: 500, to: 300, type: 'bandpass' }); t({ freq: note(83), dur: 0.12, type: 'sine', vol: 0.04, delay: 0.1 }); }),
    melt: play(() => { n({ dur: 0.3, vol: 0.05, freq: 5000, to: 1500, type: 'highpass' }); t({ freq: note(76), to: note(71), dur: 0.15, type: 'sine', vol: 0.03, delay: 0.08 }); }),
    lit: play((on) => { if (on) [0, 4, 7, 12].forEach((k, i) => t({ freq: note(76 + k), dur: 0.22, type: 'sine', vol: 0.07, delay: i * 0.06 })); else t({ freq: note(76), to: note(64), dur: 0.2, type: 'sine', vol: 0.05 }); }),
    stars: play((k) => { for (let i = 0; i < k; i++) t({ freq: note(79 + i * 5), dur: 0.16, type: 'sine', vol: 0.09, delay: 0.7 + i * 0.15 }); }),
  };
}
