#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ONLINE PLAY CHECK (in test-all, no browser, no network): assets/js/online.js against a fake
//  Supabase that keeps the same rules as supabase/online.sql (tools/e2e-online-sql.mjs proves those on
//  a real PostgreSQL), a fake Realtime hub and a fake clock. Two devices play through the same calls the
//  pages make: making and joining a room, moves arriving live or by polling when WebSockets are blocked,
//  a lost answer or a double tap never playing twice, late answers ignored, reactions, rematches,
//  watchers, the seats kept on each device, and the WebSocket protocol itself (join, presence, heartbeat,
//  reconnecting).
// ─────────────────────────────────────────────────────────────
import { Room, LiveChannel, cleanCode, myRooms, onlineReady, REACTIONS } from '../assets/js/online.js';

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.log(`✗ ${msg}`); } };
async function rejects(p, re, msg) { try { await p; ok(false, `${msg} (no error)`); } catch (e) { ok(re.test(e.message), `${msg}: ${e.message}`); } }

// ── a fake clock ──
function clock() {
  let now = 0, id = 0; const q = new Map();
  const add = (fn, ms, every) => { const k = ++id; q.set(k, { at: now + ms, fn, every }); return k; };
  return {
    setTimeout: (fn, ms) => add(fn, ms), clearTimeout: (k) => q.delete(k),
    setInterval: (fn, ms) => add(fn, ms, ms), clearInterval: (k) => q.delete(k),
    get now() { return now; },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        await flush();
        const next = [...q.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [k, t] = next; now = t.at;
        if (t.every) t.at += t.every; else q.delete(k);
        t.fn();
      }
      now = end; await flush();
    },
  };
}
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); };

// ── a fake Supabase with online.sql's rules ──
function server() {
  const rooms = new Map(); let n = 0, t = 0;
  const err = (m) => { throw new Error(m); };
  const seatOf = (g, s) => (!s ? null : s === g.s[0] ? 0 : s === g.s[1] ? 1 : null);
  const view = (g, s) => ({ code: g.code, game: g.game, names: [...g.names], moves: [...g.moves], ply: g.moves.length, status: g.status,
    result: g.result, reason: g.reason, draw_offer: g.draw_offer, next_code: g.next_code, you: seatOf(g, s), updated_at: g.updated_at });
  const code = () => { const a = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let c = ''; let x = ++n * 7919; for (let i = 0; i < 8; i++) { c += a[x % 31]; x = Math.floor(x / 31) + i * 13; } return c; };
  const secret = () => `secret-${++n}-${'x'.repeat(50)}`;
  const touch = (g) => { g.updated_at = `t${++t}`; };
  const get = (c) => rooms.get(String(c).toUpperCase()) || err('That game has ended or the link is wrong.');
  const fns = {
    online_get: ({ p_code, p_secret }) => { const g = rooms.get(String(p_code).toUpperCase()); return g ? view(g, p_secret) : null; },
    online_create: ({ p_game, p_name, p_seat }) => {
      const g = { code: code(), game: p_game, names: [null, null], s: [null, null], moves: [], status: 'waiting', result: null, reason: null, draw_offer: null, next_code: null };
      const sec = secret(); g.names[p_seat] = p_name; g.s[p_seat] = sec; touch(g); rooms.set(g.code, g);
      return { code: g.code, secret: sec, seat: p_seat };
    },
    online_join: ({ p_code, p_name }) => {
      const g = get(p_code); if (g.status !== 'waiting') err('Both seats are taken.');
      const seat = g.s[0] ? 1 : 0, sec = secret(); g.names[seat] = p_name; g.s[seat] = sec; g.status = 'playing'; touch(g);
      return { code: g.code, secret: sec, seat };
    },
    online_move: ({ p_code, p_secret, p_ply, p_move, p_result, p_reason }) => {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'playing') err('This game is over.');
      if (p_ply !== g.moves.length) err('Out of step: reload the game.');
      if (g.moves.length % 2 !== seat) err('It is not your turn.');
      g.moves.push(p_move); g.draw_offer = null;
      if (p_result) { g.status = 'over'; g.result = p_result; g.reason = p_reason; }
      touch(g); return view(g, p_secret);
    },
    online_act: ({ p_code, p_secret, p_action }) => {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'playing') err('This game is over.');
      if (p_action === 'resign') Object.assign(g, { status: 'over', result: String(1 - seat), reason: 'resign', draw_offer: null });
      else if (p_action === 'offer') g.draw_offer = seat;
      else if (p_action === 'accept') { if (g.draw_offer !== 1 - seat) err('No draw is offered.'); Object.assign(g, { status: 'over', result: 'draw', reason: 'agreed', draw_offer: null }); }
      else if (p_action === 'decline') { if (g.draw_offer !== 1 - seat) err('No draw is offered.'); g.draw_offer = null; }
      else err('Invalid action');
      touch(g); return view(g, p_secret);
    },
    online_rematch: ({ p_code, p_secret }) => {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'over') err('Finish this game first.');
      if (g.next_code) return fns.online_get({ p_code: g.next_code, p_secret });
      const r = { code: code(), game: g.game, names: [g.names[1], g.names[0]], s: [g.s[1], g.s[0]], moves: [], status: 'playing', result: null, reason: null, draw_offer: null, next_code: null };
      touch(r); rooms.set(r.code, r); g.next_code = r.code; touch(g);
      return view(r, p_secret);
    },
  };
  const calls = [];
  // Answers come back on a later tick, like the network, as copies.
  const rpc = async (fn, args) => { calls.push(fn); await Promise.resolve(); return JSON.parse(JSON.stringify(fns[fn](args) ?? null)); };
  return { rooms, rpc, calls };
}

