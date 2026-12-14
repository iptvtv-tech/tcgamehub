-- ─────────────────────────────────────────────────────────────
--  Zone 7 · Emerald Wilds — one combined, re-runnable file.
--  Paste the whole thing into Supabase → SQL Editor → Run.
--  New Zone 7 games get added to this same file as they're built.
-- ─────────────────────────────────────────────────────────────

-- Game 37 · Vine Swing joins the leaderboard.
-- Points scale with the level, in the x5 combo: a new vine caught 20 × level, fruit 10 × level,
-- the treehouse 150 × level (plus 50 × level with no splash). A vine takes at least about a second
-- (a swing up, a flight), so even level 20 at x5 with every piece of fruit pays well under 1,500
-- points a second; 4,000 leaves lots of room.
insert into public.games (id, title, max_points_per_second)
values ('vine-swing', 'Vine Swing', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 38 · Lily Hop joins the leaderboard.
-- A hop pays 10 × level (no combo), the lotus 100 × level, plus 50 × level with no UNDO or RESTART.
-- A hop takes at least a quarter of a second to show, so even pond 30 pays under 1,500 points a
-- second; 3,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('lily-hop', 'Lily Hop', 3000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 39 · Canopy Glide joins the leaderboard.
-- A new tree pays 20 × level, an acorn 25 × level, the nest 150 × level (plus 50 × level with no
-- fall), in the x5 combo. A glide between trees takes a couple of seconds, so even level 20 at x5
-- pays well under 1,500 points a second; 4,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('canopy-glide', 'Canopy Glide', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 40 · River Rapids 3D joins the leaderboard.
-- A flag pays 50 × level, a mango 25 × level, a close shave 15 × level, the landing 200 × level
-- (plus 100 × level with no flip), in the x5 combo. A river takes 40–60 s, so even river 15 at x5
-- pays well under 1,500 points a second over a run; 4,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('river-rapids', 'River Rapids 3D', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 41 · Rhino Run joins the leaderboard.
-- A smashed wall pays 30 × level, a melon 25 × level, a salt lick 50 × level, the waterhole 200 × level
-- (plus 100 × level with no crash), in the x5 combo. A trail takes 25–45 s, so even trail 20 at x5
-- pays well under 1,500 points a second over a run; 4,000 leaves room.
insert into public.games (id, title, max_points_per_second)
values ('rhino-run', 'Rhino Run', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 42 · Emerald Temple joins the leaderboard (Zone 7's Legends game).
-- The door pays 300 × level (plus 150 × level untouched and up to 200 × level for ice left), a plate
-- 60 × level, a bead 40 × level, a lily 25 × level, in the x5 combo. A level takes 40–90 s, so even
-- level 16 at x5 pays well under 1,500 points a second over a run; 4,000 leaves room.
-- It can make you a Legend (has_legend), like the other Legends games: a flawless run takes at least a minute.
alter table public.games add column if not exists has_legend boolean not null default false;
alter table public.games add column if not exists legend_min_ms integer not null default 90000;
insert into public.games (id, title, max_points_per_second, has_legend, legend_min_ms)
values ('emerald-temple', 'Emerald Temple', 4000, true, 60000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second,
  has_legend = excluded.has_legend, legend_min_ms = excluded.legend_min_ms;
