// Runs inside retro-vault/player.html (an iframe on the Retro Vault page).
// One emulator per frame load: the Vault reloads the frame to switch games.
//
//  ?game=<id>          → play a hosted ROM from the catalogue
//  ?byor=1&system=<s>  → wait for the parent page to post the visitor's own File
//  &resume=1           → carry on from where this game was left (its "auto" save)
//
// The visitor's ROM is handed over with postMessage (same site only) and given to
// EmulatorJS as a File: it is never uploaded anywhere.
//
// Saves (retro-saves.js, this browser only): the game is saved by itself when it is left, every
// minute, and when the phone switches to another app; the page's Save / Load buttons ask for
// the other slot with { retro: 'save' | 'load', slot }.
import { GAMES, SYSTEMS } from './retro-catalogue.js';
import { Store } from './storage.js';
import { buildTouchControls } from './retro-touch.js';
import { RetroSaves } from './retro-saves.js';

// Phones and tablets get our own touch controls instead of the emulator's.
const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
// Shape of each console's picture, so the screen area fits it on phones.
const ASPECT = { nes: '4 / 3', snes: '4 / 3', gb: '10 / 9', gba: '3 / 2', segaMD: '4 / 3', segaMS: '4 / 3', segaGG: '10 / 9', atari2600: '4 / 3', mame: '4 / 3' };

// Big screen makes this frame as wide as the phone; then the touch buttons keep 26 px from its edges.
const edge = () => {
  let full = true;
  try { full = innerWidth >= parent.innerWidth - 2; } catch { /* not framed by the Vault */ }
  document.body.classList.toggle('edge', full);
};
edge();
addEventListener('resize', edge);

// EmulatorJS asks its own website whether a newer version exists. This frame never talks to other
// websites (the page's rules block it anyway), so answer "not found" here instead of a failed fetch.
const realFetch = window.fetch.bind(window);
window.fetch = (input, init) => (String(input?.url ?? input).startsWith('https://cdn.emulatorjs.org/')
  ? Promise.resolve(new Response(null, { status: 404 }))
  : realFetch(input, init));

const params = new URLSearchParams(location.search);
const idle = document.getElementById('idle');
const say = (html, isErr) => { idle.hidden = false; idle.innerHTML = `<div class="${isErr ? 'err' : ''}">${html}</div>`; };

// Two players on one keyboard: player 1 moves to the left of the keyboard, player 2 takes the arrows.
// The emulator matches key codes. Indexes are the RetroPad's: 0 B, 1 Y, 2 Select, 3 Start, 4–7 up/down/left/right,
// 8 A, 9 X, 10 L, 11 R. Gamepad buttons (value2) are kept, and player 2's gamepad gets the same buttons as player 1's.
const TWO_P = [
  { 4: 87, 5: 83, 6: 65, 7: 68, 0: 70, 8: 71, 1: 82, 9: 84, 2: 49, 3: 50, 10: 81, 11: 69 },        // W S A D, F G, R T, 1 2, Q E
  { 4: 38, 5: 40, 6: 37, 7: 39, 0: 188, 8: 190, 1: 75, 9: 76, 2: 191, 3: 13, 10: 219, 11: 221 },  // arrows, , . K L / Enter [ ]
];
let onePlayerKeys = null;   // the usual layout, put back when two players goes off
function setPlayers(n) {
  const emu = window.EJS_emulator;
  if (!emu?.controls) return;
  if (n === 2) {
    if (!onePlayerKeys) onePlayerKeys = JSON.parse(JSON.stringify(emu.controls));
    const pad = (i) => onePlayerKeys[0]?.[i]?.value2;
    TWO_P.forEach((keys, p) => {
      emu.controls[p] = {};
      for (let i = 0; i < 30; i++) {
        const c = {};
        if (keys[i]) c.value = keys[i];
        const g = p === 0 ? pad(i) : (onePlayerKeys[1]?.[i]?.value2 || pad(i));
        if (g) c.value2 = g;
        emu.controls[p][i] = c;
      }
    });
  } else if (onePlayerKeys) { emu.controls = onePlayerKeys; onePlayerKeys = null; }
}
const twoPlayers = () => { try { return localStorage.getItem('arcade:retro-players') === '2'; } catch { return false; } };

const tell = (msg) => { try { parent.postMessage(msg, location.origin); } catch { /* not framed */ } };
let saveId = null;      // what this game's saves are kept under
let playing = false;    // the emulator has started
let lastAuto = 0;

/** Save the emulator's state into a slot ('auto' or 'slot'). Resolves true when it's stored. */
async function saveTo(slot, title) {
  const emu = window.EJS_emulator;
  if (!playing || !saveId || !emu?.gameManager?.supportsStates?.()) return false;
  let state;
  try { state = emu.gameManager.getState(); } catch { return false; }
  if (slot === 'auto') lastAuto = Date.now();
  return RetroSaves.put(`${slot}:${saveId}`, { state, at: Date.now(), title });
}
async function loadFrom(slot) {
  const emu = window.EJS_emulator;
  if (!playing || !saveId) return false;
  const saved = await RetroSaves.get(`${slot}:${saveId}`);
  if (!saved?.state) return false;
  try { emu.gameManager.loadState(saved.state); return true; } catch { return false; }
}

