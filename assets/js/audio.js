// All sound is synthesised live with the Web Audio API — no audio files to download.
import { Store } from './storage.js';

let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null, echo = null;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = Store.setting('muted') ? 0 : 0.6;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = Store.setting('music') === false ? 0 : 0.28; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a tempo-synced echo for the synthwave kit's lead (other music never touches it)
    echo = ctx.createDelay(1.5); echo.delayTime.value = 0.36;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2600;
    echo.connect(damp).connect(fb).connect(echo); damp.connect(musicBus);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Safari / iOS only let audio start inside a tap or key press. If anything made the context
// before the first gesture it starts "suspended", so wake it on the next gesture (audit P2).
if (typeof window !== 'undefined') {
  const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch?.(() => {}); };
  for (const ev of ['pointerdown', 'touchend', 'keydown']) addEventListener(ev, wake, { capture: true, passive: true });
}

/** Route a sound to the left or right (pan −1 … 1) when the browser supports it. */
function out(c, node, bus, pan) {
  if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node.connect(p).connect(bus); }
  else node.connect(bus);
}

/** The equipped sound pack re-voices SFX (never music — music always passes its own bus).
 *  Set by tokens.js via Sound.setPack; 'sfx-classic' is a no-op. */
let sfxPack = 'sfx-classic';
const PACK_TYPE = {
  'sfx-8bit':  { sine: 'square', triangle: 'square', sawtooth: 'square', square: 'square' },
  'sfx-soft':  { square: 'sine', sawtooth: 'triangle', triangle: 'sine', sine: 'sine' },
  'sfx-laser': { square: 'sawtooth', triangle: 'sawtooth', sine: 'triangle', sawtooth: 'sawtooth' },
  'sfx-toy':   { square: 'triangle', sawtooth: 'triangle', triangle: 'triangle', sine: 'triangle' },   // + up a fifth (tone)
  'sfx-bells': { square: 'sine', sawtooth: 'triangle', triangle: 'sine', sine: 'sine' },   // + a bell's high partial (tone)
};
const PACK_VOL = { 'sfx-toy': 0.95, 'sfx-8bit': 0.9, 'sfx-soft': 0.85, 'sfx-laser': 0.8, 'sfx-bells': 0.75 };
function sfxVoice(type, vol) {
  const m = PACK_TYPE[sfxPack];
  return m ? [m[type] || type, vol * (PACK_VOL[sfxPack] || 1)] : [type, vol];
}

function tone({ freq = 440, to = null, dur = 0.1, type = 'square', vol = 0.2, delay = 0, bus = null, attack = 0.005, pan = 0, partial = false }) {
  const c = ac(); if (!c) return;
  if (!bus && !partial) {
    [type, vol] = sfxVoice(type, vol);
    if (sfxPack === 'sfx-toy') { freq *= 1.5; if (to) to *= 1.5; dur *= 0.8; }   // Toy Box: higher and snappier, like a wind-up toy
    // Crystal Bells (a crown-only pack): every sound effect also rings a bell's inharmonic overtone,
    // quieter and a little longer, so it sounds like struck ice
    if (sfxPack === 'sfx-bells' && freq < 4000) tone({ freq: freq * 2.76, to: to ? to * 2.76 : null, dur: Math.min(0.9, dur * 1.8 + 0.12), type: 'sine', vol: vol * 0.32, delay, attack: 0.002, pan, partial: true });
  }
  // A silent tone (e.g. Crypt's footsteps exactly 8 tiles away) would ramp the gain to 0,
  // which the Web Audio API rejects with a RangeError that aborted the game's update.
  if (!(vol > 0)) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); out(c, g, bus || sfxBus, pan);
  o.start(t); o.stop(t + dur + 0.02);
}

/** a filtered (and optionally detuned, doubled) note — used by the synthwave music kit */
function synth({ freq = 220, dur = 0.2, type = 'sawtooth', vol = 0.05, delay = 0, cutoff = 1800, q = 0.7, detune = 0, attack = 0.01, release = null, bus = null, send = 0 }) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay, rel = release ?? dur * 0.6;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + Math.max(attack, dur - rel));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g); g.connect(bus || musicBus);
  if (send && echo) { const sg = c.createGain(); sg.gain.value = send; g.connect(sg).connect(echo); }
  for (const dt of detune ? [-detune, detune] : [0]) {
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = dt;
    o.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
}

/** A continuous sound you steer every frame (tyre squeal, engine drone…). Each set() holds it for a
 *  moment, then it fades out by itself — so it falls silent on pause, a hidden tab or a dropped frame. */
function voice({ type = 'sawtooth', noise: withNoise = false, filter = 'bandpass', q = 4 } = {}) {
  const c = ac(); if (!c) return { set() {}, stop() {} };
  const f = c.createBiquadFilter(); f.type = filter; f.Q.value = q; f.frequency.value = 1000;
  const g = c.createGain(); g.gain.value = 0;
  f.connect(g).connect(sfxBus);
  let o = null, n = null;
  if (type) { o = c.createOscillator(); o.type = type; o.frequency.value = 100; o.connect(f); o.start(); }
  if (withNoise) { n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.connect(f); n.start(); }
  return {
    set({ freq, vol = 0, cutoff, hold = 0.15 }) {
      const t = c.currentTime;
      if (o && freq) o.frequency.setTargetAtTime(freq, t, 0.03);
      if (cutoff) f.frequency.setTargetAtTime(cutoff, t, 0.04);
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(Store.setting('muted') ? 0 : vol, t, 0.03);
      g.gain.setTargetAtTime(0, t + hold, 0.06);
    },
    stop() { try { o?.stop(); n?.stop(); } catch { /* already stopped */ } },
  };
}

