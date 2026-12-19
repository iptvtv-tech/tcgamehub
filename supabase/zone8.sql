-- ─────────────────────────────────────────────────────────────
--  Zone 8 · Ember Keep — one combined, re-runnable file.
--  Paste the whole thing into Supabase → SQL Editor → Run.
--  New Zone 8 games get added to this same file as they're built.
-- ─────────────────────────────────────────────────────────────

-- Game 43 · Ember Siege 3D joins the leaderboard.
-- Points scale with the level, in the x4 combo: an imp frozen 100 × level, an ember knocked out of the
-- air 10 × level, a snowflake 20 × level, a frost heart 50 × level, the lift 300 × level plus 100 × level
-- for each shield pip left. A level takes most players a minute or more, and freezing an imp takes at
-- least a couple of snowballs, so even level 20 at x4 pays well under 2,000 points a second over a run;
-- 5,000 leaves lots of room.
insert into public.games (id, title, max_points_per_second)
values ('ember-siege', 'Ember Siege 3D', 5000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Game 44 · Frost Catapult joins the leaderboard.
-- Points scale with the level, in the x4 combo: an imp frozen 100 × level, an imp shattered in its ice
-- 60 × level, ice shattered 8 × level a block, a plank snapped 6 × level, each spare snowball 150 × level,
-- and 100 × level for the level. A shot takes several seconds to fly and settle, so even level 20 at x4
-- pays well under 1,500 points a second over a run; 4,000 leaves lots of room.
insert into public.games (id, title, max_points_per_second)
values ('frost-catapult', 'Frost Catapult', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;
