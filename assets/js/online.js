// ─────────────────────────────────────────────────────────────
//  ONLINE PLAY — a game against a friend in another browser (Chess and Checkers).
//
//  The room lives in Supabase (supabase/online.sql): its moves, names, result. Every change goes
//  through those functions, which check the seat's secret, the turn and the move number. This module:
//    • makes, joins and reads rooms, and keeps each seat's secret on this device (arcade:online);
//    • sends moves so a lost answer or a double tap can never play twice (it retries with the same
//      move number; "out of step" means the move did land, or the opponent moved, so it reads again);
//    • hears about changes live over Supabase Realtime Broadcast ("tc-online-<code>": a message only
//      says "look again"; the table stays the truth, so a forged message changes nothing), shows when the
//      opponent is online (Presence) and passes on preset reactions;
//    • reads the room every few seconds while waiting on the opponent, more slowly while the live
//      channel works, so it also works when WebSockets are blocked.
//  It knows nothing about Chess or Checkers: moves are short strings the game checks with its rules.
//
//  const room = await Room.create('chess', 'Alice', 0);   // seat 0 moves first
//  room.link('chess')  → https://tcarcade.com/classics/chess/?room=K7Q2MX9P
//  room.on('change', (view) => …); room.on('presence', (online) => …); room.on('reaction', (r) => …)
//  await room.move('e2e4');  await room.act('resign');  await room.rematch();  room.react('👍');
// ─────────────────────────────────────────────────────────────
import { CONFIG } from './config.js';
import { rpc as liveRpc, ONLINE as HAS_SERVER } from './scores.js';

export const REACTIONS = ['👍', '😮', '😅', '🤝', 'GG'];
export const CODE_RE = /^[2-9A-HJ-NP-Z]{8}$/;
const SAVE_KEY = 'arcade:online';
const KEEP = 30;                                   // rooms remembered on this device
const POLL = { live: 15000, fallback: 4000, hidden: 30000 };

