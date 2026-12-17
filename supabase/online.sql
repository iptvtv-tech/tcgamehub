-- ─────────────────────────────────────────────────────────────
--  ONLINE PLAY (Dec 2026): the two-player Classics against a friend in another browser: Chess, Checkers,
--  Four in a Row, Flip Discs, Dots and Boxes, Mancala, Five in a Row, Battle Fleet, Nine Men's Morris,
--  Backgammon, and 8-Ball and 9-Ball pool.
--  One combined, re-runnable file: run it in the Supabase SQL Editor (needs supabase/schema.sql,
--  which every TC Arcade database already has). Online play stays hidden on the site until it is run.
--
--  How it works
--  • A room is one game, found by its 8-character code (the link the players share). Rooms can't be
--    listed: visitors read a room only through online_get(code), never the table itself.
--  • Each seat has a secret that only the device sitting there knows (kept in that browser). Every
--    change goes through the functions below, which check the secret, whose turn it is and the move
--    number, so a double tap or a second tab can't move twice and nobody can move for the other side.
--  • Seat 0 moves first (White in Chess, Black in Checkers), seat 1 second, and the seats take turns:
--    one move is one whole turn. Moves are short text ("e2e4", "e7e8q", "22-18", "15x22x29"; a turn of
--    several steps, like Mancala's extra turns or Backgammon's checkers, is its steps with spaces
--    between); both browsers check them with the game's own rules.
--  • Backgammon's dice are rolled here, never in a browser: rolls[n] is the roll for turn n (the first one
--    when the second player joins, the next with every move), so nobody can choose their dice.
--  • Pool and snooker: one move is a whole visit to the table (every shot until the turn passes, joined
--    by spaces), so a big break is long text (up to 4000 characters).
--  • No scores, no chat: names only (the same rules as the leaderboards), and rooms are deleted after
--    a day unjoined or 14 days without a move.
--  • Live updates use Supabase Realtime Broadcast on the channel "tc-online-<code>" (nothing to set up:
--    public channels are on by default). The table is the truth; a message only says "look again".
-- ─────────────────────────────────────────────────────────────

