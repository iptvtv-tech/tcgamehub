// A fake Supabase for online play: the same rules as supabase/online.sql (which tools/e2e-online-sql.mjs
// proves on a real PostgreSQL), in memory. Used by tools/check-online.mjs and the browser tests.
export const ONLINE_GAMES = ['chess', 'checkers', 'four-in-a-row', 'flip-discs', 'dots-and-boxes', 'mancala', 'five-in-a-row', 'battle-fleet', 'nine-mens-morris', 'backgammon', '8-ball', '9-ball', 'snooker', 'six-red', 'billiards'];
export function fakeOnlineServer() {
  const rooms = new Map(); let n = 0, t = 0, r = 12345;
  // Backgammon's dice, rolled by the server (a fixed sequence here, so tests repeat); the first is never a double
  const die = () => { r = (r * 1103515245 + 12345) % 2147483648; return 1 + (r % 6); };
  const roll = (first) => { const a = die(); let b = die(); if (first) while (b === a) b = die(); return `${a},${b}`; };
  const err = (m) => { throw new Error(m); };
  const seatOf = (g, s) => (!s ? null : s === g.s[0] ? 0 : s === g.s[1] ? 1 : null);
  const view = (g, s) => ({ code: g.code, game: g.game, names: [...g.names], moves: [...g.moves], ply: g.moves.length, status: g.status,
    result: g.result, reason: g.reason, draw_offer: g.draw_offer, next_code: g.next_code, you: seatOf(g, s), rolls: [...g.rolls], updated_at: g.updated_at });
  const code = () => { const a = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let c = ''; let x = ++n * 7919; for (let i = 0; i < 8; i++) { c += a[x % 31]; x = Math.floor(x / 31) + i * 13; } return c; };
  const secret = () => `secret-${++n}-${'x'.repeat(50)}`;
  const touch = (g) => { g.updated_at = `t${++t}`; };
  const get = (c) => rooms.get(String(c).toUpperCase()) || err('That game has ended or the link is wrong.');
  const fns = {
    online_get: ({ p_code, p_secret }) => { const g = rooms.get(String(p_code).toUpperCase()); return g ? view(g, p_secret) : null; },
    online_create: ({ p_game, p_name, p_seat }) => {
      if (!ONLINE_GAMES.includes(p_game)) err('Unknown game');
      const g = { code: code(), game: p_game, names: [null, null], s: [null, null], moves: [], rolls: [], status: 'waiting', result: null, reason: null, draw_offer: null, next_code: null };
      const sec = secret(); g.names[p_seat] = p_name; g.s[p_seat] = sec; touch(g); rooms.set(g.code, g);
      return { code: g.code, secret: sec, seat: p_seat };
    },
    online_join: ({ p_code, p_name }) => {
      const g = get(p_code); if (g.status !== 'waiting') err('Both seats are taken.');
      const seat = g.s[0] ? 1 : 0, sec = secret(); g.names[seat] = p_name; g.s[seat] = sec; g.status = 'playing'; if (g.game === 'backgammon') g.rolls = [roll(true)]; touch(g);
      return { code: g.code, secret: sec, seat };
    },
    online_move: ({ p_code, p_secret, p_ply, p_move, p_result, p_reason }) => {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'playing') err('This game is over.');
      if (p_ply !== g.moves.length) err('Out of step: reload the game.');
      if (g.moves.length % 2 !== seat) err('It is not your turn.');
      if (!/^[A-Za-z0-9=.:,+ -]+$/.test(p_move || '') || p_move.length > 4000) err('Invalid move');
      if (p_result != null && !((['0', '1'].includes(p_result) && p_reason === 'mate') || (p_result === 'draw' && ['stalemate', 'rules'].includes(p_reason)))) err('Invalid result');
      g.moves.push(p_move); g.draw_offer = null;
      if (g.game === 'backgammon' && p_result == null) g.rolls.push(roll(false));
      if (p_result) { g.status = 'over'; g.result = p_result; g.reason = p_reason; }
      touch(g); return view(g, p_secret);
    },
    online_act: function ({ p_code, p_secret, p_action }) {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'playing') err('This game is over.');
      if (p_action === 'resign') Object.assign(g, { status: 'over', result: String(1 - seat), reason: 'resign', draw_offer: null });
      else if (p_action === 'offer') g.draw_offer = seat;
      else if (p_action === 'accept') { if (g.draw_offer !== 1 - seat) err('No draw is offered.'); Object.assign(g, { status: 'over', result: 'draw', reason: 'agreed', draw_offer: null }); }
      else if (p_action === 'decline') { if (g.draw_offer !== 1 - seat) err('No draw is offered.'); g.draw_offer = null; }
      else if (p_action === 'end') {
        const ply = g.moves.length, { p_result: res, p_reason: why } = arguments[0];
        if (seat !== ply % 2) err('Only the player to move can do that.');
        const okRes = why === 'illegal' ? ply > 0 && res === String(1 - ((ply - 1) % 2)) : why === 'mate' ? ['0', '1'].includes(res)
          : ['stalemate', 'rules'].includes(why) ? res === 'draw' : false;
        if (!okRes) err('Invalid result');
        Object.assign(g, { status: 'over', result: res, reason: why, draw_offer: null });
      }
      else err('Invalid action');
      touch(g); return view(g, p_secret);
    },
    online_rematch: ({ p_code, p_secret }) => {
      const g = get(p_code), seat = seatOf(g, p_secret);
      if (seat === null) err('You are not playing in this game.');
      if (g.status !== 'over') err('Finish this game first.');
      if (g.next_code) return fns.online_get({ p_code: g.next_code, p_secret });
      const r = { code: code(), game: g.game, names: [g.names[1], g.names[0]], s: [g.s[1], g.s[0]], moves: [], rolls: g.game === 'backgammon' ? [roll(true)] : [], status: 'playing', result: null, reason: null, draw_offer: null, next_code: null };
      touch(r); rooms.set(r.code, r); g.next_code = r.code; touch(g);
      return view(r, p_secret);
    },
  };
  const calls = [];
  // Answers come back on a later tick, like the network, as copies.
  const rpc = async (fn, args) => { calls.push(fn); await Promise.resolve(); if (!fns[fn]) throw new Error(`Could not find the function ${fn}`); return JSON.parse(JSON.stringify(fns[fn](args) ?? null)); };
  return { rooms, rpc, calls };
}

