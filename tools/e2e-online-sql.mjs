#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ONLINE PLAY — SQL TEST (run by hand; needs PostgreSQL 14+ installed: initdb, pg_ctl, psql).
//  Starts a throw-away database in a temp folder, loads what supabase/online.sql needs from schema.sql
//  (banned words, the shared rate limit, the anon role) and then online.sql itself — twice, as the owner
//  may — and plays rooms through the same functions the site calls, as the "anon" visitor role:
//  create, join, turns, repeats, wrong seats, results, draws, resigning, rematch, privacy of secrets.
//
//    node tools/e2e-online-sql.mjs            (PG_BIN=/usr/lib/postgresql/16/bin if not on PATH)
// ─────────────────────────────────────────────────────────────
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = process.env.PG_BIN || ['/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/15/bin', '/usr/lib/postgresql/14/bin']
  .find((d) => fs.existsSync(path.join(d, 'initdb'))) || '';
const bin = (n) => (BIN ? path.join(BIN, n) : n);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-online-sql-'));
const PORT = String(55000 + Math.floor(Math.random() * 5000));
const asUser = process.getuid?.() === 0 ? ['runuser', '-u', 'postgres', '--'] : [];
if (asUser.length) spawnSync('chown', ['-R', 'postgres', dir]);

function run(cmd, args, input) {
  const full = [...asUser, cmd, ...args];
  const r = spawnSync(full[0], full.slice(1), { input, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${cmd} failed:\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}
const psql = (sql, role) => run(bin('psql'), ['-h', dir, '-p', PORT, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA',
  '-c', role ? `set role ${role}; ${sql}` : sql]).trim();

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.log(`✗ ${msg}`); } };
let limitOn = false;   // the rate limit is tested on its own at the end
const call = (fn, args) => {
  if (!limitOn && /create|join/.test(fn)) psql('delete from public.submit_log');
  return JSON.parse(psql(`select public.${fn}(${args})`, 'anon') || 'null');
};
function refuses(fn, args, re, msg) {
  try { call(fn, args); ok(false, `${msg} (was allowed)`); } catch (e) { ok(re.test(e.message), `${msg}: ${e.message.split('\n').find((l) => l.includes('ERROR')) || e.message}`); }
}
const q = (s) => (s === null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);