// ── this device's seats ──────────────────────────────────────
function loadSeats(storage) {
  try { const v = JSON.parse(storage.getItem(SAVE_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function saveSeat(storage, code, entry) {
  const all = loadSeats(storage);
  all[code] = { ...all[code], ...entry, at: Date.now() };
  const keep = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP);
  try { storage.setItem(SAVE_KEY, JSON.stringify(Object.fromEntries(keep))); } catch { /* private mode */ }
}
const memoryStorage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const defaultStorage = () => { try { if (globalThis.localStorage) return globalThis.localStorage; } catch { /* blocked */ } return memoryStorage(); };

/** Rooms this device sits in, newest first: [{ code, game, seat, at }]. */
export function myRooms(storage = defaultStorage()) {
  return Object.entries(loadSeats(storage)).map(([code, v]) => ({ code, game: v.game, seat: v.seat, at: v.at })).sort((a, b) => b.at - a.at);
}

/** Room code from a link or typed text ("k7q2-mx9p" → "K7Q2MX9P"), or null. */
export function cleanCode(raw) {
  const s = String(raw || '');
  const c = (s.match(/[?&]room=([^&#]+)/)?.[1] || s).toUpperCase().replace(/[^0-9A-Z]/g, '');
  return CODE_RE.test(c) ? c : null;
}

// ── is online play set up? ───────────────────────────────────
// Off until the owner has run supabase/online.sql: the probe asks for a room that can't exist.
let readyOnce = null;
export function onlineReady({ rpc = liveRpc, server = HAS_SERVER } = {}) {
  if (!server) return Promise.resolve(false);
  readyOnce ||= rpc('online_get', { p_code: '22222222' }).then(() => true, () => false);
  return readyOnce;
}

// ── the live channel (Supabase Realtime, Phoenix protocol v1 over a WebSocket) ──
export class LiveChannel {
  constructor(topic, { url = CONFIG.supabaseUrl, key = CONFIG.supabaseKey, WebSocketImpl = globalThis.WebSocket,
    presenceKey, timers = globalThis } = {}) {
    Object.assign(this, { topic: `realtime:${topic}`, url, key, WebSocketImpl, presenceKey, timers });
    this.handlers = { broadcast: [], presence: [], status: [] };
    this.ref = 0; this.joined = false; this.closed = false; this.tries = 0; this.present = {};
  }
  on(type, fn) { this.handlers[type].push(fn); return this; }
  emit(type, ...a) { for (const fn of this.handlers[type]) { try { fn(...a); } catch (e) { console.error(e); } } }

  open() {
    if (this.closed || !this.WebSocketImpl || !this.url || !this.key) return this;
    const wsUrl = `${this.url.replace(/^http/, 'ws').replace(/\/+$/, '')}/realtime/v1/websocket?apikey=${encodeURIComponent(this.key)}&vsn=1.0.0`;
    let ws;
    try { ws = new this.WebSocketImpl(wsUrl); } catch { this.retry(); return this; }
    this.ws = ws;
    ws.onopen = () => {
      this.joinRef = String(++this.ref);
      this.send('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: this.presenceKey || '', enabled: true }, postgres_changes: [], private: false } }, this.joinRef);
      this.beat = this.timers.setInterval(() => this.send('heartbeat', {}, null, 'phoenix'), 25000);
    };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.receive(m); };
    ws.onclose = () => { this.down(); this.retry(); };
    ws.onerror = () => { try { ws.close(); } catch { /* closing */ } };
    return this;
  }
  receive(m) {
    if (m.topic !== this.topic) return;
    if (m.event === 'phx_reply' && m.ref === this.joinRef) {
      if (m.payload?.status === 'ok') {
        this.joined = true; this.tries = 0; this.emit('status', true);
        if (this.presenceKey) this.send('presence', { type: 'presence', event: 'track', payload: { at: Date.now() } });
      } else { try { this.ws.close(); } catch { /* closing */ } }
    } else if (m.event === 'broadcast') {
      const p = m.payload || {};
      this.emit('broadcast', p.event, p.payload || {});
    } else if (m.event === 'presence_state') {
      this.present = {}; for (const k of Object.keys(m.payload || {})) this.present[k] = true;
      this.emit('presence', { ...this.present });
    } else if (m.event === 'presence_diff') {
      for (const k of Object.keys(m.payload?.leaves || {})) delete this.present[k];
      for (const k of Object.keys(m.payload?.joins || {})) this.present[k] = true;
      this.emit('presence', { ...this.present });
    } else if (m.event === 'phx_error' || m.event === 'phx_close') {
      try { this.ws.close(); } catch { /* closing */ }
    }
  }
  send(event, payload, ref = null, topic = this.topic) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ topic, event, payload, ref: ref ?? String(++this.ref), join_ref: topic === this.topic ? this.joinRef : null }));
    return true;
  }
  broadcast(event, payload) { return this.joined && this.send('broadcast', { type: 'broadcast', event, payload }); }
  down() {
    if (this.beat) this.timers.clearInterval(this.beat);
    this.beat = null;
    if (this.joined) { this.joined = false; this.present = {}; this.emit('status', false); this.emit('presence', {}); }
  }
  retry() {
    if (this.closed || this.again) return;
    const wait = Math.min(30000, 1000 * 2 ** this.tries++);
    this.again = this.timers.setTimeout(() => { this.again = null; this.open(); }, wait);
  }
  close() {
    this.closed = true; this.down();
    if (this.again) this.timers.clearTimeout(this.again);
    try { this.ws?.close(); } catch { /* closing */ }
  }
}

// ── a room ───────────────────────────────────────────────────
export class Room {
  /** Make a room and sit in `seat` (0 moves first). */
  static async create(game, name, seat, opts = {}) {
    const rpc = opts.rpc || liveRpc, storage = opts.storage || defaultStorage();
    const r = await rpc('online_create', { p_game: game, p_name: name, p_seat: seat });
    saveSeat(storage, r.code, { secret: r.secret, seat: r.seat, game });
    return new Room(r.code, { ...opts, storage }).load();
  }

  /** Open a room from its code: as a player if this device sits there, otherwise to join or watch. */
  static async open(code, opts = {}) { return new Room(code, opts).load(); }

  constructor(code, { rpc = liveRpc, storage = defaultStorage(), channel, timers = globalThis, doc = globalThis.document,
    WebSocketImpl } = {}) {
    this.code = cleanCode(code);
    if (!this.code) throw new Error('That link is not a game.');
    Object.assign(this, { rpc, storage, timers, doc });
    const mine = loadSeats(storage)[this.code];
    this.secret = mine?.secret || null;
    this.chain = mine?.chain || 1;          // games in a row with the same friend (rematches)
    this.rewarded = !!mine?.rewarded;       // this device's tokens and badges for the room are given
    this.view = null; this.pending = null; this.handlers = {}; this.online = false; this.live = false;
    this.makeChannel = channel || ((topic, key) => new LiveChannel(topic, { presenceKey: key, timers, WebSocketImpl }));
  }

  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, ...a) { for (const fn of this.handlers[type] || []) { try { fn(...a); } catch (e) { console.error(e); } } }

  get seat() { return this.view?.you ?? null; }
  get game() { return this.view?.game; }
  get myTurn() { return this.view?.status === 'playing' && this.seat !== null && this.view.ply % 2 === this.seat; }
  get opponentName() { return this.seat === null ? null : this.view.names[1 - this.seat]; }
  link(base = globalThis.location?.origin || 'https://tcarcade.com') { return `${base}/classics/${this.game}/?room=${this.code}`; }

  async load() {
    const v = await this.rpc('online_get', { p_code: this.code, p_secret: this.secret });
    if (!v) throw new Error('That game has ended or the link is wrong.');
    this.set(v, true);
    this.connect();
    return this;
  }

  /** Take the open seat. */
  async join(name) {
    const r = await this.rpc('online_join', { p_code: this.code, p_name: name });
    this.secret = r.secret;
    saveSeat(this.storage, this.code, { secret: r.secret, seat: r.seat, game: this.game });
    await this.refresh();
    this.reconnect();
    this.tell();
    return this;
  }

  /** Play a move (the game has checked it). `end` = { result, reason } when it ends the game. */
  async move(move, end = {}) {
    if (!this.myTurn || this.pending) throw new Error('Not your turn.');
    const ply = this.view.ply;
    this.pending = { move, ply };
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          const v = await this.rpc('online_move', { p_code: this.code, p_secret: this.secret, p_ply: ply, p_move: move,
            p_result: end.result ?? null, p_reason: end.reason ?? null });
          this.set(v); this.tell(); return v;
        } catch (e) {
          if (/out of step|not your turn|over/i.test(e.message)) {
            // The move landed on an earlier try whose answer was lost, or the game moved on: read the truth.
            const v = await this.refresh();
            if (v.moves[ply] === move) { this.tell(); return v; }
            throw new Error('The game moved on: your move was not played.');
          }
          if (attempt >= 4 || !/fetch|network|failed|load|server error 5/i.test(e.message)) throw e;
          await new Promise((res) => this.timers.setTimeout(res, 800 * 2 ** attempt));
        }
      }
    } finally { this.pending = null; }
  }

  /** 'resign' | 'offer' | 'accept' | 'decline', or 'end' with a result the rules give. */
  async act(action, result = null, reason = null) {
    const v = await this.rpc('online_act', { p_code: this.code, p_secret: this.secret, p_action: action, p_result: result, p_reason: reason });
    this.set(v); this.tell();
    return v;
  }

  /** A new game with the same two players, sides swapped. Returns the new Room. */
  async rematch() {
    const v = await this.rpc('online_rematch', { p_code: this.code, p_secret: this.secret });
    saveSeat(this.storage, v.code, { secret: this.secret, seat: v.you, game: v.game, chain: this.chain + 1 });
    this.tell({ next: v.code });
    this.close();
    return new Room(v.code, { rpc: this.rpc, storage: this.storage, channel: this.makeChannel, timers: this.timers, doc: this.doc }).load();
  }

  /** Follow the opponent into the rematch they started (view.next_code). */
  async follow() {
    if (!this.view?.next_code) return null;
    saveSeat(this.storage, this.view.next_code, { secret: this.secret, game: this.game, chain: this.chain + 1 });   // the same secret sits there
    const next = await Room.open(this.view.next_code, { rpc: this.rpc, storage: this.storage, channel: this.makeChannel, timers: this.timers, doc: this.doc });
    if (next.seat !== null) saveSeat(this.storage, next.code, { secret: this.secret, seat: next.seat, game: next.game });
    this.close();
    return next;
  }

  /** Mark this room's rewards as given on this device (once per room). */
  markRewarded() { this.rewarded = true; saveSeat(this.storage, this.code, { rewarded: true }); }

  react(r) {
    if (!REACTIONS.includes(r) || this.seat === null) return false;
    return !!this.channel?.broadcast('reaction', { r, seat: this.seat });
  }

  async refresh() {
    const v = await this.rpc('online_get', { p_code: this.code, p_secret: this.secret });
    if (!v) { this.emit('gone'); this.stopPolling(); return this.view; }
    this.set(v);
    return v;
  }

  set(v, first = false) {
    const old = this.view;
    if (!first && old && v.updated_at === old.updated_at && v.ply === old.ply && v.status === old.status) return;
    if (old && v.code === old.code && v.ply < old.ply) return;    // an older answer arriving late
    this.view = v;
    this.emit('change', v, old);
    this.schedule();
  }

  // live channel + polling
  connect() {
    if (this.channel || this.closed) return;
    const key = this.seat === null ? `w${Math.random().toString(36).slice(2, 8)}` : `s${this.seat}`;
    this.channel = this.makeChannel(`tc-online-${this.code}`, key);
    this.channel.on('broadcast', (event, p) => {
      if (event === 'changed' || event === 'next') this.refresh().catch(() => {});
      else if (event === 'reaction' && REACTIONS.includes(p.r) && (p.seat === 0 || p.seat === 1) && p.seat !== this.seat) this.emit('reaction', { r: p.r, seat: p.seat });
    });
    this.channel.on('presence', (present) => {
      const online = this.seat === null ? !!(present.s0 || present.s1) : !!present[`s${1 - this.seat}`];
      if (online !== this.online) { this.online = online; this.emit('presence', online); }
      if (online) this.refresh().catch(() => {});       // they may have moved while we were away
    });
    this.channel.on('status', (live) => { this.live = live; this.emit('live', live); this.schedule(); if (live) this.refresh().catch(() => {}); });
    this.channel.open();
    if (this.doc?.addEventListener && !this.onVisible) {
      this.onVisible = () => { if (this.doc.visibilityState === 'visible') this.refresh().catch(() => {}); this.schedule(); };
      this.doc.addEventListener('visibilitychange', this.onVisible);
    }
    this.schedule();
  }
  reconnect() { this.channel?.close(); this.channel = null; this.online = false; this.connect(); }
  tell(extra = {}) { this.channel?.broadcast(extra.next ? 'next' : 'changed', { ply: this.view?.ply, ...extra }); }

  /** Waiting on someone else? Then read the room now and then. */
  waiting() {
    const v = this.view;
    if (!v || this.closed) return false;
    if (v.status === 'waiting') return true;
    if (v.status === 'over') return !v.next_code;                  // a rematch may start
    return !this.myTurn || v.draw_offer === this.seat;
  }
  schedule() {
    this.stopPolling();
    if (!this.waiting()) return;
    const hidden = this.doc?.visibilityState === 'hidden';
    const wait = hidden ? POLL.hidden : this.live ? POLL.live : POLL.fallback;
    this.poll = this.timers.setTimeout(() => { this.poll = null; this.refresh().catch(() => {}).finally(() => this.schedule()); }, wait);
  }
  stopPolling() { if (this.poll) this.timers.clearTimeout(this.poll); this.poll = null; }

  close() {
    this.closed = true;
    this.stopPolling();
    this.channel?.close(); this.channel = null;
    if (this.onVisible) this.doc?.removeEventListener?.('visibilitychange', this.onVisible);
  }
}