function noise({ dur = 0.2, vol = 0.3, freq = 1200, to = null, type = 'lowpass', delay = 0, pan = 0 }) {
  vol *= PACK_VOL[sfxPack] || 1;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g); out(c, g, sfxBus, pan);
  s.start(t); s.stop(t + dur + 0.02);
}

const note = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

// Named sound effects. `p` is an optional 0..n "intensity" (e.g. combo level) that raises the pitch.
const PRESETS = {
  click:   () => tone({ freq: 660, dur: 0.05, type: 'triangle', vol: 0.15 }),
  eat:     (p = 0) => { const f = note(72 + Math.min(p, 12) * 2); tone({ freq: f, to: f * 1.5, dur: 0.09, type: 'square', vol: 0.12 }); },
  coin:    (p = 0) => { const f = note(83 + Math.min(p, 10)); tone({ freq: f, dur: 0.06, type: 'square', vol: 0.1 }); tone({ freq: f * 1.5, dur: 0.12, type: 'square', vol: 0.1, delay: 0.06 }); },
  gem:     (p = 0) => { const f = note(88 + (p % 8)); tone({ freq: f, dur: 0.15, type: 'sine', vol: 0.2 }); tone({ freq: f * 2, dur: 0.1, type: 'triangle', vol: 0.08 }); },
  golden:  () => [0, 4, 7, 12].forEach((s, i) => tone({ freq: note(79 + s), dur: 0.12, type: 'square', vol: 0.1, delay: i * 0.05 })),
  powerup: () => [0, 3, 7, 10, 12, 15].forEach((s, i) => tone({ freq: note(67 + s), dur: 0.1, type: 'triangle', vol: 0.16, delay: i * 0.04 })),
  flap:    () => noise({ dur: 0.12, vol: 0.18, freq: 2400, to: 600, type: 'bandpass' }),
  pass:    () => tone({ freq: note(76), dur: 0.05, type: 'triangle', vol: 0.1 }),
  bounce:  (p = 0) => tone({ freq: note(60 + p), dur: 0.05, type: 'triangle', vol: 0.18 }),
  brick:   (p = 0) => { const f = note(72 + Math.min(p, 20)); tone({ freq: f, dur: 0.08, type: 'square', vol: 0.1 }); noise({ dur: 0.05, vol: 0.08, freq: 5000, type: 'highpass' }); },
  metal:   () => { tone({ freq: 1200, to: 900, dur: 0.12, type: 'triangle', vol: 0.12 }); tone({ freq: 1830, dur: 0.1, type: 'sine', vol: 0.06 }); },
  boom:    () => { noise({ dur: 0.5, vol: 0.5, freq: 900, to: 60 }); tone({ freq: 120, to: 40, dur: 0.4, type: 'sine', vol: 0.4 }); },
  hit:     () => { noise({ dur: 0.25, vol: 0.4, freq: 1500, to: 100 }); tone({ freq: 200, to: 60, dur: 0.25, type: 'sawtooth', vol: 0.15 }); },
  lose:    () => [0, -3, -7, -12].forEach((s, i) => tone({ freq: note(64 + s), dur: 0.16, type: 'sawtooth', vol: 0.1, delay: i * 0.1 })),
  die:     () => { noise({ dur: 0.6, vol: 0.35, freq: 2000, to: 80 }); [0, -4, -8, -13].forEach((s, i) => tone({ freq: note(60 + s), dur: 0.2, type: 'square', vol: 0.1, delay: 0.1 + i * 0.12 })); },
  levelup: () => [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone({ freq: note(72 + s), dur: 0.13, type: 'square', vol: 0.09, delay: i * 0.07 })),
  bonus:   () => [0, 4, 7, 11, 14, 19, 23, 24].forEach((s, i) => tone({ freq: note(72 + s), dur: 0.15, type: 'triangle', vol: 0.15, delay: i * 0.05 })),
  combo:   (p = 0) => { tone({ freq: note(79 + p * 2), dur: 0.08, type: 'square', vol: 0.1 }); tone({ freq: note(86 + p * 2), dur: 0.12, type: 'square', vol: 0.1, delay: 0.07 }); },
  tick:    () => tone({ freq: 1000, dur: 0.04, type: 'square', vol: 0.08 }),
  go:      () => tone({ freq: note(84), dur: 0.2, type: 'square', vol: 0.12 }),
  achieve: () => [0, 7, 12, 16, 19, 24].forEach((s, i) => tone({ freq: note(76 + s), dur: 0.18, type: 'sine', vol: 0.15, delay: i * 0.06 })),
  highscore: () => [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) => tone({ freq: note(67 + s), dur: 0.2, type: 'triangle', vol: 0.15, delay: i * 0.08 })),
  life:    () => [0, 12, 7, 19].forEach((s, i) => tone({ freq: note(72 + s), dur: 0.12, type: 'sine', vol: 0.18, delay: i * 0.06 })),
};

