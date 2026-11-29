// ─────────────────────────────────────────────────────────────
//  OBSIDIAN BRIDGE — its own music and sounds (the Zone 3+ rule: nothing borrowed).
//
//  MUSIC (the chord run 'forge' in assets/js/audio.js): D minor with a lowered second, slow and
//  heavy, a hammer-on-anvil bass under a glassy arpeggio — the Fire King's forge.
//
//  SOUNDS are all made here from tones and filtered noise: a beam clunking into place, a beam
//  taken away, a refused beam, the GO horn, the cart's wheels rumbling over the slabs, a beam
//  creaking under strain and snapping, the cart falling into the lava, and the crossing fanfare.
// ─────────────────────────────────────────────────────────────
export const MUSIC = {
  forge: { bpm: 104, style: 'forge', lead: 'triangle', arp: [0, 2, 1, 2, 0, 2, 1, 2], oct: [12, 12, 24, 12, 12, 12, 24, 12], bass: 'drive' },
};

/** All the game's sounds, made on the shell's sound object (which does nothing when muted or headless). */
export function makeSfx(S) {
  const on = () => !S.muted, n = (o) => S.noise(o), t = (o) => S.tone(o), note = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const play = (fn) => (...a) => { if (on()) try { fn(...a); } catch { /* audio not ready */ } };
  return {
    // ── building
    place: play((road) => { t({ freq: road ? 196 : 262, to: road ? 147 : 220, dur: 0.08, type: 'square', vol: 0.06 }); n({ dur: 0.06, vol: 0.08, freq: 2600, to: 900, type: 'bandpass' }); }),
    erase: play(() => { n({ dur: 0.12, vol: 0.07, freq: 1400, to: 300, type: 'bandpass' }); t({ freq: 330, to: 165, dur: 0.1, type: 'triangle', vol: 0.05 }); }),
    refuse: play(() => t({ freq: 140, dur: 0.12, type: 'sawtooth', vol: 0.05 })),
    pick: play(() => t({ freq: note(81), dur: 0.05, type: 'sine', vol: 0.06 })),
    // ── the crossing
    go: play(() => { [0, 7].forEach((s, i) => t({ freq: note(57 + s), dur: 0.22, type: 'sawtooth', vol: 0.07, delay: i * 0.12 })); }),
    roll: play((k) => n({ dur: 0.14, vol: 0.02 + 0.03 * k, freq: 180 + 160 * k, to: 120, type: 'lowpass' })),
    creak: play((k) => t({ freq: 90 + 60 * k, to: 70 + 40 * k, dur: 0.25, type: 'sawtooth', vol: 0.025 + 0.03 * k })),
    snap: play(() => { n({ dur: 0.08, vol: 0.26, freq: 5200, to: 1800, type: 'highpass' }); n({ dur: 0.4, vol: 0.18, freq: 900, to: 120, delay: 0.03 }); t({ freq: 180, to: 60, dur: 0.25, type: 'square', vol: 0.07 }); }),
    splash: play(() => { n({ dur: 0.9, vol: 0.24, freq: 700, to: 90 }); n({ dur: 0.7, vol: 0.1, freq: 5000, to: 2600, type: 'highpass', delay: 0.1 }); t({ freq: 110, to: 40, dur: 0.6, type: 'sine', vol: 0.12 }); }),
    stuck: play(() => [0, -3].forEach((s, i) => t({ freq: note(55 + s), dur: 0.2, type: 'triangle', vol: 0.08, delay: i * 0.15 }))),
    across: play(() => { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => t({ freq: note(62 + s), dur: 0.18, type: 'triangle', vol: 0.12, delay: i * 0.09 })); n({ dur: 0.3, vol: 0.06, freq: 3000, to: 6000, type: 'highpass', delay: 0.6 }); }),
    stars: play((k) => { for (let i = 0; i < k; i++) t({ freq: note(79 + i * 5), dur: 0.16, type: 'sine', vol: 0.09, delay: 0.7 + i * 0.15 }); }),
  };
}
