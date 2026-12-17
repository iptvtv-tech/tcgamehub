#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET RULES CHECK — node classics/battle-fleet/check.mjs
//    1 · fleets: five ships 5, 4, 3, 3, 2 long, inside the sea, never overlapping; a layout survives its
//        text; random fleets are always legal; the fingerprint is SHA-256 (checked against known values)
//    2 · on one device: both fleets placed (side 0 then side 1), then shots alternate; a miss, a hit, and
//        the last square of a ship sinks it and shows all of it; sinking all five wins; a square can't be
//        fired at twice
//    3 · online: a shot waits for its answer; only the device with the fleet works the answer out; the
//        other device accepts only an answer that fits what it has seen; the answer that sinks the last
//        ship must show the fleet, and the fleet must match the fingerprint and every earlier answer
//    4 · whole games: online (two devices, each with one fleet, swapping turns as text) and on one device
//        give the same shots, answers and winner
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
let a = 7;
const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
const S = R.unsq;

// 1
check(R.sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'SHA-256 of "abc"');
check(R.sha256('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'SHA-256 of ""');
check(R.sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq') === '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1', 'SHA-256 across two blocks');
check(!R.makeFleet([{ start: S('j10'), dir: 'h' }, { start: 0, dir: 'v' }, { start: 2, dir: 'v' }, { start: 4, dir: 'v' }, { start: 6, dir: 'v' }]), 'a ship off the edge is refused');
check(!R.makeFleet([{ start: 0, dir: 'h' }, { start: 1, dir: 'v' }, { start: 20, dir: 'h' }, { start: 30, dir: 'h' }, { start: 40, dir: 'h' }]), 'overlapping ships are refused');
check(!R.makeFleet([{ start: 0, dir: 'h' }]), 'a fleet of one is refused');
for (let k = 0; k < 500; k++) {
  const f = R.randomFleet(rnd);
  if (!check(f && f.length === 5 && f.map((s) => s.size).join() === '5,4,3,3,2' && new Set(f.flatMap((s) => s.cells)).size === 17, `random fleet ${k}`)) break;
  const back = R.parseLayout(R.layoutText(f));
  if (!check(back && back.map((s) => s.cells.join()).join('|') === f.map((s) => s.cells.join()).join('|'), `layout text ${k}`)) break;
}
check(R.sq(0) === 'a10' && R.sq(99) === 'j1' && S('a10') === 0 && S('j1') === 99 && S('k1') === -1 && S('a11') === -1 && S('a0') === -1, 'square names');

// 2
{
  const f0 = R.randomFleet(rnd), f1 = R.parseLayout('a10h.a9h.a8h.a7h.a6h');
  const s = R.start();
  check(R.moves(s).length === 0 && s.phase === 'setup', 'no shots before the fleets are placed');
  R.play(s, { fleet: f0 }); check(s.turn === 1 && s.phase === 'setup', 'side 1 places next');
  R.play(s, { fleet: f1 }); check(s.turn === 0 && s.phase === 'play' && R.moves(s).length === 100, 'then side 0 fires');
  const shoot = (i) => { const t = s.turn; const info = R.play(s, { fire: i }); s.turn = t; return info; };   // side 0 only
  check(shoot(S('j1')).res === 'M' && s.seen[0][S('j1')] === R.MISS, 'a miss');
  let threw = false; try { R.play(s, { fire: S('j1') }); } catch { threw = true; }
  check(threw && !R.moves(s).some((m) => m.fire === S('j1')), 'no second shot at a square');
  check(shoot(S('a6')).res === 'H' && s.seen[0][S('a6')] === R.HIT, 'a hit');
  const sunk = shoot(S('b6'));
  check(sunk.res === 'S' && sunk.ship === 4 && sunk.cells.join() === [S('a6'), S('b6')].join() && s.seen[0][S('a6')] === R.SUNK, 'the last square sinks the ship and shows it');
  for (const row of [10, 9, 8, 7]) for (let c = 0; c < R.SIZES[10 - row]; c++) if (!R.result(s)) shoot(S('abcde'[c] + row));
  check(R.result(s) === 'win0' && s.sunk[0].length === 5 && R.moves(s).length === 0, 'all five sunk wins');
  // turns alternate
  const t = R.start(); R.play(t, { fleet: f0 }); R.play(t, { fleet: f1 });
  R.play(t, { fire: 55 }); check(t.turn === 1, 'a shot passes the turn');
}

// 3 + 4 · whole games: one device, and two devices online
function devices(f0, f1, salt0, salt1) {
  const mk = () => R.start({ online: true });
  const d = [mk(), mk()], solo = R.start();
  R.play(solo, { fleet: f0 }); R.play(solo, { fleet: f1 });
  const commits = [R.fingerprint(f0, salt0), R.fingerprint(f1, salt1)];
  const mine = [{ fleet: f0, salt: salt0 }, { fleet: f1, salt: salt1 }];
  // the setup turns, as text
  for (const side of [0, 1]) for (const k of [0, 1]) {
    const step = R.parse(d[k], `c${commits[side]}`, k === side ? mine[side] : null);
    R.play(d[k], step);
  }
  return { d, solo, commits, mine };
}
for (let g = 0; g < 40; g++) {
  const f0 = R.randomFleet(rnd), f1 = R.randomFleet(rnd);
  const { d, solo } = devices(f0, f1, 'salt' + g + 'aa', 'pepper' + g + 'b');
  check(d[0].fleets[0] && !d[0].fleets[1] && d[1].fleets[1] && !d[1].fleets[0], `game ${g}: each device sees only its own fleet`);
  let turns = 0, bad = false;
  while (!R.result(d[0]) && turns < 400 && !bad) {
    const side = d[0].turn, dev = d[side];
    // this device's turn: answer the last shot (if owed), then fire
    const steps = [];
    if (dev.owe && dev.owe.side === side) { const r = R.moves(dev)[0]; steps.push(r); R.play(dev, r); }
    if (!R.result(dev)) {
      const l = R.moves(dev).filter((m) => m.fire !== undefined);
      const m = l[Math.floor(rnd() * l.length)];
      steps.push(m); R.play(dev, m);
      R.play(solo, { fire: m.fire });
    }
    const text = steps.map(R.enc);
    // the other device reads the turn as text
    const other = d[1 - side];
    for (const t of text) {
      const st = R.parse(other, t, null);
      if (!check(st, `game ${g}: the other device refused "${t}"`)) { bad = true; break; }
      R.play(other, st);
    }
    turns++;
  }
  check(R.result(d[0]) && R.result(d[0]) === R.result(d[1]) && R.result(d[0]) === R.result(solo), `game ${g}: winners ${R.result(d[0])} / ${R.result(d[1])} / one device ${R.result(solo)}`);
  check(JSON.stringify(R.shared(d[0])) === JSON.stringify(R.shared(d[1])), `game ${g}: the two devices disagree`);
  check(d[0].seen.join() === solo.seen.join() && d[0].sunk.map((x) => x.map((y) => y.id).join()).join() === solo.sunk.map((x) => x.map((y) => y.id).join()).join(), `game ${g}: online and one-device games differ`);
}
// lies are refused
{
  const f0 = R.randomFleet(rnd), f1 = R.parseLayout('a10h.a9h.a8h.a7h.a6h');
  const { d, commits } = devices(f0, f1, 'aaaaaa', 'bbbbbb');
  const fire = (dev, cell) => { const m = { fire: cell }; R.play(d[0], m); R.play(d[1], R.parse(d[1], R.enc(m))); };
  fire(0, S('a6'));                                  // a hit on the patrol boat
  check(d[1].owe.text === 'rH', `the device with the fleet works out the answer (${d[1].owe.text})`);
  check(R.parse(d[0], 'rH') && R.parse(d[0], 'rM'), 'the other device takes a hit or a miss it cannot check yet');
  check(!R.parse(d[0], 'rS4a6h'), 'a ship sunk by one hit when it is two long is refused');
  check(!R.parse(d[0], 'rS0a6h'), 'a big ship sunk by one shot is refused');
  check(!R.parse(d[1], 'rM'), 'the device with the fleet takes only the true answer');
  // play a game to the answer that sinks the last ship, then try a shown fleet that doesn't fit
  const g2 = devices(f0, f1, 'aaaaaa', 'bbbbbb');
  const [A, B] = g2.d;
  const targets = [].concat(...f1.map((x) => x.cells)), spare = [...Array(100).keys()].filter((i) => !targets.includes(i));
  let final = null, k = 0;
  while (!final) {
    const shot = { fire: targets[k++] };
    R.play(A, shot); R.play(B, R.parse(B, R.enc(shot)));
    const ans = R.moves(B)[0];
    if (ans.report.includes('=')) { final = ans.report; break; }
    R.play(B, ans); R.play(A, R.parse(A, ans.report));
    const back = { fire: spare[k] };
    R.play(B, back); R.play(A, R.parse(A, R.enc(back)));
    const a2 = R.moves(A)[0]; R.play(A, a2); R.play(B, R.parse(B, a2.report));
  }
  check(R.parse(R.clone(A), final), 'the honest last answer, with its fleet, is taken');
  check(!R.parse(R.clone(A), final.replace(/:bbbbbb$/, ':cccccc')), 'a fleet that does not match the fingerprint is refused');
  check(!R.parse(R.clone(A), final.replace(/=.*$/, '')), 'the last sinking without the fleet is refused');
  const missed = R.clone(A); missed.seen[0][spare[0]] = R.HIT;
  check(!R.parse(missed, final), 'a hit where the shown fleet has no ship is refused');
  const hid = R.clone(A); const one = targets.find((i) => hid.seen[0][i] === R.SUNK); hid.seen[0][one] = R.MISS;
  check(!R.parse(hid, final), 'a miss where the shown fleet has a ship is refused');
  check(commits[0] && commits[0].length === 32, 'a fingerprint is 32 hex characters');
}

if (fails.length) { console.error(`✗ battle fleet rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log('✓ battle fleet rules: fleets, SHA-256, shots, sinking, winning; 40 online games on two devices match the one-device game; lies are refused');