try {
  run(bin('initdb'), ['-D', path.join(dir, 'data'), '-U', 'postgres', '--auth=trust']);
  run(bin('pg_ctl'), ['-D', path.join(dir, 'data'), '-l', path.join(dir, 'log'), '-o', `-k ${dir} -p ${PORT} -c listen_addresses=''`, '-w', 'start']);

  // What online.sql needs from the live database (supabase/schema.sql, verbatim where it matters).
  const schema = fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8');
  const piece = (from, to) => schema.slice(schema.indexOf(from), schema.indexOf(to, schema.indexOf(from)) + to.length);
  psql(`create role anon nologin; create role authenticated nologin; grant usage on schema public to anon, authenticated;`);
  psql(piece('create table if not exists public.submit_log', 'on public.submit_log (ip_hash, created_at);'));
  psql(piece('create table if not exists public.banned_words', 'on conflict do nothing;'));
  psql(piece('create or replace function public._rate_limit()', 'from public, anon, authenticated;'));
  const online = fs.readFileSync(path.join(ROOT, 'supabase/online.sql'), 'utf8');
  run(bin('psql'), ['-h', dir, '-p', PORT, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], online);
  run(bin('psql'), ['-h', dir, '-p', PORT, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], online);   // re-runnable
  ok(psql(`select count(*) from pg_policies where tablename = 'online_games'`) === '0', 'no visitor policies on online_games');

  // Visitors can't touch the table or the helpers.
  for (const sql of [`select * from public.online_games`, `insert into public.online_games (code, game) values ('ABCDEFGH', 'chess')`,
    `select public._online_secret()`, `select public._online_cleanup()`]) {
    try { psql(sql, 'anon'); ok(false, `anon ran: ${sql}`); } catch (e) { ok(/permission denied/.test(e.message), `anon blocked: ${sql}`); }
  }

  // ── a chess game ──
  const a = call('online_create', `'chess', 'Alice', 0`);
  ok(/^[2-9A-HJ-NP-Z]{8}$/.test(a.code) && a.seat === 0 && a.secret.length === 64, 'create returns code, seat and secret');
  let v = call('online_get', `${q(a.code)}, ${q(a.secret)}`);
  ok(v.status === 'waiting' && v.you === 0 && v.names[0] === 'Alice' && v.names[1] === null && !JSON.stringify(v).includes(a.secret), 'waiting room, no secret shown');
  ok(call('online_get', `${q(a.code.toLowerCase())}`).you === null, 'a code works in lower case; no secret = spectator');
  ok(call('online_get', `'ZZZZZZZZ'`) === null, 'unknown room reads as null');
  refuses('online_move', `${q(a.code)}, ${q(a.secret)}, 0, 'e2e4'`, /over|not.*playing|game is over/i, 'no moves before the friend joins');

  refuses('online_join', `${q(a.code)}, 'sh1t head'`, /friendlier/, 'rude names refused');
  refuses('online_join', `${q(a.code)}, '<b>x</b>'`, /Letters/, 'odd characters refused');
  const b = call('online_join', `${q(a.code)}, '  Bob  '`);
  ok(b.seat === 1 && b.secret !== a.secret, 'join takes the open seat');
  refuses('online_join', `${q(a.code)}, 'Carol'`, /taken/, 'a third player cannot join');
  v = call('online_get', `${q(a.code)}, ${q(b.secret)}`);
  ok(v.status === 'playing' && v.you === 1 && v.names[1] === 'Bob', 'both seated, names cleaned');

  refuses('online_move', `${q(a.code)}, ${q(b.secret)}, 0, 'e7e5'`, /not your turn/, 'seat 1 cannot move first');
  refuses('online_move', `${q(a.code)}, 'nope', 0, 'e2e4'`, /not playing/, 'a made-up secret cannot move');
  refuses('online_move', `${q(a.code)}, ${q(a.secret)}, 0, 'drop table; --'`, /Invalid move/, 'junk moves refused');
  v = call('online_move', `${q(a.code)}, ${q(a.secret)}, 0, 'e2e4'`);
  ok(v.ply === 1 && v.moves[0] === 'e2e4' && v.you === 0, 'first move saved');
  refuses('online_move', `${q(a.code)}, ${q(a.secret)}, 0, 'd2d4'`, /Out of step/, 'a repeated request (double tap) is refused');
  refuses('online_move', `${q(a.code)}, ${q(a.secret)}, 1, 'd2d4'`, /not your turn/, 'cannot move twice in a row');
  call('online_move', `${q(a.code)}, ${q(b.secret)}, 1, 'e7e5'`);

  // draws offered and answered
  call('online_act', `${q(a.code)}, ${q(a.secret)}, 'offer'`);
  refuses('online_act', `${q(a.code)}, ${q(a.secret)}, 'accept'`, /No draw/, 'cannot accept your own offer');
  v = call('online_act', `${q(a.code)}, ${q(b.secret)}, 'decline'`);
  ok(v.draw_offer === null && v.status === 'playing', 'draw declined');
  call('online_act', `${q(a.code)}, ${q(b.secret)}, 'offer'`);
  v = call('online_move', `${q(a.code)}, ${q(a.secret)}, 2, 'g1f3'`);
  ok(v.draw_offer === null, 'a move answers an open offer with no');

  // results only as the rules allow
  refuses('online_move', `${q(a.code)}, ${q(b.secret)}, 3, 'b8c6', '1', 'resign'`, /Invalid result/, 'a move cannot claim a resignation');
  refuses('online_move', `${q(a.code)}, ${q(b.secret)}, 3, 'b8c6', '0', 'stalemate'`, /Invalid result/, 'a win cannot be a stalemate');
  refuses('online_act', `${q(a.code)}, ${q(a.secret)}, 'end', '0', 'mate'`, /player to move/, 'only the player to move can record how the position ends');
  v = call('online_move', `${q(a.code)}, ${q(b.secret)}, 3, 'b8c6'`);
  v = call('online_act', `${q(a.code)}, ${q(b.secret)}, 'resign'`);
  ok(v.status === 'over' && v.result === '0' && v.reason === 'resign', 'resigning gives the other seat the win');
  refuses('online_move', `${q(a.code)}, ${q(a.secret)}, 4, 'f1c4'`, /over/, 'no moves after the end');

  // rematch: sides swap, same devices, asked twice gives the same room
  const r1 = call('online_rematch', `${q(a.code)}, ${q(a.secret)}`);
  const r2 = call('online_rematch', `${q(a.code)}, ${q(b.secret)}`);
  ok(r1.code === r2.code && r1.code !== a.code, 'both asking for a rematch get the same room');
  ok(r1.you === 1 && r2.you === 0 && r1.names[0] === 'Bob' && r1.status === 'playing', 'rematch swaps sides and starts at once');
  ok(call('online_get', `${q(a.code)}`).next_code === r1.code, 'the old room points to the rematch');
  call('online_move', `${q(r1.code)}, ${q(b.secret)}, 0, 'd2d4'`);

  // mate sent with the move, and claimed afterwards
  const m = call('online_create', `'chess', 'Mia', 1`);
  const n = call('online_join', `${q(m.code)}, 'Ned'`);
  ok(n.seat === 0, 'joiner takes seat 0 when the creator chose seat 1');
  const fools = ['f2f3', 'e7e5', 'g2g4'];
  fools.forEach((mv, i) => call('online_move', `${q(m.code)}, ${q(i % 2 ? m.secret : n.secret)}, ${i}, ${q(mv)}`));
  v = call('online_move', `${q(m.code)}, ${q(m.secret)}, 3, 'd8h4', '1', 'mate'`);
  ok(v.status === 'over' && v.result === '1' && v.reason === 'mate', 'mate ends the game for the mover');
  const k = call('online_create', `'checkers', 'Kit', 0`);
  const l = call('online_join', `${q(k.code)}, 'Lou'`);
  call('online_move', `${q(k.code)}, ${q(k.secret)}, 0, '11-15'`);
  refuses('online_act', `${q(k.code)}, ${q(l.secret)}, 'end', '1', 'checkmate'`, /Invalid result/, 'an unknown reason is refused');
  v = call('online_act', `${q(k.code)}, ${q(l.secret)}, 'end', '1', 'illegal'`);
  ok(v.result === '1' && v.reason === 'illegal', 'an illegal last move loses for the player who made it');
  const s = call('online_create', `'checkers', 'Sam', 0`); const t = call('online_join', `${q(s.code)}, 'Tia'`);
  refuses('online_act', `${q(s.code)}, ${q(t.secret)}, 'end', 'draw', 'rules'`, /player to move/, 'the waiting player cannot end the game');
  refuses('online_act', `${q(s.code)}, ${q(s.secret)}, 'end', 'draw', 'mate'`, /Invalid result/, 'mate cannot be a draw');
  v = call('online_act', `${q(s.code)}, ${q(s.secret)}, 'end', 'draw', 'stalemate'`);
  ok(v.result === 'draw' && v.reason === 'stalemate', 'the stuck player records a stalemate');

  // the two-player Classics: one move is a whole turn (steps with spaces), and the last move may lose
  refuses('online_create', `'tic-tac-toe', 'Zed', 0`, /Unknown game/, 'an unknown game is refused');
  const ma = call('online_create', `'mancala', 'Ama', 0`), mb = call('online_join', `${q(ma.code)}, 'Ben'`);
  v = call('online_move', `${q(ma.code)}, ${q(ma.secret)}, 0, '3 6'`);
  ok(v.moves[0] === '3 6' && v.ply === 1, 'a turn of two steps is one move');
  v = call('online_move', `${q(ma.code)}, ${q(mb.secret)}, 1, '2', '0', 'mate'`);
  ok(v.status === 'over' && v.result === '0', 'a move may end the game with the other seat winning (Mancala, Dots and Boxes)');
  ok(Array.isArray(v.rolls) && v.rolls.length === 0, 'no dice outside Backgammon');
  // Backgammon: the server rolls every turn's dice
  const ba = call('online_create', `'backgammon', 'Bea', 0`);
  ok(call('online_get', `${q(ba.code)}`).rolls.length === 0, 'no dice before both players sit down');
  const bb = call('online_join', `${q(ba.code)}, 'Cal'`);
  v = call('online_get', `${q(ba.code)}, ${q(ba.secret)}`);
  const pair = (x) => x.split(',').map(Number);
  ok(v.rolls.length === 1 && pair(v.rolls[0]).every((d) => d >= 1 && d <= 6) && pair(v.rolls[0])[0] !== pair(v.rolls[0])[1], 'joining rolls the first turn\'s dice (never a double)');
  let rolls = [];
  for (let i = 0; i < 40; i++) { v = call('online_move', `${q(ba.code)}, ${q(i % 2 ? bb.secret : ba.secret)}, ${i}, '24-21 13-11'`); rolls = v.rolls; }
  ok(rolls.length === 41 && rolls.every((x) => /^[1-6],[1-6]$/.test(x)), 'every move rolls the next turn\'s dice');
  ok(new Set(rolls).size > 8, `the dice vary (${new Set(rolls).size} different rolls in 41)`);
  v = call('online_move', `${q(ba.code)}, ${q(ba.secret)}, 40, '6-off 5-off', '0', 'mate'`);
  ok(v.rolls.length === 41 && v.status === 'over', 'the last move rolls nothing');
  const br = call('online_rematch', `${q(ba.code)}, ${q(ba.secret)}`);
  ok(br.rolls.length === 1 && br.status === 'playing', 'a Backgammon rematch starts with its own roll');

  // old rooms are cleared
  psql(`update public.online_games set updated_at = now() - interval '15 days' where code = '${k.code}';
        update public.online_games set updated_at = now() - interval '2 days' where code = '${call('online_create', `'chess', 'Old', 0`).code}';`);
  call('online_create', `'chess', 'New', 0`);
  ok(call('online_get', `${q(k.code)}`) === null, 'rooms idle 14 days are deleted');
  ok(psql(`select count(*) from public.online_games where p0_name = 'Old'`) === '0', 'unjoined rooms go after a day');

  // pool: one move is a whole visit (shots joined by spaces); the shot that ends the rack may hand the win
  // to either seat (a foul on the 8 loses), sent with the move as 'mate'
  const p0 = call('online_create', `'8-ball', 'Pia', 0`); const p1 = call('online_join', `${q(p0.code)}, 'Rex'`);
  v = call('online_move', `${q(p0.code)}, ${q(p0.secret)}, 0, '0a1b2c3d4e 1a2b3c4d5e:1234,0567'`);
  ok(v.moves?.[0] === '0a1b2c3d4e 1a2b3c4d5e:1234,0567', 'a pool visit of several shots is kept whole');
  refuses('online_move', `${q(p0.code)}, ${q(p1.secret)}, 1, '0a1b; drop'`, /Invalid move/, 'a pool visit with odd characters is refused');
  v = call('online_move', `${q(p0.code)}, ${q(p1.secret)}, 1, '0a1b2c3d4e=8', '0', 'mate'`);
  ok(v.status === 'over' && v.result === '0', 'the last visit can give the win to the other seat (potting the 8 early)');
  // snooker: a big break is a long visit (a 147 is 36 shots); up to 4000 characters
  const s0 = call('online_create', `'snooker', 'Sid', 0`); const s1 = call('online_join', `${q(s0.code)}, 'Ted'`);
  const longVisit = Array.from({ length: 300 }, () => '0a1b2c3d4e').join(' ');
  v = call('online_move', `${q(s0.code)}, ${q(s0.secret)}, 0, ${q(longVisit)}`);
  ok(v.moves?.[0]?.length === longVisit.length, 'a 3,300-character snooker visit is kept whole');
  refuses('online_move', `${q(s0.code)}, ${q(s1.secret)}, 1, ${q('0a1b2c3d4e '.repeat(400))}`, /Invalid move/, 'a visit over 4000 characters is refused');
  for (const game of ['six-red', 'billiards']) ok(!!call('online_create', `${q(game)}, 'Hal', 0`).code, `${game} rooms can be made`);
  const n9 = call('online_create', `'9-ball', 'Ivy', 1`);
  ok(n9.code && call('online_get', `${q(n9.code)}`).game === '9-ball', '9-ball rooms can be made');

  // the shared rate limit applies to making and joining rooms
  psql(`delete from public.submit_log`);
  limitOn = true;
  let made = 0; try { for (let i = 0; i < 10; i++) { call('online_create', `'chess', 'Spam', 0`); made++; } } catch { /* limited */ }
  ok(made === 6, `rate limit: 6 rooms a minute per address (made ${made})`);
} catch (e) {
  failed++;
  console.log(`✗ ${e.message}`);
} finally {
  try { run(bin('pg_ctl'), ['-D', path.join(dir, 'data'), '-m', 'immediate', 'stop']); } catch { /* already down */ }
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log(`${failed ? '✗' : '✓'} online SQL: ${passed} passed${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