// ── a fake Realtime hub (what LiveChannel does over the WebSocket) ──
function hub({ works = true } = {}) {
  const subs = new Map();
  const presence = (topic) => { const p = {}; for (const c of subs.get(topic) || []) if (c.joined) p[c.key] = true; return p; };
  const make = (topic, key) => {
    const c = { topic, key, joined: false, h: { broadcast: [], presence: [], status: [] }, sent: [],
      on(t, fn) { c.h[t].push(fn); return c; },
      open() {
        if (!works) return c;
        setImmediate(() => {
          if (c.closedAt) return;
          c.joined = true; (subs.get(topic) || subs.set(topic, new Set()).get(topic)).add(c);
          c.h.status.forEach((f) => f(true));
          for (const o of subs.get(topic)) o.h.presence.forEach((f) => f(presence(topic)));
        });
        return c;
      },
      broadcast(event, payload) {
        if (!c.joined) return false;
        c.sent.push([event, payload]);
        for (const o of subs.get(topic)) if (o !== c) setImmediate(() => o.h.broadcast.forEach((f) => f(event, JSON.parse(JSON.stringify(payload)))));
        return true;
      },
      close() {
        c.closedAt = true; c.joined = false; subs.get(topic)?.delete(c);
        for (const o of subs.get(topic) || []) o.h.presence.forEach((f) => f(presence(topic)));
      },
    };
    return c;
  };
  return { make, subs };
}
const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };

