# TC Arcade — tcarcade.com

Browser-games site: plain HTML/CSS/JS with **no build step on deploy** — GitHub Pages
serves the committed files. "TC Arcade" is the one name for the site and its
publisher (until Nov 2026 it was "Quick Play Arcade" by "TC Game Hub"). Supabase holds the leaderboard (players enter a name only). GoatCounter
(code `tcgamehub`) is the **only** analytics — never add another tracker.

## Git workflow

- **Never commit or push without the owner's review and go-ahead.** Work on a review
  branch; merge to main only when told.
- Bump `CACHE_VERSION` in `sw.js` on every release (any merge to main that changes the site).
  Do it as the **last commit on the review branch** (plus a sitemap rebuild if game files
  changed: commit the game changes first, then run `node tools/build-pages.mjs` and commit
  `sitemap.xml`), wait for GitHub's "all tests passed", then fast-forward `main` to that exact
  commit. `main` only accepts commits that passed the tests, so nothing is committed on `main`
  itself.

## Structure rules

- Zones of 6 games, difficulty rising; the order lives in `ZONES` in `assets/js/games.js`
  (the source of truth for zones, slots and genres). The 6th game of each zone is a
  LEGENDS game. Zones 1–5 are full; Zone 6 (*Inferno*) opened on 30 Oct 2026 with Magma
  Escape; Avalanche Run joined on 20 Nov 2026 and was rebuilt side-on on 21 Nov 2026 (flips off kickers of four
  sizes, a sword for the yetis, an avalanche always in the picture; ice wolves from run 8 and the giant yeti on run 15
  since 26 Nov 2026). Inferno
  Vault (slot 36, a side-on stealth-and-puzzle game: crown jewels, rune tablets, levers, secrets) is Zone 6's Legends game and holds the Inferno Crystal (its secret
  level 16, The Heart of the Vault). Dune Skiff (slot 33), Obsidian Bridge (34) and Sunken Tomb (35, a push-block
  tomb puzzle, built in sections from 29 Nov 2026) fill the zone. A zone with no game yet (Zone 7) stays in `ZONES`
  but is not shown on the home page until its first game is registered.
- **Every game is open to everyone.** Zones are a recommended order; playing all six
  games of a zone completes it (+50 tokens, home-page celebration). Never add unlock
  gates back.
- Legends: finish a Legends game from level 1 without losing a life to open its secret
  final level and win the zone's Frost Crystal. Every 6 zones make a chapter (`CHAPTER_ZONES`), and a
  chapter's six crystals win its crown: Zones 1–6 the Frost Crown (`CROWN_EGGS = 6`, completed by the
  Inferno Crystal), Zones 7–12 the next one (`CROWNS` in games.js; names after the Frost Crown are working
  names until the owner picks them). A crown is never taken away: players crowned under the four-crystal
  rule (`CROWN_OF_FOUR_UNTIL`, to 30 Oct 2026) or the five-crystal rule (`CROWN_OF_FIVE_UNTIL`, to the end
  of 5 Dec 2026) keep theirs (`tools/check-legends.mjs`).
  Crystals gate nothing except golden characters. Until Nov 2026 they were the Golden Eggs
  and the Golden Crown: the code still says egg (`EGGS`, `eggSVG`, `Legends.eggs()`,
  `data-gold-theme`, reward `egg`) so saved progress, Legend codes and crowns carry over —
  rename only what players read, never those names.
- **Golden characters are crystal-only, never sold**, and every unlockable character must be
  GOLDEN, in every game, including future ones.
- Arcade tokens (`assets/js/tokens.js`) are **cosmetic only** and never touch scores;
  150/day earn cap; lifetime earned and owned items only ever grow (max-merge via
  Legend code). Spent at `/shop/`.
- Retro Vault (`/retro-vault/`) hosts legal homebrew only and posts no scores.
- The Iceman (hero of Magma Escape and Avalanche Run) is the site's mascot. `assets/img/iceman.png`
  and the home share card `assets/img/og.png` are drawn from the game's own art by
  `node tools/brand/render.mjs` (re-run it after changing his art or the site address).
- Phone header is a top bar with a ☰ menu (`assets/js/site.js`); nav links live in the
  sheet under 600px.
