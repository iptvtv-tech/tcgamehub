// ─────────────────────────────────────────────────────────────
//  DUEL MUSIC — quiet table music for the two-player Classics, written for TC Arcade: a soft pad, a
//  bass, a light arpeggio and each game's own melody, played on the Web Audio clock (Sound.tone). Every
//  game has its own tune (chords, melody, tempo, voice) in its game.js. The 🎵 button switches it on and
//  off; the choice is the site's one Music setting (Sound.musicOn), so the arcade games follow it too.
//
//  tune = { bpm, chords: [[midi…] one per bar], melody: [midi | 0 …, 8 per bar, loops], lead: 'sine' |
//           'triangle' | 'square', bell (a struck-glass overtone), arp: [chord index or -1 …, 8], swing }
// ─────────────────────────────────────────────────────────────
import { Sound } from './audio.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function tableMusic(tune, btn) {
  let on = false, timer = 0, step = 0, next = 0;
  const T = { bpm: 96, lead: 'triangle', arp: [0, -1, 1, -1, 2, -1, 1, -1], swing: 0, ...tune };
  const tone = (o) => Sound.tone({ partial: true, ...o });
  function tick() {
    const now = Sound.now();
    if (now === null) return;                                  // audio not running yet (no tap so far)
    const eighth = 60 / T.bpm / 2;
    if (next < now - eighth) { next = now + 0.05; }            // after a sleeping tab, start again cleanly
    while (next < now + 0.25) {
      const bar = Math.floor(step / 8) % T.chords.length, s = step % 8, chord = T.chords[bar];
      const d = next - now + (s % 2 ? T.swing * eighth : 0);
      if (s === 0) for (const n of chord) tone({ freq: hz(n), dur: eighth * 7.5, type: 'sine', vol: 0.012, delay: d, attack: 0.25 });
      if (s === 0 || s === 4) tone({ freq: hz(chord[0] - 12), dur: eighth * 3.4, type: 'triangle', vol: 0.05, delay: d, attack: 0.01 });
      const a = T.arp[s];
      if (a >= 0) tone({ freq: hz(chord[a % chord.length] + 12 + (a >= chord.length ? 12 : 0)), dur: eighth * 0.9, type: 'sine', vol: 0.014, delay: d, attack: 0.004 });
      const m = T.melody?.length ? T.melody[step % T.melody.length] : 0;
      if (m) {
        tone({ freq: hz(m), dur: eighth * 1.7, type: T.lead, vol: T.lead === 'square' ? 0.012 : 0.03, delay: d, attack: 0.01 });
        if (T.bell) tone({ freq: hz(m) * 2.76, dur: eighth * 0.7, type: 'sine', vol: 0.006, delay: d, attack: 0.002 });
      }
      next += eighth; step++;
    }
  }
  const label = () => {
    if (!btn) return;
    btn.textContent = Sound.musicOn ? '🎵 Music on' : '🔈 Music off';
    btn.setAttribute('aria-pressed', String(Sound.musicOn));
  };
  let want = false;
  const self = {
    /** Play while a game is under way (and the player has music on); stop when it ends. */
    play(yes) {
      want = yes;
      const go = yes && Sound.musicOn && !!T.chords?.length;
      if (go === on) return;
      on = go;
      if (on) { step = 0; next = 0; Sound.unlock(); timer = setInterval(tick, 60); } else { clearInterval(timer); timer = 0; }
    },
    get playing() { return on; },
  };
  if (btn) {
    btn.onclick = () => { Sound.setMusic(!Sound.musicOn); label(); self.play(want); };
    label();
  }
  return self;
}
