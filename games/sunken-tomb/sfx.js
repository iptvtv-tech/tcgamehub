// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — its own music and sounds (the Zone 3+ rule: nothing borrowed).
//
//  MUSIC (the chord run 'tomb' in assets/js/audio.js): E minor turning to F and B diminished, slow,
//  with a plucked arpeggio and a hollow bass: a tomb under the sand, by torchlight.
//
//  SOUNDS are made here from tones and filtered noise: a footstep on stone, a bump into a wall,
//  stone scraping as it is pushed, a slide across ice, water freezing, a stone sinking with a
//  splash, a plate clicking down, a door grinding open, an undo, and the escape up the stairs.
// ─────────────────────────────────────────────────────────────
export const MUSIC = {
  tomb: { bpm: 92, style: 'tomb', lead: 'triangle', arp: [0, 2, 1, 2, 0, 1, 2, 1], oct: [12, 12, 24, 12, 12, 24, 12, 12], bass: 'half' },
};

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
    stars: play((k) => { for (let i = 0; i < k; i++) t({ freq: note(79 + i * 5), dur: 0.16, type: 'sine', vol: 0.09, delay: 0.7 + i * 0.15 }); }),
  };
}