// ── 1. two devices, live ──
{
  const S = server(), H = hub(), T = clock();
  const dev = (rpc = S.rpc) => ({ rpc, storage: store(), channel: H.make, timers: T, doc: null });
  const da = dev(), db = dev();
  const A = await Room.create('chess', 'Alice', 0, da);
  ok(A.seat === 0 && A.view.status === 'waiting' && A.link('https://tcarcade.com') === `https://tcarcade.com/classics/chess/?room=${A.code}`, 'create: seat 0, waiting, link');
  ok(myRooms(da.storage)[0]?.code === A.code && myRooms(da.storage)[0].seat === 0, 'the seat is kept on the device');
  const B = await Room.open(A.code, db);
  ok(B.seat === null && B.view.names[0] === 'Alice', 'the friend opens the link as a visitor');
  let aSaw = 0; A.on('change', () => aSaw++);
  let aOnline = null; A.on('presence', (o) => { aOnline = o; });
  await B.join('Bob');
  await T.advance(10);
  ok(B.seat === 1 && A.view.status === 'playing' && A.view.names[1] === 'Bob' && aSaw > 0, 'joining shows on the first device live');
  ok(aOnline === true, 'the first device sees the friend online');
  await rejects(B.move('e7e5'), /Not your turn/, 'seat 1 cannot move first');
  await A.move('e2e4');
  await T.advance(10);
  ok(B.view.ply === 1 && B.view.moves[0] === 'e2e4' && B.myTurn && !A.myTurn, 'a move reaches the other device live');
  const pollsBefore = S.calls.filter((c) => c === 'online_get').length;
  await T.advance(9000);
  ok(S.calls.filter((c) => c === 'online_get').length - pollsBefore <= 1, 'with the live channel working, little polling');
  // reactions
  let got = []; B.on('reaction', (r) => got.push(r.r));
  ok(A.react('👍') && !A.react('💩'), 'only the preset reactions are sent');
  H.make(`tc-online-${A.code}`, 'x').open();
  await T.advance(5);
  for (const c of H.subs.get(`tc-online-${A.code}`)) if (c.key === 'x') c.broadcast('reaction', { r: '<b>hi</b>', seat: 0 });
  await T.advance(5);
  ok(got.length === 1 && got[0] === '👍', 'only preset reactions from the other seat are shown');
  // draw offer, decline, then resign
  await B.move('e7e5'); await T.advance(5);
  await A.act('offer'); await T.advance(5);
  ok(B.view.draw_offer === 0, 'a draw offer shows live');
  await B.act('decline'); await T.advance(5);
  ok(A.view.draw_offer === null, 'a declined offer clears');
  await A.act('resign'); await T.advance(5);
  ok(B.view.status === 'over' && B.view.result === '1', 'resigning ends the game on both');
  // rematch: A asks, B follows
  const A2 = await A.rematch(); await T.advance(10);
  ok(A2.seat === 1 && A2.view.status === 'playing' && A2.code !== A.code, 'rematch: new room, sides swapped');
  ok(B.view.next_code === A2.code, 'the other device hears of the rematch');
  const B2 = await B.follow();
  ok(B2.seat === 0 && B2.myTurn && myRooms(db.storage).some((r) => r.code === A2.code && r.seat === 0), 'following the rematch keeps the seat on the device');
  await B2.move('d2d4'); await T.advance(10);
  ok(A2.view.moves[0] === 'd2d4', 'the rematch plays live');
  // a watcher
  const W = await Room.open(A2.code, dev());
  ok(W.seat === null && !W.myTurn && !W.react('👍'), 'a third browser can watch but not play or react');
  await rejects(W.join('Carol'), /taken/, 'a third player cannot join');
  for (const r of [A, B, A2, B2, W]) r.close();
}

// ── 2. WebSockets blocked: polling keeps the game going ──
{
  const S = server(), H = hub({ works: false }), T = clock();
  let aCalls = 0;
  const dev = (rpc = S.rpc) => ({ rpc, storage: store(), channel: H.make, timers: T, doc: null });
  const A = await Room.create('checkers', 'Kit', 1, dev((fn, a) => { aCalls++; return S.rpc(fn, a); }));
  const B = await Room.open(A.code, dev());
  await B.join('Lou');
  ok(B.seat === 0 && B.myTurn, 'the joiner takes seat 0 when the maker chose seat 1');
  await T.advance(4100);
  ok(A.view.status === 'playing', 'without the live channel, the maker sees the join within 4 s');
  await B.move('11-15');
  await T.advance(4100);
  ok(A.view.moves[0] === '11-15' && A.myTurn, 'and the move within 4 s');
  const polls = aCalls;
  await T.advance(60000);
  ok(aCalls === polls, 'no polling on your own turn');
  A.close(); B.close();
}

