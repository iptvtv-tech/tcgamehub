// ─────────────────────────────────────────────────────────────
//  THE JUKEBOX PAGE (/jukebox/) — plays the tracks you own, one after another, on the jukebox machine.
//  Game tunes are synthesised live (they loop for ever, so the page moves on after TUNE_S seconds);
//  the Free Chiptunes are files that play to their end. Nothing is bought here: the Shop sells the music.
//  Remembers the last track, shuffle and repeat (setting 'jukebox'); never starts playing by itself.
// ─────────────────────────────────────────────────────────────
import { Tokens, inSeason } from './tokens.js';
import { ALBUMS, CHIP_CREDITS, XMAS_CREDITS, trackTitle } from './jukebox.js';
import { jukeboxMachine } from './jukebox-machine.js';
import { Store } from './storage.js';
import { Sound } from './audio.js';
import { siteChrome, esc } from './site.js';

siteChrome();

export const TUNE_S = 150;            // a game tune loops; after this long the next track takes over
const REPEATS = ['all', 'one', 'off'];
const $ = (id) => document.getElementById(id);
const saved = () => ({ id: null, shuffle: false, repeat: 'all', ...(Store.setting('jukebox') || {}) });
const save = (patch) => Store.setSetting('jukebox', { ...saved(), ...patch });

/** The tracks you own, album by album (the order the page lists them in). */
const mine = () => ALBUMS.flatMap((a) => a.tracks.filter((t) => Tokens.owns(t.id)));
/** In a list grouped by album, a game tune is named by its song, with the game beside it. */
const songOf = (t) => t.zone ? t.name.split(': ').slice(1).join(': ') || t.name : trackTitle(t);
const albumOfTrack = (t) => ALBUMS.find((a) => a.tracks.includes(t));

let MUSIC = null, cur = null, playing = false, startedAt = 0, timer = 0, ticker = 0, order = [], machine = null;

/** The play order: owned tracks in list order, or shuffled (the current one first) when shuffle is on. */
function makeOrder() {
  const list = mine().map((t) => t.id);
  if (!saved().shuffle) return (order = list);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  if (cur) { list.splice(list.indexOf(cur.id), 1); list.unshift(cur.id); }
  return (order = list);
}
const byId = (id) => ALBUMS.flatMap((a) => a.tracks).find((t) => t.id === id);

