// ─────────────────────────────────────────────────────────────
//  THE JUKEBOX — each game's own music, bought in the Token Shop with tokens and played there.
//  Tracks are the original music of Zones 3–7. The music itself (bpm, chords, kit, tune) is read from each
//  game's own file into jukebox-music.js by `node tools/check-jukebox.mjs --write`; the check (in test-all)
//  fails if a game's music changes and the Jukebox copy doesn't. Cosmetic only, like everything in the Shop.
// ─────────────────────────────────────────────────────────────
export const TRACKS = [
  // Zone 3
  { id: 't-turbo-rush',      game: 'turbo-rush',      name: 'Turbo Rush 3D: Night Drive',       zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-bubble-blitz',    game: 'bubble-blitz',    name: 'Bubble Blitz 3D: Fizz',            zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-star-strike',     game: 'star-strike',     name: 'Star Strike 3D: Hero Run',         zone: 3, price: 60, src: ['game.js', 'music'] },
  { id: 't-crypt-of-crowns', game: 'crypt-of-crowns', name: 'Crypt of Crowns 3D: The Crypt',    zone: 3, price: 60, src: ['game.js', 'music'] },
  // Zone 4
  { id: 't-neon-drift',      game: 'neon-drift',      name: 'Neon Drift 3D: Outrun',            zone: 4, price: 60, src: ['game.js', 'music'] },
  { id: 't-crown-heist',     game: 'crown-heist',     name: 'Crown Heist 3D: The Chase',        zone: 4, price: 60, src: ['game.js', 'CHASE'] },
  // Zone 5
  { id: 't-station-defense', game: 'station-defense', name: 'Station Defense: A Long Way Home', zone: 5, price: 80, src: ['game.js', 'music'] },
  { id: 't-astro-explorer',  game: 'astro-explorer',  name: 'Astro Explorer: Strange Planet',   zone: 5, price: 80, src: ['game.js', 'explore'] },
  { id: 't-astro-guardian',  game: 'astro-explorer',  name: 'Astro Explorer: The Guardian',     zone: 5, price: 80, src: ['game.js', 'guardian'] },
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
];
