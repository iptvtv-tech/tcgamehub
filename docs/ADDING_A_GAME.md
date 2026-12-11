# Adding a new game

The shared engine (`assets/js/engine.js`) already handles the title menu, level banners, bonus rounds, combos, lives, pause, sound, the game-over screen, high scores, the daily challenge and badges. A new game only needs to describe itself and draw.

## Steps

### 1. Copy the template
Copy `games/_template/` to `games/<your-id>/`, for example `games/space-dodge/`. Use lowercase letters and dashes only.

The template is a small working game called "Star Catcher". Open `http://localhost:8000/games/_template/` to try it.

### 2. Edit `games/<your-id>/game.js`
- Set `id: 'space-dodge'`. It must match the folder name.
- Write your game class. It needs three methods:

| Method | When it runs |
|---|---|
| `startLevel(level, bonus)` | At the start of every level. Build the level here. `bonus` is `true` on every 5th level. |
| `update(dt)` | 120 times a second while playing. `dt` is in seconds. |
| `render(ctx)` | Every frame. Draw with canvas 2D, using coordinates `0..width, 0..height`. |

And these optional ones: `onAction(a)`, `onPointerMove(x, y, down)`, `idle(dt)`, `reset()`, `onLifeLost()`, `onLevelClear()`, `onGameOver()`.

`onAction` receives `'left' 'right' 'up' 'down'` (arrow keys, WASD or swipes), `'action'` (Space/Enter), `'press'` (finger or mouse down), `'tap'` and `'release'`.

### 3. Things the engine gives you (`this.s` in the template)

```js
s.rng.range(a, b) / s.rng.int(a, b) / s.rng.chance(p) / s.rng.pick(arr)  // seeded random: USE THIS for gameplay
s.speed(0.07)                   // 1.07^(level-1): use it to scale speed/difficulty per level
s.award(10 * level, x, y, { chain: true, color })  // add points (x combo if chain) with a floating "+10"
s.resetCombo()                  // e.g. when the player misses
s.completeLevel()               // level done → banner → startLevel(level + 1)
s.hurt()                        // lose a life; game over on the last one
s.unlock('badge-id')            // unlock a badge listed in games.js
s.sound.play('coin' | 'eat' | 'gem' | 'golden' | 'powerup' | 'flap' | 'bounce' | 'brick' | 'boom' | 'hit' | 'metal' | 'life', intensity)
s.fx.burst(x, y, { color, count, speed })  s.fx.ring(x, y)  s.fx.text(x, y, 'Nice!')  s.fx.shake(6)  s.fx.flash('#fff')
s.input.isDown('left')          // held keys
s.level  s.bonus  s.score  s.lives  s.comboCount  s.multiplier  s.bonusLeft  s.state
```

Always use `s.rng` for anything that affects gameplay, such as where things spawn. That's what makes the **Daily Challenge** identical for every player. For purely cosmetic things like background stars, `Math.random()` is fine.

Badges named `level10`, `score5k`, `score10k` or `combo3` unlock **automatically**. The engine reads the number from the id.

### 4. Register it in `assets/js/games.js`

```js
{
  id: 'space-dodge',
  title: 'Space Dodge',
  tagline: 'One line that sells it.',
  controls: '← → or drag',
  difficulty: 'Medium',
  color: '#34d399',          // accent colour for the card, HUD and glow
  isNew: true,               // NEW pill on the cards; keep it on the newest 2–3 games only (turn the oldest off)
  achievements: [
    { id: 'level10', icon: '🚀', title: 'Deep Space', desc: 'Reach level 10' },
  ],
},
```

Add `genres: ['puzzle', 'space']` too (ids from `GENRES` at the top of games.js; the first one is the main genre). The genre pages, the pills on the cards and the "More games like this" list use it.

The leaderboard tab, daily-challenge rotation, "Try another game" links and badge list all update from this entry. The home page grid, the game's own page and the genre pages are **written by a script** — see step 5b.

### 4b. Give it a golden character (every game must have one)
Legends unlock a golden version of the main character in **every** game. Add a `gold` name to the entry, e.g. `gold: 'Golden Rocket'`, and in your `render()` use the gold colours when `this.s.gold` is true:

```js
ctx.fillStyle = this.s.gold ? '#fbbf24' : '#22d3ee';
```

