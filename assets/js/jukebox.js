// ─────────────────────────────────────────────────────────────
//  THE JUKEBOX — each game's own music, bought in the Token Shop with tokens and played there.
//  Tracks are the original music of Zones 1–7. The music itself (bpm, chords, kit, tune) is read from each
//  game's own file into jukebox-music.js by `node tools/check-jukebox.mjs --write`; the check (in test-all)
//  fails if a game's music changes and the Jukebox copy doesn't. Cosmetic only, like everything in the Shop.
//  Tracks with a `file` (zone 0, the Free Chiptunes shelf) are recorded CC0 chiptunes in assets/music/, played by Sound.playFile.
// ─────────────────────────────────────────────────────────────
/** The credit line on the Free Chiptunes shelf. */
export const CHIP_CREDITS = 'Free Chiptunes by Juhani Junkala and Zane Little, released as CC0 (no rights reserved) on OpenGameArt.org. Thank you!';

export const TRACKS = [
  // Zone 1
  { id: 't-neon-snake',   game: 'neon-snake',     name: 'Neon Snake: Grid Runner', zone: 1, price: 30, src: ['game.js', 'music'] },
  { id: 't-feather-dash', game: 'feather-dash',   name: 'Feather Dash: Sunny Flap', zone: 1, price: 30, src: ['game.js', 'music'] },
  { id: 't-prism-breaker', game: 'prism-breaker',  name: 'Prism Breaker: Glass Dreams', zone: 1, price: 30, src: ['game.js', 'music'] },
  { id: 't-astro-blaster', game: 'astro-blaster',  name: 'Astro Blaster: Red Alert', zone: 1, price: 30, src: ['game.js', 'music'] },
  { id: 't-crazy-putt',   game: 'crazy-putt',     name: 'Crazy Putt: Mini Golf Swing', zone: 1, price: 30, src: ['game.js', 'music'] },
  { id: 't-the-vault-job', game: 'the-vault-job',  name: 'The Vault Job: Music Box', zone: 1, price: 30, src: ['game.js', 'music'] },
  // Zone 2
  { id: 't-snake-escape-puzzle', game: 'snake-escape-puzzle', name: 'Snake Escape: Thinking Cap', zone: 2, price: 40, src: ['game.js', 'music'] },
  { id: 't-tower-topple', game: 'tower-topple',   name: 'Tower Topple: Block Party', zone: 2, price: 40, src: ['game.js', 'music'] },
  { id: 't-hyper-hex',    game: 'hyper-hex',      name: 'Hyper Hex: Spin Cycle', zone: 2, price: 40, src: ['game.js', 'music'] },
  { id: 't-galactic-alien-shooter', game: 'galactic-alien-shooter', name: 'Galactic Alien Shooter: Invasion', zone: 2, price: 40, src: ['game.js', 'music'] },
  { id: 't-heist-planner', game: 'heist-planner',  name: 'Heist Planner: The Blueprint', zone: 2, price: 40, src: ['game.js', 'music'] },
  // Zone 3
  { id: 't-turbo-rush',      game: 'turbo-rush',      name: 'Turbo Rush 3D: Night Drive',       zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-bubble-blitz',    game: 'bubble-blitz',    name: 'Bubble Blitz 3D: Fizz',            zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-star-strike',     game: 'star-strike',     name: 'Star Strike 3D: Hero Run',         zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-crypt-of-crowns', game: 'crypt-of-crowns', name: 'Crypt of Crowns 3D: The Crypt',    zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-pinball-blast', game: 'pinball-blast',  name: 'Pinball Blast 3D: Tilt', zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-eggspress',    game: 'eggspress',      name: 'Eggspress 3D: Special Delivery', zone: 3, price: 60, src: ['game.js', 'music'] },
  // Zone 4
  { id: 't-neon-drift',      game: 'neon-drift',      name: 'Neon Drift 3D: Outrun',            zone: 4, price: 60, src: ['game.js', 'music'] },
  { id: 't-crown-heist',     game: 'crown-heist',     name: 'Crown Heist 3D: The Chase',        zone: 4, price: 60, src: ['game.js', 'CHASE'] },
  { id: 't-tc-pixel-craft', game: 'tc-pixel-craft', name: 'TC Pixel Craft 3D: Building Day', zone: 4, price: 60, src: ['game.js', 'music'] },
  { id: 't-dungeon-escape', game: 'dungeon-escape', name: 'Dungeon Escape 3D: Torch Run', zone: 4, price: 60, src: ['game.js', 'music'] },
  { id: 't-crystal-cascade', game: 'crystal-cascade', name: 'Crystal Cascade 3D: Shimmer', zone: 4, price: 60, src: ['game.js', 'music'] },
  // Zone 5
  { id: 't-station-defense', game: 'station-defense', name: 'Station Defense: A Long Way Home', zone: 5, price: 80, src: ['game.js', 'music'] },
  { id: 't-astro-explorer',  game: 'astro-explorer',  name: 'Astro Explorer: Strange Planet',   zone: 5, price: 80, src: ['game.js', 'explore'] },
  { id: 't-astro-guardian',  game: 'astro-explorer',  name: 'Astro Explorer: The Guardian',     zone: 5, price: 80, src: ['game.js', 'guardian'] },
  { id: 't-lunar-delivery', game: 'lunar-delivery', name: 'Lunar Delivery 3D: Low Gravity', zone: 5, price: 80, src: ['game.js', 'music'] },
  { id: 't-orbit-hopper', game: 'orbit-hopper',   name: 'Orbit Hopper: Moon to Moon', zone: 5, price: 80, src: ['game.js', 'music'] },
  { id: 't-dock-master',  game: 'dock-master',    name: 'Dock Master: Docking Bay', zone: 5, price: 80, src: ['game.js', 'music'] },
  // Zone 6
  { id: 't-magma-escape',    game: 'magma-escape',    name: 'Magma Escape: Inside the Volcano', zone: 6, price: 80, src: ['game.js', 'MUSIC'] },
  { id: 't-avalanche-run',   game: 'avalanche-run',   name: 'Avalanche Run: Downhill',          zone: 6, price: 80, src: ['sfx.js', 'slope'] },
  { id: 't-avalanche-storm', game: 'avalanche-run',   name: 'Avalanche Run: Whiteout',          zone: 6, price: 80, src: ['sfx.js', 'storm'] },
  { id: 't-dune-skiff',      game: 'dune-skiff',      name: 'Dune Skiff: Hot Wind',             zone: 6, price: 80, src: ['sfx.js', 'dunes'] },
  { id: 't-obsidian-bridge', game: 'obsidian-bridge', name: 'Obsidian Bridge: The Forge',       zone: 6, price: 80, src: ['sfx.js', 'forge'] },
  { id: 't-sunken-tomb',     game: 'sunken-tomb',     name: 'Sunken Tomb: By Torchlight',       zone: 6, price: 80, src: ['sfx.js', 'tomb'] },
  { id: 't-inferno-vault',   game: 'inferno-vault',   name: 'Inferno Vault: The Fire King\'s Vault', zone: 6, price: 80, src: ['game.js', 'MUSIC'] },
  // Zone 7
  { id: 't-vine-swing',      game: 'vine-swing',      name: 'Vine Swing: The Canopy',           zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  { id: 't-lily-hop',        game: 'lily-hop',        name: 'Lily Hop: Pond Calypso',           zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  { id: 't-canopy-glide',    game: 'canopy-glide',    name: 'Canopy Glide: The Hunt',           zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  { id: 't-river-rapids',    game: 'river-rapids',    name: 'River Rapids 3D: White Water',     zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  { id: 't-rhino-run',       game: 'rhino-run',       name: 'Rhino Run: Stampede',              zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  { id: 't-emerald-temple',  game: 'emerald-temple',  name: 'Emerald Temple: Old Stones',       zone: 7, price: 100, src: ['game.js', 'MUSIC'] },
  // Free Chiptunes: recorded CC0 music (no rights reserved), credited on the shelf all the same
  { id: 't-chip-retro-title-screen', name: 'Retro Game Music: Title Screen', zone: 0, price: 50, file: 'assets/music/retro-title-screen.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action' },
  { id: 't-chip-retro-level-1', name: 'Retro Game Music: Level 1', zone: 0, price: 50, file: 'assets/music/retro-level-1.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action' },
  { id: 't-chip-retro-level-2', name: 'Retro Game Music: Level 2', zone: 0, price: 50, file: 'assets/music/retro-level-2.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action' },
  { id: 't-chip-retro-level-3', name: 'Retro Game Music: Level 3', zone: 0, price: 50, file: 'assets/music/retro-level-3.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action' },
  { id: 't-chip-retro-ending', name: 'Retro Game Music: Ending', zone: 0, price: 50, file: 'assets/music/retro-ending.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action' },
  { id: 't-chip-adventures-stage-1', name: 'Chiptune Adventures: Stage 1', zone: 0, price: 50, file: 'assets/music/adventures-stage-1.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure' },
  { id: 't-chip-adventures-stage-2', name: 'Chiptune Adventures: Stage 2', zone: 0, price: 50, file: 'assets/music/adventures-stage-2.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure' },
  { id: 't-chip-adventures-boss-fight', name: 'Chiptune Adventures: Boss Fight', zone: 0, price: 50, file: 'assets/music/adventures-boss-fight.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure' },
  { id: 't-chip-adventures-stage-select', name: 'Chiptune Adventures: Stage Select', zone: 0, price: 50, file: 'assets/music/adventures-stage-select.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure' },
  { id: 't-chip-chips-space-cadet-training-montage', name: 'A Bag of Chips: Space Cadet Training Montage', zone: 0, price: 50, file: 'assets/music/chips-space-cadet-training-montage.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-moms-workout-cd', name: 'A Bag of Chips: Mom\'s Workout CD', zone: 0, price: 50, file: 'assets/music/chips-moms-workout-cd.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-the-world-is-ours', name: 'A Bag of Chips: The World Is Ours', zone: 0, price: 50, file: 'assets/music/chips-the-world-is-ours.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-it-takes-a-hero', name: 'A Bag of Chips: It Takes a Hero', zone: 0, price: 50, file: 'assets/music/chips-it-takes-a-hero.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-stumble-around', name: 'A Bag of Chips: Stumble Around', zone: 0, price: 50, file: 'assets/music/chips-stumble-around.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-face-the-facts', name: 'A Bag of Chips: Face the Facts', zone: 0, price: 50, file: 'assets/music/chips-face-the-facts.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-post-adventure-tea-party', name: 'A Bag of Chips: Post-Adventure Tea Party', zone: 0, price: 50, file: 'assets/music/chips-post-adventure-tea-party.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-100-victories', name: 'A Bag of Chips: 100 Victories', zone: 0, price: 50, file: 'assets/music/chips-100-victories.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-dizzy-racing', name: 'A Bag of Chips: Dizzy Racing', zone: 0, price: 50, file: 'assets/music/chips-dizzy-racing.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
  { id: 't-chip-chips-sinister-abode', name: 'A Bag of Chips: Sinister Abode', zone: 0, price: 50, file: 'assets/music/chips-sinister-abode.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips' },
];
