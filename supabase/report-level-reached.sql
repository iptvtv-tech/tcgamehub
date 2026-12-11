-- ─────────────────────────────────────────────────────────────
--  How far real players get, against the difficulty bands (owner's choice, 11 Dec 2026: read it at
--  the 6 Jan 2027 stats check). READ-ONLY: paste into Supabase → SQL Editor → Run. Changes nothing.
--
--  A score's level is the level its run ended on, so (level − 1) / levels is the share of the game
--  that run cleared: the yardstick of the benchmark's average bot (tools/bench.mjs, zoneBand in
--  assets/js/games.js). The verdict compares the median run with the game's band (or its approved
--  exception). Only runs sent to the board count (players who skip the name box are missing, and
--  some may only send their good runs); daily runs are left out; undo puzzles are listed, not judged.
--  Set the start date and your own names (upper case) in `settings` first.
--  The table of games was written from games.js and the bench files on 11 Dec 2026: add new games.
-- ─────────────────────────────────────────────────────────────
with settings as (
  select timestamptz '2026-12-11 20:00+00' as since,     -- the 11 Dec release went live at 19:47 UTC
         array[]::text[] as skip_names                    -- e.g. array['THEO', 'TEST']
),
standard (game, zone, levels, lo, hi, puzzle) as (values
  ('neon-snake', 1, 20, 0.55, 0.75, false),
  ('feather-dash', 1, 20, 0.55, 0.75, false),
  ('prism-breaker', 1, 20, 0.55, 0.75, false),
  ('astro-blaster', 1, 20, 0.55, 0.75, false),
  ('crazy-putt', 1, 20, 0.55, 0.75, false),
  ('the-vault-job', 1, 15, 0.55, 1.00, false),
  ('snake-escape-puzzle', 2, 20, 0.45, 0.65, true),
  ('neon-beat', 2, 20, 0.45, 0.65, false),
  ('tower-topple', 2, 20, 0.45, 0.65, false),
  ('hyper-hex', 2, 20, 0.45, 0.65, false),
  ('galactic-alien-shooter', 2, 20, 0.45, 0.65, false),
  ('heist-planner', 2, 15, 0.45, 0.65, true),
  ('turbo-rush', 3, 20, 0.37, 0.57, false),
  ('bubble-blitz', 3, 20, 0.37, 0.57, false),
  ('pinball-blast', 3, 20, 0.37, 0.57, false),
  ('star-strike', 3, 20, 0.37, 0.57, false),
  ('eggspress', 3, 20, 0.37, 0.57, false),
  ('crypt-of-crowns', 3, 15, 0.37, 0.75, false),
  ('tc-pixel-craft', 4, 15, 0.31, 0.51, false),
  ('dungeon-escape', 4, 20, 0.30, 0.51, false),
  ('neon-drift', 4, 20, 0.31, 0.51, false),
  ('crystal-cascade', 4, 20, 0.31, 0.51, false),
  ('void-breaker', 4, 20, 0.31, 1.00, false),
  ('crown-heist', 4, 15, 0.31, 0.51, false),
  ('lunar-delivery', 5, 20, 0.25, 0.45, false),
  ('orbit-hopper', 5, 20, 0.25, 0.45, false),
  ('station-defense', 5, 20, 0.25, 0.90, false),
  ('dock-master', 5, 20, 0.25, 0.60, false),
  ('astro-explorer', 5, 20, 0.25, 0.45, false),
  ('vault-of-stars', 5, 15, 0.25, 0.45, false),
  ('magma-escape', 6, 15, 0.21, 0.41, false),
  ('avalanche-run', 6, 15, 0.21, 0.41, false),
  ('dune-skiff', 6, 15, 0.21, 0.50, false),
  ('obsidian-bridge', 6, 15, 0.21, 0.41, true),
  ('sunken-tomb', 6, 15, 0.21, 0.41, true),
  ('inferno-vault', 6, 15, 0.21, 0.95, false)
),
runs as (
  select s.game, s.name,
         least(1.0, greatest(0.0, (s.level - 1)::numeric / st.levels)) as share
  from public.scores s
  join standard st on st.game = s.game
  cross join settings
  where s.mode = 'normal'
    and s.created_at >= settings.since
    and upper(s.name) <> all (settings.skip_names)
)
select st.zone,
       st.game,
       count(r.game) as runs,
       count(distinct r.name) as players,
       round(100 * percentile_cont(0.5) within group (order by r.share))::int as median_share_pct,
       round(100 * avg(r.share))::int as mean_share_pct,
       round(100 * st.lo)::int || '–' || round(100 * st.hi)::int || '%' as band,
       case when st.puzzle then 'puzzle (not judged)'
            when count(r.game) < 20 then 'too few runs (under 20)'
            when percentile_cont(0.5) within group (order by r.share) < st.lo then 'harder than the band'
            when percentile_cont(0.5) within group (order by r.share) > st.hi then 'easier than the band'
            else 'in band' end as verdict
from standard st
left join runs r on r.game = st.game
group by st.zone, st.game, st.lo, st.hi, st.puzzle
order by st.zone, st.game;