// ── 3. lost answers, double taps, network trouble, late answers ──
{
  const S = server(), H = hub(), T = clock();
  let loseNext = false, failNext = 0;
  const flaky = async (fn, args) => {
    if (fn === 'online_move' && failNext > 0) { failNext--; throw new Error('Failed to fetch'); }
    const r = await S.rpc(fn, args);
    if (fn === 'online_move' && loseNext) { loseNext = false; throw new Error('Failed to fetch'); }   // it landed, the answer didn't
    return r;
  };
  const dev = (rpc) => ({ rpc, storage: store(), channel: H.make, timers: T, doc: null });
  const A = await Room.create('chess', 'Ann', 0, dev(flaky));
  const B = await Room.open(A.code, dev(S.rpc)); await B.join('Ben'); await T.advance(5);
  loseNext = true;
  const p = A.move('e2e4');
  await rejects(A.move('d2d4'), /Not your turn/, 'a second tap while a move is on its way is refused');
  await T.advance(1000);
  const v = await p;
  ok(v.moves.length === 1 && v.moves[0] === 'e2e4' && S.rooms.get(A.code).moves.length === 1, 'a move whose answer was lost is played once');
  await B.move('e7e5'); await T.advance(5);
  failNext = 2;
  const p2 = A.move('g1f3'); await T.advance(5000);
  ok((await p2).moves[2] === 'g1f3', 'a move retries through a short network drop');
  failNext = 9;
  await B.move('b8c6'); await T.advance(5);
  const p3 = A.move('f1c4').catch((e) => e); await T.advance(60000);
  ok((await p3) instanceof Error && A.view.ply === 4, 'a long outage gives up with an error, nothing played');
  failNext = 0;
  // a late, older answer is ignored
  const before = A.view.ply;
  A.set({ ...A.view, ply: before - 1, moves: A.view.moves.slice(0, -1), updated_at: 'old' });
  ok(A.view.ply === before, 'an older answer arriving late is ignored');
  A.close(); B.close();
}

// ── 4. bits ──
ok(cleanCode('k7q2mx9p') === 'K7Q2MX9P' && cleanCode('K7Q2-MX9P') === 'K7Q2MX9P', 'codes: case and dashes');
ok(cleanCode('https://tcarcade.com/classics/chess/?room=K7Q2MX9P#x') === 'K7Q2MX9P', 'codes: a pasted link');
ok(cleanCode('K7Q2MX9') === null && cleanCode('K7Q2MX0P') === null && cleanCode('') === null, 'codes: wrong length or letters refused');
ok(REACTIONS.length === 5, 'five preset reactions');
{
  const s = store();
  const S = server(), T = clock();
  for (let i = 0; i < 35; i++) { await Room.create('chess', 'P', 0, { rpc: S.rpc, storage: s, channel: hub().make, timers: T, doc: null }).then((r) => r.close()); }
  ok(myRooms(s).length === 30, 'a device remembers its last 30 rooms');
  s.setItem('arcade:online', '{not json');
  ok(myRooms(s).length === 0, 'a broken save is read as empty');
}
ok(await onlineReady({ server: false }) === false, 'no Supabase: online play off');

