// ─────────────────────────────────────────────────────────────
//  THE SNOOKER HALL — its sounds, made live with Web Audio through the site's Sound (audio.js), so the
//  site's mute and music switches apply. The hall is quiet: only an old wireless in the corner plays, softly.
//    • the table: the same cue, ball, cushion and pocket sounds as the pool room (a touch heavier);
//    • the hall (its own switch): a slow wall clock, a cough, a chair, a hushed murmur that grows while a
//      player takes their time, and polite applause for a good break;
//    • the referee (his own switch): calls the break as it builds, "Foul", the re-spotted black, and —
//      when a player has stood over the table too long and the murmur has crept up — "Shh… quiet, please."
//      He speaks through the browser's own voice (speechSynthesis), British English where there is one;
//      without a voice the hall still hushes.
// ─────────────────────────────────────────────────────────────
import { Sound } from '../audio.js';
import { PoolSound } from './sound.js';
import { makeJukebox } from './music.js';

const wireless = makeJukebox('hall', { vol: 0.6, radio: true });

const HALL_KEY = 'arcade:snooker-hall', REF_KEY = 'arcade:snooker-referee';
const rnd = Math.random;   // cosmetic only
const pref = (k) => { try { return localStorage.getItem(k) !== 'off'; } catch { return true; } };
const setPref = (k, on) => { try { localStorage.setItem(k, on ? 'on' : 'off'); } catch { /* private mode */ } };

