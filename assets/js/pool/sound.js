// ─────────────────────────────────────────────────────────────
//  POOL — the sounds of the room, all made live with Web Audio through the site's Sound (audio.js), so
//  the site's mute and music switches apply:
//    • the table: the cue's tip on the ball, ball on ball (louder the harder), cushions, a ball rattling
//      down a pocket, the cue ball being set down;
//    • the room (its own switch): a low murmur of people talking, other tables clacking far off, a glass
//      now and then;
//    • the jukebox (the site's music switch): three back-room tunes of our own, one after another
//      (music.js): a slow swing, a blues shuffle and a soul groove.
// ─────────────────────────────────────────────────────────────
import { Sound } from '../audio.js';
import { makeJukebox } from './music.js';

const ROOM_KEY = 'arcade:pool-room';
const rnd = Math.random;   // cosmetic only
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

export const PoolSound = {
  get muted() { return Sound.muted; },
  unlock() { Sound.unlock(); },
  /** The tip meets the cue ball (power 0–1). */
  strike(p) {
    if (Sound.muted) return;
    Sound.noise({ dur: 0.035, vol: 0.12 + 0.35 * p, freq: 3200, type: 'bandpass' });
    Sound.tone({ freq: 1300 + 500 * p, to: 700, dur: 0.05, type: 'triangle', vol: 0.06 + 0.12 * p, partial: true });
  },
  /** Two balls meet (speed in mm/s). */
  click(speed, pan = 0) {
    if (Sound.muted || speed < 25) return;
    const v = clamp(speed / 4500, 0.02, 1);
    const f = 2500 + rnd() * 500;
    Sound.tone({ freq: f, dur: 0.025 + 0.03 * v, type: 'sine', vol: 0.05 + 0.4 * v, attack: 0.001, pan, partial: true });
    Sound.tone({ freq: f * 1.52, dur: 0.02 + 0.02 * v, type: 'sine', vol: 0.03 + 0.18 * v, attack: 0.001, pan, partial: true });
    Sound.noise({ dur: 0.02, vol: 0.05 + 0.2 * v, freq: 4500, type: 'highpass', pan });
  },
  /** A ball off a cushion. */
  cushion(speed, pan = 0) {
    if (Sound.muted || speed < 60) return;
    const v = clamp(speed / 4000, 0.03, 1);
    Sound.noise({ dur: 0.09, vol: 0.08 + 0.35 * v, freq: 420, to: 160, type: 'lowpass', pan });
    Sound.tone({ freq: 120, to: 70, dur: 0.09, type: 'sine', vol: 0.05 + 0.2 * v, pan, partial: true });
  },
  /** Down a pocket: the jaws, a rattle, then the drop into the return. */
  pocket(pan = 0) {
    if (Sound.muted) return;
    Sound.noise({ dur: 0.1, vol: 0.25, freq: 900, to: 250, type: 'lowpass', pan });
    for (let i = 0; i < 3; i++) Sound.tone({ freq: 1100 + rnd() * 700, dur: 0.03, type: 'sine', vol: 0.06 - i * 0.015, delay: 0.06 + i * 0.05 + rnd() * 0.02, pan, partial: true });
    Sound.tone({ freq: 95, to: 55, dur: 0.18, type: 'sine', vol: 0.22, delay: 0.16, pan, partial: true });
    Sound.noise({ dur: 0.25, vol: 0.06, freq: 600, to: 200, type: 'lowpass', delay: 0.2, pan });
  },
  /** The cue ball set down on the cloth (ball in hand). */
  place() { if (!Sound.muted) Sound.tone({ freq: 180, to: 120, dur: 0.06, type: 'sine', vol: 0.12, partial: true }); },
  /** A foul or a loss: a low groan from the room; a win: a little cheer of clinks. */
  foul() { if (!Sound.muted) Sound.tone({ freq: 196, to: 147, dur: 0.35, type: 'triangle', vol: 0.08, partial: true }); },
  win() { if (!Sound.muted) [0, 4, 7, 12].forEach((s, i) => Sound.tone({ freq: midi(72 + s), dur: 0.25, type: 'sine', vol: 0.08, delay: i * 0.08, partial: true })); },

  // ── the room ──
  get roomOn() { try { return localStorage.getItem(ROOM_KEY) !== 'off'; } catch { return true; } },
  setRoom(on) { try { localStorage.setItem(ROOM_KEY, on ? 'on' : 'off'); } catch { /* private mode */ } if (on) room.start(); else room.stop(); },
  startRoom() { if (this.roomOn) room.start(); },

  // ── the jukebox ──
  get musicOn() { return Sound.musicOn; },
  setMusic(on) { Sound.setMusic(on); if (on) jukebox.start(); },
  startMusic() { jukebox.start(); },
  stopAll() { jukebox.stop(); room.stop(); },
};

// ── the room: murmur, far-off tables, glasses ──
const room = {
  on: false, timer: 0, murmur: null, next: 0,
  start() {
    if (this.on) return;
    this.on = true;
    this.murmur ??= Sound.voice({ type: null, noise: true, filter: 'bandpass', q: 0.7 });
    let t = 0;
    this.timer = setInterval(() => {
      if (document.hidden) return;
      t += 0.25;
      // voices rise and fall
      const swell = 0.5 + 0.3 * Math.sin(t * 0.37) + 0.2 * Math.sin(t * 1.13 + 1);
      this.murmur.set({ cutoff: 340 + 160 * Math.sin(t * 0.7) + rnd() * 120, vol: 0.022 + 0.018 * swell, hold: 0.4 });
      if (performance.now() > this.next) {
        this.next = performance.now() + 2500 + rnd() * 7000;
        if (Sound.muted) return;
        const pan = rnd() * 1.6 - 0.8;
        if (rnd() < 0.78) {      // another table: a break or a couple of balls, far away
          const n = rnd() < 0.2 ? 6 : 1 + Math.floor(rnd() * 3);
          for (let i = 0; i < n; i++) Sound.tone({ freq: 2400 + rnd() * 600, dur: 0.03, type: 'sine', vol: 0.012 + rnd() * 0.012, delay: i * (0.05 + rnd() * 0.25), pan, partial: true });
        } else {                 // a glass set down
          Sound.tone({ freq: 3100 + rnd() * 400, dur: 0.18, type: 'sine', vol: 0.012, pan, partial: true });
          Sound.tone({ freq: 4700 + rnd() * 400, dur: 0.12, type: 'sine', vol: 0.007, delay: 0.01, pan, partial: true });
        }
      }
    }, 250);
  },
  stop() { this.on = false; clearInterval(this.timer); },
};

// ── the jukebox: three tunes of our own (music.js) ──
const jukebox = makeJukebox('pool');