// ── Tiny background music sequencer (chiptune arpeggios) ─────────
const PROGRESSIONS = {
  minor: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], // Am F C G
  major: [[48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60]], // C G Am F
  dream: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]], // Dm Bb C A
  cosmic: [[52, 55, 59], [48, 52, 55], [45, 48, 52], [47, 51, 54]], // Em C Am B
  bubbly: [[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]], // F Dm Bb C
  hero:   [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]], // Am F G E
  crypt:  [[48, 51, 55], [44, 48, 51], [41, 44, 48], [43, 47, 50]], // Cm Ab Fm G
  chase:  [[50, 53, 57], [51, 55, 58], [50, 53, 57], [49, 52, 56]], // Dm Eb Dm C#dim — tense
  outrun: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], // Am F C G — the classic night drive
  neon:   [[53, 56, 60], [49, 53, 56], [56, 60, 63], [51, 55, 58]], // Fm Db Ab Eb — warm and wistful
  toxic:  [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]], // Em C D B — dark drive
  station: [[50, 53, 57], [55, 59, 62], [50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [55, 58, 62], [57, 61, 64]], // Dm G Dm Bb F C Gm A — Station Defense: Dorian lift, a long way home
  explorer: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [50, 53, 57], [52, 55, 59], [52, 56, 59]], // Am F C G Am Dm Em E — Astro Explorer: alone on a strange planet
  guardian: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52], [50, 53, 57], [51, 55, 58], [43, 46, 50], [45, 49, 52]], // Dm Bb Gm A Dm Eb Gm A — a guardian's lair
  treasure: [[48, 52, 55], [45, 48, 52], [53, 57, 60], [55, 59, 62]], // C Am F G — the treasure vault
  avalanche: [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], // Dm Bb F C Dm Bb Gm A — Avalanche Run: downhill, never resting
  whiteout: [[52, 55, 59], [50, 54, 57], [48, 52, 55], [47, 51, 54], [52, 55, 59], [55, 59, 62], [45, 48, 52], [47, 51, 54]], // Em D C B Em G Am B — Avalanche Run: night, storm and the giant
  crystalrush: [[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53]], // F C Dm Bb — Avalanche Run: the crystal rush
  magma: [[52, 55, 59], [53, 57, 60], [52, 55, 59], [50, 53, 57], [48, 52, 55], [53, 57, 60], [47, 50, 53], [52, 56, 59]], // Em F Em Dm C F Bdim E — Magma Escape: Phrygian dread inside the volcano
  heist: [[45, 48, 52], [46, 50, 53], [45, 48, 52], [43, 46, 50], [41, 45, 48], [46, 50, 53], [44, 47, 50], [45, 49, 52]], // Am Bb Am Gm F Bb G#dim A — Inferno Vault: creeping through the Fire King's vault
  dunes: [[52, 56, 59], [53, 57, 60], [52, 56, 59], [50, 53, 57], [52, 56, 59], [53, 57, 60], [55, 58, 62], [52, 56, 59]], // E F E Dm E F Gm E — Dune Skiff: hot wind over the sand (Phrygian dominant)
  sirocco: [[45, 49, 52], [46, 50, 53], [45, 49, 52], [43, 46, 50], [41, 45, 48], [46, 50, 53], [44, 48, 51], [45, 49, 52]], // A Bb A Gm F Bb Ab A — Dune Skiff: the deep desert
  mirage: [[57, 61, 64], [58, 62, 65], [57, 61, 64], [55, 58, 62]], // A Bb A Gm — Dune Skiff: the mirage rush
  forge: [[50, 53, 57], [51, 55, 58], [50, 53, 57], [46, 50, 53], [48, 51, 55], [51, 55, 58], [49, 52, 57], [50, 53, 57]], // Dm Eb Dm Bb Cm Eb A Dm — Obsidian Bridge: the Fire King's forge
  tomb: [[52, 55, 59], [53, 57, 60], [50, 53, 57], [52, 55, 59], [48, 52, 55], [53, 57, 60], [47, 50, 54], [52, 55, 59]], // Em F Dm Em C F Bdim Em — Sunken Tomb: under the sand, by torchlight
  tombtrap: [[50, 53, 57], [49, 52, 55], [50, 53, 57], [51, 55, 58], [50, 53, 57], [46, 50, 53], [49, 52, 55], [50, 53, 57]], // Dm C#dim Dm Eb Dm Bb C#dim Dm — Sunken Tomb: the trap chambers
  tombsun: [[52, 56, 59], [54, 57, 61], [52, 56, 59], [57, 61, 64], [56, 59, 63], [54, 57, 61], [50, 54, 57], [52, 56, 59]], // E F#m E A G#m F#m D E — Sunken Tomb: sunlight at the bottom
  pond: [[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [46, 50, 53], [48, 52, 55]], // F C Dm Bb F C Bb C — Lily Hop: a bouncy calypso by the pond
  hunt: [[50, 53, 57], [51, 55, 58], [50, 53, 57], [48, 52, 55], [46, 50, 53], [51, 55, 58], [45, 49, 52, 55], [50, 53, 57]], // Dm Eb Dm C Bb Eb A7 Dm — Canopy Glide: hunted through the treetops at dusk (Phrygian dread)
  rapids: [[52, 55, 59], [48, 52, 55], [55, 59, 62], [50, 54, 57], [52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]], // Em C G D Em C D B — River Rapids: white water through the jungle
  canopy: [[55, 59, 62], [52, 55, 59], [48, 52, 55], [50, 54, 57], [55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 54, 57]], // G Em C D G Am F D — Vine Swing: high in the jungle canopy (Mixolydian sway)
  stampede: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59], [57, 60, 64], [55, 59, 62], [50, 53, 57], [52, 56, 59]], // Am G F E Am G Dm E — Rhino Run: a charge through the jungle
  frostfall: [[50, 53, 57], [55, 58, 62], [48, 52, 55], [53, 57, 60], [46, 50, 53], [43, 46, 50], [45, 49, 52], [50, 53, 57]], // Dm Gm C F Bb Gm A Dm — Block Drop: ice blocks falling round the circle of fifths
  siege: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54, 57], [52, 55, 59], [45, 48, 52], [47, 51, 54, 57], [52, 55, 59]], // Em C D B7 Em Am B7 Em — Ember Siege: a frosty march into the fortress
  warden: [[50, 53, 57], [51, 55, 58], [48, 51, 55], [49, 52, 55], [50, 53, 57], [46, 50, 53], [45, 49, 52, 55], [50, 53, 57]], // Dm Eb Cm C#dim Dm Bb A7 Dm — Ember Siege: the Ember Warden's hall
  temple: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52], [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], // Dm Bb C Am Dm Bb Gm A — Emerald Temple: old stones, warm air
};
const ARP = [0, 1, 2, 1, 0, 1, 2, 1], OCT = [12, 12, 12, 12, 24, 24, 24, 24];
const music = { on: false, timer: null, step: 0, nextTime: 0, bpm: 110, prog: PROGRESSIONS.minor, lead: 'square', arp: ARP, oct: OCT, bass: 'half', kit: 'chip', hook: null, melody: null };

