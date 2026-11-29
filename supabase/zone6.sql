-- ─────────────────────────────────────────────────────────────
--  Zone 6 · Inferno — one combined, re-runnable file.
--  Paste the whole thing into Supabase → SQL Editor → Run.
--  New Zone 6 games get added to this same file as they're built.
-- ─────────────────────────────────────────────────────────────

-- Game 31 · Magma Escape joins the leaderboard.
-- Points scale with the level and the x5 combo, and the bosses pay out in one go (the Volcano
-- Lord: 1,000 × level 15). Averaged over a whole game even a great run stays far below 1,000
-- points a second, so 3,000 leaves lots of room.
insert into public.games (id, title, max_points_per_second)
values ('magma-escape', 'Magma Escape', 3000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 32 · Avalanche Run joins the leaderboard.
-- (Rebuilt side-on on 21 Nov 2026.) Points: crystals (6 × run, a golden one 60); tricks (80 × run
-- a flip, a double 240, a triple 480, plus 40 for a grab or 90 for a superman, plus 50 for a sword
-- spin); a yeti cut down (150 × run) or flattened (200 × run); a snowball cut out of the air (30);
-- a rocket (20); a letter (50, and 500 for all four); a rock jumped (8), all in the x5 combo; a
-- rush 200 × run; 10 × run per 100 m; and at the hut 100 × run plus 300 × run for no tumbles.
-- A run 15 with every kicker flipped as many times as the air allows, a superman and a sword spin
-- each time and everything collected pays about 13,000 points a second at x5, so the ceiling is
-- 25,000 (it was 4,000, then 12,000: run this file again).
insert into public.games (id, title, max_points_per_second)
values ('avalanche-run', 'Avalanche Run', 25000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 33 · Dune Skiff joins the leaderboard.
-- Points scale with the course: a crystal 10 × course, a near miss 5, a rock jumped 8, a flight
-- off a dune (60 + 80 × seconds) × course, all in the x5 combo; a checkpoint (50 + 10 per second
-- left) × course; 10 × course per 100 m; at the finish (100 + 20 per second left) × course, plus
-- 300 × course for no spin-outs. Course 15 with every crystal, every crest flown flat out and the
-- combo held at x5 pays about 7,000 points a second, so 15,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('dune-skiff', 'Dune Skiff', 15000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 34 · Obsidian Bridge joins the leaderboard.
-- Points come only when the cart gets across: (200 + budget left ÷ 5) × bridge, plus 100 × bridge
-- for three stars. A crossing takes at least 5 s of physics after some building, and the richest
-- bridge pays a few thousand points, so even a quick player stays far below 1,000 points a second;
-- 2,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('obsidian-bridge', 'Obsidian Bridge', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 35 · Sunken Tomb joins the leaderboard.
-- Points come only when the Iceman escapes a chamber: (300 + 20 × moves under twice par) × chamber,
-- plus 100 × chamber for three stars (at or under par). Every move takes at least 0.085 s to show and
-- the chamber ends 1.5 s after the escape, so even played flat out at par a game stays below 2,000
-- points a second; 5,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('sunken-tomb', 'Sunken Tomb', 5000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 36 · Inferno Vault joins the leaderboard (Zone 6's Legends game).
-- Points scale with the level: a fire opal 40 × level, a frost shard 25 × level, a guard put out
-- or an ice statue shattered 150 × level (a brute 300 × level), a fireball smashed 20 × level (all
-- in the x5 combo); every opal on a level 150 × level; the ember key 100 × level; at the vault
-- door 100 × level, plus 250 × level for the Ghost bonus (never seen) and 2 × level per point of
-- ice left. A perfect level 15 pays about 70,000 points at x5 in well under half a minute, and
-- averaged over a game it is far less, so 12,000 leaves lots of room.
-- It is Zone 6's Legends game: a flawless run from level 1 opens the secret level 16 and the
-- Inferno Crystal, so it has a Legends row too. legend_min_ms: running straight through all 16
-- levels, ignoring every guard, takes about 100 s of play, so no real run can be under 60 s.
alter table public.games add column if not exists has_legend boolean not null default false;
alter table public.games add column if not exists legend_min_ms integer not null default 90000;
insert into public.games (id, title, max_points_per_second, has_legend, legend_min_ms)
values ('inferno-vault', 'Inferno Vault', 12000, true, 60000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second,
  has_legend = excluded.has_legend, legend_min_ms = excluded.legend_min_ms;

-- The Frost Crown's Shop set (released with Zone 6's Legends game): its name flair, "Ice Crown", is
-- never sold; the site draws it only beside names the Hall of Legends shows holding a crown. One row
-- in the flair allowlist (supabase/flair.sql) lets it ride along with a score; without it the flair
-- is simply dropped and the score still counts.
create table if not exists public.flair_catalog (id text primary key);
alter table public.flair_catalog enable row level security;
insert into public.flair_catalog (id) values ('flair-icecrown') on conflict (id) do nothing;

-- Check: six rows should come back (Inferno Vault with has_legend = true).
select id, title, max_points_per_second, has_legend, legend_min_ms from public.games where id in ('magma-escape', 'avalanche-run', 'dune-skiff', 'obsidian-bridge', 'sunken-tomb', 'inferno-vault');