create table if not exists public.online_games (
  code        text primary key check (code ~ '^[2-9A-HJ-NP-Z]{8}$'),
  game        text not null,
  p0_name     text check (char_length(p0_name) between 1 and 12),
  p1_name     text check (char_length(p1_name) between 1 and 12),
  p0_secret   text,
  p1_secret   text,
  moves       text[] not null default '{}',
  status      text not null default 'waiting' check (status in ('waiting', 'playing', 'over')),
  result      text check (result in ('0', '1', 'draw')),
  reason      text check (reason in ('mate', 'resign', 'stalemate', 'agreed', 'rules', 'illegal')),
  draw_offer  smallint check (draw_offer in (0, 1)),
  next_code   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.online_games add column if not exists rolls text[] not null default '{}';
-- which games (re-run safe: the list grows as games are added)
alter table public.online_games drop constraint if exists online_games_game_check;
alter table public.online_games add constraint online_games_game_check check (game in ('chess', 'checkers', 'four-in-a-row', 'flip-discs', 'dots-and-boxes', 'mancala', 'five-in-a-row', 'battle-fleet', 'nine-mens-morris', 'backgammon', '8-ball', '9-ball', 'snooker', 'six-red', 'billiards'));
create index if not exists online_games_updated_idx on public.online_games (updated_at);
alter table public.online_games enable row level security;   -- no policies: only the functions below can touch it

-- Longest game kept: 600 plies (300 moves each). A game that reaches it is a draw.
-- ── helpers (not callable by visitors) ───────────────────────
create or replace function public._online_name(p_name text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_name text; v_norm text;
begin
  v_name := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  if v_name !~ '^[A-Za-z0-9 _.-]{1,12}$' then raise exception 'Letters and numbers only (max 12).'; end if;
  v_norm := regexp_replace(translate(lower(v_name), '013457@$', 'oieastas'), '[^a-z]', '', 'g');
  if exists (select 1 from public.banned_words b where position(b.word in v_norm) > 0) then
    raise exception 'Please choose a friendlier name.';
  end if;
  return v_name;
end;
$$;
revoke all on function public._online_name(text) from public, anon, authenticated;

create or replace function public._online_secret()
returns text language sql volatile security definer set search_path = public as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
$$;
revoke all on function public._online_secret() from public, anon, authenticated;

-- A new unused room code: 8 characters from 31 (no 0/O, 1/I/L), from random bytes.
create or replace function public._online_code()
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  alpha constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_hex text; v_code text; i int;
begin
  loop
    v_hex := replace(gen_random_uuid()::text, '-', '');
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(alpha, 1 + (('x' || substr(v_hex, 1 + i * 4, 4))::bit(16)::int % 31), 1);
    end loop;
    exit when not exists (select 1 from public.online_games where code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke all on function public._online_code() from public, anon, authenticated;

-- Two dice for Backgammon, "3,5" (the first roll of a game is never a double, as in the opening roll).
create or replace function public._online_roll(p_first boolean)
returns text language plpgsql volatile security definer set search_path = public as $$
declare a int; b int;
begin
  a := 1 + floor(random() * 6)::int;
  if p_first then b := 1 + floor(random() * 5)::int; if b >= a then b := b + 1; end if;
  else b := 1 + floor(random() * 6)::int; end if;
  return a || ',' || b;
end;
$$;
revoke all on function public._online_roll(boolean) from public, anon, authenticated;

-- The seat a secret sits in (null if it sits in neither).
create or replace function public._online_seat(g public.online_games, p_secret text)
returns int language sql immutable set search_path = public as $$
  select case when p_secret is null or p_secret = '' then null
              when p_secret = g.p0_secret then 0
              when p_secret = g.p1_secret then 1 end;
$$;
revoke all on function public._online_seat(public.online_games, text) from public, anon, authenticated;

-- What a visitor may see of a room: never the secrets.
create or replace function public._online_view(g public.online_games, p_secret text)
returns json language sql stable set search_path = public as $$
  select json_build_object(
    'code', g.code, 'game', g.game, 'names', json_build_array(g.p0_name, g.p1_name),
    'moves', to_json(g.moves), 'ply', coalesce(array_length(g.moves, 1), 0),
    'status', g.status, 'result', g.result, 'reason', g.reason, 'draw_offer', g.draw_offer,
    'next_code', g.next_code, 'you', public._online_seat(g, p_secret), 'rolls', to_json(g.rolls),
    'updated_at', g.updated_at);
$$;
revoke all on function public._online_view(public.online_games, text) from public, anon, authenticated;

create or replace function public._online_cleanup()
returns void language sql security definer set search_path = public as $$
  delete from public.online_games
  where (status = 'waiting' and updated_at < now() - interval '1 day')
     or updated_at < now() - interval '14 days';
$$;
revoke all on function public._online_cleanup() from public, anon, authenticated;

-- ── what the site calls ──────────────────────────────────────

-- Make a room and sit in seat p_seat (0 moves first). Returns the code and this device's secret.
create or replace function public.online_create(p_game text, p_name text, p_seat int)
returns json language plpgsql volatile security definer set search_path = public as $$
declare v_name text; v_code text; v_secret text;
begin
  if p_game not in ('chess', 'checkers', 'four-in-a-row', 'flip-discs', 'dots-and-boxes', 'mancala', 'five-in-a-row', 'battle-fleet', 'nine-mens-morris', 'backgammon', '8-ball', '9-ball', 'snooker', 'six-red', 'billiards') then raise exception 'Unknown game'; end if;
  if p_seat not in (0, 1) then raise exception 'Invalid seat'; end if;
  v_name := public._online_name(p_name);
  perform public._rate_limit();
  perform public._online_cleanup();
  v_code := public._online_code();
  v_secret := public._online_secret();
  insert into public.online_games (code, game, p0_name, p1_name, p0_secret, p1_secret)
  values (v_code, p_game,
          case when p_seat = 0 then v_name end, case when p_seat = 1 then v_name end,
          case when p_seat = 0 then v_secret end, case when p_seat = 1 then v_secret end);
  return json_build_object('code', v_code, 'secret', v_secret, 'seat', p_seat);
end;
$$;

-- Take the open seat of a waiting room. Returns this device's secret and seat.
create or replace function public.online_join(p_code text, p_name text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare g public.online_games; v_name text; v_secret text; v_seat int;
begin
  v_name := public._online_name(p_name);
  perform public._rate_limit();
  select * into g from public.online_games where code = upper(p_code) for update;
  if not found then raise exception 'That game has ended or the link is wrong.'; end if;
  if g.status <> 'waiting' then raise exception 'Both seats are taken.'; end if;
  v_secret := public._online_secret();
  v_seat := case when g.p0_secret is null then 0 else 1 end;
  update public.online_games set
    p0_name = case when v_seat = 0 then v_name else p0_name end,
    p1_name = case when v_seat = 1 then v_name else p1_name end,
    p0_secret = case when v_seat = 0 then v_secret else p0_secret end,
    p1_secret = case when v_seat = 1 then v_secret else p1_secret end,
    status = 'playing', updated_at = now(),
    rolls = case when g.game = 'backgammon' then array[public._online_roll(true)] else rolls end
  where code = g.code;
  return json_build_object('code', g.code, 'secret', v_secret, 'seat', v_seat);
end;
$$;

-- Read a room (null if there is none). With your secret, "you" says which seat is yours.
create or replace function public.online_get(p_code text, p_secret text default null)
returns json language sql stable security definer set search_path = public as $$
  select public._online_view(g, p_secret) from public.online_games g where g.code = upper(p_code);
$$;

-- Play a move. p_ply is the number of moves already played (so a repeat is refused).
-- p_result / p_reason end the game when this move does (mate, stalemate, a rules draw).
create or replace function public.online_move(p_code text, p_secret text, p_ply int, p_move text,
                                              p_result text default null, p_reason text default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare g public.online_games; v_seat int; v_ply int;
begin
  select * into g from public.online_games where code = upper(p_code) for update;
  if not found then raise exception 'That game has ended or the link is wrong.'; end if;
  v_seat := public._online_seat(g, p_secret);
  if v_seat is null then raise exception 'You are not playing in this game.'; end if;
  if g.status <> 'playing' then raise exception 'This game is over.'; end if;
  v_ply := coalesce(array_length(g.moves, 1), 0);
  if p_ply is distinct from v_ply then raise exception 'Out of step: reload the game.'; end if;
  if v_ply % 2 <> v_seat then raise exception 'It is not your turn.'; end if;
  -- (a pool or snooker move is a whole visit: several shots in base 36, joined by spaces)
  if p_move is null or length(p_move) > 4000 or p_move !~ '^[A-Za-z0-9=.:,+ -]+$' then raise exception 'Invalid move'; end if;
  if p_result is not null and (p_result not in ('0', '1', 'draw') or p_reason not in ('mate', 'stalemate', 'rules')) then
    raise exception 'Invalid result';
  end if;
  -- a win ends with reason 'mate' (either seat: in Mancala or Dots and Boxes the last move can lose, and in pool a foul on the 8)
  if (p_result = '0' or p_result = '1') and p_reason <> 'mate' then raise exception 'Invalid result'; end if;
  if p_result is null and v_ply + 1 >= 600 then p_result := 'draw'; p_reason := 'rules'; end if;
  update public.online_games set
    moves = moves || p_move, draw_offer = null,
    rolls = case when g.game = 'backgammon' and p_result is null then rolls || public._online_roll(false) else rolls end,
    status = case when p_result is null then 'playing' else 'over' end,
    result = p_result, reason = case when p_result is null then null else p_reason end,
    updated_at = now()
  where code = g.code returning * into g;
  return public._online_view(g, p_secret);
end;
$$;

-- Resign, offer a draw, accept or decline one, or end a game your browser's rules say is over
-- (the player to move has no legal move: p_action 'end' with p_result and p_reason).
create or replace function public.online_act(p_code text, p_secret text, p_action text,
                                             p_result text default null, p_reason text default null)
returns json language plpgsql volatile security definer set search_path = public as $$
declare g public.online_games; v_seat int; v_ply int;
begin
  select * into g from public.online_games where code = upper(p_code) for update;
  if not found then raise exception 'That game has ended or the link is wrong.'; end if;
  v_seat := public._online_seat(g, p_secret);
  if v_seat is null then raise exception 'You are not playing in this game.'; end if;
  if g.status <> 'playing' then raise exception 'This game is over.'; end if;
  v_ply := coalesce(array_length(g.moves, 1), 0);
  if p_action = 'resign' then
    update public.online_games set status = 'over', result = (1 - v_seat)::text, reason = 'resign',
      draw_offer = null, updated_at = now() where code = g.code returning * into g;
  elsif p_action = 'offer' then
    if g.draw_offer is not null then raise exception 'A draw is already offered.'; end if;
    update public.online_games set draw_offer = v_seat, updated_at = now() where code = g.code returning * into g;
  elsif p_action = 'accept' then
    if g.draw_offer is distinct from 1 - v_seat then raise exception 'No draw is offered.'; end if;
    update public.online_games set status = 'over', result = 'draw', reason = 'agreed', draw_offer = null,
      updated_at = now() where code = g.code returning * into g;
  elsif p_action = 'decline' then
    if g.draw_offer is distinct from 1 - v_seat then raise exception 'No draw is offered.'; end if;
    update public.online_games set draw_offer = null, updated_at = now() where code = g.code returning * into g;
  elsif p_action = 'end' then
    -- The player to move records what their browser's rules say about the position they face:
    -- checkmate or stalemate the mover's browser didn't send, a rules draw, or an illegal last move
    -- (which loses for the player who made it). Online games post no scores, so this is trusted.
    if v_seat <> v_ply % 2 then raise exception 'Only the player to move can do that.'; end if;
    if p_reason = 'illegal' then
      if p_result is distinct from (1 - (v_ply - 1) % 2)::text or v_ply = 0 then raise exception 'Invalid result'; end if;
    elsif p_reason in ('mate') then
      if p_result is null or p_result not in ('0', '1') then raise exception 'Invalid result'; end if;
    elsif p_reason in ('stalemate', 'rules') then
      if p_result is distinct from 'draw' then raise exception 'Invalid result'; end if;
    else raise exception 'Invalid result';
    end if;
    update public.online_games set status = 'over', result = p_result, reason = p_reason, draw_offer = null,
      updated_at = now() where code = g.code returning * into g;
  else
    raise exception 'Invalid action';
  end if;
  return public._online_view(g, p_secret);
end;
$$;

-- After a game: a new room with the same two players, sides swapped, ready to play. Both devices
-- keep their secrets, so neither has to join again; asking twice returns the same new room.
create or replace function public.online_rematch(p_code text, p_secret text)
returns json language plpgsql volatile security definer set search_path = public as $$
declare g public.online_games; v_seat int; v_code text;
begin
  select * into g from public.online_games where code = upper(p_code) for update;
  if not found then raise exception 'That game has ended or the link is wrong.'; end if;
  v_seat := public._online_seat(g, p_secret);
  if v_seat is null then raise exception 'You are not playing in this game.'; end if;
  if g.status <> 'over' then raise exception 'Finish this game first.'; end if;
  if g.next_code is not null and exists (select 1 from public.online_games where code = g.next_code) then
    return public.online_get(g.next_code, p_secret);
  end if;
  v_code := public._online_code();
  insert into public.online_games (code, game, p0_name, p1_name, p0_secret, p1_secret, status, rolls)
  values (v_code, g.game, g.p1_name, g.p0_name, g.p1_secret, g.p0_secret, 'playing',
          case when g.game = 'backgammon' then array[public._online_roll(true)] else '{}' end);
  update public.online_games set next_code = v_code, updated_at = now() where code = g.code;
  return public.online_get(v_code, p_secret);
end;
$$;

grant execute on function public.online_create(text, text, int)                to anon, authenticated;
grant execute on function public.online_join(text, text)                       to anon, authenticated;
grant execute on function public.online_get(text, text)                        to anon, authenticated;
grant execute on function public.online_move(text, text, int, text, text, text) to anon, authenticated;
grant execute on function public.online_act(text, text, text, text, text)      to anon, authenticated;
grant execute on function public.online_rematch(text, text)                    to anon, authenticated;

-- Check: the table is there and visitors can't read it directly (this should say 0 policies).
select count(*) as visitor_policies from pg_policies where tablename = 'online_games';