// ── the referee's voice ──
let voice = null;
function pickVoice() {
  const all = globalThis.speechSynthesis?.getVoices?.() || [];
  voice = all.find((v) => /en-GB/i.test(v.lang) && /male|daniel|george|arthur|oliver/i.test(v.name)) || all.find((v) => /en-GB/i.test(v.lang)) || all.find((v) => /^en/i.test(v.lang)) || null;
}
try { pickVoice(); globalThis.speechSynthesis?.addEventListener?.('voiceschanged', pickVoice); } catch { /* no speech here */ }
function say(text, { rate = 0.92, pitch = 0.85, vol = 0.9 } = {}) {
  const ss = globalThis.speechSynthesis;
  if (!ss || Sound.muted || !HallSound.refOn) return false;
  try {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || 'en-GB'; u.rate = rate; u.pitch = pitch; u.volume = vol;
    ss.speak(u);
    return true;
  } catch { return false; }
}
const NUMBERS = ['nil', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** A number as a referee calls it ("one hundred and twenty-seven"). */
export function words(n) {
  if (n < 20) return NUMBERS[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${NUMBERS[n % 10]}` : '');
  const h = Math.floor(n / 100), r = n % 100;
  return `${NUMBERS[h]} hundred${r ? ` and ${words(r)}` : ''}`;
}

export const HallSound = {
  ...PoolSound,
  get muted() { return Sound.muted; },
  /** The cue ball set down in the D. */
  place() { if (!Sound.muted) Sound.tone({ freq: 160, to: 110, dur: 0.07, type: 'sine', vol: 0.12, partial: true }); },
  foul() { if (!Sound.muted) Sound.noise({ dur: 0.6, vol: 0.025, freq: 500, type: 'lowpass' }); },
  win() { applause(1); },
  // ── the wireless in the corner (the site's music switch): quiet old tunes of our own (music.js) ──
  get musicOn() { return Sound.musicOn; },
  setMusic(on) { Sound.setMusic(on); if (on) wireless.start(); else wireless.stop(); },
  startMusic() { wireless.start(); },

  // ── the hall ──
  get roomOn() { return pref(HALL_KEY); },
  setRoom(on) { setPref(HALL_KEY, on); if (on) hall.start(); else hall.stop(); },
  startRoom() { if (this.roomOn) hall.start(); },
  stopAll() { hall.stop(); wireless.stop(); globalThis.speechSynthesis?.cancel?.(); },
  /** Polite applause (0–1: a nice pot … a century). */
  applause(k) { applause(k); },
  /** How long the player has stood over this shot (s): the murmur creeps up; past the limit, "Shh… quiet, please." */
  waiting(s) { hall.restless = Math.max(0, Math.min(1, (s - 12) / 10)); },
  hush() {
    hall.restless = 0; hall.hushUntil = performance.now() + 9000;
    if (Sound.muted) return;
    // a long "shhh" from the referee's lips, then the words
    for (let i = 0; i < 7; i++) Sound.noise({ dur: 0.32, vol: 0.05 * Math.sin((i + 0.5) / 7 * Math.PI), freq: 3400 + i * 60, type: 'bandpass', delay: i * 0.12 });
    setTimeout(() => say('Quiet, please.', { rate: 0.85, pitch: 0.8, vol: 0.8 }), 900);
  },

  // ── the referee ──
  get refOn() { return pref(REF_KEY); },
  setRef(on) { setPref(REF_KEY, on); if (!on) globalThis.speechSynthesis?.cancel?.(); },
  /** The running break, as the referee calls it after each pot. */
  callBreak(n) { say(words(n)); },
  callFoul(pts) { say(`Foul. ${words(pts)}.`); },
  call(text) { say(text); },
};

function applause(k) {
  if (Sound.muted || !HallSound.roomOn) return;
  const claps = Math.round(18 + 110 * k), len = 1.2 + 2.2 * k;
  for (let i = 0; i < claps; i++) {
    const t = rnd() * len * (0.4 + 0.6 * rnd());
    Sound.noise({ dur: 0.018 + rnd() * 0.02, vol: (0.01 + rnd() * 0.02) * (1 - t / (len * 1.15)), freq: 1100 + rnd() * 1600, type: 'bandpass', delay: 0.1 + t, pan: rnd() * 1.6 - 0.8 });
  }
}

// ── the hall: a wall clock, the odd cough or chair, a hushed murmur ──
const hall = {
  on: false, timer: 0, murmur: null, next: 0, tick: 0, restless: 0, hushUntil: 0,
  start() {
    if (this.on) return;
    this.on = true;
    this.murmur ??= Sound.voice({ type: null, noise: true, filter: 'bandpass', q: 0.9 });
    this.next = performance.now() + 4000;
    this.timer = setInterval(() => this.step(), 250);
  },
  stop() { this.on = false; clearInterval(this.timer); this.murmur?.set({ vol: 0, hold: 0.3 }); },
  step() {
    if (document.hidden) return;
    const now = performance.now(), hushed = now < this.hushUntil;
    // the murmur: barely there, rising as the hall grows restless, dropping to nothing after "quiet, please"
    const vol = hushed ? 0.002 : 0.006 + 0.03 * this.restless;
    this.murmur.set({ cutoff: 380 + 120 * rnd() + 200 * this.restless, vol: Sound.muted ? 0 : vol, hold: hushed ? 0.6 : 0.5 });
    if (Sound.muted) return;
    // the clock on the wall: tick… tock, once a second
    this.tick++;
    if (this.tick % 4 === 0) {
      const tock = (this.tick / 4) % 2;
      Sound.tone({ freq: tock ? 1650 : 1900, dur: 0.018, type: 'sine', vol: 0.012, pan: -0.55, partial: true });
      Sound.noise({ dur: 0.012, vol: 0.006, freq: 5000, type: 'highpass', pan: -0.55 });
    }
    if (now > this.next && !hushed) {
      this.next = now + 6000 + rnd() * 12000;
      const pan = rnd() * 1.6 - 0.8, r = rnd();
      if (r < 0.4) cough(pan);
      else if (r < 0.7) {      // a chair creaks
        Sound.tone({ freq: 220 + rnd() * 120, to: 160 + rnd() * 80, dur: 0.3, type: 'sawtooth', vol: 0.006, pan, partial: true });
      } else if (r < 0.85) {   // a programme's pages
        Sound.noise({ dur: 0.25, vol: 0.012, freq: 3000, type: 'bandpass', pan });
      } else {                 // the door, far off
        Sound.tone({ freq: 90, to: 60, dur: 0.25, type: 'sine', vol: 0.03, pan, partial: true });
      }
    }
  },
};
function cough(pan) {
  const n = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    Sound.noise({ dur: 0.12, vol: 0.03, freq: 700 + rnd() * 300, type: 'bandpass', delay: i * 0.22, pan });
    Sound.tone({ freq: 140 + rnd() * 40, to: 100, dur: 0.1, type: 'sawtooth', vol: 0.008, delay: i * 0.22, pan, partial: true });
  }
}