- What's new: `assets/js/news.js` (dated entries, newest first) builds `/new/` and the home page's
  latest three. Every game or Classic flagged NEW needs an entry linking it (`tools/check-news.mjs`).
  Work not live yet is dated `RELEASE_DAY` (the held release: Sat 5 Dec 2026); `CROWN_OF_FIVE_UNTIL` is the
  end of that day, and Ice Path's `FIRST_DAY` and `CLASSICS_FIRST_DAY` are that day — move all four together.
  A later release dates its entries with its own day instead (never one still to come; leave those four alone).

## The move from tcgamehub.win (Dec 2026)

The site moved from tcgamehub.win to tcarcade.com on 4 Dec 2026 (keep tcgamehub.win registered and
redirecting for at least a year). Saved progress lives in each browser under the address it was made on, so it travels
in the link: `https://tcarcade.com/<page>#carry=<data>`. Keep these working until mid-2027:
- `assets/js/theme-boot.js` (first script on every page) merges a carry in — only ever adds,
  keeps the earliest `crownAt`; a carry without a tcgamehub.win referrer waits for a yes
  (`site.js` moveNotice, which also shows the "moving" / "Bring my progress" notes).
- `carry/index.html` + `assets/js/carry-out.js` pack the progress on the old address. `sw.js`
  shows the carry page when a page on the old address redirects to tcarcade.com.
- After the move, tcgamehub.win is a Cloudflare 301 to the same page, except `/carry/`,
  `/assets/js/carry-out.js` and `/sw.js`, served by `tools/cloudflare/old-domain-worker.js`.
- Tests: `tools/check-carry.mjs` (in test-all) and `tools/e2e-carry.mjs` (real Chromium + service
  worker, both addresses on a local HTTPS server; needs port 443, run by hand).

## Adding a game

Follow `docs/ADDING_A_GAME.md`: copy `games/_template`, register it in
`assets/js/games.js` (with genres), add its copy to `assets/js/game-copy.js`, add its
Supabase row (each zone has one combined, re-runnable file: `supabase/zone5.sql`,
`supabase/zone6.sql`, … — the owner runs it in the Supabase SQL Editor, and scores are
rejected until then), then run
`node tools/build-pages.mjs --images`. Build each new game in sections for the owner's
review, and give it a `world.js`/`sim.js` + `check.mjs` level checker where levels are
generated.

## Online play (Chess and Checkers vs a friend in another browser)

`assets/js/online.js` + `supabase/online.sql` (the owner runs it; online play stays hidden until then).
A room is found by its 8-character code; the table has no visitor policies, so it's read and changed only
through the `online_*` functions, which check each seat's secret (kept on the device under `arcade:online`),
the turn and the move number. Live updates are Realtime Broadcast on `tc-online-<code>` and only say "look
again"; the room is read every few seconds while waiting, so it works without WebSockets. No scores, no
typed chat (preset reactions only); rooms go after a day unjoined or 14 days idle.

## Generated files — never hand-edit

`games/<id>/index.html`, `games/index.html`, `games/<genre>/`, `badges/index.html`, `new/index.html`,
`sitemap.xml`, `games/<id>/og.jpg`, the `build:*` blocks in `index.html` and other
pages, and the "N free browser games" counts in the home page title/meta. Change
`games.js`, `game-copy.js` or `tools/build-pages.mjs` and rebuild;
`node tools/build-pages.mjs --check` verifies without writing.

## Engine and gameplay rules

- Use the seeded `s.rng` for all gameplay randomness (the Daily Challenge depends on
  it); `Math.random` only for pure cosmetics like starfields. `tools/check-seeded.mjs` (in
  test-all) plays every game's bot with Math.random at 0 and at 0.9999 and fails if the game differs.
- Scores go only through the server-ticketed `submit_score_v2`. **NEVER put the
  service_role key in the repo.**
- Zone 3+ games get original sound/music (`assets/js/audio.js` styles with a custom
  `arp`/`oct` pattern).