function stop() {
  clearTimeout(timer); clearInterval(ticker); timer = ticker = 0;
  Sound.stopMusic(); playing = false;
}
async function play(id) {
  const t = byId(id); if (!t || !Tokens.owns(id)) return;
  MUSIC ||= (await import('./jukebox-music.js')).MUSIC;
  stop();
  cur = t; playing = true; startedAt = performance.now(); save({ id });
  Sound.unlock();
  if (!Sound.musicOn) Sound.setMusic(true);           // pressing play is asking for music
  if (Sound.muted) Sound.setMuted(false);
  const rep = saved().repeat;
  if (t.file) {
    Sound.playFile(new URL(`../../${t.file}`, import.meta.url).href, { loop: rep === 'one', onEnd: () => step(1, true), gain: t.gain || 1 })
      .then((d) => { if (cur === t && d) cur.dur = d; })
      .catch(() => { if (cur === t) { stop(); show('That track would not load. Check your connection and try again.'); } });
  } else {
    Sound.startMusic(MUSIC[id]);
    if (rep !== 'one') timer = setTimeout(() => step(1, true), TUNE_S * 1000);
  }
  ticker = setInterval(clock, 500);
  show();
}
/** Next (+1) or previous (−1). `auto` = the track ended by itself: repeat 'off' stops at the end of the list. */
function step(dir, auto = false) {
  if (!order.length || !order.includes(cur?.id)) makeOrder();
  if (!order.length) return;
  const i = cur ? order.indexOf(cur.id) : -1;
  let j = i + dir;
  if (j >= order.length) { if (auto && saved().repeat === 'off') { stop(); return show(); } j = 0; }
  if (j < 0) j = order.length - 1;
  play(order[j]);
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function clock() {
  if (!playing || !cur) return ($('jb-time').textContent = '');
  const s = (performance.now() - startedAt) / 1000, len = cur.file ? cur.dur : TUNE_S;
  $('jb-time').textContent = len ? `${mmss(Math.min(s, len))} / ${mmss(len)}` : mmss(s);
}

function show(note = '') {
  const own = mine(), st = saved();
  machine ||= jukeboxMachine($('jb-machine'));
  machine.set(playing ? cur : null);
  $('jb-title').textContent = cur ? trackTitle(cur) : own.length ? 'Pick a track' : 'No music yet';
  $('jb-album').textContent = cur ? `${albumOfTrack(cur).name}${cur.by ? ` · ${cur.by}` : ''}` : '';
  const pb = document.querySelector('[data-jb="play"]');
  pb.textContent = playing ? '■' : '▶'; pb.setAttribute('aria-label', playing ? 'Stop' : 'Play');
  const sh = document.querySelector('[data-jb="shuffle"]'); sh.setAttribute('aria-pressed', String(!!st.shuffle)); sh.classList.toggle('on', !!st.shuffle);
  const rp = document.querySelector('[data-jb="repeat"]');
  rp.textContent = st.repeat === 'one' ? '🔂' : '🔁'; rp.classList.toggle('on', st.repeat !== 'off');
  rp.setAttribute('aria-label', `Repeat: ${st.repeat}`); rp.title = { all: 'Repeat all', one: 'Repeat this track', off: 'Repeat off' }[st.repeat];
  for (const b of document.querySelectorAll('.jb-controls .btn')) b.disabled = !own.length;
  $('jb-hint').textContent = note || (!own.length ? '' : !playing && cur ? 'Press ▶ to carry on where you left off.' : '');
  clock();

  $('jb-count').textContent = `${own.length} of ${ALBUMS.reduce((n, a) => n + a.tracks.length, 0)} tracks`;
  $('jb-mine').innerHTML = own.length ? ALBUMS.filter((a) => a.tracks.some((t) => Tokens.owns(t.id))).map((a) => `
    <h3 class="week-h">${esc(a.name)}${a.zone ? '' : ` <span class="muted small">${a.cassette ? '' : 'by '}${esc(a.by)}</span>`}</h3>
    <div class="tracks">${a.tracks.filter((t) => Tokens.owns(t.id)).map((t) => {
      const on = cur?.id === t.id;
      return `<button class="track jb-track${on ? ' on' : ''}${on && playing ? ' live' : ''}" data-track="${t.id}" aria-label="Play ${esc(trackTitle(t))}">
        <span class="play" aria-hidden="true">${on && playing ? '♪' : '▶'}</span><span class="tname">${esc(songOf(t))}</span>${t.zone ? `<span class="small muted">${esc(t.name.split(':')[0])}</span>` : ''}</button>`;
    }).join('')}</div>`).join('')
    : `<div class="jb-empty"><p><b>Your jukebox is empty.</b> Every game on TC Arcade has its own tune, and there are free chiptunes too.</p>
      <p class="muted small">Earn tokens by playing any game, then pick up tracks in the Shop. You can hear 15 seconds of any track there first.</p>
      <a class="btn primary" href="../shop/#sound">🎵 Browse music in the Shop</a></div>`;

  $('jb-shop').innerHTML = ALBUMS.filter((a) => !a.season || inSeason(a) || a.tracks.some((t) => Tokens.owns(t.id))).map((a) => {
    const have = a.tracks.filter((t) => Tokens.owns(t.id)).length, n = a.tracks.length;
    return `<a class="jb-album${have === n ? ' owned' : ''}" href="../shop/#sound/${a.id}"><b>${esc(a.name)}</b>
      <span class="small muted">${have === n ? '✓ All yours' : `${have} of ${n} yours · ${n - have} in the Shop`}</span>
      <span class="meter"><i style="width:${Math.round(100 * have / n)}%"></i></span></a>`;
  }).join('');
}

document.addEventListener('click', (e) => {
  const tr = e.target.closest('[data-track]');
  if (tr) { if (cur?.id === tr.dataset.track && playing) { stop(); show(); } else play(tr.dataset.track); return; }
  const b = e.target.closest('[data-jb]'); if (!b) return;
  const act = b.dataset.jb, st = saved();
  if (act === 'play') { if (playing) { stop(); show(); } else if (cur && Tokens.owns(cur.id)) play(cur.id); else step(1); }
  else if (act === 'next') step(1);
  else if (act === 'prev') step(-1);
  else if (act === 'shuffle') { save({ shuffle: !st.shuffle }); makeOrder(); show(); }
  else if (act === 'repeat') {
    save({ repeat: REPEATS[(REPEATS.indexOf(st.repeat) + 1) % REPEATS.length] });
    // a game tune that's on picks up the new mode at once (a chiptune file from its next play)
    if (playing && !cur.file) { clearTimeout(timer); timer = saved().repeat === 'one' ? 0 : setTimeout(() => step(1, true), Math.max(1000, TUNE_S * 1000 - (performance.now() - startedAt))); }
    show();
  }
});

// a track picked last visit (and still owned) is ready to resume; nothing plays until asked
{ const last = byId(saved().id); if (last && Tokens.owns(last.id)) cur = last; }
makeOrder();
$('jb-credits').textContent = `${CHIP_CREDITS} ${XMAS_CREDITS}`;
show();
