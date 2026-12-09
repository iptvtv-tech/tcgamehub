// ─────────────────────────────────────────────────────────────
//  WHAT'S NEW — the dated list on /new/ and the latest three on the home page (both built by
//  tools/build-pages.mjs; tools/check-news.mjs checks it). Newest first. One short entry per thing a
//  player would notice: a new game, a new Classic, a feature. Write it the way the site talks.
//
//  date: 'YYYY-MM-DD' — the day it went live (a release after the held one: its own day, never one still to
//  come; tools/check-news.mjs). Work that has not gone live yet says RELEASE: the day the
//  held release goes out (CROWN_OF_FIVE_UNTIL in games.js is the end of that day — move both together, and
//  if the held work goes out in steps, give each entry its own day). href: from the site root.
// ─────────────────────────────────────────────────────────────

/** The release day of the held work (owner, 3 Dec: Saturday 5 Dec 2026; CROWN_OF_FIVE_UNTIL is the end of it). */
export const RELEASE_DAY = '2026-12-05';
const RELEASE = RELEASE_DAY;

export const NEWS = [
  { date: '2026-12-09', icon: '⚖️', title: 'Zone 4, rebalanced', href: 'games/',
    text: 'Neon Drift\'s rivals get faster each race, Crystal Cascade\'s floor rises faster with six colours from level 7, Dungeon Escape\'s ghouls are slower and your flash comes back sooner, Crown Heist\'s guards take longer to spot you, and Void Breaker hits harder late.' },
  { date: '2026-12-09', icon: '🎮', title: 'Zone 2, a little friendlier', href: 'games/',
    text: 'Neon Beat\'s stealth fog builds up slowly and late songs give you more time, Tower Topple has wider floors and less wind, Hyper Hex levels are shorter, and the alien fleet fires less hard. Hyper Minute now means 60 s without a crash.' },
  { date: '2026-12-08', icon: '🕹️', title: 'Zone 1, a little friendlier', href: 'games/',
    text: 'Feather Dash has wider gaps, the ball in Prism Breaker and the snake in Neon Snake speed up less, Astro Blaster\'s rocks are slower, and Crazy Putt gives you one more stroke a hole. No blocker slides across Treasure Island\'s ponds any more.' },
  { date: '2026-12-07', icon: '🚀', title: 'Star Strike: gentler sectors', href: 'games/star-strike/',
    text: 'Waves come a little less often, cruisers and interceptors fire more slowly, enemy shots stop getting faster after sector 10, laser gates are wider, and interceptors take two hits only from sector 8.' },
  { date: '2026-12-07', icon: '🏎️', title: 'Turbo Rush: thinner fog, lighter traffic', href: 'games/turbo-rush/',
    text: 'You can see further down the road in the fog races, traffic from level 5 is a little lighter and only gets as busy as before by level 16, and fewer cars swerve across the lanes.' },
  { date: '2026-12-07', icon: '🪩', title: 'Pinball Blast: a fairer table', href: 'games/pinball-blast/',
    text: 'A ball save on every table, the centre post until table 9, black holes and reversed flippers later, a longer mission clock and two missions at once until table 13. Fixed too: a ball could get stuck inside a bumper.' },
  { date: '2026-12-07', icon: '🫧', title: 'Bubble Blitz: a calmer late game', href: 'games/bubble-blitz/',
    text: 'From level 10 new rows push in every 12 seconds at the fastest, instead of speeding up to every 8.' },
  { date: '2026-12-06', icon: '🥚', title: 'Eggspress: a fairer road to the farm', href: 'games/eggspress/',
    text: 'Rounded hilltops instead of knife edges, gentle ground in the moon patches with no gusts over them, mushrooms that launch you level, and fewer, narrower chasms later on. A truck tipped onto its nose now drops back onto its wheels.' },
  { date: '2026-12-06', icon: '🏁', title: 'Dune Skiff: three new badges', href: 'badges/',
    text: 'Barrel Roll, Treasure Hunter and First Past the Post: land a roll off a dune crest, take all the treasure on one course, and finish a course ahead of every rival skiff.' },
  { date: '2026-12-06', icon: '👑', title: 'Inferno Vault: the Fire King\'s puzzles', href: 'games/inferno-vault/',
    text: 'Every vault door is sealed with the Fire King\'s crown now: find its jewels and set them in the order the rune tablets give. Levers, hourglass levers, pressure plates, cracked walls and false floors, and his own crown at the heart of the vault.' },
  { date: '2026-12-06', icon: '🏜️', title: 'Dune Skiff: rivals, tricks and sandstorms', href: 'games/dune-skiff/',
    text: 'Race the Fire King\'s skiffs Ember, Cinder and Sulfur, ride their slipstream, roll and grab off the dune crests, hit the boost pads, and hunt for treasure in the sandstorms.' },
  { date: '2026-12-05', icon: '🕹️', title: 'A new look for the Retro Vault, and three more games', href: 'retro-vault/',
    text: 'The Iceman keeps the Vault now. Games carry on where you left them, two players can share one keyboard, and Double Action Blaster Guys, Libbet and the Magic Floor and the fighter Super Tilt Bro. join the shelf.' },
  { date: RELEASE, icon: '🏠', title: 'TC Arcade has moved to tcarcade.com', href: 'about/',
    text: 'Same games, new address. Old tcgamehub.win links bring you straight here, and the progress saved in your browser comes with you.' },
  { date: RELEASE, icon: '🧊', title: 'Quick Play Arcade is now TC Arcade', href: 'about/',
    text: 'A new name and a mascot: the Iceman, hero of Magma Escape and Avalanche Run. The Golden Eggs are Frost Crystals now and the Golden Crown is the Frost Crown — everything you had won came with them.' },
  { date: RELEASE, icon: '🔥', title: 'Inferno Vault, Zone 6\'s Legends game', href: 'games/inferno-vault/',
    text: 'Sneak down through the Fire King\'s vault as the Iceman: stay out of the lantern light, hide in the alcoves, put the guards out from behind. Finish it without losing a life to open its secret level and the Inferno Crystal.' },
  { date: RELEASE, icon: '👑', title: 'Legends in chapters of six zones', href: 'hall-of-legends/',
    text: 'Every six zones make a chapter with its own crown. Zones 1–6 make the Frost Crown, with the Inferno Crystal as its sixth. Anyone already crowned keeps their crown.' },
  { date: RELEASE, icon: '🏜️', title: 'Dune Skiff', href: 'games/dune-skiff/',
    text: 'Race a sand skiff across the dunes against the clock: steer between rocks and cacti, fly off the crests, dodge scorpions and sand worms, and keep cool before the sun melts you.' },
  { date: RELEASE, icon: '🌉', title: 'Obsidian Bridge', href: 'games/obsidian-bridge/',
    text: 'Build a bridge over the lava on a budget, press GO, and watch every beam strain as the Iceman\'s ice cart rolls across. Ice is cheap but melts; rope only pulls.' },
  { date: RELEASE, icon: '🏺', title: 'Sunken Tomb', href: 'games/sunken-tomb/',
    text: 'A flooding tomb under the desert, move by move: push stones onto plates, freeze the water, slide on the ice, keep to the beat of the traps and steer the sunlight with mirrors.' },
  { date: RELEASE, icon: '🧩', title: 'Ice Path, a daily puzzle', href: 'daily/',
    text: 'Slide the Iceman across a frozen lake to his hut. A new lake every day — easy on Monday, hard by Sunday — with a par to beat and a streak to keep.' },
  { date: RELEASE, icon: '🃏', title: 'The Classics', href: 'classics/',
    text: 'Solitaire, Spider, FreeCell, Minesweeper, Sudoku, Word Search, Checkers, Chess, Video Poker, Texas Hold\'em and a daily Mini Crossword — fair deals, a deal of the day and boards of the fastest times.' },
  { date: RELEASE, icon: '♞', title: 'Chess and Checkers against the computer', href: 'classics/chess/',
    text: 'Our own engines at Easy, Medium or Hard, with take-backs, hints, badges and your record at each level. Two players on one screen still works.' },
  { date: RELEASE, icon: '♠', title: 'Texas Hold\'em tournaments', href: 'classics/texas-holdem/',
    text: 'You against five computer players, each with a style you can learn to read, at Easy, Medium or Hard. Fun chips only.' },
  { date: RELEASE, icon: '🏅', title: 'Badges for every Classic', href: 'badges/',
    text: 'Skill badges right across the shelf: Draw 3 Solitaire, an Expert Minesweeper board, Sudoku in ink, a royal flush, a crossword in under 30 seconds and more.' },
  { date: RELEASE, icon: '🕸️', title: 'Spider Solitaire in four suits', href: 'classics/spider-solitaire/',
    text: 'The classic four-suit game joins one and two suits. Every deal has been played through to a win by our solver first, so a table that looks stuck always has a way out.' },
  { date: RELEASE, icon: '🪨', title: 'Avalanche Run: boulders, ice and ruins', href: 'games/avalanche-run/',
    text: 'Rolling boulders to jump, smash or land on, glassy ice that runs fast but wants a level landing, and old stone walls to pop onto and grind along.' },
  { date: '2026-11-26', icon: '🐺', title: 'Avalanche Run: wolves and the giant yeti', href: 'games/avalanche-run/',
    text: 'Ice wolves hunt the sled — cut them down or jump the lunge — and the giant yeti stalks the last run.' },
  { date: '2026-11-21', icon: '🛷', title: 'Avalanche Run, rebuilt side-on', href: 'games/avalanche-run/',
    text: 'The mountain from the side, kickers in four sizes, flips and grabs for big boosts, a sword for the yetis, and the avalanche always on screen.' },
  { date: '2026-11-20', icon: '🏔️', title: 'Avalanche Run joins Zone 6', href: 'games/avalanche-run/',
    text: 'The Iceman is out of the volcano and the mountain is coming down behind him. Sled for the hut before the avalanche swallows you.' },
  { date: '2026-10-30', icon: '🌋', title: 'Zone 6 opens with Magma Escape', href: 'games/magma-escape/',
    text: 'The Iceman climbs out of an erupting volcano, cutting down magma creatures with his ice blade before he melts — and the Volcano Lord waits at the top.' },
  { date: '2026-10-29', icon: '🪐', title: 'Astro Explorer', href: 'games/astro-explorer/',
    text: 'A space explorer in Zone 5: a planet a level, an alien boss every fifth, an energy blade and a blaster, and upgrades to find and buy.' },
  { date: '2026-10-27', icon: '🛰️', title: 'Station Defense and Dock Master', href: 'games/station-defense/',
    text: 'Two more for Zone 5: a space tower defense, and space-traffic control bringing ships in to dock.' },
  { date: '2026-10-26', icon: '🪙', title: 'Arcade tokens and the Token Shop', href: 'shop/',
    text: 'Earn tokens as you play and spend them on themes, avatars, effects, sound packs and name flair. Every game is open to everyone, and every badge is on one page.' },
  { date: '2026-10-26', icon: '🌍', title: 'Orbit Hopper', href: 'games/orbit-hopper/',
    text: 'A one-button space game: orbit a planet, let go, and let gravity bend your flight onto the next one.' },
  { date: '2026-10-14', icon: '✨', title: 'Vault of Stars, Zone 5\'s Legends game', href: 'games/vault-of-stars/',
    text: 'Hand-drawn vaults on a tick clock: laser grids, sentry drones and drifting tiles between you and the key cards.' },
  { date: '2026-10-13', icon: '🕹️', title: 'The Retro Vault', href: 'retro-vault/',
    text: 'Free homebrew NES and Game Boy games, ready to play — or load your own ROM, which never leaves your device.' },
];