// ── 5. the WebSocket protocol (LiveChannel) ──
{
  const T = clock(); const sockets = [];
  class FakeWS {
    constructor(url) { this.url = url; this.sent = []; this.readyState = 0; sockets.push(this); setImmediate(() => { this.readyState = 1; this.onopen?.(); }); }
    send(s) { this.sent.push(JSON.parse(s)); }
    close() { if (this.readyState === 3) return; this.readyState = 3; setImmediate(() => this.onclose?.()); }
    from(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
  }
  const ch = new LiveChannel('tc-online-K7Q2MX9P', { url: 'https://abc.supabase.co', key: 'sb_publishable_x', WebSocketImpl: FakeWS, presenceKey: 's0', timers: T });
  const seen = { b: [], p: [], s: [] };
  ch.on('broadcast', (e, p) => seen.b.push([e, p])).on('presence', (p) => seen.p.push(p)).on('status', (s) => seen.s.push(s)).open();
  await flush();
  const ws = sockets[0];
  ok(ws.url === 'wss://abc.supabase.co/realtime/v1/websocket?apikey=sb_publishable_x&vsn=1.0.0', 'connects to the Realtime socket');
  const join = ws.sent[0];
  ok(join.event === 'phx_join' && join.topic === 'realtime:tc-online-K7Q2MX9P' && join.payload.config.presence.key === 's0' && join.payload.config.private === false && join.payload.config.broadcast.self === false, 'joins a public channel with presence');
  ok(!ch.broadcast('changed', {}), 'nothing is sent before the join is accepted');
  ws.from({ topic: join.topic, event: 'phx_reply', ref: join.ref, payload: { status: 'ok', response: {} } });
  ok(ch.joined && seen.s[0] === true, 'joined');
  ok(ws.sent.some((m) => m.event === 'presence' && m.payload.event === 'track'), 'tracks its presence');
  ok(ch.broadcast('changed', { ply: 3 }) && ws.sent.at(-1).event === 'broadcast' && ws.sent.at(-1).payload.event === 'changed' && ws.sent.at(-1).join_ref === join.ref, 'broadcasts on the channel');
  ws.from({ topic: join.topic, event: 'broadcast', payload: { type: 'broadcast', event: 'reaction', payload: { r: '👍', seat: 1 } } });
  ws.from({ topic: 'realtime:other', event: 'broadcast', payload: { type: 'broadcast', event: 'reaction', payload: {} } });
  ok(seen.b.length === 1 && seen.b[0][0] === 'reaction', 'receives broadcasts for its own channel only');
  ws.from({ topic: join.topic, event: 'presence_state', payload: { s0: { metas: [] }, s1: { metas: [] } } });
  ws.from({ topic: join.topic, event: 'presence_diff', payload: { joins: {}, leaves: { s1: { metas: [] } } } });
  ok(seen.p.at(-2).s1 && !seen.p.at(-1).s1 && seen.p.at(-1).s0, 'presence state and changes');
  await T.advance(25000);
  ok(ws.sent.some((m) => m.topic === 'phoenix' && m.event === 'heartbeat'), 'sends a heartbeat every 25 s');
  ws.close(); await flush();
  ok(!ch.joined && seen.s.at(-1) === false, 'a dropped socket goes quiet');
  await T.advance(1000); await flush();
  ok(sockets.length === 2, 'reconnects after 1 s');
  sockets[1].close(); await flush(); await T.advance(1999); await flush();
  ok(sockets.length === 2, 'then waits longer (2 s)');
  await T.advance(1); await flush();
  ok(sockets.length === 3, '…and tries again');
  ch.close(); await flush(); await T.advance(60000); await flush();
  ok(sockets.length === 3, 'closing stops reconnecting');
  const refused = new LiveChannel('t', { url: 'https://abc.supabase.co', key: 'k', WebSocketImpl: FakeWS, timers: T }).open();
  await flush();
  const s4 = sockets.at(-1);
  s4.from({ topic: 'realtime:t', event: 'phx_reply', ref: s4.sent[0].ref, payload: { status: 'error', response: { reason: 'nope' } } });
  await flush();
  ok(!refused.joined && s4.readyState === 3, 'a refused join closes and retries later');
  refused.close();
}

console.log(`${failed ? '✗' : '✓'} online play: ${passed} passed${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
