-- ─────────────────────────────────────────────────────────────
--  The Classics shelf (/classics/): one combined, re-runnable file, like supabase/zone6.sql.
--  Each Classic that posts scores gets its row here as it is built (Solitaire first); run the whole
--  file again in the Supabase SQL Editor after each one. Scores for a Classic are rejected
--  ("Unknown game") until its row exists.
--
--  Classics post best times, turned into a higher-is-better score by the game (a faster solve scores
--  more), through the same server-ticketed submit_score_v2 as every other game. The two-player games
--  (Chess, Checkers) post no scores and need no row.
-- ─────────────────────────────────────────────────────────────

-- Rows, one per Classic, as each is built:

-- Solitaire (Klondike): the deal of the day (mode daily) and draw-1 free play (mode normal) post a
-- best-time score: 30,000 less 10 a second, never under 1,000. A very fast win (about a minute) is
-- ~500 points a second; 2,000 still allows a win in 15 seconds.
insert into public.games (id, title, max_points_per_second)
values ('solitaire', 'Solitaire', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- FreeCell: the deal of the day (daily) and free play (normal), scored the same way as Solitaire.
insert into public.games (id, title, max_points_per_second)
values ('freecell', 'FreeCell', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Spider Solitaire: one suit only (the deal of the day and free play); two-suit wins stay on the device.
insert into public.games (id, title, max_points_per_second)
values ('spider-solitaire', 'Spider Solitaire', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Minesweeper: the deal of the day (Intermediate, mode daily) and Expert free play (normal), the same
-- time score. Fast Intermediate solves take under 15 seconds, so it allows 4,000 points a second.
insert into public.games (id, title, max_points_per_second)
values ('minesweeper', 'Minesweeper', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Sudoku: the puzzle of the day (mode daily, Easy on Monday up to Expert on Sunday) and Expert free play
-- (normal), the same time score. An Easy daily can fall in under two minutes, so 2,000 points a second.
insert into public.games (id, title, max_points_per_second)
values ('sudoku', 'Sudoku', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Word Search: the puzzle of the day (Medium, mode daily) and Hard free play (normal), the same time score.
insert into public.games (id, title, max_points_per_second)
values ('word-search', 'Word Search', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Video Poker: the Daily 10 only (mode daily) — the chips won over ten hands at five chips each (a royal
-- flush alone pays 4,000). Free play uses fun chips kept on the device and posts nothing.
insert into public.games (id, title, max_points_per_second)
values ('video-poker', 'Video Poker', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Mini Crossword: the mini of the day only (mode daily), the same time score. A fast solve takes about
-- 20 seconds, so it allows 2,000 points a second.
insert into public.games (id, title, max_points_per_second)
values ('mini-crossword', 'Mini Crossword', 2000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Block Drop: the drop of the day (mode daily) and free play (normal) post points, not times (higher is
-- better). Points grow with the level: a fast, strong game at the top speed can pass 1,500 points a
-- second for a while, so it allows 4,000 (the check is over the whole game, plus 5,000 to spare).
insert into public.games (id, title, max_points_per_second)
values ('block-drop', 'Block Drop', 4000)
on conflict (id) do update set title = excluded.title, max_points_per_second = excluded.max_points_per_second;

-- Check: one row per Classic above.
select id, title, max_points_per_second from public.games where id in ('solitaire', 'freecell', 'spider-solitaire', 'minesweeper', 'sudoku', 'word-search', 'video-poker', 'mini-crossword', 'block-drop');