- Portrait phones: `def.extend = { maxH, topShare }` grows the canvas into top/bottom
  bands (`shell.bands`); draw touch controls in the band (see Eggspress `drawPedals`,
  the racers' cockpit `drop()`), gated on `bands.bottom >= 150` so desktops are
  unchanged. Use `shell.coarse` for touch checks and `input.pointers` for multi-touch.
- On-screen buttons: read fingers from `shell.input.pointers` (or follow a pointer id and release on
  `pointerup`/`pointercancel`). Phones do not always report a finger lifting, so the engine compares
  its list with the phone's own after every touch event and lets lost fingers go, sending a
  `pointercancel` for each (`assets/js/touch.js`, checked by `tools/check-touch.mjs`). Never keep
  a private "finger is down" flag that only a `pointerup` can clear. Keep buttons 26 px clear of
  the screen's side edges (iPhones start their own swipes there).
- A game that draws with WebGL shows its GL canvas through `s.glLayer(canvas, { x, y, w, h })` and calls
  `layer.show()` each frame it rendered it (Void Breaker, Lunar Delivery, TC Pixel Craft), never
  `ctx.drawImage(glCanvas)` every frame: the 2D canvas draws the HUD over it. `?glcopy=1` brings the old
  copy back and `?fps=1` shows frames per second, for comparing on a phone. `tools/smoke.mjs` checks the layer lines up.
- Astro Blaster fires only on Space or mouse button.
- Embed mode: `/games/<id>/?embed=1` is the page game directories put in their frame (NoAdsGames, itch.io).
  The game stands alone there: no link on any screen (`unlink()` in engine.js strips a game's own extras
  too), no Tokens chip or token rewards, none of the page below the game (`html.embed` from theme-boot.js).
  Directories turn away games that lead to token sales, promotions or the rest of an arcade. Never add a
  link to an overlay without checking embed mode; `tools/smoke.mjs` fails a game that shows one.
- itch.io build: `node tools/build-itch.mjs <id>` writes `dist/itch/<id>.zip` (not committed) for an HTML5
  upload on tcarcade.itch.io: index.html at the top (`data-build="itch"`, `<base href="games/<id>/">`), only the
  files the game imports plus assets/css and assets/img. That page plays in embed mode (also on any *.itch.zone
  host) and GoatCounter counts it as `/itch/<id>`. `tools/check-itch.mjs` checks itch.io's rules for every
  game in its GAMES list; add a game there when it goes on itch.io.
- Run the level checkers after changing levels: `tools/check-*.mjs` and
  `games/*/check.mjs`.

## Testing

- `node tools/test-all.mjs` (or `--games=a,b`): every level checker, every game test
  (`games/<id>/test.mjs`) and the page-build check, in a few minutes, no browser.
- Game tests run the real `game.js` in Node via `tools/lib/headless.mjs` (engine stubbed:
  fixed 1/120 s step, lives, `onLifeLost`, `completeLevel`, seeded `s.rng`). Each proves
  its levels can be **finished after real mistakes** and that its **rules always hold**
  (in bounds, speed caps, goal counts). Every new game needs one (`docs/ADDING_A_GAME.md`),
  and every bug report gets a failing test before its fix. `tools/lib/bot-play.mjs` (`botPlay`)
  plays one level in a test with the game's benchmark bot.
- `node tools/bench.mjs` (or `--games=a,b`, `--seeds=N`): the benchmark. Each game's
  `games/<id>/bench.mjs` gives a bot (plays through the controls only, `b.skill` 0..1), one real
  `mistake`, `progress()` and `invariants()`. Hard rules, the same for every zone: an expert bot
  finishes every level after a mistake, started straight from that level; invariants hold every
  step; progress never stalls for `stuck` s; no exceptions. Every game needs a bench.mjs; games
  without one are listed as "no bot yet".
- **Difficulty standard** (owner's choice, 5 Dec 2026; `zoneBand` and `CURVE` in `assets/js/games.js`,
  judged in `tools/lib/standard.mjs`, pinned by `tools/check-bands.mjs`): every game is measured by the share of it an average bot
  (skill 0.55) clears in one run of 3 lives from level 1, against its zone's band
  (15% + 50% × 0.8^(zone − 1), ± 10 points: Zone 1 55–75%, Zone 6 21–41%). Curve rules for every zone:
  level 1 costs ≤ 0.5 lives, no level more than 2 above the two before it (levels in a bench's `bosses`
  excepted), the last three levels ≥ 1 above the first three, no level over 6. Legends: the expert
  flawless on levels 1–15 in at least half its runs, the average bot in at most 1 in 10. Games with
  undo set `puzzle` in their bench.mjs and are measured by their own yardstick instead (`measure` from their
  `measure.mjs`, its curve held by their check.mjs: Sunken Tomb counts the moves on the way out that ruin a chamber,
  Obsidian Bridge the budget room over the leanest bridge found, Snake Escape Puzzle how often random tapping clears a
  board within its move limit; Heist Planner keeps the lives curve, since a plan that sets off the alarm costs a life); games whose levels differ every run set `curveSeeds` (Eggspress 24). Bots turn `b.skill` into play through the shared player model
  `tools/lib/player.mjs` (reaction time, attention, look-ahead, aim, slips, noticing), so skill 0.55 is
  the same player in every game. The bench also plays at skill 0.3 and 0.8 (`--skills=none` for a quick
  run) and flags bots that can't measure yet: lives a level that barely move with skill (the 0.3 bot losing
  no more than 1.25 × the 0.8 bot's + 0.1; judged on lives since 11 Dec 2026, as the one-run share can't tell
  players apart when early levels cost nobody anything), or an expert that loses more than 0.5 lives a level
  besides its one mistake. **A game out of its band fails the benchmark and so "all tests passed"** (enforced
  from 11 Dec 2026, owner's choice); owner-approved exceptions are written in its bench.mjs as
  `band: { lo?, hi?, why }` (Dune Skiff up to 50%; Inferno Vault up to 95%, since its bots know every puzzle
  answer). The curve notes, the skill sweep and the Legends rates are on the GitHub run summary, reported only;
  a curve note the owner approves is written in the game's bench.mjs as `approved: { wall: { levels, why }, ceiling,
  first, climb: { why } }` and shown as approved (Crown Heist's floors 6 and 8; "no climb" in the five games approved
  as easier than their band). `supabase/report-level-reached.sql` (read-only; the owner runs it in the Supabase
  SQL Editor) compares how far real players get with the bands; its table of games is written by hand: add new games.
- `node tools/smoke.mjs` (or `--games=a,b`, `--zone=N`, `--quick`): every game in headless
  Chromium through the real engine (layout on phone + desktop, every level, lives,
  bonus/secret, game over, play again, stale cached pictures, embed mode with no links). Needs Playwright once:
  `npm install -g playwright && npx playwright install chromium`.
- `node tools/e2e-leaderboard.mjs` (by hand, Playwright, made-up scores): the leaderboard page on phone and
  desktop — game links, podium, bars, your row, Classics in times.
- `node tools/e2e-classic-reveal.mjs` (by hand, Playwright): a Mini Crossword or Sudoku grid with a square
  filled by 💡 Reveal or Hint is "solved with help" (`showHelped` in `classic.js`: no win, tokens, streak,
  best time or board); a ✔ Check or a hint that only points at a mistake still leaves a win, off the board.
- `node tools/e2e-retro.mjs` (by hand, Playwright): the Retro Vault on phone and desktop — every hosted game
  starts, keys and touch buttons reach it, Big screen, Stop, links, and "Load your own ROM" (system from the
  file or the names inside a .zip, too-big files, save states kept in the browser).
- `node tools/e2e-online-sql.mjs` (by hand, needs PostgreSQL installed): loads `supabase/online.sql` into a
  throw-away database and plays rooms through its functions as the visitor role (turns, repeats, wrong seats,
  results, draws, rematch, secrets never shown, rate limit). `tools/check-online.mjs` (in test-all) does the
  same for `assets/js/online.js` against a fake Supabase, Realtime hub and clock (`tools/lib/fake-online.mjs`).
  `node tools/e2e-chess-online.mjs` (by hand, Playwright, nothing leaves the machine: the fake Supabase on
  network routes, a small Realtime server on the WebSocket route): link, join, live moves, reload, draw,
  mate, rematch, resign, a watcher, polling without WebSockets, hidden until online.sql is run;
  `node tools/e2e-checkers-online.mjs` plays a whole Checkers game the same way (both boards and the server
  compared after every move), plus rematch, an accepted draw, resign, a watcher and polling. Both share
  `tools/lib/online-browser.mjs`; `node tools/e2e-pool-online.mjs` plays whole 8-Ball and 9-Ball racks, Snooker and Six-Red frames and an English Billiards game the same way (one
  online move = one visit, up to 4000 characters; both tables and a watcher's compared after every visit), plus rematch,
  conceding a frame and polling. The shared
  page parts (setup, invite, bar, reactions) are `assets/js/online-ui.js`.
- GitHub runs both on every push to a non-main branch and nightly on main
  (`.github/workflows/tests.yml`, smoke at every level, one job per zone, zones read from
  `games.js`). "all tests passed" is the check `main` requires.
- Local server: `python3 -m http.server 8765` from the repo root.
- `window.shell` is the live engine handle on a game page (`state`, `score`, `level`,
  `game`, `bands`, `input`) — handy for headless Playwright smoke tests.

## Working with the owner

When a decision is needed, present it as a short list of clickable options with a
recommended choice.