function scheduleMusic() {
  const c = ctx; if (!c || !music.on) return;
  const stepDur = 60 / music.bpm / 2; // eighth notes
  // After a throttled background tab, nextTime can sit well behind currentTime; without this
  // every missed step would play at once as a burst. Skip ahead to the next step boundary instead.
  if (music.nextTime < c.currentTime - stepDur) {
    const missed = Math.ceil((c.currentTime - music.nextTime) / stepDur);
    music.nextTime += missed * stepDur; music.step += missed;
  }
  while (music.nextTime < c.currentTime + 0.15) {
    const bar = Math.floor(music.step / 8) % music.prog.length;
    const chord = music.prog[bar];
    const s = music.step % 8;
    const a = music.arp[s];
    const pitch = (a >= 3 ? chord[a - 3] + 12 : chord[a]) + music.oct[s];
    const t = music.nextTime - c.currentTime;
    if (music.kit === 'synth') { synthStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    if (music.kit === 'march') { marchStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    if (music.kit === 'hunt') { huntStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    if (music.kit === 'pond') { pondStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    if (music.kit === 'frost') { frostStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    if (music.kit === 'jungle') { jungleStep(chord, s, pitch, t, stepDur, bar); music.nextTime += stepDur; music.step++; continue; }
    tone({ freq: note(pitch), dur: stepDur * 0.9, type: music.lead, vol: 0.05, delay: t, bus: musicBus });
    if (music.bass === 'drive') tone({ freq: note(chord[0] - (s % 2 ? 12 : 24)), dur: stepDur * 0.8, type: 'triangle', vol: 0.13, delay: t, bus: musicBus });
    else if (s % 2 === 0) tone({ freq: note(chord[0] - 12), dur: stepDur * 1.6, type: 'triangle', vol: 0.12, delay: t, bus: musicBus });
    if (s === 0 || s === 4) noise_hat(t, 0.06);
    if (s === 2 || s === 6) noise_hat(t, 0.025);
    music.nextTime += stepDur;
    music.step++;
  }
}
/** one eighth-note of the synthwave kit: kick + gated snare, offbeat hats, octave-bouncing saw bass,
 *  a detuned pad on each bar, the echoing arp, and (every other 4-bar phrase) a long lead hook */
function synthStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4;      // 0 intro feel, 1-3 full
  const full = phrase > 0;
  // drums
  if (s === 0 || s === 4 || (full && s === 7 && bar % 2)) {
    tone({ freq: 150, to: 42, dur: 0.24, type: 'sine', vol: 0.32, delay: t, bus: musicBus, attack: 0.002 });
  }
  if (s === 2 || s === 6) {
    noiseHit(t, 0.17, 1900, 0.16, 'bandpass');            // snare crack
    noiseHit(t + 0.01, 0.06, 3200, 0.34, 'lowpass');      // the big 80s gated tail
    tone({ freq: 185, to: 140, dur: 0.08, type: 'triangle', vol: 0.06, delay: t, bus: musicBus });
  }
  if (s % 2 === 1) noise_hat(t, full ? 0.045 : 0.03);
  else if (full) noise_hat(t, 0.015);
  // bass: root bouncing between octaves on every eighth
  const root = chord[0] - 24 + (s % 2 ? 12 : 0);
  synth({ freq: note(root), dur: stepDur * 0.85, type: 'sawtooth', vol: 0.085, delay: t, cutoff: 520 + (s % 2) * 240, q: 2, release: stepDur * 0.5 });
  // pad: the whole chord, held across the bar, slow attack
  if (s === 0) {
    const barDur = stepDur * 8;
    for (const n of chord) synth({ freq: note(n), dur: barDur, type: 'sawtooth', vol: full ? 0.018 : 0.012, delay: t, cutoff: full ? 1500 : 900, detune: 9, attack: barDur * 0.25, release: barDur * 0.3 });
  }
  // arp lead with echo
  synth({ freq: note(pitch), dur: stepDur * 0.7, type: music.lead, vol: 0.032, delay: t, cutoff: 2600, release: stepDur * 0.4, send: 0.45 });
  // the hook: long notes over the top on phrases 1 and 3
  if (music.hook && (phrase === 1 || phrase === 3) && (s === 0 || s === 4)) {
    const h = music.hook[(bar * 2 + (s ? 1 : 0)) % music.hook.length];
    if (h != null) {
      const n = (h >= 3 ? chord[h - 3] + 12 : chord[h]) + 24;
      synth({ freq: note(n), dur: stepDur * 3.6, type: 'sawtooth', vol: 0.03, delay: t, cutoff: 3200, detune: 6, attack: 0.03, release: stepDur * 1.5, send: 0.35 });
    }
  }
}
/** one eighth-note of the jungle kit (Vine Swing): congas and bongos in a loose tumbao, a shaker on
 *  every eighth, a log-drum bass, and a marimba playing the arp (a struck bar: the note plus its high
 *  partial, quick to fade), with a long wooden-flute hook over phrases 1 and 3 */
/** one eighth-note of the frost kit (Block Drop): a busy puzzle groove in the cold. A soft kick on 1 and 3,
 *  a brushed snare on 2 and 4, ticking ice hats, a bass pulsing eighths on the root (up an octave on the
 *  off-beats), a celesta running the arp, and a glass-bell melody (music.melody: one MIDI note or null per
 *  eighth, as long as the progression) on phrases 0-2; on phrase 3 the bells rest and the celesta doubles up */
function frostStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4;
  if (s === 0 || s === 4) tone({ freq: 110, to: 48, dur: 0.14, type: 'sine', vol: 0.2, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 2 || s === 6) noiseHit(t, 0.045, 2400, 0.09, 'bandpass');
  noise_hat(t, s % 2 ? 0.035 : 0.015);
  if (s === 7 && bar % 4 === 3) for (let i = 1; i < 4; i++) noise_hat(t + i * stepDur / 4, 0.02);
  const root = chord[0] - 24;
  tone({ freq: note(s % 2 ? root + 12 : root), dur: stepDur * 0.7, type: 'triangle', vol: 0.15, delay: t, bus: musicBus, attack: 0.003 });
  // celesta: the arp, a clean sine with a glassy fourth partial
  const cv = phrase === 3 ? 0.045 : 0.026;
  tone({ freq: note(pitch), dur: stepDur * 1.1, type: 'sine', vol: cv, delay: t, bus: musicBus, attack: 0.001 });
  tone({ freq: note(pitch) * 4, dur: stepDur * 0.25, type: 'sine', vol: cv * 0.2, delay: t, bus: musicBus, attack: 0.001 });
  // glass bells: the tune
  const m = music.melody && phrase < 3 ? music.melody[(bar * 8 + s) % music.melody.length] : null;
  if (m != null) {
    const f = note(m + (phrase === 2 ? 12 : 0)), v = phrase === 0 ? 0.045 : 0.055;
    tone({ freq: f, dur: stepDur * 2.2, type: 'sine', vol: v, delay: t, bus: musicBus, attack: 0.002 });
    tone({ freq: f * 2.76, dur: stepDur * 0.8, type: 'sine', vol: v * 0.3, delay: t, bus: musicBus, attack: 0.001 });
    tone({ freq: f * 5.4, dur: stepDur * 0.3, type: 'sine', vol: v * 0.12, delay: t, bus: musicBus, attack: 0.001 });
    synth({ freq: f, dur: stepDur * 0.6, type: 'triangle', vol: v * 0.25, delay: t, cutoff: 3200, release: stepDur * 0.8, send: 0.4 });
  }
}
function jungleStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4, full = phrase > 0;
  // hand drums: low conga on 1 and the "and" of 3, open conga on 4, bongos ticking between
  if (s === 0 || s === 5) tone({ freq: 190, to: 150, dur: 0.22, type: 'sine', vol: 0.24, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 6 || (full && s === 7 && bar % 2)) tone({ freq: 260, to: 225, dur: 0.16, type: 'sine', vol: 0.16, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 2 || s === 3 || (full && s === 1)) tone({ freq: 420, to: 360, dur: 0.07, type: 'sine', vol: 0.09, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 2 || s === 6) noiseHit(t, 0.05, 2400, 0.03, 'bandpass');                 // the slap on the skin
  // shaker: every eighth, leaning on the offbeats
  noiseHit(t, s % 2 ? 0.035 : 0.018, 6500, 0.05, 'highpass');
  // log-drum bass on the bar's root
  if (s === 0 || s === 3 || (full && s === 6)) tone({ freq: note(chord[0] - 24), to: note(chord[0] - 24) * 0.92, dur: stepDur * 1.4, type: 'sine', vol: 0.2, delay: t, bus: musicBus, attack: 0.004 });
  // marimba: the arp, a little softer on the off-steps
  const mv = s % 2 ? 0.045 : 0.06;
  tone({ freq: note(pitch), dur: stepDur * 1.1, type: 'sine', vol: mv, delay: t, bus: musicBus, attack: 0.002 });
  tone({ freq: note(pitch) * 4, dur: stepDur * 0.25, type: 'sine', vol: mv * 0.25, delay: t, bus: musicBus, attack: 0.001 });
  // a whole tune on the wooden flute (music.melody: one MIDI note or null per eighth), resting every 4th time round
  if (music.melody) {
    const m = phrase < 3 ? music.melody[(bar * 8 + s) % music.melody.length] : null;
    if (m != null) {
      synth({ freq: note(m), dur: stepDur * 1.7, type: 'triangle', vol: 0.04, delay: t, cutoff: 2600, detune: 3, attack: 0.03, release: stepDur * 0.9, send: 0.35 });
      tone({ freq: note(m) * 2, dur: stepDur * 0.6, type: 'sine', vol: 0.008, delay: t, bus: musicBus, attack: 0.02 });
      noiseHit(t, 0.008, 1800, stepDur * 0.8, 'bandpass');                         // breath
    }
    return;
  }
  // wooden flute hook: long breathy notes over the top
  if (music.hook && (phrase === 1 || phrase === 3) && (s === 0 || s === 4)) {
    const h = music.hook[(bar * 2 + (s ? 1 : 0)) % music.hook.length];
    if (h != null) {
      const n = (h >= 3 ? chord[h - 3] + 12 : chord[h]) + 24;
      synth({ freq: note(n), dur: stepDur * 3.4, type: 'triangle', vol: 0.035, delay: t, cutoff: 2200, detune: 4, attack: 0.08, release: stepDur * 1.4, send: 0.4 });
      noiseHit(t, 0.012, 1800, stepDur * 3, 'bandpass');                                // breath
    }
  }
}
/** one eighth-note of the pond kit (Lily Hop): a bouncy calypso. Claves in 3-3-2, a woodblock "tok",
 *  a shaker, a bass bouncing root-fifth-octave, a soft kalimba on the arp, and a steel-pan melody
 *  (music.melody: one MIDI note or null per eighth, as long as the progression) that sings the tune
 *  on phrases 0-2 and drops out on phrase 3 so the tune feels new when it comes back */
function pondStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4;
  // percussion
  if (s === 0 || s === 4) tone({ freq: 120, to: 55, dur: 0.16, type: 'sine', vol: 0.22, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 0 || s === 3 || s === 6) tone({ freq: 2500, dur: 0.035, type: 'sine', vol: 0.06, delay: t, bus: musicBus, attack: 0.001 });   // clave
  if (s === 2 || s === 6) { tone({ freq: 820, to: 760, dur: 0.06, type: 'sine', vol: 0.09, delay: t, bus: musicBus, attack: 0.001 }); noiseHit(t, 0.03, 1800, 0.04, 'bandpass'); }
  noiseHit(t, s % 2 ? 0.03 : 0.014, 7000, 0.045, 'highpass');
  if (s === 7 && bar % 2) for (let i = 0; i < 2; i++) tone({ freq: 150, to: 110, dur: 0.05, type: 'square', vol: 0.025, delay: t + i * stepDur * 0.5, bus: musicBus }); // ribbit
  // bass: root, fifth, octave
  const root = chord[0] - 24, bn = { 0: root, 3: root + 7, 4: root + 12, 6: root + 7 }[s];
  if (bn != null) tone({ freq: note(bn), dur: stepDur * 1.2, type: 'triangle', vol: 0.17, delay: t, bus: musicBus, attack: 0.004 });
  // kalimba: the arp, soft, with its bright partial
  if (s % 2 === 0 || phrase === 3) {
    tone({ freq: note(pitch), dur: stepDur * 1.3, type: 'sine', vol: phrase === 3 ? 0.05 : 0.03, delay: t, bus: musicBus, attack: 0.001 });
    tone({ freq: note(pitch) * 3, dur: stepDur * 0.2, type: 'sine', vol: 0.008, delay: t, bus: musicBus, attack: 0.001 });
  }
  // steel pan: the tune
  const m = music.melody && phrase < 3 ? music.melody[(bar * 8 + s) % music.melody.length] : null;
  if (m != null) {
    const f = note(m + (phrase === 2 ? 12 : 0)), v = phrase === 0 ? 0.05 : 0.06;
    tone({ freq: f, dur: stepDur * 1.6, type: 'sine', vol: v, delay: t, bus: musicBus, attack: 0.003 });
    tone({ freq: f * 2, dur: stepDur * 0.9, type: 'sine', vol: v * 0.45, delay: t, bus: musicBus, attack: 0.002 });
    tone({ freq: f * 3.01, dur: stepDur * 0.35, type: 'sine', vol: v * 0.18, delay: t, bus: musicBus, attack: 0.001 });
    synth({ freq: f, dur: stepDur * 0.5, type: 'triangle', vol: v * 0.3, delay: t, cutoff: 3000, release: stepDur * 0.5, send: 0.35 });
  }
}
/** one eighth-note of the hunt kit (Canopy Glide): something is following you through the trees. Deep
 *  war drums (a heartbeat on 1 and the "and" of 1, a hard tom on 3, rolls into each phrase), a shaker
 *  driving the offbeats, a low string ostinato stabbing root-root-octave, a staccato harp running down
 *  the minor chord, a bowed drone that swells under each bar, and a wooden flute calling music.melody
 *  (one MIDI note or null per eighth) on phrases 0-2; on phrase 3 the flute stops and the strings climb */
function huntStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4, last = bar === music.prog.length - 1;
  // drums: a heartbeat, a tom, and a roll at the end of each phrase
  if (s === 0 || s === 1) tone({ freq: s ? 62 : 70, to: 42, dur: 0.32, type: 'sine', vol: s ? 0.2 : 0.28, delay: t, bus: musicBus, attack: 0.003 });
  if (s === 4) { tone({ freq: 150, to: 85, dur: 0.22, type: 'sine', vol: 0.2, delay: t, bus: musicBus, attack: 0.002 }); noiseHit(t, 0.05, 900, 0.12, 'bandpass'); }
  if (s === 6 && bar % 2) tone({ freq: 120, to: 75, dur: 0.18, type: 'sine', vol: 0.14, delay: t, bus: musicBus, attack: 0.002 });
  if (last && s >= 4) for (let k = 0; k < 2; k++) tone({ freq: 170 - (s - 4) * 18 - k * 9, to: 90, dur: 0.12, type: 'sine', vol: 0.12 + (s - 4) * 0.02, delay: t + k * stepDur / 2, bus: musicBus, attack: 0.002 });
  noiseHit(t, s % 2 ? 0.03 : 0.014, 6000, 0.05, 'highpass');
  noiseHit(t + stepDur / 2, 0.012, 6500, 0.035, 'highpass');
  // strings: a stabbing low ostinato, root root octave root ...
  const os = [0, 0, 12, 0, 0, 12, 0, 7][s];
  synth({ freq: note(chord[0] - 24 + os), dur: stepDur * 0.7, type: 'sawtooth', vol: 0.03, delay: t, cutoff: 700, detune: 8, attack: 0.006, release: stepDur * 0.3 });
  if (phrase === 3) synth({ freq: note(chord[0] - 12 + s + bar), dur: stepDur * 0.9, type: 'sawtooth', vol: 0.014 + s * 0.002, delay: t, cutoff: 1500, detune: 10, attack: 0.01, release: stepDur * 0.3 });   // climbing tension
  // drone: the root and fifth, bowed low, swelling once a bar
  if (s === 0) { synth({ freq: note(chord[0] - 12), dur: stepDur * 8, type: 'sawtooth', vol: 0.012, delay: t, cutoff: 500, detune: 12, attack: stepDur * 3, release: stepDur * 2 }); synth({ freq: note(chord[0] - 5), dur: stepDur * 8, type: 'triangle', vol: 0.012, delay: t, cutoff: 900, detune: 5, attack: stepDur * 3, release: stepDur * 2 }); }
  // harp: down the chord, short and dry
  const hs = [3, 2, 1, 0, 2, 1, 0, 1][s], h = (chord[hs % chord.length] ?? chord[0]) + 12 + (hs === 3 ? 12 : 0);
  tone({ freq: note(h), dur: stepDur * 0.9, type: 'triangle', vol: 0.03, delay: t, bus: musicBus, attack: 0.002 });
  // wooden flute: the call
  const m = music.melody && phrase < 3 ? music.melody[(bar * 8 + s) % music.melody.length] : null;
  if (m != null) {
    synth({ freq: note(m), dur: stepDur * 1.5, type: 'triangle', vol: 0.045, delay: t, cutoff: 2600, detune: 4, attack: 0.02, release: stepDur * 0.6, send: 0.35 });
    tone({ freq: note(m) * 2, dur: stepDur * 0.5, type: 'sine', vol: 0.008, delay: t, bus: musicBus, attack: 0.02 });
    noiseHit(t, 0.009, 1900, stepDur * 0.6, 'bandpass');
  }
}
/** one eighth-note of the march kit (Ember Siege 3D): a marching snare with rolls, a kick on the beat,
 *  celesta bells up the chord, a low brass stab, an icy pad each bar, and the lead tune (a bright
 *  square-ish whistle with an echo). Phrase 3 drops the tune and climbs instead. */
function marchStep(chord, s, pitch, t, stepDur, bar) {
  const phrase = Math.floor(music.step / (8 * music.prog.length)) % 4, last = bar === music.prog.length - 1;
  // drums: kick on 1 and 3, snare on 2 and 4, a roll into each phrase
  if (s === 0 || s === 4) tone({ freq: 120, to: 45, dur: 0.2, type: 'sine', vol: 0.26, delay: t, bus: musicBus, attack: 0.002 });
  if (s === 2 || s === 6) { noiseHit(t, 0.07, 1900, 0.13, 'bandpass'); tone({ freq: 210, to: 160, dur: 0.06, type: 'triangle', vol: 0.05, delay: t, bus: musicBus, attack: 0.001 }); }
  if (s === 7 || (last && s >= 4)) for (let k = 0; k < 2; k++) noiseHit(t + k * stepDur / 2, 0.025 + (last ? (s - 4) * 0.008 : 0), 2100, 0.06, 'bandpass');
  noiseHit(t, s % 2 ? 0.012 : 0.02, 8000, 0.03, 'highpass');
  // brass: a low stab on the beat and a push before the next bar
  if (s === 0 || s === 7) synth({ freq: note(chord[0] - 12), dur: stepDur * (s ? 0.6 : 1.4), type: 'sawtooth', vol: 0.035, delay: t, cutoff: 900, detune: 9, attack: 0.008, release: stepDur * 0.4 });
  if (s === 0) synth({ freq: note(chord[1] - 12), dur: stepDur * 1.4, type: 'sawtooth', vol: 0.02, delay: t, cutoff: 900, detune: 9, attack: 0.008, release: stepDur * 0.4 });
  // bass: root and fifth, marching
  tone({ freq: note(chord[0] - 24 + (s % 4 === 2 ? 7 : 0)), dur: stepDur * 0.7, type: 'triangle', vol: s % 2 ? 0.06 : 0.11, delay: t, bus: musicBus, attack: 0.004 });
  // icy pad: the chord, glassy and slow
  if (s === 0) for (const n of chord.slice(0, 3)) synth({ freq: note(n), dur: stepDur * 8, type: 'triangle', vol: 0.008, delay: t, cutoff: 3000, detune: 14, attack: stepDur * 2.5, release: stepDur * 2, send: 0.3 });
  // celesta: bells up the chord, the top note an octave higher
  const b = (chord[[0, 1, 2, 1, 0, 1, 2, 1][s] % chord.length] ?? chord[0]) + 24 + (s === 2 || s === 6 ? 12 : 0);
  tone({ freq: note(b), dur: stepDur * 1.2, type: 'sine', vol: 0.028, delay: t, bus: musicBus, attack: 0.001 });
  tone({ freq: note(b) * 3, dur: stepDur * 0.3, type: 'sine', vol: 0.006, delay: t, bus: musicBus, attack: 0.001 });
  // the tune, or a climb in the last phrase
  const m = music.melody && phrase < 3 ? music.melody[(bar * 8 + s) % music.melody.length] : null;
  if (m != null) {
    synth({ freq: note(m), dur: stepDur * 1.3, type: 'square', vol: 0.026, delay: t, cutoff: 3200, detune: 5, attack: 0.008, release: stepDur * 0.5, send: 0.4 });
    tone({ freq: note(m + 12), dur: stepDur * 0.4, type: 'sine', vol: 0.008, delay: t, bus: musicBus, attack: 0.004 });
  } else if (phrase === 3) synth({ freq: note(chord[s % chord.length] + 12 + (s >= 4 ? 12 : 0)), dur: stepDur * 0.8, type: 'square', vol: 0.016, delay: t, cutoff: 2400, detune: 6, attack: 0.006, release: stepDur * 0.3, send: 0.3 });
}
function noiseHit(delay, vol, freq, dur, type) {
  const c = ctx; const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(musicBus); s.start(t); s.stop(t + dur + 0.02);
}
function noise_hat(delay, vol) {
  const c = ctx; const t = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  s.connect(f).connect(g).connect(musicBus); s.start(t); s.stop(t + 0.06);
}

export const Sound = {
  unlock() { ac(); },
  /** tokens.js equips a sound pack here ('sfx-classic' | 'sfx-8bit' | 'sfx-soft' | 'sfx-laser' | 'sfx-toy' | 'sfx-bells') */
  setPack(id) { sfxPack = id || 'sfx-classic'; },
  play(name, p) { if (Store.setting('muted')) return; try { PRESETS[name]?.(p); } catch { /* ignore */ } },
  tone, noise, note, synth, voice,
  /** The audio clock in seconds, or null until audio is running. A rhythm game locks its song
   *  clock to this and schedules beats ahead on it, so they land exactly on time. */
  now() { return ctx && ctx.state === 'running' ? ctx.currentTime : null; },
  /** is background music running right now? */
  get musicPlaying() { return music.on; },

  get muted() { return !!Store.setting('muted'); },
  setMuted(m) {
    Store.setSetting('muted', m);
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02);
  },
  get musicOn() { return Store.setting('music') !== false; },
  setMusic(on) {
    Store.setSetting('music', on);
    if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.28 : 0, ctx.currentTime, 0.05);
  },

  /** Start looping background music. style: any PROGRESSIONS key ('minor' | 'major' | 'dream' | 'cosmic' | 'hero' | 'chase' …).
   *  Optional: arp (8 chord-note indexes, 3-5 = an octave up), oct (8 octave offsets), bass: 'half' | 'drive'. */
  startMusic({ bpm = 110, style = 'minor', lead = 'square', arp = ARP, oct = OCT, bass = 'half', kit = 'chip', hook = null, melody = null } = {}) {
    const c = ac(); if (!c) return;
    music.bpm = bpm; music.prog = PROGRESSIONS[style] || PROGRESSIONS.minor; music.lead = lead;
    music.arp = arp; music.oct = oct; music.bass = bass; music.kit = kit; music.hook = hook; music.melody = melody;
    if (echo) echo.delayTime.setTargetAtTime(60 / bpm * 0.75, c.currentTime, 0.05);
    if (music.on) return;
    music.on = true; music.step = 0; music.nextTime = c.currentTime + 0.05;
    music.timer = setInterval(scheduleMusic, 30);
  },
  setTempo(bpm) { music.bpm = bpm; if (echo && ctx) echo.delayTime.setTargetAtTime(60 / bpm * 0.75, ctx.currentTime, 0.05); },
  stopMusic() { music.on = false; clearInterval(music.timer); music.timer = null; fileTok++; if (fileSrc) { const f = fileSrc; fileSrc = null; try { f.stop(); } catch { /* already stopped */ } } },
  /** Loop a recorded track (an audio file, for the Jukebox's chiptunes) through the music bus, so the music
   *  switch, the mute and Sound.levels() all apply to it. Resolves once it starts (or was stopped first). */
  async playFile(url, { loop = true, onEnd = null, gain = 1 } = {}) {
    const c = ac(); if (!c) return;
    this.stopMusic();
    const tok = ++fileTok;
    let buf = fileCache.get(url);
    if (!buf) { buf = await c.decodeAudioData(await (await fetch(url)).arrayBuffer()); fileCache.set(url, buf); }
    if (tok !== fileTok) return;               // stopped (or another track picked) while it loaded
    const g = c.createGain(); g.gain.value = 0.14 * gain;  // a mastered file is ~17 dB louder than the synth tunes on this bus (measured): level them
    const src = c.createBufferSource(); src.buffer = buf; src.loop = loop;
    src.connect(g); g.connect(musicBus); src.start();
    fileSrc = src;
    if (onEnd) src.onended = () => { if (fileSrc === src) { fileSrc = null; onEnd(); } };   // not when stopped by hand
    return buf.duration;
  },
  /** The music's loudness in n frequency bands (0–1 each), for something to dance to (the Shop's jukebox).
   *  Taps the music bus with an analyser the first time it's asked; empty until audio is running. */
  levels(n = 8) {
    if (!ctx || !musicBus) return new Array(n).fill(0);
    if (!analyser) { analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.75; musicBus.connect(analyser); bins = new Uint8Array(analyser.frequencyBinCount); }
    analyser.getByteFrequencyData(bins);
    const out = [], top = 64;                  // the lower half of the spectrum is where the tunes live
    for (let i = 0; i < n; i++) {
      const a = Math.floor(Math.pow(i / n, 1.6) * top) + 1, b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * top) + 1);
      let m = 0; for (let j = a; j < b; j++) m = Math.max(m, bins[j]);
      out.push(Math.min(1, (m / 255) * (1 + i * 0.15)));   // the high bands are quieter: lift them a little
    }
    return out;
  },
};
let analyser = null, bins = null, fileSrc = null, fileTok = 0;
const fileCache = new Map();
