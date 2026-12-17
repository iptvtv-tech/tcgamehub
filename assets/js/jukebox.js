// ─────────────────────────────────────────────────────────────
//  THE JUKEBOX — each game's own music, bought in the Token Shop with tokens and played there.
//  Tracks are the original music of Zones 1–7. The music itself (bpm, chords, kit, tune) is read from each
//  game's own file into jukebox-music.js by `node tools/check-jukebox.mjs --write`; the check (in test-all)
//  fails if a game's music changes and the Jukebox copy doesn't. Cosmetic only, like everything in the Shop.
//  Tracks with a `file` (zone 0) are recordings in assets/music/, played by Sound.playFile: CC0 chiptunes, and the
//  Christmas Oldies cassette's public-domain Edison recordings (`album`, `gain` lifts the quiet old transfers).
// ─────────────────────────────────────────────────────────────
/** The credit line on the Free Chiptunes shelf. */
export const CHIP_CREDITS = 'Free Chiptunes by Juhani Junkala and Zane Little, released as CC0 (no rights reserved) on OpenGameArt.org. Thank you!';
/** The credit line for the Christmas Oldies cassette's public-domain recordings. */
export const XMAS_CREDITS = 'Christmas Oldies: Edison recordings from 1904 to 1925, in the public domain, transferred by the UCSB Library Cylinder Audio Archive and the Thomas Edison National Historical Park (NPS). Thank you!';

