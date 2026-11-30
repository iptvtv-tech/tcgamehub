#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECK RAYCAST SHARP — the first-person engine's picture size on touch screens (raycast-hd.js,
//  used by Crypt of Crowns, Crown Heist and Dungeon Escape):
//    • a touch screen starts a quarter smaller (360 → 270 columns; LOW 240 → 180), a desktop full;
//    • three seconds over 50 fps make it sharp (full size), remembered on the device;
//    • two seconds under 40 fps while sharp put it back, and it doesn't try again for a week;
//    • a phone that was sharp last time starts sharp; a fall-back over a week old is retried;
//    • pauses and tab switches (gaps over a quarter of a second) don't count; desktops never change.
//  Run by tools/test-all.mjs (every tools/check-*.mjs is).
// ─────────────────────────────────────────────────────────────
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

// a browser stand-in: canvases, storage, and a touch screen or not
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.document = { createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }) };
async function engine(touch) {
  Object.defineProperty(globalThis, 'navigator', { value: { maxTouchPoints: touch ? 5 : 0 }, configurable: true, writable: true });   // Node 21+ has its own navigator
  return (await import(`../assets/js/raycast-hd.js?touch=${touch}&n=${Math.random()}`)).HDRaycaster;
}
const view = { x: 0, y: 0, w: 480, h: 360 };
/** Feed `secs` seconds of frames at `fps`. */
const run = (rc, fps, secs) => { for (let i = 0; i < Math.round(fps * secs); i++) rc.pace(1 / fps); };

const Touch = await engine(true), Desk = await engine(false);
{
  store.clear();
  const rc = new Touch(view);
  check(rc.rw === 270, `a touch screen starts at 270 columns (got ${rc.rw})`);
  rc.setRes(240); check(rc.rw === 180, `LOW on a touch screen: 180 columns (got ${rc.rw})`); rc.setRes(360);
  run(rc, 60, 2);
  check(rc.rw === 270, 'two seconds at 60 fps: still the reduced picture');
  run(rc, 60, 1);
  check(rc.rw === 360 && rc.sharp && store.get('arcade:raycast-sharp') === '1', `the third second at 60 fps: sharp, 360 columns, remembered (got ${rc.rw}, ${store.get('arcade:raycast-sharp')})`);
  rc.setRes(240); check(rc.rw === 240, 'sharp on LOW: 240 columns'); rc.setRes(360);
  run(rc, 30, 1);
  check(rc.rw === 360, 'one second at 30 fps: still sharp');
  run(rc, 30, 1);
  const saved = store.get('arcade:raycast-sharp');
  check(rc.rw === 270 && !rc.sharp && /^0:\d+$/.test(saved), `two seconds under 40 fps: back to 270, remembered (got ${rc.rw}, ${saved})`);
  run(rc, 60, 5);
  check(rc.rw === 270, 'after falling back it does not try again in the same session');
  const next = new Touch(view);
  run(next, 60, 5);
  check(next.rw === 270, 'nor on the next visit within the week');
  store.set('arcade:raycast-sharp', `0:${Date.now() - 8 * 86400000}`);
  const later = new Touch(view);
  run(later, 60, 3);
  check(later.rw === 360, 'a fall-back over a week old is tried again');
  store.set('arcade:raycast-sharp', '1');
  check(new Touch(view).rw === 360, 'a phone that was sharp last time starts sharp');
}
{
  store.clear();
  const rc = new Touch(view);
  for (let i = 0; i < 40; i++) rc.pace(0.4);                             // pauses: never counted
  run(rc, 60, 2);
  check(rc.rw === 270, 'gaps over a quarter of a second are not counted as frames');
  run(rc, 60, 1);
  check(rc.rw === 360, 'then the third good second makes it sharp');
}
{
  store.clear();
  const rc = new Desk(view);
  check(rc.rw === 360, `a desktop starts full size (got ${rc.rw})`);
  run(rc, 20, 5); run(rc, 144, 5);
  check(rc.rw === 360 && !store.has('arcade:raycast-sharp'), 'a desktop never changes and saves nothing');
}

if (fails.length) { console.log(`✗ check-raycast-sharp: ${fails.length} problem(s)`); for (const f of fails) console.log(`    ${f}`); process.exit(1); }
console.log('✓ check-raycast-sharp — touch screens start a quarter smaller, go sharp after three seconds over 50 fps and back after two under 40 (no retry for a week), remembered per device; pauses ignored; desktops untouched');
