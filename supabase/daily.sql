-- ─────────────────────────────────────────────────────────────
--  TC Arcade Daily (/daily/): Ice Path's board. One combined, re-runnable file, like supabase/classics.sql:
--  run it in the Supabase SQL Editor. Ice Path scores are rejected ("Unknown game") until its row exists.
--
--  Today's puzzle only (mode daily), the first solve of the day: the solve time plus 10 seconds for each
--  move over par, posted as the Classics' time score (30,000 less 10 a second, never under 1,000) through
--  the same server-ticketed submit_score_v2 as every other game. The level column holds the moves.
--  A Monday lake can be solved in about 4 seconds (~29,960 points), so it allows 10,000 points a second.
-- ─────────────────────────────────────────────────────────────

insert into public.games (id, title, max_points_per_second)
values ('ice-path', 'Ice Path', 10000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Check: one row.
select id, title, max_points_per_second from public.games where id = 'ice-path';