export const TRACKS = [
  // Zone 1
  { id: 't-neon-snake',   game: 'neon-snake',     name: 'Neon Snake: Grid Runner', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-feather-dash', game: 'feather-dash',   name: 'Feather Dash: Sunny Flap', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-prism-breaker', game: 'prism-breaker',  name: 'Prism Breaker: Glass Dreams', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-astro-blaster', game: 'astro-blaster',  name: 'Astro Blaster: Red Alert', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-crazy-putt',   game: 'crazy-putt',     name: 'Crazy Putt: Mini Golf Swing', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-the-vault-job', game: 'the-vault-job',  name: 'The Vault Job: Music Box', zone: 1, price: 30, src: ['game.js', 'music'], added: '2026-12-16' },
  // Zone 2
  { id: 't-snake-escape-puzzle', game: 'snake-escape-puzzle', name: 'Snake Escape: Thinking Cap', zone: 2, price: 40, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-tower-topple', game: 'tower-topple',   name: 'Tower Topple: Block Party', zone: 2, price: 40, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-hyper-hex',    game: 'hyper-hex',      name: 'Hyper Hex: Spin Cycle', zone: 2, price: 40, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-galactic-alien-shooter', game: 'galactic-alien-shooter', name: 'Galactic Alien Shooter: Invasion', zone: 2, price: 40, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-heist-planner', game: 'heist-planner',  name: 'Heist Planner: The Blueprint', zone: 2, price: 40, src: ['game.js', 'music'], added: '2026-12-16' },
  // Zone 3
  { id: 't-turbo-rush',      game: 'turbo-rush',      name: 'Turbo Rush 3D: Night Drive',       zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-bubble-blitz',    game: 'bubble-blitz',    name: 'Bubble Blitz 3D: Fizz',            zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-star-strike',     game: 'star-strike',     name: 'Star Strike 3D: Hero Run',         zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-crypt-of-crowns', game: 'crypt-of-crowns', name: 'Crypt of Crowns 3D: The Crypt',    zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-pinball-blast', game: 'pinball-blast',  name: 'Pinball Blast 3D: Tilt', zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-eggspress',    game: 'eggspress',      name: 'Eggspress 3D: Special Delivery', zone: 3, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  // Zone 4
  { id: 't-neon-drift',      game: 'neon-drift',      name: 'Neon Drift 3D: Outrun',            zone: 4, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-crown-heist',     game: 'crown-heist',     name: 'Crown Heist 3D: The Chase',        zone: 4, price: 60, src: ['game.js', 'CHASE'], added: '2026-12-16' },
  { id: 't-tc-pixel-craft', game: 'tc-pixel-craft', name: 'TC Pixel Craft 3D: Building Day', zone: 4, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-dungeon-escape', game: 'dungeon-escape', name: 'Dungeon Escape 3D: Torch Run', zone: 4, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-crystal-cascade', game: 'crystal-cascade', name: 'Crystal Cascade 3D: Shimmer', zone: 4, price: 60, src: ['game.js', 'music'], added: '2026-12-16' },
  // Zone 5
  { id: 't-station-defense', game: 'station-defense', name: 'Station Defense: A Long Way Home', zone: 5, price: 80, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-astro-explorer',  game: 'astro-explorer',  name: 'Astro Explorer: Strange Planet',   zone: 5, price: 80, src: ['game.js', 'explore'], added: '2026-12-16' },
  { id: 't-astro-guardian',  game: 'astro-explorer',  name: 'Astro Explorer: The Guardian',     zone: 5, price: 80, src: ['game.js', 'guardian'], added: '2026-12-16' },
  { id: 't-lunar-delivery', game: 'lunar-delivery', name: 'Lunar Delivery 3D: Low Gravity', zone: 5, price: 80, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-orbit-hopper', game: 'orbit-hopper',   name: 'Orbit Hopper: Moon to Moon', zone: 5, price: 80, src: ['game.js', 'music'], added: '2026-12-16' },
  { id: 't-dock-master',  game: 'dock-master',    name: 'Dock Master: Docking Bay', zone: 5, price: 80, src: ['game.js', 'music'], added: '2026-12-16' },
  // Zone 6
  { id: 't-magma-escape',    game: 'magma-escape',    name: 'Magma Escape: Inside the Volcano', zone: 6, price: 80, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-avalanche-run',   game: 'avalanche-run',   name: 'Avalanche Run: Downhill',          zone: 6, price: 80, src: ['sfx.js', 'slope'], added: '2026-12-16' },
  { id: 't-avalanche-storm', game: 'avalanche-run',   name: 'Avalanche Run: Whiteout',          zone: 6, price: 80, src: ['sfx.js', 'storm'], added: '2026-12-16' },
  { id: 't-dune-skiff',      game: 'dune-skiff',      name: 'Dune Skiff: Hot Wind',             zone: 6, price: 80, src: ['sfx.js', 'dunes'], added: '2026-12-16' },
  { id: 't-obsidian-bridge', game: 'obsidian-bridge', name: 'Obsidian Bridge: The Forge',       zone: 6, price: 80, src: ['sfx.js', 'forge'], added: '2026-12-16' },
  { id: 't-sunken-tomb',     game: 'sunken-tomb',     name: 'Sunken Tomb: By Torchlight',       zone: 6, price: 80, src: ['sfx.js', 'tomb'], added: '2026-12-16' },
  { id: 't-inferno-vault',   game: 'inferno-vault',   name: 'Inferno Vault: The Fire King\'s Vault', zone: 6, price: 80, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  // Zone 7
  { id: 't-vine-swing',      game: 'vine-swing',      name: 'Vine Swing: The Canopy',           zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-lily-hop',        game: 'lily-hop',        name: 'Lily Hop: Pond Calypso',           zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-canopy-glide',    game: 'canopy-glide',    name: 'Canopy Glide: The Hunt',           zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-river-rapids',    game: 'river-rapids',    name: 'River Rapids 3D: White Water',     zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-rhino-run',       game: 'rhino-run',       name: 'Rhino Run: Stampede',              zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  { id: 't-emerald-temple',  game: 'emerald-temple',  name: 'Emerald Temple: Old Stones',       zone: 7, price: 100, src: ['game.js', 'MUSIC'], added: '2026-12-16' },
  // Free Chiptunes: recorded CC0 music (no rights reserved), credited on the shelf all the same
  // The Christmas Oldies cassette: real Edison recordings, 1904-1925, public domain (recorded before 1926, every writer
  // died before 1956). Sold in December only (season 'winter'); once bought, yours all year. Expect crackle.
  { id: 't-xmas-silent-night-1912', album: 'cassette-christmas', name: 'Christmas Oldies: Silent Night (1912)', zone: 0, price: 40, season: 'winter', gain: 1.6, file: 'assets/music/xmas-silent-night-1912.mp3', by: 'Elizabeth Spencer, Harry Anthony and James F. Harrison', license: 'PD', source: 'https://cylinders.library.ucsb.edu/search.php?queryType=@attr+1=1020&num=1&start=1&query=cylinder0678', archive: 'UCSB Library Cylinder Audio Archive', added: '2026-12-17' },
  { id: 't-xmas-o-come-1904', album: 'cassette-christmas', name: 'Christmas Oldies: O Come, All Ye Faithful (1904)', zone: 0, price: 40, season: 'winter', gain: 1.6, file: 'assets/music/xmas-o-come-all-ye-faithful-1904.mp3', by: 'Edison Male Quartet', license: 'PD', source: 'https://home.nps.gov/edis/learn/photosmultimedia/upload/O-come-all-ye-faithful_EDIS-SRP-0411-11.mp3', archive: 'Thomas Edison National Historical Park, NPS (Peter N. Dilg collection)', added: '2026-12-17' },
  { id: 't-xmas-silent-night-organ-1925', album: 'cassette-christmas', name: 'Christmas Oldies: Silent Night, on the organ (1925)', zone: 0, price: 40, season: 'winter', gain: 1.6, file: 'assets/music/xmas-silent-night-organ-1925.mp3', by: 'Frederick Kinsley', license: 'PD', source: 'https://home.nps.gov/edis/learn/photosmultimedia/upload/Silent-night_EDIS-SRP-0485-07-2.mp3', archive: 'Thomas Edison National Historical Park, NPS', added: '2026-12-17' },
  { id: 't-xmas-auld-lang-syne-1910', album: 'cassette-christmas', name: 'Christmas Oldies: Auld Lang Syne (1910)', zone: 0, price: 40, season: 'winter', gain: 1.6, file: 'assets/music/xmas-auld-lang-syne-1910.mp3', by: 'Marie Narelle', license: 'PD', source: 'https://cylinders.library.ucsb.edu/search.php?queryType=@attr+1=1020&num=1&start=1&query=cylinder1917', archive: 'UCSB Library Cylinder Audio Archive', added: '2026-12-17' },
  { id: 't-chip-retro-title-screen', name: 'Retro Game Music: Title Screen', zone: 0, price: 50, file: 'assets/music/retro-title-screen.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action', added: '2026-12-16' },
  { id: 't-chip-retro-level-1', name: 'Retro Game Music: Level 1', zone: 0, price: 50, file: 'assets/music/retro-level-1.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action', added: '2026-12-16' },
  { id: 't-chip-retro-level-2', name: 'Retro Game Music: Level 2', zone: 0, price: 50, file: 'assets/music/retro-level-2.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action', added: '2026-12-16' },
  { id: 't-chip-retro-level-3', name: 'Retro Game Music: Level 3', zone: 0, price: 50, file: 'assets/music/retro-level-3.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action', added: '2026-12-16' },
  { id: 't-chip-retro-ending', name: 'Retro Game Music: Ending', zone: 0, price: 50, file: 'assets/music/retro-ending.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/5-chiptunes-action', added: '2026-12-16' },
  { id: 't-chip-adventures-stage-1', name: 'Chiptune Adventures: Stage 1', zone: 0, price: 50, file: 'assets/music/adventures-stage-1.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure', added: '2026-12-16' },
  { id: 't-chip-adventures-stage-2', name: 'Chiptune Adventures: Stage 2', zone: 0, price: 50, file: 'assets/music/adventures-stage-2.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure', added: '2026-12-16' },
  { id: 't-chip-adventures-boss-fight', name: 'Chiptune Adventures: Boss Fight', zone: 0, price: 50, file: 'assets/music/adventures-boss-fight.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure', added: '2026-12-16' },
  { id: 't-chip-adventures-stage-select', name: 'Chiptune Adventures: Stage Select', zone: 0, price: 50, file: 'assets/music/adventures-stage-select.mp3', by: 'Juhani Junkala', license: 'CC0', source: 'https://opengameart.org/content/4-chiptunes-adventure', added: '2026-12-16' },
  { id: 't-chip-chips-space-cadet-training-montage', name: 'A Bag of Chips: Space Cadet Training Montage', zone: 0, price: 50, file: 'assets/music/chips-space-cadet-training-montage.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-moms-workout-cd', name: 'A Bag of Chips: Mom\'s Workout CD', zone: 0, price: 50, file: 'assets/music/chips-moms-workout-cd.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-the-world-is-ours', name: 'A Bag of Chips: The World Is Ours', zone: 0, price: 50, file: 'assets/music/chips-the-world-is-ours.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-it-takes-a-hero', name: 'A Bag of Chips: It Takes a Hero', zone: 0, price: 50, file: 'assets/music/chips-it-takes-a-hero.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-stumble-around', name: 'A Bag of Chips: Stumble Around', zone: 0, price: 50, file: 'assets/music/chips-stumble-around.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-face-the-facts', name: 'A Bag of Chips: Face the Facts', zone: 0, price: 50, file: 'assets/music/chips-face-the-facts.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-post-adventure-tea-party', name: 'A Bag of Chips: Post-Adventure Tea Party', zone: 0, price: 50, file: 'assets/music/chips-post-adventure-tea-party.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-100-victories', name: 'A Bag of Chips: 100 Victories', zone: 0, price: 50, file: 'assets/music/chips-100-victories.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-dizzy-racing', name: 'A Bag of Chips: Dizzy Racing', zone: 0, price: 50, file: 'assets/music/chips-dizzy-racing.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
  { id: 't-chip-chips-sinister-abode', name: 'A Bag of Chips: Sinister Abode', zone: 0, price: 50, file: 'assets/music/chips-sinister-abode.mp3', by: 'Zane Little', license: 'CC0', source: 'https://opengameart.org/content/10-free-chiptune-tracks-a-bag-of-chips', added: '2026-12-16' },
];

/** Albums: how the Shop sells tracks (as packs) and how the Jukebox page groups them. A zone's game tunes are one
 *  album; each recorded chiptune pack is its own (the part of the name before the colon). */
export const albumOf = (t) => t.album || (t.zone ? `zone-${t.zone}` : `chip-${t.name.split(':')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
export const ALBUMS = [...new Set(TRACKS.map(albumOf))].map((id) => {
  const tracks = TRACKS.filter((t) => albumOf(t) === id), t0 = tracks[0];
  return { id, tracks, zone: t0.zone, name: t0.zone ? `Zone ${t0.zone} game music` : t0.name.split(':')[0], by: t0.album ? 'Edison recordings, 1904–1925' : t0.by || 'TC Arcade',
    cassette: id.startsWith('cassette-'), season: t0.season || null };
}).sort((a, b) => (a.zone || 99) - (b.zone || 99));
/** A track's own title without its album ("Level 1" from "Retro Game Music: Level 1"). */
export const trackTitle = (t) => t.zone ? t.name : t.name.split(': ').slice(1).join(': ');