The engine adds the "✨ Golden …: ON/OFF" switch to the game's menu, and the Hall of Legends lists it automatically.

### 4c. (Optional) Make it a Legend game
A Legend game has an ending, and a secret level for flawless runs. In `runGame({...})` add:

```js
finalLevel: 15,            // the last normal level
secretLevel: 16,           // only reached from level 1 with no lives lost
bonusLevels: [5, 10],      // which levels are bonus rounds
secretTitle: '★ THE SECRET ★',
winTitle: 'You made it!',
sealedHint: 'Something stays locked… perhaps a more careful player?',
titleHint: 'Legends say a flawless player finds something special…',
legendBadge: 'egg',        // an achievement id with legendary: true, secret: true
```

In the secret level, call `this.s.legendFound()` when the player reaches the reward (show your own reward animation in `idle()`). In games.js set `legend: true` on the entry. In Supabase, add the game with `has_legend = true` (see supabase/legends-update.sql). Everything else — badges, golden unlocks, the Hall, Legend codes — is shared.

Extra hooks (see Crown Heist 3D, whose egg is won across several visits rather than in one flawless run):
`checkpoints(maxReached) → [levels]` (your own "Start from" list), `titleExtra() → html` (a line on the title screen),
`legendLore` / `legendLine(shell)` (text on the egg panel), and on the game object `beforeNextLevel(level) → Promise`
(hold the next level back, e.g. to show a form). A Legends game can call `legendFound()` from any level, not just the secret one.

### 4d. Put it in a zone slot
Games are laid out in `ZONES` in `assets/js/games.js` (6 per zone, difficulty rising with the slot number; slot 6 of each zone is its Legends game). Put your game's id into a free slot, or start a new zone:

```js
{ n: 3, name: 'Zone 3 · …', blurb: '…', legendGame: 'my-legend-game', slots: ['game-13', null, null, null, null, 'my-legend-game'] },
```

Every game is open to everyone; zones are the recommended order and playing all of a zone's games completes it. The zone's crown unlocks the golden characters of its 6 games (and a `crownN` badge — add it to `GLOBAL_ACHIEVEMENTS`).

The Frost Crown is the eggs of Zones 1–5 and never changes again (`CROWN_EGGS = 5` in games.js; it was 4 until 29 Oct 2026, and anyone crowned under that rule keeps the crown). The egg of every later zone adds a jewel to the crown instead, so adding a zone never takes the crown away from anyone. Give each new egg an entry in `EGGS` (assets/js/eggs.js) — its jewel colours are used for the crown jewel too.

### 4e. (Optional) Open-world / day-based games
Three optional `runGame({...})` settings for games that aren't built from separate levels (see TC Pixel Craft):

```js
noCheckpoints: true,                 // no "Start from level N" buttons — every run starts fresh
detail: true,                        // show the "🖥 Graphics: HIGH / LOW" switch; read shell.lowDetail in render() and
                                     // implement onDetailChange(low) if needed. Slow devices are switched to LOW automatically.
levelTitle: (level) => `Day ${level}`, // banner text instead of "Level N"
clearText: 'YOU SURVIVED!',          // text instead of "LEVEL CLEAR!"
levelName: 'Day',                    // the HUD box and game-over screen say "Day" instead of "Level"
levelLabel: (level, bonus) => …,     // the number shown for a level (e.g. a day count that skips bonus rounds)
wonText: (level) => 'You won!',      // win-screen line instead of "All N levels complete"
```

### 5. Add a thumbnail
Put a square `thumb.svg` in the game folder. A small animated SVG looks great on the cards. You can copy one of the existing ones.

### 5b. Write the search copy and build the pages
Add an entry for the game in `assets/js/game-copy.js` — `kind` (what to call it in the page title, e.g. `'snake game'`), `blurb` (one or two sentences, under 155 characters), `how` (3–5 short steps) and an optional `tip`. Then run:

```sh
node tools/build-pages.mjs --images
```

This writes `games/<id>/index.html` (title, description, share card, the "How to play" section, related games and structured data), `games/<id>/og.jpg`, the home page grid, the genre pages, the site-map footer on every page and `sitemap.xml`. Commit what it writes. Never hand-edit a generated game page — change games.js / game-copy.js and run the script again. `node tools/build-pages.mjs --check` tells you if anything is out of date.