function start({ system, gameUrl, gameName, id, resume }) {
  saveId = id;
  if (!SYSTEMS[system]) { say('That system isn\'t supported here.', true); return; }
  idle.hidden = true;
  document.documentElement.style.setProperty('--ar', ASPECT[system] || '4 / 3');
  if (TOUCH) {
    document.body.classList.add('touch');
    const pad = document.getElementById('pad');
    let woke = false;
    buildTouchControls(pad, system, (index, down) => {
      const emu = window.EJS_emulator;
      if (!woke) { woke = true; wakeAudio(emu); }   // the first press counts as the tap iPhones need for sound
      try { emu?.gameManager?.simulateInput(0, index, down ? 1 : 0); } catch { /* game not ready yet */ }
    });
  }
  const muted = Store.setting('muted') === true;
  Object.assign(window, {
    EJS_player: '#game',
    EJS_core: system,
    EJS_gameUrl: gameUrl,
    EJS_gameName: gameName,
    EJS_pathtodata: '../vendor/emulatorjs/',
    EJS_language: 'en-US',
    EJS_color: '#22d3ee',
    EJS_backgroundColor: '#05050f',
    EJS_startOnLoaded: true,
    EJS_volume: muted ? 0 : 0.5,
    EJS_threads: false,
    // Netplay would connect to another website, so it's switched off. The emulator's own save/load
    // buttons are hidden: the page has bigger ones (with the same saves on a phone and a computer),
    // and the page's Stop replaces "exit".
    EJS_Buttons: { netplay: false, saveState: false, loadState: false, exitEmulation: false },
    // Save states stay in this browser (not a file download), and in-game saves (µCity's city,
    // for example) are written every 30 seconds as well as when the game is closed.
    EJS_defaultOptions: { 'save-state-location': 'browser', 'save-save-interval': '30' },
  });
  // EmulatorJS shows "undefined" as the title of its "tap to resume" pop-up (empty text
  // isn't translated). Patch the text helper so that pop-up reads cleanly.
  window.EJS_ready = () => {
    const emu = window.EJS_emulator;
    if (!emu || emu.__vaultPatched) return;
    const orig = emu.localization.bind(emu);
    emu.localization = (text, log) => {
      if (text === 'Click to resume Emulator') return '▶ Tap to play';
      return orig(text, log) ?? '';
    };
    emu.__vaultPatched = true;
  };
  window.EJS_onGameStart = async () => {
    const emu = window.EJS_emulator;
    if (TOUCH) { try { emu.toggleVirtualGamepad(false); } catch { /* ignore */ } }
    playing = true;
    if (!TOUCH && twoPlayers()) setPlayers(2);
    let resumed = false;
    if (resume) {
      await new Promise((r) => setTimeout(r, 300));   // let the core settle before swapping its state in
      resumed = await loadFrom('auto');
      if (resumed) { try { emu.displayMessage('Welcome back!', 2500); } catch { /* ignore */ } }
    }
    const canSave = !!emu?.gameManager?.supportsStates?.();
    tell({ retro: 'started', gameName, resumed, canSave });
    if (canSave) {
      setInterval(() => { if (!document.hidden && !emu.paused) saveTo('auto', gameName); }, 60000);
      // a phone switching apps may never come back: save then (and when the frame is closed)
      document.addEventListener('visibilitychange', () => { if (document.hidden) saveTo('auto', gameName); });
      addEventListener('pagehide', () => { if (Date.now() - lastAuto > 1500) saveTo('auto', gameName); });
    }
  };
  const s = document.createElement('script');
  s.src = '../vendor/emulatorjs/loader.js';
  s.onerror = () => say('The emulator files are missing. Please try again later.', true);
  document.body.appendChild(s);
}

/** iPhones keep game sound muted until a tap; resume it from our own button presses too. */
function wakeAudio(emu) {
  try { emu?.Module?.AL?.currentCtx?.sources?.forEach((src) => src.gain?.context?.resume?.()); } catch { /* ignore */ }
}

// The page's Save / Load buttons, and "save before I close you" when it switches games or stops.
window.addEventListener('message', async (e) => {
  if (e.origin !== location.origin || e.source !== parent || !e.data) return;
  const { retro, slot } = e.data;
  if (retro === 'players') { if (playing) setPlayers(e.data.n === 2 ? 2 : 1); return; }
  if (slot !== 'auto' && slot !== 'slot') return;
  const name = window.EJS_gameName || '';
  if (retro === 'save') {
    const ok = await saveTo(slot, name);
    if (slot === 'slot') { try { window.EJS_emulator.displayMessage(ok ? 'Saved' : 'Couldn\'t save', 1500); } catch { /* ignore */ } }
    tell({ retro: 'saved', slot, ok });
  } else if (retro === 'load') {
    const ok = await loadFrom(slot);
    try { window.EJS_emulator.displayMessage(ok ? 'Loaded' : 'Nothing saved yet', 1500); } catch { /* ignore */ }
    tell({ retro: 'loaded', slot, ok });
  }
});

const resume = params.get('resume') === '1';
const id = params.get('game');
if (id) {
  const g = GAMES.find((x) => x.id === id && x.host === 'hosted');
  // ROM paths are relative to retro-vault/, which is where this frame lives
  if (g) start({ system: g.system, gameUrl: new URL(g.rom, location.href).href, gameName: g.title, id: g.id, resume });
  else say('That game isn\'t in the Vault.', true);
} else if (params.get('byor')) {
  say('<p>Waiting for your ROM…</p>');
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.retro !== 'rom') return;
    const { file, system } = e.data;
    if (!(file instanceof File)) return;
    start({ system, gameUrl: file, gameName: file.name.replace(/\.[^.]+$/, ''), id: RetroSaves.ownId(system, file.name), resume });
  });
  tell({ retro: 'ready' });
}