### 6. Allow it on the online leaderboard
In Supabase → SQL Editor, run:

```sql
insert into public.games (id, title, max_points_per_second) values ('space-dodge', 'Space Dodge', 3000);
```

Put that line in the zone's own SQL file rather than a loose one: each zone from Zone 5 on has one combined, re-runnable file (`supabase/zone5.sql`, `supabase/zone6.sql`; start `supabase/zone7.sql` the same way when Zone 7 gets its first game), written as `insert … on conflict (id) do update`. The owner runs the file in the SQL Editor; until then every score for the new game is rejected as "Unknown game".

`max_points_per_second` is the anti-cheat limit: the most points per second, averaged over a whole game, that a very good player could score. Set it generously. Scores above it are rejected.

`sitemap.xml` is written by `tools/build-pages.mjs` (step 5b).

### 7. Test, then push
- **Write `games/<id>/test.mjs`.** It plays your real `game.js` headless in Node with
  `tools/lib/headless.mjs` (no browser; a whole level runs in milliseconds) and must prove:
  - **every level can be finished, even after mistakes**: lose a life the way a player does
    (a crash, a fall), then carry on and finish. Never fake it with `shell.hurt()` alone;
  - **the game's rules always hold**: the player/ball stays inside the play area, never
    inside solid walls, speeds stay under a cap, the counts behind the level goal add up.
  - Copy the pattern from `games/dock-master/test.mjs` (finishing after crashes) and
    `games/crazy-putt/test.mjs` (a bot plus a check after every physics step). Exit non-zero
    on any problem (`reporter()` does that).
  - Once the game has its `bench.mjs` (next step), `botPlay()` from `tools/lib/bot-play.mjs`
    plays a level in the test with that bot: one real mistake, then on to the end, with the
    contract's rules checked every step (see `games/hyper-hex/test.mjs`).
- **Write `games/<id>/bench.mjs`**, the benchmark contract (format at the top of
  `tools/bench.mjs`; example `games/dock-master/bench.mjs`): a bot that plays the game through
  its controls with a skill setting, one real `mistake`, `progress()` and `invariants()`. The
  benchmark then proves on every level, with no rules written per zone, that the level can be
  finished after a mistake, the rules always hold and nothing gets stuck, and reports the
  difficulty curve (lives an average bot loses per level) against the difficulty standard: the
  share of the game an average bot clears in one run must sit in its zone's band (`zoneBand` in
  `assets/js/games.js`; a game out of band fails the benchmark), level 1 stays gentle, no walls, a real climb, no level over 6 lives. Name
  the game's boss levels in `bosses`, set `puzzle` if undo makes slips free, and raise `curveSeeds`
  if its levels are different every run (generated roads, like Eggspress's). Make `b.skill`
  matter through the shared player model, `tools/lib/player.mjs` (see `games/dock-master/bench.mjs`):
  the bench plays at skill 0.3, 0.55 and 0.8 and flags a bot whose lives a level barely move, or whose
  expert loses lives of its own.
- Run `node tools/test-all.mjs --games=<id>`, `node tools/bench.mjs --games=<id>`, then
  `node tools/smoke.mjs --games=<id>` (every level in a real browser).
- Play levels 1–6 so you see a bonus round and a checkpoint.
- Try it on a phone (touch controls).
- Push to a review branch: GitHub runs every test (`.github/workflows/tests.yml`) and
  `main` only takes it once "all tests passed" is green. GitHub Pages updates about a
  minute after `main` changes.
- **Every bug report gets a test first:** reproduce it in the game's `test.mjs`, see it
  fail, fix it, see it pass, and keep the test.

## Resetting a game's high scores after a big update
1. In Supabase → SQL Editor: `delete from public.scores where game = 'your-id';`
2. In `assets/js/storage.js`, add or bump the game in `RESETS`, e.g. `{ 'your-id': 2 }`. Every visitor's saved best, checkpoints and offline scores for that game are cleared the next time they open the site (badges are kept).

## Tips for a good new game
- **Levels 1–2 should be almost impossible to fail.** They teach the controls.
- Raise speed about **6–7% per level**, and **add one new thing every 2–3 levels**.
- **Bonus rounds** should feel different: new colours, no way to lose, lots to collect.
- Add plenty of feedback: particles, a sound for every point, and screen shake on big moments.
