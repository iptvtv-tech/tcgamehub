// ─────────────────────────────────────────────────────────────
//  GAME REGISTRY — add one entry here for every game.
//  The home page, leaderboard, daily challenge and badges all read this list.
//  See docs/ADDING_A_GAME.md.
// ─────────────────────────────────────────────────────────────
// Genres: the "browse by genre" pages (/games/<id>/) and the genre pills on cards.
// A game lists one or more genre ids in `genres` (first one is its main genre). Keep ids lowercase.
// A genre only gets its own page once at least two games use it. '3d' and 'legends' come from the
// is3d / legend flags and need not be listed.
export const GENRES = [
  { id: 'arcade',    label: 'Arcade',           blurb: 'Quick classics you can learn in a minute: snake, brick breakers, stacking, pinball and reflex games. The pace climbs every level.' },
  { id: 'action',    label: 'Action',           blurb: 'Fast games about reflexes and timing. Levels get a little quicker each time, with a bonus round every fifth level.' },
  { id: 'puzzle',    label: 'Puzzle',           blurb: 'Think before you move: sliding snakes, heist plans, bubble boards and sealed vaults with a par time to beat.' },
  { id: 'shooter',   label: 'Shooter',          blurb: 'Asteroids, alien fleets, star corridors and arena waves. Hold to fire, grab power-ups and take down the bosses.' },
  { id: 'racing',    label: 'Racing & driving', blurb: 'From the driver\'s seat: beat the clock, chain drifts, slipstream rivals — and deliver an egg in one piece.' },
  { id: 'space',     label: 'Space',            blurb: 'Starfighters, moon hoppers and alien vaults. Everything set beyond the Earth.' },
  { id: 'stealth',   label: 'Stealth',          blurb: 'Dodge guards, cameras and lantern light; grab the loot and get out. Most of the Legends games live here.' },
  { id: 'adventure', label: '3D adventure',     blurb: 'First-person crypts, mazes, vaults and an open block world — explore, find keys and survive.' },
  { id: 'snake',     label: 'Snake',            blurb: 'Two takes on the classic: a neon arcade snake, and a sliding-snake puzzle.' },
  { id: 'sports',    label: 'Sports',           blurb: 'Crazy golf, for now. More to come.' },
  { id: 'music',     label: 'Rhythm',           blurb: 'Hit the notes on the beat and play the tune.' },
  { id: 'survival',  label: 'Survival',         blurb: 'Craft, build and last the night.' },
];
export const genreById = (id) => GENRES.find((g) => g.id === id);

export const GAMES = [
  {
    id: 'neon-snake',
    genres: ['arcade', 'snake', 'action'],
    gold: 'Golden Snake',            // golden character unlocked for Legends                       // must match the folder name and the Supabase games table
    title: 'Neon Snake',
    tagline: 'Eat, grow, glow. Dodge the walls as the pace climbs.',
    controls: 'Arrow keys / WASD · swipe on touch screens',
    color: '#22d3ee',
    isNew: false,
    achievements: [
      { id: 'golden',   icon: '🌟', title: 'Golden Bite',   desc: 'Eat a golden fruit' },
      { id: 'combo3',   icon: '🔥', title: 'Hungry Streak', desc: 'Reach a x3 combo' },
      { id: 'portal',   icon: '🌀', title: 'Wormhole',      desc: 'Travel through a portal' },
      { id: 'feast',    icon: '💎', title: 'Gem Feast',     desc: 'Eat 15 gems in one bonus round' },
      { id: 'level10',  icon: '🐍', title: 'Serpent Sage',  desc: 'Reach level 10' },
      { id: 'score5k',  icon: '🏅', title: 'Five Grand',    desc: 'Score 5,000 in one run' },
    ],
  },
  {
    id: 'feather-dash',
    genres: ['arcade', 'action'],
    gold: 'Golden Bird',            // golden character unlocked for Legends
    title: 'Feather Dash',
    tagline: 'Flap through the pillars from sunrise to the northern lights.',
    controls: 'Space / ↑ / click / tap to flap',
    color: '#fbbf24',
    isNew: false,
    achievements: [
      { id: 'seeds50',  icon: '🌻', title: 'Seed Collector', desc: 'Collect 50 seeds in one run' },
      { id: 'shield',   icon: '🛡️', title: 'Lucky Feather',  desc: 'Grab a golden feather shield' },
      { id: 'saved',    icon: '💫', title: 'Close Call',     desc: 'Let a shield save you' },
      { id: 'combo4',   icon: '🔥', title: 'Seed Streak',    desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🦅', title: 'High Flyer',     desc: 'Reach level 10' },
      { id: 'score5k',  icon: '🏅', title: 'Five Grand',     desc: 'Score 5,000 in one run' },
    ],
  },
  {
    id: 'prism-breaker',
    genres: ['arcade', 'action'],
    gold: 'Golden Paddle & Ball',            // golden character unlocked for Legends
    title: 'Prism Breaker',
    tagline: 'Smash rainbow bricks, chain combos, catch the power-ups.',
    controls: 'Mouse / drag / ← → to move · Space or tap to launch',
    color: '#f472b6',
    isNew: false,
    achievements: [
      { id: 'chain10',  icon: '⛓️', title: 'Chain Reaction', desc: 'Break 10 bricks without touching the paddle' },
      { id: 'multi',    icon: '🔮', title: 'Seeing Triple',  desc: 'Catch a multi-ball' },
      { id: 'boom',     icon: '💥', title: 'Kaboom',         desc: 'Set off an explosive brick' },
      { id: 'flawless', icon: '✨', title: 'Flawless',       desc: 'Clear level 3 or higher without losing a life' },
      { id: 'level10',  icon: '🌈', title: 'Prism Master',   desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'astro-blaster',
    genres: ['shooter', 'space'],
    gold: 'Golden Ship',            // golden character unlocked for Legends
    title: 'Astro Blaster',
    tagline: 'Blast colourful asteroids — shoot a ⚡ shock rock for a huge chain reaction.',
    controls: 'Move: mouse / arrows / drag · Fire: hold Space or mouse button (touch & hold on phones)',
    color: '#a855f7',
    isNew: false,
    achievements: [
      { id: 'shock',    icon: '⚡', title: 'Shock Wave',     desc: 'Set off a shock asteroid' },
      { id: 'shock5',   icon: '💥', title: 'Chain Reaction', desc: 'Destroy 5 rocks with one shockwave' },
      { id: 'ufo',      icon: '🛸', title: 'Close Encounter', desc: 'Shoot down a UFO' },
      { id: 'combo4',   icon: '🔥', title: 'On Fire',        desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🚀', title: 'Deep Space',     desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'crazy-putt',
    genres: ['arcade', 'sports'],
    gold: 'Golden Golf Ball',            // golden character unlocked for Legends
    title: 'Crazy Putt',
    tagline: 'Crazy golf that looks easy… until the hidden traps get you. Go for a hole in one!',
    controls: 'Aim with mouse / finger (or ← →) · hold click or Space for power · release to putt',
    color: '#4ade80',
    isNew: false,
    achievements: [
      { id: 'ace',      icon: '⛳', title: 'Hole in One',    desc: 'Sink a hole in a single shot' },
      { id: 'ace3',     icon: '🏌️', title: 'Ace Collector',  desc: 'Get 3 holes in one in a single run' },
      { id: 'birdie',   icon: '🐦', title: 'Birdie',         desc: 'Finish a hole under par' },
      { id: 'trapped',  icon: '🕳️', title: 'Watch Your Step', desc: 'Fall down a hidden trapdoor' },
      { id: 'fake',     icon: '🤡', title: 'Fooled You',     desc: 'Putt into a fake hole' },
      { id: 'level10',  icon: '🏆', title: 'Course Master',  desc: 'Reach hole 10' },
    ],
  },
  {
    id: 'the-vault-job',
    genres: ['stealth', 'puzzle'],
    gold: 'Golden Thief',
    title: 'The Vault Job',
    tagline: 'Sneak through the museum after dark. Dodge guards, cameras and lasers… grab the loot if you dare.',
    controls: 'Arrow keys / WASD / swipe to move one tile · hide behind plants and statues',
    color: '#fbbf24',
    isNew: false,
    legend: true,                           // this game can make you a Legend (see assets/js/legends.js)
    legendLore: 'Legends say a flawless thief finds something special…',
    legendHow: 'Start at level 1 and don\'t lose a single life. Something waits beyond level 15…',
    achievements: [
      { id: 'escape',   icon: '🚪', title: 'Great Escape',   desc: 'Get out of the museum after level 15' },
      { id: 'greedy',   icon: '💰', title: 'Clean Sweep',    desc: 'Grab every treasure in a level' },
      { id: 'shadow',   icon: '🌿', title: 'In the Shadows', desc: 'Stay hidden while a guard walks right past you' },
      { id: 'nohit',    icon: '👻', title: 'Ghost',          desc: 'Complete a level without triggering a single alarm' },
      { id: 'level10',  icon: '🔦', title: 'Night Shift',    desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
      { id: 'egg',      icon: '💎', title: 'The Display Case', desc: 'Open the display case in the vault', legendary: true, secret: true },
    ],
  },
  {
    id: 'snake-escape-puzzle',
    genres: ['puzzle', 'snake'],
    gold: 'Golden Snakes',          // golden character unlocked by the Zone 2 egg
    title: 'Snake Escape Puzzle',
    tagline: 'A knot of snakes, every one in another\'s way. Each tap slides a snake until it\'s blocked — clear the board before you run out of moves.',
    controls: 'Tap / click a snake to slide it · R or ↺ to restart the board (free) · arrow keys + Space',
    color: '#2dd4bf',
    isNew: false,
    achievements: [
      { id: 'clean',    icon: '🧠', title: 'Perfect Solve', desc: 'Clear level 3+ in the fewest possible moves' },
      { id: 'quick',    icon: '⏱️', title: 'Quick Thinker', desc: 'Clear a timed level with half the clock left' },
      { id: 'giant',    icon: '🪢', title: 'Giant Knot',    desc: 'Untangle a 9×9 puzzle' },
      { id: 'stampede', icon: '🐍', title: 'Stampede',      desc: 'Free 20 snakes in one bonus round' },
      { id: 'combo4',   icon: '🔥', title: 'Snake Charmer', desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🏅', title: 'Knot Master',   desc: 'Reach level 10' },
      { id: 'score10k', icon: '💯', title: 'Ten Grand',     desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'neon-beat',
    genres: ['arcade', 'music'],
    gold: 'Golden Notes',           // golden character unlocked by the Zone 2 egg
    title: 'Neon Beat',
    tagline: 'Hit the falling notes on the beat — every note you hit plays the tune. Chords, holds and stealth notes!',
    controls: '← ↓ ↑ → or A S W D · tap the lanes on touch screens · hold for long notes',
    color: '#e879f9',
    isNew: false,
    achievements: [
      { id: 'fullcombo',  icon: '🎯', title: 'Full Combo',   desc: 'Finish a song (level 2+) without a single miss' },
      { id: 'allperfect', icon: '💎', title: 'Pitch Perfect', desc: 'Finish a song with nothing but PERFECTs' },
      { id: 'streak100',  icon: '🔥', title: 'In the Zone',  desc: 'Hit a 100-note streak' },
      { id: 'sustain',    icon: '🎹', title: 'Sustain',      desc: 'Complete 10 hold notes in one song' },
      { id: 'fever',      icon: '⭐', title: 'Fever Pitch',  desc: 'Hit 60 notes in one Fever bonus' },
      { id: 'level10',    icon: '🎧', title: 'Headliner',    desc: 'Reach level 10' },
      { id: 'score10k',   icon: '🏅', title: 'Ten Grand',    desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'tower-topple',
    genres: ['arcade', 'action'],
    gold: 'Golden Bricks',          // golden character unlocked by the Zone 2 egg
    title: 'Tower Topple',
    tagline: 'Drop swinging floors from the crane and build sky-high. Off-centre floors make it lean… and TOPPLE!',
    controls: 'Tap / click / Space to drop the floor',
    color: '#fb923c',
    isNew: false,
    achievements: [
      { id: 'perfect5', icon: '🎯', title: 'Dead Centre',    desc: '5 PERFECT drops in a row' },
      { id: 'windy',    icon: '💨', title: 'Weather Proof',  desc: 'Land 10 floors in strong wind in one level' },
      { id: 'tall',     icon: '🏙️', title: 'Skyscraper',     desc: 'Stack 25 floors in one tower' },
      { id: 'rush',     icon: '⭐', title: 'Golden Rush',    desc: 'Stack 12 floors in one bonus round' },
      { id: 'nomiss',   icon: '🧱', title: 'Steady Hands',   desc: 'Clear level 3+ without losing a life' },
      { id: 'level10',  icon: '🏗️', title: 'Master Builder', desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'hyper-hex',
    genres: ['arcade', 'action'],
    gold: 'Golden Arrow',           // golden character unlocked by the Zone 2 egg
    title: 'Hyper Hex',
    tagline: 'Circle the core and slip through the gaps as hexagon walls close in and the world spins. Pure reflexes.',
    controls: 'Hold ← → or A / D · touch: hold the left or right side of the screen',
    color: '#22d3ee',
    isNew: false,
    achievements: [
      { id: 'nohit',     icon: '🎯', title: 'Untouchable',  desc: 'Clear level 3+ without losing a life' },
      { id: 'survive60', icon: '⏱️', title: 'Hyper Minute', desc: 'Survive 60 seconds without a crash' },
      { id: 'gems',      icon: '💎', title: 'Gem Rush',     desc: 'Grab 20 gems in one bonus round' },
      { id: 'combo4',    icon: '🔥', title: 'In the Flow',  desc: 'Reach a x4 combo' },
      { id: 'level10',   icon: '🌀', title: 'Hexpert',      desc: 'Reach level 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',    desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'galactic-alien-shooter',
    genres: ['shooter', 'space'],
    gold: 'Golden Starfighter',     // golden character unlocked for Legends
    title: 'Galactic Alien Shooter',
    tagline: 'Five alien warships, five different weapons. Grab lasers, rockets and blasters, rescue your abducted ship, then face four different bosses!',
    controls: 'Fly: mouse / arrow keys / drag (up, down, left, right) · Fire: hold Space or mouse button (touch & hold on phones)',
    color: '#22d3ee',
    isNew: false,
    achievements: [
      { id: 'rescue',   icon: '🚀', title: 'Twin Engines',       desc: 'Rescue your abducted ship for a twin fighter' },
      { id: 'squad',    icon: '🛸', title: 'Wing Clipper',       desc: 'Shoot down a diving carrier and both escorts' },
      { id: 'maxed',    icon: '🔋', title: 'Fully Loaded',       desc: 'Power a weapon up to level 3' },
      { id: 'boss',     icon: '☠️', title: 'Dreadnought Down',   desc: 'Destroy the Dreadnought boss' },
      { id: 'sharp',    icon: '🎯', title: 'Sharpshooter',       desc: 'Clear level 2+ with 75% accuracy' },
      { id: 'perfect',  icon: '✨', title: 'Perfect Run',        desc: 'Hit all 40 ships in a Star Run bonus' },
      { id: 'combo4',   icon: '🔥', title: 'On Fire',            desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🌌', title: 'Galaxy Defender',    desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',          desc: 'Score 10,000 in one run' },
    ],
  },

  {
    id: 'heist-planner',
    genres: ['puzzle', 'stealth'],
    gold: 'Golden Heist Crew',      // golden character unlocked by the Zone 2 egg
    title: 'Heist Planner',
    tagline: 'Plan every step of your crew — thief, hacker and muscle — then press GO and watch the heist play out.',
    controls: 'Arrows / tap next to a crew member to plan steps · Space wait · Tab switch crew · Enter GO',
    color: '#fde047',
    isNew: false,
    legend: true,                   // Zone 2's Legends game
    legendLore: 'Legends say a flawless crew finds a door no one else has seen…',
    legendHow: 'Start at job 1 and don\'t lose a single life. A hidden door waits beyond job 15…',
    achievements: [
      { id: 'firsttry',    icon: '🧠', title: 'Mastermind',     desc: 'Pull off a job with your very first plan' },
      { id: 'gems',        icon: '💎', title: 'Sticky Fingers', desc: 'Grab a bonus gem during a heist' },
      { id: 'fullcrew',    icon: '👥', title: 'The Full Crew',  desc: 'Finish a job with thief, hacker and muscle' },
      { id: 'safecracker', icon: '🔐', title: 'Safe Cracker',   desc: 'Crack 4 safes in one bonus round' },
      { id: 'escape',      icon: '🚐', title: 'Clean Getaway',  desc: 'Finish job 15, The Crown Vault' },
      { id: 'level10',     icon: '🗺️', title: 'Criminal Genius', desc: 'Reach job 10' },
      { id: 'crown',       icon: '💰', title: 'The Royal Treasure', desc: 'Find the treasure in the secret job', legendary: true, secret: true },
    ],
  },
  {
    id: 'turbo-rush',
    genres: ['racing'],
    gold: 'Golden Racer',           // golden character unlocked by the Zone 3 egg
    title: 'Turbo Rush 3D',
    is3d: true,                     // 3D engine — shows the 3D chip on the home page
    tagline: 'Race the clock from the driver\'s seat — coast roads, mountain passes, tunnels, city freeways and storms. Skim past cars for near-miss combos, slipstream and drive clean to charge your nitro, dodge roadworks and police — and beat VIPER in the rival duels.',
    controls: 'Steer ← → (or A / D) · hold ↑ / W for nitro · ↓ / S brake · C swaps cockpit / chase cam · tuck in behind a car to slipstream · touch: hold the left or right side to steer, the middle to boost, 🎥 VIEW to swap camera',
    color: '#ef4444',
    isNew: false,
    achievements: [
      { id: 'clean',    icon: '🧼', title: 'Clean Run',     desc: 'Clear level 3+ without crashing' },
      { id: 'nearmiss', icon: '💨', title: 'Hair\'s Breadth', desc: 'Chain 10 near misses in one level' },
      { id: 'photo',    icon: '📸', title: 'Photo Finish',  desc: 'Reach a checkpoint with under 2 seconds left' },
      { id: 'coins',    icon: '🪙', title: 'Coin Highway',  desc: 'Collect 60 coins in one bonus round' },
      { id: 'rival',    icon: '🐍', title: 'Viper Slayer',  desc: 'Beat VIPER to the checkpoint in a rival duel' },
      { id: 'draft',    icon: '🌬️', title: 'Slipstreamer',  desc: 'Pull off 5 slipstreams in one level' },
      { id: 'combo4',   icon: '🔥', title: 'On a Roll',     desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🏁', title: 'Road Warrior',  desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',     desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'bubble-blitz',
    genres: ['puzzle', 'arcade'],
    gold: 'Golden Launcher',        // golden character unlocked by the Zone 3 egg
    title: 'Bubble Blitz 3D',
    is3d: true,
    tagline: 'Fire glossy 3D bubbles up the table and pop groups of 3. Sparkly bubbles hide bonuses — or traps. The ceiling keeps dropping, so be quick!',
    controls: 'Aim with the mouse and click to fire · touch: drag to aim, let go to fire · ← → aim, Space fire, ↑ swap (or tap NEXT)',
    color: '#ec4899',
    isNew: false,
    achievements: [
      { id: 'flawless', icon: '💎', title: 'Flawless',       desc: 'Clear level 3+ without losing a life' },
      { id: 'bigdrop',  icon: '🌧️', title: 'Avalanche',      desc: 'Drop 10 bubbles with one shot' },
      { id: 'bank',     icon: '↩️', title: 'Bank Shot',      desc: 'Pop a group with a shot off the wall' },
      { id: 'treasure', icon: '🎁', title: 'Treasure Hunter', desc: 'Find 8 hidden bonuses in one game' },
      { id: 'bonanza',  icon: '🫧', title: 'Bubble Bonanza', desc: 'Pop 100 bubbles in one bonus round' },
      { id: 'combo4',   icon: '🔥', title: 'Pop Streak',     desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🏅', title: 'Bubble Boss',    desc: 'Reach level 10' },
      { id: 'score10k', icon: '💯', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'pinball-blast',
    genres: ['arcade', 'action'],
    gold: 'Golden Ball',            // golden character unlocked by the Zone 3 egg
    title: 'Pinball Blast 3D',
    is3d: true,
    tagline: 'Neon 3D pinball against the clock — and CHAOS: ghost balls, earthquakes, magnets, reversed flippers, hidden trap doors, portals and black holes. Hit the UFO for multiball jackpots!',
    controls: 'Flippers: ← → or A / D (touch: hold left / right half) · Launch: hold Space / touch, let go · Nudge: ↑ (too much = TILT)',
    color: '#f472b6',
    isNew: false,
    achievements: [
      { id: 'skill',     icon: '🎯', title: 'Skill Shot',     desc: 'Launch with a full-power plunger' },
      { id: 'neon',      icon: '💡', title: 'Lights On',      desc: 'Light all four N·E·O·N lanes' },
      { id: 'bank',      icon: '🧨', title: 'Bank Buster',    desc: 'Knock down the whole drop-target bank' },
      { id: 'multiball', icon: '🔒', title: 'Multiball!',     desc: 'Lock two balls and start multiball' },
      { id: 'jackpot',   icon: '🛸', title: 'UFO Jackpot',    desc: 'Hit the UFO during multiball' },
      { id: 'allballs',  icon: '🪙', title: 'Wizard',         desc: 'Finish a mission (level 3+) with all 3 balls left' },
      { id: 'frenzy',    icon: '⭐', title: 'Frenzy Jackpot', desc: 'Hit the saucer 3 times in one Multiball Frenzy' },
      { id: 'secret',    icon: '🚪', title: 'Secret Passage', desc: 'Find a hidden trap door that shoots you back to the top' },
      { id: 'level10',   icon: '🕹️', title: 'Table Master',   desc: 'Reach level 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'star-strike',
    genres: ['shooter', 'space'],
    gold: 'Golden Fighter',         // golden character unlocked by the Zone 3 egg
    title: 'Star Strike 3D',
    is3d: true,
    tagline: 'Fly a starfighter down a 3D space corridor. Grab spread, plasma, homing missiles and a wingman drone, blast 12 kinds of enemy and take down three different bosses.',
    controls: 'Fly: arrows / WASD or mouse (touch: drag) · Fire: hold Space / mouse (touch fires automatically) · Bomb: B or 💣 · fly into or shoot power-up capsules',
    color: '#38bdf8',
    isNew: false,
    achievements: [
      { id: 'ace',      icon: '🎖️', title: 'Ace Pilot',      desc: 'Clear sector 3+ without being hit' },
      { id: 'boss',     icon: '🛸', title: 'Mothership Down', desc: 'Destroy a Mothership' },
      { id: 'hydra',    icon: '🐉', title: 'Serpent Slayer',  desc: 'Destroy the Hydra' },
      { id: 'fortress', icon: '🏯', title: 'Fortress Breaker', desc: 'Destroy the Star Fortress' },
      { id: 'maxed',    icon: '🔋', title: 'Fully Charged',   desc: 'Power a weapon up to level 3' },
      { id: 'chain',    icon: '🐝', title: 'Swarm Breaker',   desc: 'Shoot down a whole swarmer chain' },
      { id: 'rings',    icon: '💫', title: 'Ring Master',    desc: 'Fly through 30 rings in one Ring Run' },
      { id: 'combo4',   icon: '🔥', title: 'Hot Streak',     desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🚀', title: 'Deep Space',     desc: 'Reach sector 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'dungeon-escape',
    genres: ['adventure', 'action'],
    gold: 'Golden Torch',           // golden character unlocked by the Zone 4 egg
    title: 'Dungeon Escape 3D',
    is3d: true,
    tagline: 'Lost in a 3D maze with a dying torch. Grab the keys, find the stairs — and keep one step ahead of the ghouls hunting you in the dark.',
    controls: 'Walk: ↑/↓ or W/S · Turn: ←/→ or A/D · Flash: Space or ✨ (touch: tap sides to turn, middle to walk, bottom to step back)',
    color: '#f59e0b',
    isNew: false,
    achievements: [
      { id: 'untouched', icon: '🛡️', title: 'Untouched',     desc: 'Escape dungeon 3+ without losing a life' },
      { id: 'nostun',    icon: '🤫', title: 'Silent Runner', desc: 'Escape dungeon 3+ without using your flash' },
      { id: 'speedrun',  icon: '⚡', title: 'Sprinter',      desc: 'Escape with more than half your torch left' },
      { id: 'hoard',     icon: '💰', title: 'Dragon Hoard',  desc: 'Grab 100 coins in the Treasure Vault' },
      { id: 'combo4',    icon: '🔥', title: 'Hot Streak',    desc: 'Reach a x4 combo' },
      { id: 'level10',   icon: '🏰', title: 'Deep Delver',   desc: 'Reach dungeon 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',     desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'neon-drift',
    genres: ['racing'],
    gold: 'Golden Racer',           // golden character unlocked by the Zone 4 egg
    title: 'Neon Drift 3D',
    is3d: true,
    tagline: 'Neon racing from the driver\'s seat on a glowing grid circuit. Tune the radio, throw the car sideways into every bend — chain drifts for huge combos, dodge the oil, beat five rivals to the flag — and every 5th level, a boss duel.',
    controls: 'Steer: ← → or A/D · Handbrake drift: Space or ↓ · Fire drift boost: ↑ or W · Cockpit / chase cam: C (phone: tilt to steer and hold the middle to drift, or hold the left or right side · tap ⚡ BOOST to fire · tap VIEW to switch camera)',
    color: '#ff4fa3',
    isNew: false,
    achievements: [
      { id: 'drift3s',  icon: '💨', title: 'Sideways',        desc: 'Hold one drift for 3 seconds' },
      { id: 'fullboost', icon: '⚡', title: 'Overcharged',    desc: 'Fire a FULL drift boost' },
      { id: 'spinout',  icon: '🌀', title: 'Tail Whip',       desc: 'Drift into a rival and spin them out' },
      { id: 'perfectline', icon: '〰️', title: 'Perfect Line', desc: 'Collect every coin in a corner trail' },
      { id: 'bossbeat', icon: '💀', title: 'Giant Killer',    desc: 'Beat a boss in its one-lap duel' },
      { id: 'bossrush', icon: '👾', title: 'Boss Rush',       desc: 'Beat VORTEX, VENOM and PHANTOM in one run' },
      { id: 'hattrick', icon: '🏎️', title: 'Hat-Trick',       desc: 'Overtake three rivals in one lap' },
      { id: 'winner',   icon: '🏁', title: 'Chequered Flag',  desc: 'Win a race' },
      { id: 'clean',    icon: '✨', title: 'Clean Line',      desc: 'Win a race without touching a wall' },
      { id: 'combo5',   icon: '🔥', title: 'Drift Chain',     desc: 'Reach a x5 combo' },
      { id: 'level10',  icon: '🌃', title: 'Night Racer',     desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'crystal-cascade',
    genres: ['puzzle', 'shooter'],
    gold: 'Golden Crystal Cannon',  // golden character unlocked by the Zone 4 egg
    title: 'Crystal Cascade 3D',
    is3d: true,
    tagline: 'Fire crystals down a mine shaft onto a turning platform. Match 3 to shatter, set off cascades, bombs and drills — dig down to the gold geodes and crack them open before the stack breaks the laser ring.',
    controls: 'Aim: mouse / ← → (touch: drag) · Fire: click / Space (touch: let go) · hold fire during Fever · Swap: ↑ or tap NEXT',
    color: '#22d3ee',
    isNew: false,
    achievements: [
      { id: 'cascade3', icon: '⛓️', title: 'Avalanche',    desc: 'Set off a 3-step chain reaction' },
      { id: 'digger',   icon: '🪙', title: 'Gold Digger',  desc: 'Crack 10 geodes in one game' },
      { id: 'fever',    icon: '🔥', title: 'Fever Pitch',  desc: 'Hit Crystal Fever 3 times in one game' },
      { id: 'big6',     icon: '💎', title: 'Mother Lode',  desc: 'Shatter 6 or more crystals in one group' },
      { id: 'obsidian', icon: '🪨', title: 'Rock Breaker', desc: 'Break 15 obsidian blocks in one game' },
      { id: 'dizzy',    icon: '🌀', title: 'Head Spin',    desc: 'Clear a reversing level (6+) without losing a life' },
      { id: 'rain',     icon: '🌧️', title: 'Crystal Rain', desc: 'Shatter 80 crystals in one bonus round' },
      { id: 'combo5',   icon: '🔥', title: 'Shard Storm',  desc: 'Reach a x5 combo' },
      { id: 'level10',  icon: '⛏️', title: 'Deep Miner',   desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',    desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'void-breaker',
    genres: ['shooter', 'space', 'action'],
    gold: 'Golden Gauntlet',        // golden character unlocked by the Zone 4 egg
    title: 'Void Breaker 3D',
    is3d: true,
    tagline: 'Stand at the heart of a glowing arena over the void as geometric invaders pour in from every side. Light-trail shots, shattering enemies, a NOVA shockwave — and a giant boss every 5th wave.',
    controls: 'Aim: mouse (click to lock) or ← → · Fire: hold click / Space · Nova: ↑ / W · Turn round: ↓ / S (touch: drag to turn, hold to fire, NOVA and ⟲ buttons)',
    color: '#a78bfa',
    isNew: false,
    achievements: [
      { id: 'monolith',  icon: '🗿', title: 'Monolith Breaker', desc: 'Destroy The Monolith' },
      { id: 'halo',      icon: '⭕', title: 'Halo Shattered',   desc: 'Destroy The Halo' },
      { id: 'titan',     icon: '🔺', title: 'Titan Fall',       desc: 'Destroy The Prism Titan' },
      { id: 'untouched', icon: '🛡️', title: 'Untouchable',      desc: 'Clear wave 3 or later without taking a hit' },
      { id: 'nova8',     icon: '💥', title: 'Supernova',        desc: 'Break 8 enemies with one Nova' },
      { id: 'stars',     icon: '⭐', title: 'Star Catcher',     desc: 'Shoot 60 stars in one Star Shower' },
      { id: 'combo5',    icon: '🔥', title: 'Chain Breaker',    desc: 'Reach a x5 combo' },
      { id: 'level10',   icon: '🌌', title: 'Void Walker',      desc: 'Reach wave 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'crown-heist',
    genres: ['stealth', 'adventure'],
    gold: 'Golden Thief',           // golden character unlocked by the Zone 4 egg (golden glove and torch)
    title: 'Crown Heist 3D',
    is3d: true,
    tagline: 'Sneak into the Deep Vaults by torchlight, lift the crown from its pedestal — and run. Fifteen floors of guards, slamming portcullises, crumbling floors and the Crown Wraith.',
    controls: 'Move: ↑/↓ or W/S · Turn: ←/→ or A/D · Sidestep: Q/E · Grab / lever: Space · Coin: C · Smoke: X (touch: stick, drag the view to look, GRAB / COIN / SMOKE)',
    color: '#f59e0b',
    isNew: false,
    legend: true,                   // Zone 4's Legends game
    legendLore: 'You saw the crown in the Crypt. Now steal it from the Vault.',
    legendHow: 'Carry the crown out of all 15 floors of Crown Heist (over as many visits as it takes).',
    achievements: [
      { id: 'ghost',     icon: '👻', title: 'Ghost',             desc: 'Escape floor 3 or later without a single guard spotting you' },
      { id: 'lever',     icon: '⛓️', title: 'Shortcut',          desc: 'Pull a lever to raise a slammed portcullis' },
      { id: 'decoy',     icon: '🪙', title: 'Heads or Tails',    desc: 'Lure a guard away with a thrown coin' },
      { id: 'smoke',     icon: '💨', title: 'Smoke and Mirrors', desc: 'Lose a guard who is chasing you with a smoke bomb' },
      { id: 'pit',       icon: '🕳️', title: 'Mind the Gap',      desc: 'A guard falls through a floor that gave way behind you' },
      { id: 'wraith',    icon: '👁️', title: 'Outran the Wraith', desc: 'Escape a floor with the Crown Wraith awake' },
      { id: 'hoard',     icon: '💰', title: 'Vault Raider',      desc: 'Grab 40 coins in one treasure vault' },
      { id: 'level10',   icon: '🏰', title: 'The Deep Vaults',   desc: 'Reach floor 10' },
      { id: 'heist',     icon: '🏃', title: 'Now Run.',          desc: 'Carry the crown of the Crypt Kings out of floor 15', legendary: true, secret: true },
      { id: 'throne',    icon: '🪑', title: 'Kingmaker',         desc: 'Find the secret 16th floor and set the crown on the empty throne', legendary: true, secret: true },
    ],
  },
  {
    id: 'crypt-of-crowns',
    genres: ['adventure', 'stealth'],
    gold: 'Golden Explorer',        // golden character unlocked by the Zone 3 egg
    title: 'Crypt of Crowns 3D',
    is3d: true,
    tagline: 'A 3D dungeon crawl through 15 hand-built crypts. Find keys, work the levers, search for secret walls and time your way past skeleton patrols and spike traps.',
    controls: 'Step: ↑/↓ or W/S · Turn: ←/→ or A/D · Search: Space (touch: on-screen pad, or tap the view)',
    color: '#a78bfa',
    isNew: false,
    legend: true,                   // Zone 3's Legends game
    legendLore: 'Legends say the Crypt Kings buried their crown where only a flawless explorer can find it…',
    legendHow: 'Start at crypt 1 and never get caught. Watch for a crown carved into the wall in the deepest crypts…',
    achievements: [
      { id: 'secret',    icon: '🧱', title: 'Hidden Passage',   desc: 'Find a secret wall' },
      { id: 'chests',    icon: '💰', title: 'Grave Robber',     desc: 'Open 10 treasure chests in one run' },
      { id: 'untouched', icon: '🛡️', title: 'Untouchable',      desc: 'Escape crypt 8 or later without being caught' },
      { id: 'swift',     icon: '⏱️', title: 'Swift Feet',       desc: 'Beat the par time on crypt 11 or later' },
      { id: 'hoard',     icon: '🪙', title: 'Treasure Hoarder', desc: 'Grab 50 coins in one treasure room' },
      { id: 'level10',   icon: '🏰', title: 'Deep Crypts',      desc: 'Reach crypt 10' },
      { id: 'crown',     icon: '💠', title: 'Crown of the Crypt Kings', desc: 'Find the crown in the secret vault', legendary: true, secret: true },
    ],
  },
  {
    id: 'tc-pixel-craft',
    genres: ['adventure', 'survival'],
    gold: 'Golden Hand',            // golden character unlocked by the Zone 4 egg
    title: 'TC Pixel Craft 3D',
    is3d: true,
    tagline: 'An open-world survival block game. Start with nothing: punch trees, craft tools, find food before your energy runs out, survive the nights — and one day face the Shadow King.',
    controls: 'WASD move · Shift sprint · Mouse look (click the view) · Left click mine/hit · Right click place/use/eat · E bag & crafting · L advancements (touch: stick, drag to look, HIT / USE / ⤒)',
    color: '#84cc16',
    isNew: false,
    achievements: [
      { id: 'firstkill', icon: '⚔️', title: 'Monster Hunter', desc: 'Defeat your first hostile creature' },
      { id: 'ironsuit',  icon: '🛡️', title: 'Suit Up',        desc: 'Wear a full set of iron armour' },
      { id: 'crystal',   icon: '💎', title: 'Shiny!',         desc: 'Mine a crystal' },
      { id: 'adv10',     icon: '🏆', title: 'Achiever',       desc: 'Earn 10 advancements in one world' },
      { id: 'boss',      icon: '⚔️', title: 'Kingslayer',     desc: 'Defeat the Shadow King' },
      { id: 'combo4',    icon: '🔥', title: 'On a Roll',      desc: 'Reach a x4 combo' },
      { id: 'level10',   icon: '🌄', title: 'Seasoned',       desc: 'Live to see day 8' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'eggspress',
    genres: ['racing', 'action'],
    gold: 'Golden Egg Truck',          // golden character unlocked by the Zone 3 egg
    title: 'Eggspress 3D',
    is3d: true,
    tagline: 'Deliver one very loose egg over the hills to the farm. Ramps, chasms, wind and oil — hard landings crack it, and three cracks is SPLAT!',
    controls: 'Drive: → / D / Space · Brake & reverse: ← / A · in the air → tips back, ← tips forward (touch: hold right side to drive, left side to brake)',
    color: '#fb923c',
    isNew: false,
    achievements: [
      { id: 'clean',    icon: '🥚', title: 'Handle With Care', desc: 'Make a perfect delivery (no cracks, no lives lost) on delivery 3 or later' },
      { id: 'air',      icon: '🦅', title: 'Big Air',          desc: 'Land a 1.5 second jump with the egg still in its cup' },
      { id: 'bounce',   icon: '🍄', title: 'Boing Boing',      desc: 'Bounce off a mushroom and land with the egg safe' },
      { id: 'gap',      icon: '🌉', title: 'Mind the Gap',     desc: 'Jump a chasm with the egg safe' },
      { id: 'coins50',  icon: '🪙', title: 'Coin Collector',   desc: 'Grab 50 coins in one run' },
      { id: 'combo4',   icon: '🔥', title: 'Coin Streak',      desc: 'Reach a x4 combo' },
      { id: 'level10',  icon: '🏁', title: 'Long Haul',        desc: 'Reach delivery 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'lunar-delivery',
    genres: ['space', 'action'],
    gold: 'Golden Hopper',          // golden character unlocked by the Zone 5 egg — crown holders keep it too (they had it first)
    goldWithCrown: true,
    title: 'Lunar Delivery 3D',
    is3d: true,
    tagline: 'Fly a moon hopper between lunar bases with a cargo crate swinging on your tow cable. Set it down gently on the green ring — past craters, ridges, meteor showers and dust geysers, with Earth hanging over the horizon.',
    controls: 'Thrust: Space · Tilt: ↑/↓ or W/S · Turn: ←/→ or A/D · Sidestep: Q/E (touch: stick to tilt and turn, hold THRUST)',
    color: '#67e8f9',
    isNew: false,
    achievements: [
      { id: 'feather',  icon: '🪶', title: 'Feather Touch',   desc: 'Set a crate down at under 1 m/s' },
      { id: 'pristine', icon: '📦', title: 'Not a Scratch',   desc: 'Finish run 3 or later without a single bump' },
      { id: 'meteor',   icon: '☄️', title: 'Close Shave',     desc: 'Have a meteor land right next to you — and live' },
      { id: 'geyser',   icon: '🌋', title: 'Geyser Rider',    desc: 'Get blasted by a dust geyser and keep flying' },
      { id: 'heavy',    icon: '🏋️', title: 'Heavy Lifter',    desc: 'Deliver a HEAVY steel crate' },
      { id: 'glass',    icon: '🔷', title: 'Handle With Care', desc: 'Deliver a FRAGILE glass crate without a scratch' },
      { id: 'night',    icon: '🌑', title: 'Dark Side',       desc: 'Make a delivery on a night run' },
      { id: 'hoard',    icon: '✨', title: 'Stardust Hoarder', desc: 'Collect 60 stardust in one game' },
      { id: 'storm',    icon: '⭐', title: 'Storm Chaser',    desc: 'Grab 60 stars in one Stardust Storm' },
      { id: 'level10',  icon: '🌕', title: 'Moonwalker',      desc: 'Reach run 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one run' },
    ],
  },
  {
    id: 'orbit-hopper',
    genres: ['space', 'arcade', 'action'],
    gold: 'Golden Comet',           // golden character unlocked by the Zone 5 egg (gold suit, gold trail)
    title: 'Orbit Hopper',
    tagline: 'One button, endless sky. Circle a planet, let go at just the right moment and ride gravity from world to world, up to the golden beacon. The void is always waiting.',
    controls: 'Space, click or tap: let go of the planet',
    color: '#67e8f9',
    isNew: false,
    achievements: [
      { id: 'first',    icon: '🚀', title: 'First Hop',      desc: 'Reach another planet' },
      { id: 'beacon',   icon: '⭐', title: 'Beacon Keeper',  desc: 'Reach the beacon and clear a level' },
      { id: 'chain5',   icon: '🔗', title: 'Chain Reaction', desc: 'Visit 5 planets without missing' },
      { id: 'allstars', icon: '✨', title: 'Star Sweeper',   desc: 'Collect every star in a level' },
      { id: 'flawless', icon: '🧑‍🚀', title: 'Clean Climb',   desc: 'Clear level 3 or later without losing a life' },
      { id: 'slingshot', icon: '🌀', title: 'Slingshot',     desc: 'Fly past a planet without landing and still make it' },
      { id: 'grazed',   icon: '🕳️', title: 'Event Horizon',  desc: 'Skim past the black hole and live' },
      { id: 'level10',  icon: '🌌', title: 'Deep Space',     desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'station-defense',
    genres: ['space', 'action'],
    gold: 'Golden Station',         // golden character unlocked by the Zone 5 egg (gold station, cannon and shells)
    title: 'Station Defense',
    tagline: 'Hold the lane. Build lasers, missile pods, cryo beams and tesla coils beside a glowing space lane, then fire the station cannon yourself as raiders, tanks and motherships pour out of the warp gates.',
    controls: 'Tap or click a pad to build, a turret to upgrade or sell · tap anywhere else to fire · Space: next wave · keys: hover a pad, 1–4 build, U upgrade, X sell',
    color: '#818cf8',
    isNew: false,
    achievements: [
      { id: 'arsenal',  icon: '🧰', title: 'Full Arsenal',    desc: 'Have all four kinds of turret on the map at once' },
      { id: 'maxed',    icon: '⭐', title: 'Fully Armed',     desc: 'Upgrade a turret to tier 3' },
      { id: 'early3',   icon: '⏩', title: 'Bring It On',     desc: 'Call three waves early in one level' },
      { id: 'cannon3',  icon: '💥', title: 'Triple Shot',     desc: 'Destroy three ships with one cannon blast' },
      { id: 'chain5',   icon: '⚡', title: 'Chain Lightning', desc: 'Hit five ships with one Tesla bolt' },
      { id: 'spotless', icon: '🛡️', title: 'Spotless',        desc: 'Clear level 3 or later with all ten shields' },
      { id: 'mother',   icon: '🛸', title: 'Mothership Down', desc: 'Destroy a mothership' },
      { id: 'storm',    icon: '☄️', title: 'Storm Chaser',    desc: 'Blast 40 rocks in one Meteor Storm' },
      { id: 'level10',  icon: '🛰️', title: 'Deep Space',      desc: 'Reach level 10' },
      { id: 'score50k', icon: '🏅', title: 'Fifty Grand',     desc: 'Score 50,000 in one game' },
    ],
  },
  {
    id: 'dock-master',
    genres: ['space', 'arcade', 'puzzle'],
    gold: 'Golden Fleet',           // golden character unlocked by the Zone 5 egg (gold station and gold hulls)
    title: 'Dock Master',
    tagline: 'Space-traffic control. Ships warp in from the void: drag each one a flight path to the docking bay of its colour, keep the lanes crossing-free, and never let two hulls touch.',
    controls: 'Drag a line from a ship to the bay of the same colour',
    color: '#fcd34d',
    isNew: false,
    achievements: [
      { id: 'first',    icon: '🛬', title: 'Cleared to Dock', desc: 'Dock your first ship' },
      { id: 'hat',      icon: '🎩', title: 'Hat-Trick',       desc: 'Dock 3 ships within 4 seconds' },
      { id: 'graze',    icon: '😅', title: 'Close Call',      desc: 'Two ships pass within a whisker and live' },
      { id: 'full',     icon: '🛰️', title: 'Full Lanes',      desc: 'Have 5 ships flying your routes at once' },
      { id: 'clean',    icon: '🧹', title: 'Clean Shift',     desc: 'Clear level 3 or later without a collision' },
      { id: 'rush',     icon: '⏱️', title: 'Rush Hour Hero',  desc: 'Dock 10 ships in one Rush Hour' },
      { id: 'shift',    icon: '🔄', title: 'Night Shift',     desc: 'Dock a ship after the bays start trading colours' },
      { id: 'level10',  icon: '📡', title: 'Chief Controller', desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'astro-explorer',
    genres: ['action', 'space'],
    gold: 'Golden Explorer',        // golden character unlocked by the Zone 5 egg (gold suit and visor)
    title: 'Astro Explorer',
    tagline: 'Explore alien planets as a lone astronaut. Fight with an energy blade and a blaster, find double jump, dash and wall-cling, buy upgrades at rest beacons, and beat the guardian on every fifth planet.',
    controls: 'A / D or ← → run · Space / W jump · J or X blade · K or C blaster · L, Shift or V dash · ↑ ↓ aim · hold ↓ to heal · on touch: stick + JUMP, BLADE, BLAST, DASH',
    color: '#a78bfa',
    isNew: false,
    achievements: [
      { id: 'landing',   icon: '🚀', title: 'Touchdown',     desc: 'Clear the first planet' },
      { id: 'contact',   icon: '👽', title: 'First Contact', desc: 'Defeat your first alien' },
      { id: 'pogo',      icon: '🌙', title: 'Moon Bounce',   desc: 'Bounce off 3 things in a row without landing' },
      { id: 'secret',    icon: '🗝️', title: 'Hidden Hollow', desc: 'Break open a hidden wall' },
      { id: 'kit',       icon: '🎒', title: 'Fully Equipped', desc: 'Find the double jump, dash and wall-cling in one run' },
      { id: 'untouched', icon: '🛡️', title: 'Untouched',     desc: 'Clear a planet without taking a hit' },
      { id: 'guardian',  icon: '⚔️', title: 'Guardian Slayer', desc: 'Defeat a guardian' },
      { id: 'vault',     icon: '💰', title: 'Hoard Raider', desc: 'Empty a treasure vault before time runs out' },
      { id: 'maxed',     icon: '⚡', title: 'Top of the Line', desc: 'Fully upgrade the blade or the blaster' },
      { id: 'level10',   icon: '🪐', title: 'Deep Explorer', desc: 'Reach planet 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',     desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'vault-of-stars',
    genres: ['puzzle', 'space'],
    noDaily: true,                  // hand-drawn fixed vaults: the Daily seed changes nothing, so no Daily mode
    gold: 'Golden Astronaut',       // golden character unlocked by the Zone 5 egg (gold suit and visor)
    title: 'Vault of Stars',
    tagline: 'Fifteen sealed vaults on an alien moon. Time the laser grids, slip past the sentry drones, drift across zero-g fields and reach the airlock before your oxygen runs out. Same layout every time: learn it, then beat the par.',
    controls: 'Move: arrows or WASD, or swipe (touch: D-pad) · Restart the vault: Space twice or ⟲ (costs a life)',
    color: '#6ee7b7',
    isNew: false,
    legend: true,                   // Zone 5's Legends game
    legendLore: 'Legends say something deep inside the moon is still sending a signal…',
    legendHow: 'Start at vault 1 and clear all 15 without losing a life. Something is waiting beyond vault 15…',
    achievements: [
      { id: 'contact',  icon: '👩‍🚀', title: 'First Contact',     desc: 'Clear vault 1' },
      { id: 'relics',   icon: '✦',  title: 'Relic Hunter',      desc: 'Collect every crystal in a vault' },
      { id: 'par',      icon: '⏱️', title: 'Speed of Light',    desc: 'Clear a vault from vault 2 on within half a second of its par time' },
      { id: 'zerog',    icon: '🌀', title: 'Zero-G',            desc: 'Drift 8 tiles in one go' },
      { id: 'blackout', icon: '🔦', title: 'Blackout',          desc: 'Clear a dark vault without losing a life in it' },
      { id: 'breach',   icon: '💨', title: 'Hull Breach',       desc: 'Reach the airlock of the Core Chamber after the hull breaches' },
      { id: 'cache',    icon: '💎', title: 'Cache Raider',      desc: 'Grab 40 crystals in one relic cache' },
      { id: 'level10',  icon: '🔭', title: 'Deep Space',        desc: 'Reach vault 10' },
      { id: 'beacon',   icon: '⭐', title: 'The Signal Room',   desc: 'Reach the Golden Beacon in the hidden 16th vault', legendary: true, secret: true },
    ],
  },
  {
    id: 'magma-escape',
    genres: ['action', 'arcade'],
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in Inferno Vault) — never sold
    title: 'Magma Escape',
    tagline: 'You are made of ice, deep inside an erupting volcano. Climb out before the rising lava gets you — every burn melts you smaller. Slash the magma creatures and beat three bosses on the way up.',
    controls: '← → move · ↑ or Space jump (hold for higher) · X, J or click to slash (touch: ◀ ▶, JUMP and SLASH)',
    color: '#8fd3f0',
    isNew: false,
    achievements: [
      { id: 'golem',    icon: '🪨', title: 'Golem Breaker',   desc: 'Defeat the Magma Golem' },
      { id: 'drake',    icon: '🐉', title: 'Drake Downed',    desc: 'Defeat the Cinder Drake' },
      { id: 'lord',     icon: '🌋', title: 'Cold Victory',    desc: 'Defeat the Volcano Lord and climb out of the volcano' },
      { id: 'pogo3',    icon: '🧊', title: 'Ice Skipper',     desc: 'Bounce off 3 things with jump-stabs without landing' },
      { id: 'crystals', icon: '💎', title: 'Every Crystal',   desc: 'Collect every ice crystal on a level' },
      { id: 'frozen',   icon: '❄️', title: 'Frozen Solid',    desc: 'Climb out of a level still at full size' },
      { id: 'level10',  icon: '🔥', title: 'Halfway Up',      desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'avalanche-run',
    genres: ['racing', 'action'],
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in Inferno Vault) — never sold
    title: 'Avalanche Run',
    tagline: 'The Iceman is out of the volcano, and now the mountain is coming down behind him. Sled down the steep frozen slope, flip off the kickers, cut down the yetis, jump the crevasses, and reach the hut before the avalanche swallows you.',
    controls: '← backflip · → front flip (in the air) · ↓ tuck for speed (grab in the air; with jump, a superman) · ↑ or Space jump · X, J or click to swing the sword (touch: ↺ ↻, TUCK, JUMP and SWORD)',
    color: '#7dd3fc',
    isNew: true,
    achievements: [
      { id: 'first',    icon: '🛷', title: 'First Descent',  desc: 'Reach the hut at the bottom of run 1' },
      { id: 'clean',    icon: '❄️', title: 'Clean Sweep',    desc: 'Reach a hut without a single tumble' },
      { id: 'outrun',   icon: '🏔️', title: 'Outrun',         desc: 'Reach the hut on run 15 and outrun the mountain' },
      { id: 'trickster', icon: '🌀', title: 'Trickster',     desc: 'Land a double flip off one kicker' },
      { id: 'yeti',     icon: '🦶', title: 'Yeti Hopper',    desc: 'Come down on a yeti from the air and flatten it' },
      { id: 'wolves',   icon: '⚔️', title: 'Yeti Slayer',    desc: 'Cut down 3 yetis with your sword in one run' },
      { id: 'giant',    icon: '🚀', title: 'Giant Air',      desc: 'Land a triple flip off one kicker' },
      { id: 'letters',  icon: '🔤', title: 'Spell It Out',   desc: 'Collect the letters S, L, E and D on one run' },
      { id: 'level10',  icon: '🌲', title: 'Deep Forest',    desc: 'Reach run 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'dune-skiff',
    genres: ['racing', 'action'],
    is3d: true,                     // seen from behind the skiff — shows the 3D chip on the home page
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in Inferno Vault) — never sold
    title: 'Dune Skiff',
    tagline: 'The Iceman has come down into the desert in a sand skiff. Race across the dunes against the clock and the Fire King\'s racers: steer between the rocks and the cacti, roll off the crests, ride out the sandstorms, dodge the scorpions and the sand worms, keep cool before the sun melts you, and reach every checkpoint before your time runs out.',
    controls: '← → steer · ↓ tuck for speed · ↑ or Space jump · in the air off a crest: jump again to roll, tuck to grab (touch: ◀ ▶, TUCK and JUMP)',
    color: '#f59e0b',
    isNew: true,
    achievements: [
      { id: 'first',    icon: '⛵', title: 'First Crossing', desc: 'Reach the finish of course 1 in time' },
      { id: 'clean',    icon: '🌵', title: 'Clean Sailing',  desc: 'Finish a course without a single spin-out' },
      { id: 'airtime',  icon: '🏜️', title: 'Hang Time',      desc: 'Fly for two seconds off one dune' },
      { id: 'cool',     icon: '🧊', title: 'Keep Your Cool', desc: 'Finish a course without ever getting too hot' },
      { id: 'scorpions', icon: '🦂', title: 'Scorpion Hopper', desc: 'Jump three scorpions on one course' },
      { id: 'worms',    icon: '🐛', title: 'Worm Dodger',    desc: 'Finish a course with sand worms without one ever hitting you' },
      { id: 'roll',     icon: '🌀', title: 'Barrel Roll',    desc: 'Land a barrel roll off a dune crest' },
      { id: 'treasure', icon: '💰', title: 'Treasure Hunter', desc: 'Take all the treasure on one course' },
      { id: 'winner',   icon: '🏁', title: 'First Past the Post', desc: 'Finish a course ahead of every rival skiff' },
      { id: 'crossed',  icon: '🌴', title: 'Desert Crossed', desc: 'Finish course 15' },
      { id: 'level10',  icon: '🐪', title: 'Deep Desert',    desc: 'Reach course 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'obsidian-bridge',
    genres: ['puzzle'],
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in Inferno Vault) — never sold
    title: 'Obsidian Bridge',
    tagline: 'Build a bridge across the lava and get the Iceman\'s ice cart to the other side. Lay beams on a budget, press GO, and watch every beam strain. Too much, and it snaps!',
    controls: 'Drag from a joint to lay a beam · 1/2 material · E erase · Z undo · Space GO (touch: drag, and the buttons below)',
    color: '#a78bfa',
    isNew: true,
    noDaily: true,                  // hand-made chasms: the Daily seed changes nothing, so no Daily mode
    achievements: [
      { id: 'first',    icon: '🌉', title: 'First Crossing', desc: 'Get the cart across your first chasm' },
      { id: 'thrifty',  icon: '⭐', title: 'Under Par',      desc: 'Cross a chasm for no more than par (three stars)' },
      { id: 'level5',   icon: '🌋', title: 'Through Truss',  desc: 'Reach bridge 5' },
      { id: 'level10',  icon: '🧊', title: 'Hot and High',   desc: 'Reach bridge 10' },
      { id: 'firsttry', icon: '🎯', title: 'First Try',      desc: 'Get across a bridge (from bridge 2 on) with your first GO' },
      { id: 'master',   icon: '🏆', title: 'Master Builder', desc: 'Three stars on five bridges in one game' },
      { id: 'ropewalker', icon: '🪢', title: 'Rope Walker',  desc: 'Get across on a bridge hung from six ropes or more' },
      { id: 'crossed',  icon: '👑', title: 'The Fire King\'s Gate', desc: 'Get both carts across bridge 15' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'sunken-tomb',
    genres: ['puzzle'],
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in Inferno Vault) — never sold
    title: 'Sunken Tomb',
    tagline: 'The Iceman has fallen into a tomb under the desert, and it is flooding. Push the stone blocks onto the pressure plates to open the doors, freeze the water, slide across the ice, keep to the beat of the traps, turn the mirrors to lead the sunlight to the crystals, and find the stairs out, move by move.',
    controls: 'Arrow keys or WASD move · Z undo · R restart (touch: swipe, tap the tile next to him, or the D-pad)',
    color: '#e0b36a',
    isNew: true,
    noDaily: true,                  // hand-made chambers: the Daily seed changes nothing, so no Daily mode
    achievements: [
      { id: 'first',    icon: '🏺', title: 'Way Out',        desc: 'Escape your first chamber' },
      { id: 'par',      icon: '⭐', title: 'Under Par',      desc: 'Escape a chamber in par moves or fewer (three stars)' },
      { id: 'level5',   icon: '🧊', title: 'Thin Ice',       desc: 'Reach chamber 5' },
      { id: 'level10',  icon: '🗡️', title: 'Trap Wise',      desc: 'Reach chamber 10' },
      { id: 'clean',    icon: '👣', title: 'No Going Back',  desc: 'Escape a chamber from chamber 6 on without UNDO, RESTART or losing a life' },
      { id: 'master',   icon: '🏆', title: 'Tomb Master',    desc: 'Three stars on five chambers in one game' },
      { id: 'shadow',   icon: '🌗', title: 'Shadow Walker',  desc: 'Escape the Sun Gate (chamber 15) in par moves' },
      { id: 'escaped',  icon: '☀️', title: 'Out of the Tomb', desc: 'Escape chamber 15, the Sun Gate' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',      desc: 'Score 10,000 in one game' },
      { id: 'score50k', icon: '💰', title: 'Golden Hoard',   desc: 'Score 50,000 in one game' },
    ],
  },
  {
    id: 'inferno-vault',
    genres: ['stealth', 'action'],
    noDaily: true,                  // hand-drawn vault floors: the Daily seed changes nothing, so no Daily mode
    gold: 'Golden Iceman',          // golden character, unlocked by the Zone 6 crystal (won in this game) — never sold
    title: 'Inferno Vault',
    legend: true,                   // Zone 6's Legends game: the Inferno Crystal
    legendLore: 'Legends say the Fire King keeps the Inferno Crystal at the very heart of his vault: fire, sealed in ice.',
    legendHow: 'Start at level 1 and reach the vault door of all 15 levels without losing a life. The heart of the vault opens only for an Iceman who never melts…',
    tagline: 'The Fire King keeps the Inferno Crystal in a vault deep inside the volcano, and seals every door with his crown. Sneak down through its floors as the Iceman: find the crown jewels, work the levers and plates, break into the secret rooms, and keep out of the guards\' lantern light.',
    controls: '← → move · ↑ or Space jump (hold for higher) · X, J or click to slash · F or L to freeze, from level 6 (↑ + freeze: above you) (touch: ◀ ▶, JUMP, SLASH and FREEZE)',
    color: '#ff9a3c',
    isNew: true,
    achievements: [
      { id: 'takedown', icon: '🧊', title: 'Lights Out',      desc: 'Put out a fire guard with a slash from behind' },
      { id: 'ghost',    icon: '👻', title: 'Ghost',           desc: 'Reach the vault door without being seen' },
      { id: 'opals',    icon: '🔶', title: 'Opal Thief',      desc: 'Take every fire opal on a level' },
      { id: 'frozen',   icon: '❄️', title: 'Cold Feet',       desc: 'Reach the vault door still at full size' },
      { id: 'bridge',   icon: '🌉', title: 'Cold Crossing',   desc: 'Stand on an ice bridge you froze over a lava pool' },
      { id: 'statue',   icon: '🗿', title: 'Cold Shoulder',   desc: 'Freeze a fire guard into an ice statue' },
      { id: 'shatter',  icon: '💥', title: 'Ice Sculptor',    desc: 'Shatter an ice statue with your blade' },
      { id: 'unlock',   icon: '🗝️', title: 'Ember Key',       desc: 'Find the ember key in the deep vault' },
      { id: 'chill',    icon: '🌬️', title: 'Chill Out',       desc: 'Freeze back up a size in a cold vent' },
      { id: 'brute',    icon: '🪓', title: 'Brute Force',     desc: 'Freeze a brute and shatter it' },
      { id: 'crownlock', icon: '💎', title: 'Crown Jeweller', desc: 'Set every crown jewel and open a vault door\'s crown lock' },
      { id: 'runes',    icon: '📜', title: 'Rune Reader',     desc: 'Open a three-jewel crown lock without a single flare' },
      { id: 'deadweight', icon: '⚖️', title: 'Dead Weight',   desc: 'Freeze a guard on a pressure plate to hold its gate open' },
      { id: 'secret',   icon: '🕳️', title: 'Secret Way',      desc: 'Find a hidden route: a cracked wall, a false floor or a false wall' },
      { id: 'crystal',  icon: '🔥', title: 'The Heart of the Vault', desc: 'Take the Inferno Crystal from the hidden 16th level', legendary: true, secret: true },
      { id: 'level10',  icon: '🔥', title: 'Deep Vault',      desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'vine-swing',
    genres: ['action', 'arcade'],
    gold: 'Golden Gibbon',          // golden character, unlocked by the Zone 7 jewel (won in Zone 7's Legends game) — never sold
    title: 'Vine Swing',
    tagline: 'Swing through the jungle canopy one vine at a time. Hold to hang on, let go to fly, and hold again to catch the next vine. Dodge thorny vines, snapping vines, leaping crocodiles and circling hornbills, ride out the wind, chase off the Monkey King and land on the treehouse.',
    controls: 'Hold Space, the mouse or a finger to hang on · let go to fly · hold again to catch a vine · tap ↑ / W (or PUMP) at the bottom of the swing to swing higher',
    color: '#84cc16',
    isNew: true,
    achievements: [
      { id: 'first',     icon: '🌿', title: 'First Catch',     desc: 'Catch a vine in mid-air' },
      { id: 'treehouse', icon: '🛖', title: 'Home Tree',       desc: 'Land on a treehouse deck' },
      { id: 'skip',      icon: '🐒', title: 'Vine Skipper',    desc: 'Fly past a vine and catch the one after it' },
      { id: 'pumper',    icon: '💪', title: 'Pump It Up',      desc: 'Pump the swing in time 5 times in a row' },
      { id: 'lowvine',   icon: '🥭', title: 'Under the Canopy', desc: 'Take the low road three times on one level' },
      { id: 'basket',    icon: '🍌', title: 'Full Basket',     desc: 'Grab every piece of fruit on a level' },
      { id: 'flawless',  icon: '🌟', title: 'Sure Grip',       desc: 'Finish a level from level 3 on without a splash' },
      { id: 'thorns',    icon: '🌹', title: 'Thorn Dodger',    desc: 'Finish a level with two or more thorny vines without touching one' },
      { id: 'closeshave', icon: '🪵', title: 'Close Shave',    desc: 'Let go of a snapping vine in the last half second before it breaks' },
      { id: 'headwind',  icon: '🍃', title: 'Into the Wind',   desc: 'Reach the treehouse against a headwind without falling' },
      { id: 'raid',      icon: '🐒', title: 'Beat the Monkeys', desc: 'Grab 10 bananas on a Monkey King level before his troop takes them' },
      { id: 'kingbeat',  icon: '👑', title: 'King of the Swingers', desc: 'Chase the Monkey King off by reaching the treehouse on his level' },
      { id: 'level10',   icon: '🌳', title: 'Deep Jungle',     desc: 'Reach level 10' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'river-rapids',
    genres: ['racing', 'action'],
    gold: 'Golden Capybara',        // golden character, unlocked by the Zone 7 jewel (won in Zone 7's Legends game) — never sold
    title: 'River Rapids 3D',
    is3d: true,                     // 3D view from behind the raft
    tagline: 'Ride a bamboo raft down a jungle river with a capybara at the paddle. The current carries you; steer between the boulders, bump off the banks, grab the mangoes and reach the landing. 15 rivers, each faster and rockier.',
    controls: 'Steer ← → (or A / D) · both together (or ↑): boost · touch: hold ◀ or ▶, both to boost',
    color: '#0d9488',
    isNew: true,
    achievements: [
      { id: 'landing',   icon: '🛶', title: 'Safe Landing',     desc: 'Reach the landing at the end of a river' },
      { id: 'clean',     icon: '🌟', title: 'Dry Fur',          desc: 'Finish a river without flipping' },
      { id: 'shaves',    icon: '🪨', title: 'Close Shaves',     desc: 'Slip past five rocks by a whisker on one river' },
      { id: 'fastwater', icon: '⚡', title: 'Fast Water',       desc: 'Take a fork\'s fast channel all the way without flipping' },
      { id: 'level10',   icon: '🌊', title: 'White Water',      desc: 'Reach river 10' },
      { id: 'allrivers', icon: '🏞️', title: 'River Master',     desc: 'Reach the landing of river 15' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'rhino-run',
    genres: ['action', 'arcade'],
    gold: 'Golden Rhino',           // golden character, unlocked by the Zone 7 jewel (won in Zone 7's Legends game) — never sold
    title: 'Rhino Run',
    tagline: 'Charge a rhino up a jungle trail, seen from above. Hold to charge and smash through bamboo walls, but a charging rhino steers like a train; let go to trot and turn sharply round the trees, the mud and the hidden pits. Beat the pace to the waterhole.',
    controls: 'Steer ← → (or A / D) · hold Space or ↑ (or the mouse) to charge · touch: ◀ ▶ and hold CHARGE',
    color: '#78716c',
    isNew: true,
    achievements: [
      { id: 'smash',     icon: '🎋', title: 'Bamboo Breaker',  desc: 'Smash through a bamboo wall' },
      { id: 'smash5',    icon: '💥', title: 'Wrecking Horn',   desc: 'Smash five walls on one trail without a bonk' },
      { id: 'melons',    icon: '🍈', title: 'Melon Muncher',   desc: 'Eat every melon on a trail' },
      { id: 'rocks',     icon: '🪨', title: 'Rock Breaker',    desc: 'Charge through three boulders on one trail' },
      { id: 'pace',      icon: '⏱️', title: 'Thundering Hooves', desc: 'Beat the pace to the waterhole, from trail 3 on' },
      { id: 'stampede',  icon: '🐃', title: 'Outran the Herd',  desc: 'Reach the waterhole on a stampede trail without a crash' },
      { id: 'waterhole', icon: '💧', title: 'Waterhole',       desc: 'Reach the waterhole at the end of a trail' },
      { id: 'clean',     icon: '🌟', title: 'Not a Scratch',   desc: 'Finish a trail from trail 3 on without a crash' },
      { id: 'level10',   icon: '🦏', title: 'Deep in the Wilds', desc: 'Reach trail 10' },
      { id: 'alltrails', icon: '🏆', title: 'King of the Trail', desc: 'Reach the waterhole of trail 20' },
      { id: 'score10k',  icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'emerald-temple',
    genres: ['puzzle', 'action'],
    noDaily: true,                  // hand-drawn temple halls: the Daily seed changes nothing, so no Daily mode
    gold: 'Golden Iceman (jungle)', // golden character, unlocked by the Zone 7 jewel (won in this game) — never sold
    title: 'Emerald Temple',
    legend: true,                   // Zone 7's Legends game: the Emerald Jewel, the first jewel of the Jewel Crown
    legendLore: 'Legends say the emerald from the Fire King\'s crown lies on an altar at the very top of the temple, where the sun never reaches.',
    legendHow: 'Start at level 1 and open the Emerald Door of all 15 levels without losing a life. The heart of the temple opens only for an Iceman who never melts…',
    tagline: 'Climb an overgrown jungle temple as the Iceman, side-on. The heat melts him in the sunbeams, so hop from shade to shade and cool off in the springs. Dodge the spike traps, the dart walls, the rolling stones and the stone guardians, watch for false floors and crumbling steps, freeze into an ice statue to hold a gate open, throw the levers, and step on the glyph plates in the order carved on the Emerald Door to open it.',
    controls: '← → move · ↑ or Space jump (hold for higher) · X, J or click to slash · F or L to freeze, from level 6 · touch: ◀ ▶, JUMP, SLASH and FREEZE',
    color: '#10b981',
    isNew: true,
    achievements: [
      { id: 'door',      icon: '🚪', title: 'Open Sesame',      desc: 'Open the Emerald Door' },
      { id: 'untouched', icon: '🌟', title: 'Not a Scratch',    desc: 'Reach the Emerald Door without a spike or a dart touching you' },
      { id: 'beads',     icon: '🟢', title: 'Bead Collector',   desc: 'Pick up every jade bead on a level' },
      { id: 'frosty',    icon: '🧊', title: 'Cool Head',        desc: 'Reach the Emerald Door still at full size' },
      { id: 'stair',     icon: '🐍', title: 'The Serpent Stair', desc: 'Open the door of level 5' },
      { id: 'statue',    icon: '🗿', title: 'Cold Shoulder',    desc: 'Hold a stone gate open with your own ice statue' },
      { id: 'lever',     icon: '🎚️', title: 'The Temple Shifts', desc: 'Throw a lever and drop a vine bridge' },
      { id: 'jaguar',    icon: '🐆', title: 'The Jaguar Stair', desc: 'Open the door of level 10' },
      { id: 'clang',     icon: '🗡️', title: 'Stone Turner',     desc: 'Turn a stone guardian round with your ice blade' },
      { id: 'eagle',     icon: '🦅', title: 'Eagle Eye',        desc: 'Clear The Hall of Lies without a false floor giving way under you' },
      { id: 'gate',      icon: '🏛️', title: 'The Emerald Gate', desc: 'Open the door of level 15' },
      { id: 'jewel',     icon: '💎', title: 'The Emerald Heart', desc: 'Take the Emerald Jewel from the hidden 16th level', legendary: true, secret: true },
    ],
  },
  {
    id: 'canopy-glide',
    genres: ['action', 'arcade'],
    gold: 'Golden Squirrel',        // golden character, unlocked by the Zone 7 jewel (won in Zone 7's Legends game) — never sold
    title: 'Canopy Glide',
    tagline: 'Glide through the jungle as a flying squirrel. Hold to dive for speed, let go to spread out and glide, ride the warm updrafts and swoop from tree to tree to the nest, under the boughs and over the snags.',
    controls: 'Tap Space, the mouse or a finger to leap · hold to dive · let go to glide',
    color: '#f59e0b',
    isNew: true,
    achievements: [
      { id: 'first',    icon: '🌳', title: 'Tree to Tree',     desc: 'Land on the next tree' },
      { id: 'nest',     icon: '🪺', title: 'Home to the Nest', desc: 'Reach the nest at the end of a level' },
      { id: 'acorns',   icon: '🌰', title: 'Acorn Hoard',      desc: 'Grab every acorn on a level (golden ones aside)' },
      { id: 'updraft',  icon: '🌬️', title: 'Riding the Warm Air', desc: 'Rise 120 px in one updraft' },
      { id: 'flawless', icon: '🌟', title: 'Soft Landings',    desc: 'Finish a level from level 3 on without a fall' },
      { id: 'owl',      icon: '🦉', title: 'Outflew the Owl',  desc: 'Reach the nest on a Great Owl level without being caught' },
      { id: 'perfect5', icon: '✨', title: 'Five Perfect',     desc: 'Land mid-branch five times in a row' },
      { id: 'rings',    icon: '🪲', title: 'Firefly Dancer',   desc: 'Glide through every firefly ring on a level' },
      { id: 'lowroad',  icon: '🍂', title: 'Low Road',         desc: 'Take the low road three times in a row' },
      { id: 'stash',    icon: '🐿️', title: 'Full Cheeks',      desc: 'Stash six acorns at once in a hollow or the nest' },
      { id: 'level10',  icon: '🍃', title: 'Deep Canopy',      desc: 'Reach level 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'lily-hop',
    genres: ['puzzle'],
    gold: 'Golden Frog',            // golden character, unlocked by the Zone 7 jewel (won in Zone 7's Legends game) — never sold
    title: 'Lily Hop',
    tagline: 'A frog-hop puzzle on a jungle pond. Hop to the nearest lily pad in a line, and the pad you leave sinks behind you. Use every pad once and finish on the golden lotus. UNDO is free; RESTART costs a few points.',
    controls: 'Arrow keys or tap a glowing pad to hop · UNDO (free) · RESTART (costs points)',
    color: '#14b8a6',
    isNew: true,
    achievements: [
      { id: 'first',    icon: '🪷', title: 'Lotus Landing',   desc: 'Finish a pond on the golden lotus' },
      { id: 'clean',    icon: '🐸', title: 'Clean Hops',      desc: 'Finish a pond from pond 3 on without UNDO or RESTART' },
      { id: 'pond10',   icon: '🌿', title: 'Deep Pond',       desc: 'Finish pond 10' },
      { id: 'pads20',   icon: '🍃', title: 'Twenty Pads',     desc: 'Finish a pond of 20 pads or more' },
      { id: 'beatclock', icon: '⏱️', title: 'Beat the Clock',  desc: 'Finish pond 15 or later before the lotus clock runs out' },
      { id: 'level10',  icon: '🌳', title: 'Pond Ten',        desc: 'Reach pond 10' },
      { id: 'score10k', icon: '🏅', title: 'Ten Grand',       desc: 'Score 10,000 in one game' },
    ],
  },
  {
    id: 'ember-siege',
    genres: ['shooter', 'adventure'],
    gold: 'Golden Iceman (blaster)', // golden character, unlocked by the Zone 8 jewel (won in Zone 8's Legends game) — never sold
    title: 'Ember Siege 3D',
    tagline: 'The Fire King\'s ember imps have taken over an ice fortress. Raid it in first person as the Iceman with a frost blaster: snowballs to freeze the imps, a charged frost bolt for a crowd. Freeze every imp to open the lift out.',
    controls: '↑ ↓ walk · ← → turn · Space or the mouse to fire (hold to charge) · touch: roll the stick, FIRE, drag to look',
    color: '#38bdf8',
    isNew: true,
    achievements: [
      { id: 'firstfreeze', icon: '🧊', title: 'Cool It',          desc: 'Freeze an ember imp' },
      { id: 'double',      icon: '❄️', title: 'Two in One',       desc: 'Freeze two imps with one frost bolt' },
      { id: 'untouched',   icon: '🛡️', title: 'Not a Scorch',     desc: 'Clear a level from level 3 on without being burnt' },
      { id: 'level10',     icon: '🏰', title: 'Deep in the Fortress', desc: 'Reach level 10' },
      { id: 'alllevels',   icon: '🏆', title: 'Siege Lifted',     desc: 'Ride the lift out of level 20' },
      { id: 'score10k',    icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one game' },
      { id: 'brute',       icon: '🪨', title: 'Big Chill',        desc: 'Freeze a cinder brute' },
      { id: 'powered',     icon: '⚡', title: 'Powered Up',       desc: 'Pick up two power-ups in one level' },
      { id: 'warden',      icon: '👑', title: 'Warden Down',      desc: 'Freeze the Ember Warden' },
      { id: 'wardenclean', icon: '💎', title: 'Cool Under Fire',  desc: 'Freeze the Ember Warden without being burnt' },
    ],
  },
  {
    id: 'frost-catapult',
    genres: ['puzzle', 'action'],
    gold: 'Golden Iceman (catapult)', // golden character, unlocked by the Zone 8 jewel (won in Zone 8's Legends game) — never sold
    title: 'Frost Catapult',
    tagline: 'The Fire King\'s imps hold the ice keep. Roll a snowball, wind the Iceman\'s catapult and let fly: a snowball freezes what it hits into one brittle lump, and the next one shatters it. Freeze every imp.',
    controls: 'Drag back to aim, let go to fire · hold ROLL (or R) for a bigger snowball · keys: ↑ ↓ aim, ← → pull, Space fire',
    color: '#7dd3fc',
    isNew: true,
    achievements: [
      { id: 'firstfreeze', icon: '🧊', title: 'First Frost',      desc: 'Freeze an ember imp' },
      { id: 'double',      icon: '❄️', title: 'Two for One',      desc: 'Freeze two imps with one snowball' },
      { id: 'shatter',     icon: '💥', title: 'Shatterproof? No', desc: 'Shatter a lump of ice with an imp frozen inside' },
      { id: 'oneshot',     icon: '🎯', title: 'One and Done',     desc: 'Retake a level with two or more imps in a single snowball' },
      { id: 'level10',     icon: '🏰', title: 'Over the Walls',   desc: 'Reach level 10' },
      { id: 'alllevels',   icon: '🏆', title: 'The Keep Is Ours', desc: 'Retake all 20 levels' },
      { id: 'score10k',    icon: '🏅', title: 'Ten Grand',        desc: 'Score 10,000 in one game' },
    ],
  },
];

// Badges that any game can earn (unlocked automatically by the engine).
export const GLOBAL_ACHIEVEMENTS = [
  { id: 'first',   icon: '🎮', title: 'Welcome, Player', desc: 'Play your first game' },
  { id: 'all',     icon: '🧭', title: 'Explorer',        desc: 'Play every game' },
  { id: 'plays10', icon: '🔁', title: 'Regular',         desc: 'Play 10 rounds' },
  { id: 'plays50', icon: '🕹️', title: 'Arcade Legend',   desc: 'Play 50 rounds' },
  { id: 'daily',   icon: '📅', title: 'Daily Grinder',   desc: 'Play a daily challenge' },
  { id: 'streak3', icon: '🔥', title: 'Warming Up',      desc: 'Play the daily challenge 3 days in a row' },
  { id: 'streak7', icon: '🔥', title: 'On Fire',         desc: 'Play the daily challenge 7 days in a row' },
  { id: 'streak30', icon: '🌟', title: 'Dedicated',      desc: 'Play the daily challenge 30 days in a row' },
  { id: 'bonus',   icon: '⭐', title: 'Bonus Hunter',    desc: 'Reach a bonus round' },
  { id: 'famous',  icon: '🏆', title: 'Famous',          desc: 'Put your name on a leaderboard' },
  { id: 'pb',      icon: '📈', title: 'Getting Better',  desc: 'Beat your own best score' },
  { id: 'retro3',  icon: '📼', title: 'Time Traveller',  desc: 'Play 3 different games in the Retro Vault (your own ROM counts as one)' },
  { id: 'retroall', icon: '🗃️', title: 'Cartridge Collector', desc: 'Play every game on the Retro Vault\'s Play now shelf' },
  { id: 'retroown', icon: '🛠️', title: 'Home Brewer',     desc: 'Play your own ROM in the Retro Vault' },
  { id: 'legend',  icon: '❄️', title: 'Legend',          desc: 'Win a Frost Crystal or a jewel in one of the Legends games', legendary: true, secret: true },
  { id: 'crown1',  icon: '❄️', title: 'Vault Crystal', desc: 'Win Zone 1\'s Legends game perfectly — unlocks the golden characters in games 1–6', legendary: true, secret: true },
  { id: 'crown2',  icon: '❄️', title: 'Heist Crystal', desc: 'Win Zone 2\'s Legends game perfectly — unlocks the golden characters in games 7–12', legendary: true, secret: true },
  { id: 'crown3',  icon: '❄️', title: 'Crypt Crystal', desc: 'Win Zone 3\'s Legends game perfectly — unlocks the golden characters in games 13–18', legendary: true, secret: true },
  { id: 'crown4',  icon: '❄️', title: 'Throne Crystal', desc: 'Carry the crown out of all 15 floors of Crown Heist — unlocks the golden characters in games 19–24', legendary: true, secret: true },
  { id: 'crown5',  icon: '❄️', title: 'Beacon Crystal', desc: 'Reach the Golden Beacon in Vault of Stars — unlocks the golden characters in games 25–30 and is the 5th crystal of the Frost Crown', legendary: true, secret: true },
  { id: 'crown6',  icon: '❄️', title: 'Inferno Crystal', desc: 'Take the Inferno Crystal from the heart of Inferno Vault — unlocks the golden Iceman in games 31–36 and is the 6th crystal of the Frost Crown', legendary: true, secret: true },
  { id: 'crown7',  icon: '💚', title: 'Emerald Jewel', desc: 'Take the Emerald Jewel from the heart of Emerald Temple — unlocks the golden characters in games 37–42 and is the 1st jewel of the Jewel Crown', legendary: true, secret: true },
  { id: 'grand',   icon: '💠', title: 'The Frost Crown', desc: 'Collect all 6 Frost Crystals of Zones 1–6 — opens the Crown Room', legendary: true, secret: true },
  // TC Arcade Daily · Ice Path (unlocked on /daily/, today's puzzle only)
  { id: 'icepath',    icon: '🧊', title: 'First Path',      desc: 'Solve your first Daily Ice Path' },
  { id: 'icepar',     icon: '⭐', title: 'Par Excellence',  desc: 'Solve a Daily Ice Path in par — the fewest moves possible' },
  { id: 'icesunday',  icon: '☀️', title: 'Sunday Best',     desc: "Solve a Sunday Ice Path (the week's hardest) in par" },
  { id: 'icestreak',  icon: '🔥', title: 'Week on Ice',     desc: 'Solve the Daily Ice Path seven days in a row' },
];

// ── Difficulty tiers & zones ─────────────────────────────────
// Games are numbered by their place in ZONES. Difficulty goes up with the number,
// and every 6th game (the last slot of each zone) is a Legends game.
export const TIERS = [
  { id: 'easy',    label: 'Easy',    color: '#4ade80', from: 1 },
  { id: 'medium',  label: 'Medium',  color: '#facc15', from: 3 },
  { id: 'hard',    label: 'Hard',    color: '#fb923c', from: 5 },
  { id: 'expert',  label: 'Expert',  color: '#f43f5e', from: 7 },
  { id: 'extreme', label: 'Extreme', color: '#c084fc', from: 10 },
  { id: 'master',  label: 'Master',  color: '#38bdf8', from: 13 },
  { id: 'ultra',   label: 'Ultra',   color: '#f472b6', from: 19 },
];
export const tierFor = (n) => [...TIERS].reverse().find((t) => n >= t.from);

// null = a game still to be built (shows as "coming soon").
// cameo: the Iceman's outfit on the zone's home-page tile (assets/img/cameos/<cameo>.png, drawn by
// tools/brand/cameos.mjs); a zone without one shows the plain Iceman.
export const ZONES = [
  { n: 1, name: 'Zone 1 · Arcade Classics', blurb: 'Easy to Hard. The Vault Job is this zone\'s Legends game.',
    legendGame: 'the-vault-job', cameo: 'zone-1',
    slots: ['neon-snake', 'feather-dash', 'prism-breaker', 'astro-blaster', 'crazy-putt', 'the-vault-job'] },
  { n: 2, name: 'Zone 2 · Hard Mode', blurb: 'Expert to Extreme — tougher than anything in Zone 1. Heist Planner is this zone\'s Legends game.',
    legendGame: 'heist-planner', cameo: 'zone-2',
    slots: ['snake-escape-puzzle', 'neon-beat', 'tower-topple', 'hyper-hex', 'galactic-alien-shooter', 'heist-planner'] },
  { n: 3, name: 'Zone 3 · Master Class', blurb: 'Master difficulty, all in 3D. Crypt of Crowns 3D is this zone\'s Legends game.',
    legendGame: 'crypt-of-crowns', cameo: 'zone-3',
    slots: ['turbo-rush', 'bubble-blitz', 'pinball-blast', 'star-strike', 'eggspress', 'crypt-of-crowns'] },
  { n: 4, name: 'Zone 4 · Ultra', blurb: 'Ultra difficulty: big 3D worlds. Crown Heist 3D is this zone\'s Legends game.',
    legendGame: 'crown-heist', cameo: 'zone-4',
    slots: ['tc-pixel-craft', 'dungeon-escape', 'neon-drift', 'crystal-cascade', 'void-breaker', 'crown-heist'] },
  { n: 5, name: 'Zone 5 · Beyond', blurb: 'Ultra difficulty, out past the Earth. Vault of Stars is this zone\'s Legends game.',
    legendGame: 'vault-of-stars', cameo: 'zone-5',
    slots: ['lunar-delivery', 'orbit-hopper', 'station-defense', 'dock-master', 'astro-explorer', 'vault-of-stars'] },
  { n: 6, name: 'Zone 6 · Inferno', blurb: 'Beyond Ultra, into the fire and the ice: lava, snow and the desert. Inferno Vault is this zone\'s Legends game.',
    legendGame: 'inferno-vault', cameo: 'zone-6',
    slots: ['magma-escape', 'avalanche-run', 'dune-skiff', 'obsidian-bridge', 'sunken-tomb', 'inferno-vault'] },
  { n: 7, name: 'Zone 7 · Emerald Wilds', blurb: 'Into the jungle: vines, rivers and an overgrown temple. The first zone of the second chapter. Emerald Temple is this zone\'s Legends game.',
    legendGame: 'emerald-temple', cameo: 'zone-7',
    slots: ['vine-swing', 'lily-hop', 'canopy-glide', 'river-rapids', 'rhino-run', 'emerald-temple'] },
  { n: 8, name: 'Zone 8 · Ember Keep', blurb: 'The Fire King strikes back: his imps have taken the ice fortresses. Zone 8\'s Legends game is still to come.',
    cameo: 'zone-8',
    slots: ['ember-siege', 'frost-catapult', null, null, null, null] },
];

/** Icon for each zone's prize (a Frost Crystal — see eggs.js for the full artwork). */
export const crownIcon = () => '❄️';
/** Zones that have a Legends game yet (each one hides a Frost Crystal). */
export const legendZones = () => ZONES.filter((z) => z.legendGame);

// ── Difficulty standard (owner's choice, 5 Dec 2026) ─────────
// One yardstick for every game: the SHARE of the game an average player clears in one run
// (the benchmark's average bot, skill 0.55, from level 1 with 3 lives; bonus rounds cost nothing).
// Each zone's target comes from one formula, so a new zone gets its band with no new rule:
//   target = 15% + 50% × 0.8^(zone − 1), plus or minus 10 points, the lower edge never under 15%
//   → Zone 1 65% (55–75), 2 55%, 3 47%, 4 41%, 5 35%, 6 31%, 7 28% …
// tools/bench.mjs reports every game against its band and the curve rules below
// (tools/check-bands.mjs pins the numbers). Reported only until the games are retuned.
export const BAND = { base: 0.15, span: 0.5, step: 0.8, width: 0.1, floor: 0.15 };
/** A zone's band: { target, lo, hi } as shares of the game (0..1). */
export function zoneBand(zoneN) {
  const target = BAND.base + BAND.span * BAND.step ** (zoneN - 1);
  return { target, lo: Math.max(BAND.floor, target - BAND.width), hi: target + BAND.width };
}
/** Curve rules, the same in every zone (lives the average bot loses on a level). */
export const CURVE = {
  firstLevel: 0.5,   // level 1 costs at most this: any game can be a player's first
  wallStep: 2,       // no level costs more than this above the average of the two before it (bosses excepted)
  climb: 1,          // the last three levels cost at least this much more than the first three
  ceiling: 6,        // no level costs more than this (two full runs), bosses included
};
// ── Chapters and crowns ──────────────────────────────────────
// Every 6 zones make a CHAPTER, and a chapter's 6 Frost Crystals win its CROWN: Chapter 1 (Zones
// 1–6) the Frost Crown, Chapter 2 (Zones 7–12) the next crown, and so on, with no end. A crown can
// only be won once all six of its zones have a Legends game (its chapter is "complete"), it never
// changes after that, and it is never taken away: new zones add new crowns instead of moving old
// goals. Crowns are worked out from the Hall of Legends (who signed which game, when: hallPeople in
// legends.js), so changing these rules never touches anyone's saved progress.
// Two older rules still crown the players who won under them (tools/check-legends.mjs proves it):
//   • until 29 Oct 2026 the Frost Crown was the crystals of Zones 1–4 (CROWN_OF_FOUR_UNTIL);
//   • until the chapters rules went live it was the crystals of Zones 1–5 (CROWN_OF_FIVE_UNTIL).
// (Between those, each crystal after Zone 5 was a "jewel" on the crown: chapters replaced jewels.)
export const CHAPTER_ZONES = 6;
/** The crowns, one per chapter. Names after the Frost Crown are working names until their chapter is
 *  close (the owner picks them); a chapter past this list gets a placeholder. */
export const CROWNS = [
  { n: 1, name: 'Frost Crown', color: '#7dd3fc', deep: '#0c4a6e' },
  { n: 2, name: 'Jewel Crown', color: '#fcd34d', deep: '#78350f' },   // owner's name, 12 Dec 2026: the Fire King's gold crown, its jewels won back
  { n: 3, name: 'Aurora Crown', color: '#c4b5fd', deep: '#4c1d95', working: true },
];
export const crownOf = (c) => CROWNS[c - 1] || { n: c, name: `Crown ${c}`, color: '#bae6fd', deep: '#0c4a6e', working: true };
/** Which chapter a zone belongs to (Zones 1–6 → 1, 7–12 → 2, …). */
export const chapterOf = (zoneN) => Math.ceil(zoneN / CHAPTER_ZONES);
/** Every chapter with at least one zone in ZONES: { n, crown, zones, legendZones, from, to, complete }. */
export function chapters() {
  const last = Math.max(...ZONES.map((z) => z.n)), out = [];
  for (let c = 1; c <= chapterOf(last); c++) {
    const zones = ZONES.filter((z) => chapterOf(z.n) === c), lz = zones.filter((z) => z.legendGame);
    out.push({ n: c, crown: crownOf(c), zones, legendZones: lz, from: (c - 1) * CHAPTER_ZONES + 1, to: c * CHAPTER_ZONES, complete: lz.length === CHAPTER_ZONES });
  }
  return out;
}
export const chapterById = (c) => chapters().find((x) => x.n === c) || null;
/** A crown's crystals: the Legends zones of its chapter (Chapter 1, the Frost Crown, by default). */
export const crownZones = (c = 1) => chapterById(c)?.legendZones || [];
/** Frost Crystals in a crown. */
export const CROWN_EGGS = CHAPTER_ZONES;
/** The old rules that still crown the players who won under them (see above). */
export const OLD_CROWN_EGGS = 4;
export const CROWN_OF_FOUR_UNTIL = Date.UTC(2026, 9, 30);   // 30 Oct 2026 00:00 UTC
export const FIVE_CROWN_EGGS = 5;
/** The end of the release day of the chapters rules (the Frost Crown became 6 crystals that day): five
 *  crystals won by the end of that day still crown, so no one finishing on release day loses a crown. */
export const CROWN_OF_FIVE_UNTIL = Date.UTC(2026, 11, 6);   // 6 Dec 2026 00:00 UTC = the end of the release day, Sat 5 Dec
/** How the site names a crown's crystals: "all 6 Frost Crystals", or for a later chapter
 *  "the 6 Frost Crystals of Zones 7–12". */
export const crownEggsText = (c = 1) => c === 1
  ? `all ${CROWN_EGGS} Frost Crystals`
  : `the ${CROWN_EGGS} ${chapterPrizes(c)} of Zones ${(c - 1) * CHAPTER_ZONES + 1}–${c * CHAPTER_ZONES}`;
/** What a chapter's prizes are called: Chapter 1's are crystals, later chapters' are jewels (owner's choice, 14 Dec 2026). */
export const chapterPrizes = (c) => (c === 1 ? 'crystals' : 'jewels');
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** What players read for a crown: "the Frost Crown"; a crown whose name is still a working name is
 *  "the second crown" (so a working name never reaches a page). cap: "The …". */
export const crownTitle = (c, cap = false) => {
  const cr = crownOf(c), t = cr.working ? `the ${ORDINALS[c - 1] || `${c}th`} crown` : `the ${cr.name}`;
  return cap ? t.charAt(0).toUpperCase() + t.slice(1) : t;
};
/** The badge for holding a crown: "grand" for the Frost Crown (its id since the Golden Crown), "crownch2"… after. */
export const crownBadgeId = (c) => (c === 1 ? 'grand' : `crownch${c}`);
// A badge for every later crown, once its chapter has all six Legends games (the Frost Crown's is "grand" above).
for (const ch of chapters()) {
  if (ch.n === 1 || !ch.complete || GLOBAL_ACHIEVEMENTS.some((a) => a.id === crownBadgeId(ch.n))) continue;
  GLOBAL_ACHIEVEMENTS.push({ id: crownBadgeId(ch.n), icon: '💠', title: crownTitle(ch.n, true).replace(/^The /, ''), desc: `Collect all ${CHAPTER_ZONES} crystals of Zones ${ch.from}–${ch.to} — a new crown in the Crown Room`, legendary: true, secret: true });
}

// ── The Classics shelf ──────────────────────────────────────
// Card, puzzle, word and board games people look for by name. They sit OUTSIDE the zones: no zone, slot,
// chapter, crown or Legends crystal, and they don't count towards completing a zone. Each lives at
// /classics/<id>/ with free play and (most of them) a deal of the day, the same for everyone. Results:
// best times on the public boards (supabase/classics.sql); two-player games post none.
// soon: planned, not built yet — shown as "coming soon" on /classics/, kept off the home page, footer
// and sitemap until the first one is built (as a zone with no game yet is). kind: what it is, for titles.
// daily: has a deal of the day. players: 2 for pass-and-play on one device. vs: plays the computer.
// noBoard: posts no scores (no public board). Order = build order.
/** The Classics shelf's sections, in page order (every CLASSICS entry names one as `shelf`). */
export const CLASSIC_SHELVES = [
  { id: 'board',   title: 'Board games', icon: '♞', blurb: 'Two players, one board: play the computer, a friend on the same screen, or a friend online.' },
  { id: 'cards',   title: 'Card games',  icon: '🂡', blurb: 'Solitaire to suit every mood, and poker against the house or the table.' },
  { id: 'puzzles', title: 'Puzzles',     icon: '🧩', blurb: 'Numbers, words and logic, with a new puzzle every day.' },
  { id: 'table',   title: 'Table games', icon: '🎱', blurb: 'Pool in a quiet back room: the computer, a friend beside you, or a friend online.' },
];
export const CLASSICS = [
  { id: 'solitaire',        shelf: 'cards', title: 'Solitaire',         kind: 'Klondike solitaire card game',   icon: '🂡', color: '#38bdf8', daily: true, isNew: true,
    tagline: 'Klondike, the one everyone knows: build the four suits from Ace to King. Every deal can be won.',
    how: [
      'Build the four foundations (top right) up by suit, from Ace to King. Win when all 52 cards are up.',
      'On the seven piles, build down in alternating colours — a red 6 on a black 7. Move a whole run at once by moving its top card.',
      'Only a King, or a run headed by a King, can go into an empty pile.',
      'Tap the stock (top left) to turn cards onto the waste, one at a time (Draw 1) or three (Draw 3). When it runs out, tap it again to turn the waste back over — as often as you like.',
      'Tap a card and it goes to the best place: up to its foundation if it can, otherwise onto the first pile that takes it. Or drag it where you want. Undo with Z; Space turns the stock.',
      'Once every card is face up, the rest go up by themselves.',
    ],
    about: [
      'Every deal here can be won. Before a deal reaches the table, our solver has played it through to the end, and its winning moves have been replayed under the real rules — so a deal that looks stuck has a way out.',
      'The deal of the day is the same for everyone (draw 1) and has its own board of the fastest times. Free-play deals in Draw 1 count for the main board; Draw 3 is harder and stays on your device.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: the TC Arcade frost table or the classic green felt.',
    ],
    achievements: [
      { id: 'draw3', icon: '🎴', title: 'Three at a Time', desc: 'Win a Draw 3 game', when: { draw: 3 } },
      { id: 'no-undo', icon: '🧊', title: 'Straight Through', desc: 'Win without using Undo', when: { undo: 0 } },
      { id: 'quick', icon: '⚡', title: 'Quick Deal', desc: 'Win in under 3 minutes', when: { ms: { lt: 180000 } } },
    ],
  },
  { id: 'spider-solitaire', shelf: 'cards', title: 'Spider Solitaire',  kind: 'spider solitaire card game',     icon: '🕷️', color: '#a78bfa', daily: true, isNew: true,
    tagline: 'One suit, two or all four: build runs from King down to Ace to clear them off the table. Every deal can be won.',
    how: [
      'Two packs of cards in ten columns. Clear all eight runs to win: a run is King down to Ace in one suit, and it leaves the table by itself (top right).',
      'Any card goes on a card one rank higher, whatever the suit — a 6 on any 7. But only cards in one suit, in order, move together as a run.',
      'Any card or run can go into an empty column.',
      'Stuck? Tap the stock (top left) to deal one more card onto every column — five times in a game. Every column needs a card before you deal.',
      'Tap a card and it goes to the best place: onto a card one higher in the same suit if there is one, otherwise any card one higher. Or drag it where you want. Undo with Z; Space deals.',
      'One suit (all spades) is the gentle start; two suits (spades and hearts) needs more care; four suits, the classic game, is the real test — keep your empty columns for sorting the suits out.',
    ],
    about: [
      'Every deal here can be won. Before a deal reaches the table, our solver has played it through to the end, and its winning moves are kept and replayed under the real rules every time the site is tested.',
      'The deal of the day (one suit) is the same for everyone and has its own board of the fastest times. Free-play deals in one suit count for the main board; two- and four-suit wins stay on your device, each with its own best time.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: the TC Arcade frost table or the classic green felt.',
    ],
    achievements: [
      { id: 'two-suits', icon: '🕷️', title: 'Two-Tone', desc: 'Win a two-suit game', when: { suits: 2 } },
      { id: 'four-suits', icon: '🕸️', title: 'Full Web', desc: 'Win a four-suit game', when: { suits: 4 } },
      { id: 'no-undo', icon: '🧵', title: 'No Loose Threads', desc: 'Win without using Undo', when: { undo: 0 } },
      { id: 'quick', icon: '⚡', title: 'Fast Spinner', desc: 'Win a one-suit game in under 6 minutes', when: { suits: 1, ms: { lt: 360000 } } },
    ],
  },
  { id: 'freecell',         shelf: 'cards', title: 'FreeCell',          kind: 'FreeCell solitaire card game',   icon: '🃏', color: '#34d399', daily: true, isNew: true,
    tagline: 'Every card face up and four free cells to work with. Pure skill: every deal is winnable.',
    how: [
      'Build the four foundations (top right) up by suit, from Ace to King. Win when all 52 cards are up.',
      'On the eight columns, build down in alternating colours — a red 6 on a black 7. Any card, or a run, can go into an empty column.',
      'The four free cells (top left) each hold one card while you dig for the one you need.',
      'A run in order moves together, as long as you could do it one card at a time: with more free cells and empty columns you can move longer runs.',
      'Tap a card and it goes to the best place: up to its foundation, onto a column that takes it, or into a free cell. Tap a card higher up a run to move the whole run. Or drag it where you want. Undo with Z.',
      'Cards nothing could still need go up by themselves, and once every column is in order the rest follow.',
    ],
    about: [
      'These are the classic Microsoft FreeCell deals — the same game numbers as everywhere, so game #1 is the game #1 you may remember. Every deal on the table has been won by our solver first and its winning moves replayed under the real rules.',
      'Every card is face up from the start, so FreeCell is pure skill: no luck after the deal. The deal of the day is the same for everyone and has its own board of the fastest times; free-play wins count for the main board.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: the TC Arcade frost table or the classic green felt.',
    ],
    achievements: [
      { id: 'no-undo', icon: '🧤', title: 'Clean Hands', desc: 'Win without using Undo', when: { undo: 0 } },
      { id: 'quick', icon: '❄️', title: 'Cool Head', desc: 'Win in under 4 minutes', when: { ms: { lt: 240000 } } },
      { id: 'lean', icon: '🪶', title: 'Lean Game', desc: 'Win in 75 moves or fewer', when: { moves: { lte: 75 } } },
    ],
  },
  { id: 'minesweeper',      shelf: 'puzzles', title: 'Minesweeper',       kind: 'Minesweeper game',               icon: '💣', color: '#f87171', daily: true, isNew: true,
    tagline: 'Clear the field without setting off a mine. Our boards never make you guess.',
    how: [
      'Open every square that isn\'t a mine. A number tells you how many of the eight squares around it hold a mine.',
      'Start on the marked square ❄ — it always opens an area to work from.',
      'Tap a square to open it. Flag a mine with a right-click, a long press, or switch ⛏ Digging to 🚩 Flagging (F on a keyboard).',
      'Tap a number once all its mines are flagged to open every other square around it in one go.',
      'Three levels: Beginner (9×9, 10 mines), Intermediate (16×16, 40) and Expert (30×16, 99). On a narrow phone Expert turns on its side.',
    ],
    about: [
      'No guessing, ever. Before a board reaches you, our solver clears it from the marked square using only what the numbers say — the same steps a careful player takes. If it would have to guess anywhere, the board is thrown away and another is laid. So when you lose, there was a way to know.',
      'The deal of the day (Intermediate) is the same board for everyone and has its own board of the fastest times; Expert free-play wins count for the main board. Beginner and Intermediate free play stay on your device.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: TC Arcade ice or the classic grey.',
    ],
    achievements: [
      { id: 'intermediate', icon: '🟨', title: 'Mine Hunter', desc: 'Clear an Intermediate board', when: { level: 'intermediate' } },
      { id: 'expert', icon: '💣', title: 'Bomb Squad', desc: 'Clear an Expert board', when: { level: 'expert' } },
      { id: 'no-flags', icon: '🏳️', title: 'No Flags Needed', desc: 'Clear Intermediate or Expert without placing a flag', when: { level: { in: ['intermediate', 'expert'] }, flags: 0 } },
      { id: 'quick', icon: '⚡', title: 'Lightning Sweep', desc: 'Clear a Beginner board in under 20 seconds', when: { level: 'beginner', ms: { lt: 20000 } } },
    ],
  },
  { id: 'sudoku',           shelf: 'puzzles', title: 'Sudoku',            kind: 'Sudoku puzzle',                  icon: '🔢', color: '#fbbf24', daily: true, isNew: true,
    tagline: 'Fill the grid so every row, column and box holds 1 to 9. Easy to Expert, one answer each.',
    how: [
      'Fill every empty square with a number from 1 to 9 so that each row, each column and each 3×3 box holds every number once.',
      'Tap a square, then a number — or type it. Tap the same number again (or ⌫ Erase) to rub it out.',
      '✏️ Notes writes small pencil marks instead. Placing a number rubs it out of the notes around it.',
      'A number that clashes with another in its row, column or box turns red. Undo with Z; arrow keys move around.',
      '💡 Hint points out a wrong square, or fills in the next square you could work out and tells you why. Any hint keeps a game off the boards, and once a hint has filled a square the grid is "solved with help": no win, tokens, streak or best time.',
    ],
    about: [
      'Every puzzle has exactly one answer and can be solved by reasoning alone — no trial and error. Our solver works each one through the way a person would before you see it, and its level is the hardest step it needs: Easy and Medium need only singles; Hard needs pointing pairs and pairs or triples; Expert needs an X-Wing, Swordfish or XY-Wing.',
      'The puzzle of the day is the same for everyone and climbs through the week: Easy on Monday and Tuesday, Medium on Wednesday and Thursday, Hard on Friday and Saturday, Expert on Sunday. It has its own board of the fastest times; Expert free play counts for the main board.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: TC Arcade ice or classic black on white.',
    ],
    achievements: [
      { id: 'hard', icon: '🔷', title: 'Hard Nut', desc: 'Solve a Hard puzzle without hints', when: { level: 'hard', hints: 0 } },
      { id: 'expert', icon: '🧩', title: 'Expert Eye', desc: 'Solve an Expert puzzle without hints', when: { level: 'expert', hints: 0 } },
      { id: 'in-ink', icon: '🖋️', title: 'In Ink', desc: 'Solve a Medium or harder puzzle with no notes and no hints', when: { level: { in: ['medium', 'hard', 'expert'] }, hints: 0, notes: 0 } },
    ],
  },
  { id: 'word-search',      shelf: 'puzzles', title: 'Word Search',       kind: 'word search puzzle',             icon: '🔤', color: '#22d3ee', daily: true, isNew: true,
    tagline: 'Find every hidden word, across, down and diagonal, against the clock.',
    how: [
      'Every puzzle has a theme — winter, space, pirates, dinosaurs and more — and its words are hidden in the grid in straight lines.',
      'Drag across a word from its first letter to its last (the line snaps straight), or tap the first letter and then the last.',
      'Found words stay marked in their own colour and are crossed off the list. Find them all to stop the clock.',
      'Easy (10×10, 8 words) hides words across and down; Medium (12×12, 12 words) diagonally too; Hard (15×15, 16 words) in every direction, backwards included.',
    ],
    about: [
      'Every word appears exactly once in its grid, no word hides inside another, and the filler letters are mixed like real English so the words don\'t jump out — our checker proves it for every puzzle of the day for two years ahead. The word lists are our own, written for TC Arcade.',
      'The puzzle of the day (Medium, a new theme from the date) is the same for everyone and has its own board of the fastest times; Hard free play counts for the main board. Easy and Medium free play stay on your device.',
      'Your score is your speed: 30,000 less 10 for every second (never under 1,000). No ads, no sign-up, nothing to download — and two looks: TC Arcade ice or a classic paper page.',
    ],
    achievements: [
      { id: 'hard', icon: '🔎', title: 'Eagle Eye', desc: 'Find every word on Hard', when: { level: 'hard' } },
      { id: 'no-misses', icon: '🎯', title: 'Dead Eye', desc: 'Find every word on Medium or Hard without a miss', when: { level: { in: ['medium', 'hard'] }, misses: 0 } },
      { id: 'quick', icon: '⚡', title: 'Speed Reader', desc: 'Find every word on Hard in under 4 minutes', when: { level: 'hard', ms: { lt: 240000 } } },
    ],
  },
  { id: 'checkers',         shelf: 'board', title: 'Checkers',          kind: 'checkers game vs the computer',  icon: '⛀', color: '#fb923c', daily: false, players: 2, vs: true, isNew: true,
    tagline: 'Play checkers against the computer, Easy, Medium or Hard, or against a friend on one screen: jump, crown your pieces, take them all.',
    how: [
      'Choose Vs computer or Two players. Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random; your pieces are always at the bottom. The side at the bottom at the start moves first, up the board.',
      'Tap a piece, then tap where it goes — the dots show the squares it can reach. Pieces move one square diagonally forward, on the dark squares.',
      'Jump over an opposing piece to take it. Taking is compulsory: when a jump is there the pieces that can take glow, and a jump carries on square by square while there is still something to take.',
      'Reach the far side and your piece is crowned king (♛): kings move and jump backwards too. Being crowned ends that move.',
      'Win by taking every piece or leaving your opponent with no move. Forty moves each without a capture or a crowning is a draw.',
      'Against the computer, Take back undoes your last move and its reply, and Hint shows a good move. With two players, Undo takes back a move and ↻ Turn board flips it for the player sitting opposite.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and each move shows on both screens straight away. Offer a draw, resign, send a quick 👍 or GG, and play a rematch with the sides swapped. The link brings the game back after a reload. A game played to the end, with 10 moves or more each, earns tokens (more for a win), and there are badges for online play.',
    ],
    about: [
      'The computer is our own checkers engine: it looks many moves ahead, follows every forced capture to the end, and weighs men, kings, the back row and the centre. Easy makes real mistakes, Medium plays sensibly, and Hard thinks for about a second a move. It runs in your browser.',
      'These are the standard checkers rules — the game called draughts in Ireland and Britain. Our rules engine is checked against the published move counts for checkers: every legal line from the start to seven moves deep, 179,740 of them, exactly.',
      'No sign-up and no ads. Your wins, draws and losses against each level are kept on this device, and there are badges to win. Two looks: TC Arcade Frost against Ember, or classic Black against Red on a wooden board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🐣', title: 'Warmed Up',     desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🔥', title: 'Ember Tamer',   desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '♛', title: 'King Me',       desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Standoff',      desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'No Help Needed', desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'sweep',       icon: '🧹', title: 'Clean Sweep',   desc: 'Beat the computer on Medium or Hard by taking every piece' },
      { id: 'triple',      icon: '⚡', title: 'Triple Jump',   desc: 'Take three pieces in one move against the computer' },
      { id: 'online-first',   icon: '🌐', title: 'Across the Board', desc: 'Finish an online game with a friend (10 moves or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Long-Distance Win', desc: 'Beat a friend online (10 moves or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Rematch Streak',  desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'chess',            shelf: 'board', title: 'Chess',             kind: 'chess game vs the computer',     icon: '♞', color: '#e2e8f0', daily: false, players: 2, vs: true, isNew: true,
    tagline: 'Play chess against the computer, Easy, Medium or Hard, or against a friend on one screen: castling, en passant, promotion and checkmate.',
    how: [
      'Choose Vs computer or Two players. Against the computer pick Easy, Medium or Hard, and White, Black or a random side; the board turns so your pieces are at the bottom. White moves first.',
      'Tap a piece, then the square to move to — dots show its moves and rings its captures. Or drag the piece there.',
      'Every rule is here: castling (move the king two squares), en passant, and promotion — a pawn reaching the far side asks which piece it becomes.',
      'The game spots check, checkmate and stalemate, and calls a draw for the same position three times, fifty moves each without a capture or pawn move, or when neither side has enough pieces left to mate.',
      'Against the computer, Take back undoes your last move and its reply, and Hint shows a good move. With two players, Undo takes back a move (Z on a keyboard) and ↻ Turn board flips it for the player opposite. Resign with a double tap; two players can also agree a draw. The moves are listed as you play, and you can copy them.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and each move shows on both screens straight away. Offer a draw, resign, send a quick 👍 or GG, and play a rematch with the sides swapped. The link brings the game back after a reload. A game played to the end, with 10 moves or more each, earns tokens (more for a win), and there are badges for online play.',
    ],
    about: [
      'The computer is our own chess engine: it searches the moves ahead and weighs material, where the pieces stand, pawns and open files. Easy makes real mistakes, Medium plays sensibly, and Hard thinks for about a second a move. It runs in your browser, so it works offline once the page has loaded.',
      'Our rules engine is proven the way chess programmers prove theirs: by counting every legal line from six standard test positions — over ten million of them — and matching the published numbers exactly. Any slip in castling, en passant, promotion, pins or checks would change them.',
      'No sign-up and no ads, with pieces drawn for TC Arcade. Your wins, draws and losses against each level are kept on this device, and there are badges to win. Two looks: the TC Arcade ice board or a classic wooden one.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🐣', title: 'Off the Mark',  desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '♞', title: 'Club Player',   desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '👑', title: 'Ice Master',    desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Hold the Line', desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'On Your Own',   desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'quick',       icon: '⚡', title: 'Quick Mate',    desc: 'Checkmate the computer on Medium or Hard in 25 moves or fewer' },
      { id: 'online-first',   icon: '🌐', title: 'Good Game',      desc: 'Finish an online game with a friend (10 moves or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Friendly Rival', desc: 'Beat a friend online (10 moves or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Best of Three',  desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'video-poker',      shelf: 'cards', title: 'Video Poker',       kind: 'Jacks or Better video poker',    icon: '🂮', color: '#f472b6', daily: true, isNew: true, points: true,   // its board shows chips, not times
    tagline: 'Jacks or Better: hold, draw and chase a royal flush. Fun chips only — never real money.',
    how: [
      'Choose a bet of 1 to 5 chips and Deal. You get five cards.',
      'Tap the cards you want to keep — they rise and say HELD — then Draw: the others are replaced.',
      'Your final hand pays by the table: a pair of Jacks or better gets your chips back, up to 800 a chip for a Royal Flush on a five-chip bet. Keys: 1–5 hold, Space deals and draws.',
      'The Daily 10: ten hands at five chips each, with the same cards for everyone that day. Your total winnings go on today\'s board — your first run counts, so think before you hold.',
    ],
    about: [
      'Fun chips only. You start with 1,000 chips on your device and an empty stack refills for free. Chips can\'t be bought, can\'t be cashed out and are never arcade tokens — there is no real money anywhere in this game.',
      'This is the classic "9/6" Jacks or Better table: 9 for a full house, 6 for a flush. Our hand reader is checked against every one of the 2,598,960 possible five-card hands, and the Daily 10 deals are fair shuffles, the same for everyone.',
      'No ads, no sign-up, nothing to download — and two looks: TC Arcade ice or the classic green felt.',
    ],
    achievements: [
      { id: 'royal', icon: '👑', title: 'Royal Flush', desc: 'Draw a royal flush', when: { hand: 'royal' } },
      { id: 'quads', icon: '🍀', title: 'Four of a Kind', desc: 'Draw four of a kind', when: { hand: 'quads' } },
      { id: 'high-roller', icon: '💰', title: 'High Roller', desc: 'Reach 5,000 chips in free play', when: { chips: { gte: 5000 } } },
      { id: 'lucky-ten', icon: '📅', title: 'Lucky Ten', desc: 'Win 100 chips or more in one Daily 10', when: { mode: 'daily', won: { gte: 100 } } },
    ],
  },
  { id: 'texas-holdem',     shelf: 'cards', title: 'Texas Hold\'em',    kind: 'Texas Hold\'em poker game vs the computer', icon: '♠', color: '#34d399', daily: false, vs: true, noBoard: true, isNew: true,
    tagline: 'A Texas Hold\'em tournament against five computer players — Easy, Medium or Hard, each with a style to read. Fun chips only.',
    how: [
      'Pick Easy, Medium or Hard and start a tournament. You and five computer players each start with 1,500 chips; the blinds rise every 8 hands, and whoever runs out of chips is out. Last one with chips wins.',
      'You get two cards; five shared cards come in the middle — three (the flop), one (the turn), one more (the river). Your best five of the seven make your hand.',
      'On your turn: Fold, Check (when nothing is owed), Call, or Raise — pick the size with the slider or Min, ½ pot, Pot and All in (on a phone, tap Raise to see the sizes). Keys: F fold, C check or call, R raise.',
      'Each player has a style: careful, loose, aggressive, bluffer or tricky. Tap a player to see theirs — then use it. A careful player\'s bet means a good hand; a bluffer\'s often doesn\'t.',
      '💡 Hint shows what you hold and roughly how often it wins against the players still in, if they could be holding any two cards. A tournament is saved as you play, so you can come back to it.',
    ],
    about: [
      'Fun chips only. The chips can\'t be bought, can\'t be cashed out and are never arcade tokens — there is no real money anywhere in this game.',
      'The computer players are our own. Easy plays too many hands and calls too much; Medium weighs the price of every call and goes all in or folds when short of chips; Hard also works out what you might hold from how you bet and remembers your habits. They decide by dealing the rest of the hand out hundreds of times, and every deal is a fair shuffle.',
      'Our hand reader is checked against every one of the 2,598,960 possible five-card hands, and the rules — side pots, split pots, the minimum raise, all-ins for less — are tested on thousands of hands. Your finishes at each level are kept on this device, and there are badges to win. No ads, no sign-up, and two looks: TC Arcade ice or the classic green felt.',
    ],
    achievements: [
      { id: 'beat-easy', icon: '🧊', title: 'Ice Breaker', desc: 'Win a tournament on Easy' },
      { id: 'beat-medium', icon: '🦈', title: 'Card Shark', desc: 'Win a tournament on Medium' },
      { id: 'beat-hard', icon: '🏆', title: 'Ice Cold', desc: 'Win a tournament on Hard' },
      { id: 'heads-up', icon: '🤝', title: 'Heads Up', desc: 'Reach the last two on Hard' },
      { id: 'own-reads', icon: '🧠', title: 'Own Reads', desc: 'Win on Medium or Hard without the hint' },
      { id: 'comeback', icon: '🔥', title: 'Back from the Brink', desc: 'Win a tournament after falling below 10 big blinds' },
      { id: 'bounty', icon: '🎯', title: 'Bounty Hunter', desc: 'Knock out three players in one tournament' },
      { id: 'full-house', icon: '🏠', title: 'Full House', desc: 'Win a pot at a showdown with a full house or better' },
      { id: 'poker-face', icon: '🎭', title: 'Poker Face', desc: 'Bet after the flop holding nothing and make everyone fold' },
    ] },
  { id: 'mini-crossword',   shelf: 'puzzles', title: 'Mini Crossword',    kind: 'daily mini crossword',           icon: '✏️', color: '#c4b5fd', daily: true, isNew: true,
    tagline: 'A 5×5 crossword every day with clues written for TC Arcade. How fast can you fill it?',
    how: [
      'Fill the little grid so every across and down answer fits its clue.',
      'Tap a square and type; tap it again to switch between across and down. The clue for the chosen answer sits above the grid.',
      'Arrow keys move around, Tab or Enter jumps to the next clue, Backspace rubs out. On a phone a keyboard appears under the grid (⇄ switches direction).',
      'Stuck? ✔ Check marks wrong letters in red (that game stays off the board), and 💡 Reveal fills the chosen square — a grid with a revealed square is "solved with help": no win, tokens, streak or best time.',
      'The clock stops the moment every square is right.',
    ],
    about: [
      'A new mini every day, the same for everyone, with its own board of the fastest times. Two grid shapes take turns: an open lattice of six long answers, and a staircase where every square is in two answers. Every word and every clue is our own, written for TC Arcade — over 1,700 of them, and no answer comes back within three weeks.',
      'Want more? A practice mini is a fresh grid from the same bank, as often as you like (kept on your device). No ads, no sign-up, nothing to download — and two looks: TC Arcade ice or classic black and white.',
    ],
    achievements: [
      { id: 'quick', icon: '⏱️', title: 'Quick Fill', desc: 'Solve a mini in under a minute, with no check or reveal', when: { ms: { lt: 60000 }, helps: 0 } },
      { id: 'lightning', icon: '⚡', title: 'Lightning Grid', desc: 'Solve a mini in under 30 seconds, with no check or reveal', when: { ms: { lt: 30000 }, helps: 0 } },
      { id: 'no-peeking', icon: '🙈', title: 'No Peeking', desc: 'Solve the mini of the day with no check or reveal', when: { mode: 'daily', helps: 0 } },
    ],
  },
  { id: 'block-drop',       shelf: 'puzzles', title: 'Block Drop',        kind: 'falling block puzzle',           icon: '🧊', color: '#7dd3fc', daily: true, isNew: true, points: true,   // its board shows points, not times
    tagline: 'Turn the falling blocks and fill a row from wall to wall to break it away. How long can you keep the well clear?',
    how: [
      'Shapes of four blocks fall one at a time into the well. Move and turn each one as it falls, and fill a row from wall to wall: it breaks away and everything above drops down.',
      'The well fills up from the bottom. When a new shape has no room at the top, the game is over.',
      'Keys: ← and → move, ↑ (or X) turns, Z turns back, ↓ makes it fall faster, Space drops it straight down, P pauses.',
      'On a phone, use the buttons under the well, or the well itself: tap to turn, slide sideways to move, flick down to drop.',
      'A shape that rests on the stack sets after half a second, so there is still time to slide it into a gap.',
      'Every 10 rows the level goes up and the shapes fall faster. The NEXT box shows the shape that comes after this one.',
    ],
    about: [
      'Points: 100 for one row, 250 for two, 450 for three and 700 for four at once, times the level. Clear rows with shape after shape for a chain bonus, and empty the well completely for a big clean-well bonus. Dropping a shape straight down scores 2 points a row.',
      'The drop of the day gives everyone the same shapes in the same order and has its own board of the highest scores: play it as often as you like, and your best counts. Free play is a fresh order every game and counts for the main board. A game of 10 rows or more earns arcade tokens.',
      'Block Drop is our own game, made for TC Arcade: our own well, shapes order, turning and scoring. No ads, no sign-up, nothing to download, music of our own, and two looks: Frost ice blocks or Classic painted wooden blocks.',
    ],
    achievements: [
      { id: 'four', icon: '🧱', title: 'Four at Once', desc: 'Clear four rows with one shape', when: { fours: { gte: 1 } } },
      { id: 'clean', icon: '✨', title: 'Spotless Well', desc: 'Empty the whole well', when: { cleans: { gte: 1 } } },
      { id: 'level-10', icon: '⚡', title: 'Up to Speed', desc: 'Reach level 10 in one game', when: { level: { gte: 10 } } },
      { id: 'rows-100', icon: '🧊', title: 'Hundred Rows', desc: 'Clear 100 rows in one game', when: { rows: { gte: 100 } } },
    ],
  },
  { id: 'four-in-a-row',    shelf: 'board', title: 'Four in a Row',     kind: 'four in a row game vs the computer', icon: '🟡', color: '#facc15', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Drop your discs and line up four before the other side does: against the computer, Easy, Medium or Hard, a friend on one screen, or a friend online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'Tap a column (or press 1 to 7) to drop a disc: it falls to the lowest empty space.',
      'Line up four of your discs in a row, across, up and down, or on a slant, and you win. If the board fills up with no four, it is a draw.',
      'Watch the other side too: a line of three with a gap is a threat, and you have to block it before they drop into it.',
      'Against the computer, Take back undoes your last disc and its reply, and Hint shows a good column. With two players, Undo takes back a disc.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every disc shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'The computer is our own: it looks ahead through the columns, blocks your threats and sets up its own. Easy only sometimes spots a win or a block, which is a fair chance for beginners; Medium looks five discs ahead; Hard thinks for about a second a disc, a dozen or more discs deep.',
      'Our rules are checked the way the experts count them: every position reachable after each number of discs, 184,275 of them after eight, matches the published counts.',
      'No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember, or Red against Gold on a wooden board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🟡', title: 'First Drop',    desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🔵', title: 'Four Up',       desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Stack Master',  desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🧱', title: 'Gridlock',      desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Steady Hand',   desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'quick',       icon: '⚡', title: 'Quick Four',    desc: 'Beat the computer on Medium or Hard with 10 discs or fewer' },
      { id: 'slant',       icon: '↗️', title: 'On the Slant',  desc: 'Beat the computer on Medium or Hard with four on a slant' },
      { id: 'online-first',   icon: '🌐', title: 'Long-Distance Drop', desc: 'Finish an online game with a friend (7 discs or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Four from Afar',     desc: 'Beat a friend online (7 discs or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Three-Game Night',   desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'flip-discs',       shelf: 'board', title: 'Flip Discs',        kind: 'disc-flipping strategy game vs the computer', icon: '⚫', color: '#4ade80', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Trap the other side\'s discs between yours and flip them to your colour. Most discs at the end wins: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'The board starts with four discs in the middle. On your turn, place a disc so that one or more straight lines of the other side\'s discs (across, up and down, or on a slant) are trapped between it and one of yours.',
      'Every trapped disc flips over to your colour. One disc can trap lines in several directions at once. The squares you can use have a dot.',
      'If no square flips anything for you, your turn passes. When neither side can move (usually when the board is full), whoever has more discs wins.',
      'Corners can never be flipped back, so they are worth a lot. Be careful with the squares right next to an empty corner: they often hand it to the other side.',
      'Against the computer, Take back undoes your last disc and its reply, and Hint shows a good square. With two players, Undo takes back a disc.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every disc shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'The computer is our own: it weighs corners, edges and how many moves each side has left, and counts the ending exactly. Easy grabs discs and walks into traps; Medium looks three moves ahead; Hard thinks for about a second and counts the last fourteen squares perfectly.',
      'Our rules are checked against the published move counts for this game: every line of play from the start, seven discs deep, 55,092 of them, exactly.',
      'No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on ice, or Black against White on a green board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '⚪', title: 'Turning Point', desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🔄', title: 'Flip Side',     desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Grand Flip',    desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '⚖️', title: 'Even Split',    desc: 'Draw with the computer on Hard (32 discs each)' },
      { id: 'clean',       icon: '🧠', title: 'Own Moves',     desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'corners',     icon: '📐', title: 'Four Corners',  desc: 'Beat the computer on Medium or Hard holding all four corners' },
      { id: 'landslide',   icon: '🌊', title: 'Landslide',     desc: 'Beat the computer on Medium or Hard by 30 discs or more' },
      { id: 'online-first',   icon: '🌐', title: 'Flipping Far',     desc: 'Finish an online game with a friend (10 discs or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Remote Turnover',  desc: 'Beat a friend online (10 discs or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Again and Again',  desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'dots-and-boxes',   shelf: 'puzzles', title: 'Dots and Boxes',    kind: 'dots and boxes game vs the computer', icon: '🔲', color: '#38bdf8', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Draw lines between the dots, close a box to claim it and go again. Most boxes wins: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend, and a board of 3×3, 4×4 or 5×5 boxes (online games are 4×4). Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'Take turns drawing one line between two dots next to each other: tap between them.',
      'Draw the fourth side of a box and it is yours: it fills with your colour and you draw again. One line can close two boxes at once.',
      'When every line is drawn, whoever has more boxes wins. On a 4×4 board, 8 each is a draw.',
      'The trick: never draw the third side of a box if you can help it, because the other side takes it. Late in the game every line gives something away, so give away the least and save the long chains for the end.',
      'Against the computer, Take back undoes your last line and its reply, and Hint shows a good line. With two players, Undo takes back a line.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every line shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'The computer is our own. Easy sometimes misses a box and sometimes draws a third side. Medium takes every box it can and never gives one away while there is a safe line. Hard plays the ending like an expert: it counts the chains and loops, works out which to open, and knows when to leave the last two boxes of a chain so that you have to open the next one.',
      'No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on a dark ice grid, or Blue against Red on lined paper.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '✏️', title: 'First Box',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🔲', title: 'Boxed In',       desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Chain Master',   desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Square Deal',    desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Pencil Sharp',   desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'chain',       icon: '⛓️', title: 'Chain Reaction', desc: 'Take five or more boxes in one turn and beat the computer on Medium or Hard' },
      { id: 'big-board',   icon: '🗺️', title: 'Big Board',      desc: 'Beat the computer on Hard on the 5×5 board' },
      { id: 'shutout',     icon: '🚫', title: 'Shutout',        desc: 'Beat the computer on Medium or Hard without it taking a single box' },
      { id: 'online-first',   icon: '🌐', title: 'Lines Apart',   desc: 'Finish an online game with a friend (6 turns or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Boxed from Afar', desc: 'Beat a friend online (6 turns or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Best of the Boxes', desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'mancala',          shelf: 'board', title: 'Mancala',           kind: 'mancala seed-sowing game vs the computer', icon: '🫘', color: '#f59e0b', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Scoop up the seeds in a pit and sow them round the board. Land in your store to go again, capture across, and fill the bigger store: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend, and 3, 4 or 6 seeds in each pit (online games use 4). Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'You own the six pits on your side and the store on your right. On your turn tap one of your pits: every seed in it is sown one by one into the next pits round the board, counter-clockwise, through your own store but never into the other player\'s.',
      'Last seed lands in your store: you go again.',
      'Last seed lands in one of your own empty pits and the pit across has seeds: you capture both, and they go into your store.',
      'When one side\'s six pits are all empty the game ends, and the other side puts its leftover seeds in its own store. The bigger store wins.',
      'Against the computer, Take back undoes your last turn and its reply, and Hint shows a good pit. With two players, Undo takes back a sowing, and ↻ Turn board lets the player across the table see it their way.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every turn shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'Mancala is a family of seed-sowing games played for hundreds of years; this is the six-pit version with stores, often called Kalah. The computer is our own. Easy likes a free turn or a capture but often just picks a pit. Medium looks six sowings ahead. Hard thinks for longer, plans every chain of free turns, and sees the end of the game coming.',
      'No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on a board of ice, or South against North on a wooden board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🌱', title: 'First Sowing',   desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🫘', title: 'Seed Counter',   desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Master Sower',   desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Even Harvest',   desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Green Thumb',    desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'again',       icon: '🔂', title: 'Round and Round', desc: 'Sow four times in one turn and beat the computer on Medium or Hard' },
      { id: 'harvest',     icon: '🌾', title: 'Full Store',     desc: 'Beat the computer on Medium or Hard with three-quarters of all the seeds in your store' },
      { id: 'online-first',   icon: '🌐', title: 'Seeds Apart',     desc: 'Finish an online game with a friend (8 turns or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Harvest from Afar', desc: 'Beat a friend online (8 turns or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Another Season',  desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'five-in-a-row',    shelf: 'board', title: 'Five in a Row',     kind: 'five in a row game vs the computer', icon: '🖐️', color: '#a3e635', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Place your stones on a big 15 × 15 board and be first to make five in a line: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'Take turns placing one stone on any empty point where the lines cross. With a mouse, click the point. On a phone or tablet, tap a point to aim (a see-through stone shows where it goes) and tap it again to place it.',
      'Five or more of your stones in an unbroken line wins: across, up and down, or on a slant.',
      'Watch the other side\'s lines. Three in a row with both ends open must be blocked straight away, or it becomes an open four that can\'t be stopped. Build two threats at once and you win.',
      'Against the computer, Take back undoes your last stone and its reply, and Hint shows a good point. With two players, Undo takes back a stone.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every stone shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'Five in a row is one of the oldest board games there is, played with stones on a grid. The computer is our own. Easy builds its own lines and sometimes forgets to block yours. Medium looks three moves ahead and blocks every open three. Hard thinks for about a second, searches for a win made of fours that each must be blocked, and is a real test.',
      'Going first is an advantage in this game, so try going second against Hard when you want a challenge. No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on an ice board, or Black against White on a wooden board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '⚪', title: 'First Five',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '⚫', title: 'Line Builder',    desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Five Star',       desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Full Board',      desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Stone Cold',      desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'quick',       icon: '⚡', title: 'Five Fast',       desc: 'Beat the computer on Medium or Hard with 12 stones or fewer' },
      { id: 'slant',       icon: '↗️', title: 'Slanted Five',    desc: 'Beat the computer on Medium or Hard with five on a slant' },
      { id: 'second',      icon: '🥈', title: 'From Behind',     desc: 'Beat the computer on Hard going second' },
      { id: 'online-first',   icon: '🌐', title: 'Stones Apart',    desc: 'Finish an online game with a friend (8 stones or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Five from Afar',  desc: 'Beat a friend online (8 stones or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Best of Five',    desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'nine-mens-morris', shelf: 'board', title: "Nine Men's Morris", kind: "nine men's morris game vs the computer", icon: '⭕', color: '#e879f9', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Place your nine pieces, then slide them along the lines. Three in a line is a mill and takes a piece: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you go first, second or at random.',
      'The board is three squares, one inside the other, joined across the middle of each side. First take turns placing your nine pieces, one at a time, on any empty point.',
      'Once all eighteen are placed, take turns moving one piece along a line to the next point, if it is empty: tap your piece, then the point. The yellow dots show where it can go.',
      'Three of your pieces in a straight line along a side or a join is a mill. Make one and you take one of the other side\'s pieces: the ones you may take are ringed. A piece in a mill is safe unless every piece they have is in one. Open a mill and close it again to take another.',
      'Down to three pieces, yours can fly: move one to any empty point. Down to two, or with no move left on your turn, you lose. Fifty moves each with nothing taken is a draw.',
      'Against the computer, Take back undoes your last move and its reply, and Hint shows a good move. With two players, Undo takes back a move.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins, and every move shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'Nine Men\'s Morris is centuries old: boards for it have been found cut into stone steps and old ships. The computer is our own. Easy likes a mill when it sees one and wanders otherwise. Medium looks two moves ahead and always plays out the mills it can see. Hard thinks for about a second and watches for pieces it can trap.',
      'No sign-up and no ads, with music of our own. Your wins, draws and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on an ice board, or White against Black on a wooden board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '⭕', title: 'First Mill',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '⚙️', title: 'Miller',          desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Master of the Mill', desc: 'Beat the computer on Hard' },
      { id: 'draw-hard',   icon: '🤝', title: 'Millstone',       desc: 'Draw with the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Steady Miller',   desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'flawless',    icon: '💎', title: 'All Nine',        desc: 'Beat the computer on Medium or Hard without losing a piece' },
      { id: 'three',       icon: '🪽', title: 'On the Wing',     desc: 'Beat the computer on Medium or Hard with only three pieces left' },
      { id: 'blocked',     icon: '🧱', title: 'Hemmed In',       desc: 'Beat the computer on Medium or Hard by leaving it no move' },
      { id: 'online-first',   icon: '🌐', title: 'Mills Apart',     desc: 'Finish an online game with a friend (12 moves or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Mill from Afar',  desc: 'Beat a friend online (12 moves or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Round the Mill',  desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'battle-fleet',     shelf: 'board', title: 'Battle Fleet',      kind: 'sea battle game vs the computer', icon: '🚢', color: '#60a5fa', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Hide your five ships, then take turns firing at the other sea. Find their fleet and sink it first: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you fire first, second or at random.',
      'First place your fleet on your sea: five ships, 5, 4, 3, 3 and 2 squares long. 🔀 Shuffle for a new layout, or tap a ship to pick it, tap a square to move it there, and tap it again to turn it. Ships can\'t overlap. Press ✅ Ready.',
      'Then take turns firing one shot: tap a square of their sea. A white dot is a miss, an orange flash is a hit, and when every square of a ship is hit it sinks and its whole shape shows.',
      'Sink all five ships to win. Under each sea, the ships still afloat are shown.',
      'Against the computer, Take back undoes your last shot and its reply, and Hint shows a good square. Two players on one screen: the screen covers itself between turns, so pass it over and look away while the other player places and fires.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins. Each fleet stays on its own device: only a fingerprint of it is sent, and when the last ship sinks the whole fleet is shown and checked against every answer, so nobody can move a ship. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'A game of hidden ships has been played on squared paper for over a hundred years. The computer is our own, and it never peeks at your fleet: it fires only from what its own shots have found. Easy fires at random and sometimes follows up a hit. Medium hunts on a checkerboard and chases every hit along its line. Hard works out every way each ship could still lie and fires where most of them meet.',
      'No sign-up and no ads, with music of our own. Your wins and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on a dark sea, or Blue against Red on a chart.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🚤', title: 'First Salvo',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '⚓', title: 'First Mate',       desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Admiral',          desc: 'Beat the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Steady Aim',       desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'sharp',       icon: '🎯', title: 'Sharpshooter',     desc: 'Beat the computer on Medium or Hard in 45 shots or fewer' },
      { id: 'intact',      icon: '🛡️', title: 'Not a Scratch',    desc: 'Beat the computer on Medium or Hard without losing a ship' },
      { id: 'close',       icon: '😅', title: 'Last Ship Standing', desc: 'Beat the computer on Medium or Hard with only one square of your fleet left unhit' },
      { id: 'online-first',   icon: '🌐', title: 'Seas Apart',      desc: 'Finish an online game with a friend (20 shots or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Fleet from Afar', desc: 'Beat a friend online (20 shots or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Return Voyage',   desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: 'backgammon',       shelf: 'board', title: 'Backgammon',        kind: 'backgammon game vs the computer', icon: '🎲', color: '#f97316', daily: false, players: 2, vs: true, isNew: true, css: 'assets/css/duel.css',
    tagline: 'Roll the dice, race your fifteen checkers home, hit the other side\'s blots and bear off first: against the computer, a friend on one screen, or online.',
    how: [
      'Choose Vs computer, Two players or Online friend. Against the computer pick Easy, Medium or Hard, and whether you start, go second or at random.',
      'Your checkers travel round the board to your home (bottom right), from point 24 down to point 1. The dice roll for you at the start of each turn: move one checker by each number, or one checker by both. A double is played four times.',
      'Tap a checker, then one of the highlighted points. You can\'t land on a point where the other side has two or more checkers. Land on a single one (a blot) and it goes to the bar, and must start again from the beginning.',
      'A checker on the bar has to come back in, on the other side\'s home board, before you move anything else. With no move at all, your turn passes.',
      'When all fifteen are in your home, bear them off: tap a checker, then the tray on the right. The first to bear off all fifteen wins; win before the other side bears off any and it\'s a gammon. You must use both dice if you can (all four of a double).',
      'Against the computer, Take back undoes your last turn and the computer\'s reply, and Hint shows a good move. With two players, Undo takes back a checker, and ↻ Turn board shows the board from the other side.',
      'Online friend: type your name and make a game link, then send it. Your friend opens it on their own phone or computer, types a name and joins. The dice are rolled by our server, so neither side can pick them, and every move shows on both screens straight away. Send a quick 👍 or GG, and play a rematch with the sides swapped.',
    ],
    about: [
      'Backgammon is one of the oldest board games in the world. The computer is our own. Easy often just makes any move. Medium plays the best move it can see for this roll: making points, keeping its checkers safe, hitting yours. Hard also tries its best few moves against every roll you could throw next.',
      'Dice make every game different, so even Hard can lose to a good roll. No sign-up and no ads, with music of our own. Your wins and losses against each level are kept on this device, and there are badges and arcade tokens to win. Two looks: TC Arcade Frost against Ember on an ice board, or White against Red on a green board.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🎲', title: 'First Roll',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🎯', title: 'Home Run',        desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Master of the Board', desc: 'Beat the computer on Hard' },
      { id: 'clean',       icon: '🧠', title: 'Cool Hand',       desc: 'Beat the computer on Medium or Hard with no take-backs and no hints' },
      { id: 'gammon',      icon: '💨', title: 'Gammon',          desc: 'Beat the computer on Medium or Hard before it bears off a single checker' },
      { id: 'backgammon',  icon: '🌪️', title: 'Backgammon!',     desc: 'Beat the computer on Medium or Hard by a backgammon (one of its checkers still on the bar or in your home)' },
      { id: 'photo',       icon: '📸', title: 'Photo Finish',    desc: 'Beat the computer on Medium or Hard when it had 15 pips or fewer left to go' },
      { id: 'online-first',   icon: '🌐', title: 'Dice Apart',      desc: 'Finish an online game with a friend (12 turns or more each)' },
      { id: 'online-win',     icon: '🏅', title: 'Home from Afar',  desc: 'Beat a friend online (12 turns or more each)' },
      { id: 'online-rematch', icon: '🔁', title: 'Another Roll',    desc: 'Play three online games in a row with the same friend' },
    ] },
  { id: '8-ball',           shelf: 'table', title: '8-Ball',            kind: '8-ball pool game vs the computer', icon: '🎱', color: '#facc15', daily: false, players: 2, vs: true, noBoard: true, isNew: true, css: 'assets/css/pool.css',
    tagline: 'Solids or stripes, then the black: pool in a back room with the jukebox on. Play the computer, a friend beside you, or a friend online.',
    how: [
      'Break the rack from behind the line. The table stays open until someone pots a ball after the break: that ball\'s group, solids (1–7) or stripes (9–15), is theirs.',
      'Hit one of your own balls first, and after that a ball must drop or touch a cushion. Pot one of yours and you shoot again.',
      'Clear your group, then pot the 8 — in the pocket you call (tap it) — to win. Pot the 8 early, in another pocket or with a foul, and you lose.',
      'A foul (the cue ball down a pocket, the wrong ball hit first, nothing hit, or no cushion) gives your opponent the cue ball in hand: they put it anywhere.',
      'Drag on the table to aim, or tap where to aim; ◀ ▶ or the arrow keys turn the cue a hair at a time. Pull the cue down on the power bar and let go to shoot (or hold Space). Tap the white ball\'s face for spin: above for follow, below for draw, to the side to bend it off a cushion.',
    ],
    about: [
      'Real table physics: balls slide, then roll; draw and follow come back off the object ball as they do on a real table, and side spin bends the cue ball off the cushions. Every shot plays out the same way in every browser, so an online friend sees exactly what you did.',
      'The computer plays at Easy, Medium or Hard: it looks at every ball and pocket, plays the best shots through the same physics, and thinks about where the white will stop — Easy wobbles, Hard rarely misses.',
      'Two looks: the TC Arcade frost table or a classic green cloth in a wooden frame. Three jukebox tunes of our own (a slow swing, a blues shuffle and a soul groove) and the murmur of the room (switch either off). No ads, no sign-up.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🎱', title: 'First Rack',      desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🎯', title: 'Table Regular',   desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🦈', title: 'Pool Shark',      desc: 'Beat the computer on Hard' },
      { id: 'run-out',     icon: '🔥', title: 'Run Out',         desc: 'Pot your whole group and the 8 in one visit and win' },
      { id: 'break-run',   icon: '💥', title: 'Break and Run',   desc: 'Win from your own break before the computer takes a shot' },
      { id: 'bank',        icon: '↩️', title: 'Off the Cushion', desc: 'Pot a ball off a cushion in a game you win' },
    ] },
  { id: '9-ball',           shelf: 'table', title: '9-Ball',            kind: '9-ball pool game vs the computer', icon: '9️⃣', color: '#fb923c', daily: false, players: 2, vs: true, noBoard: true, isNew: true, css: 'assets/css/pool.css',
    tagline: 'Always hit the lowest ball first, and whoever pots the 9 wins — even on the break. Play the computer, a friend beside you, or a friend online.',
    how: [
      'Nine balls in a diamond, the 1 at the front and the 9 in the middle. Break from behind the line.',
      'Your cue ball must hit the lowest-numbered ball on the table first. Any ball that drops after that keeps you at the table, in any order.',
      'Pot the 9 on a legal shot and you win — straight in, off another ball, or on the break.',
      'A foul (the cue ball down a pocket, the wrong ball hit first, nothing hit, or no cushion after contact) gives your opponent ball in hand anywhere; a 9 potted on a foul comes back to its spot. Three fouls in a row lose the game.',
      'Drag on the table to aim; ◀ ▶ or the arrow keys fine-tune. Pull the cue down on the power bar and let go (or hold Space). Tap the white ball\'s face for spin.',
    ],
    about: [
      'A quick game of position: pot one, then leave the white where the next lowest ball is easy. The same real table physics as 8-Ball, so draw, follow and side spin work the way they do on cloth.',
      'The computer plays at Easy, Medium or Hard, and plays safe when there\'s nothing on. Online, your friend watches every shot of your visit played back exactly.',
      'Two looks, three jukebox tunes of our own and the sounds of a pool room. No ads, no sign-up.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '9️⃣', title: 'Nine Down',        desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🎯', title: 'Steady Cue',       desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🦈', title: 'Hustler',          desc: 'Beat the computer on Hard' },
      { id: 'snap',        icon: '💥', title: 'Nine on the Snap', desc: 'Pot the 9 on the break' },
      { id: 'combo',       icon: '🔗', title: 'Combination',      desc: 'Win by potting the 9 off another ball' },
      { id: 'run-rack',    icon: '🔥', title: 'Run the Rack',     desc: 'Win from your own break before the computer takes a shot' },
      { id: 'bank',        icon: '↩️', title: 'Bank It',          desc: 'Pot a ball off a cushion in a game you win' },
    ] },
  { id: 'snooker',          shelf: 'table', title: 'Snooker',           kind: 'snooker game vs the computer', icon: '🔴', color: '#16a34a', daily: false, players: 2, vs: true, noBoard: true, isNew: true, css: 'assets/css/pool.css',
    tagline: 'Fifteen reds and the colours on a full-size table, in an old snooker hall: the clock ticking, the referee calling your break. Play the computer or a friend beside you.',
    how: [
      'Break off from the D: your cue ball must hit a red first. While reds are left, pot a red (1 point), then any colour — yellow 2, green 3, brown 4, blue 5, pink 6, black 7 — then a red again. The colour you hit first is the one you\'re playing. Colours come back to their spots.',
      'Once the reds are gone, pot the colours in order, yellow to black; they stay down. Whoever has more points when the black goes wins the frame. Level? The black comes back for one more shot: the re-spotted black.',
      'A foul gives your opponent at least 4 points (more if a higher ball was involved): missing everything, hitting the wrong ball first, potting a ball you weren\'t on, or the cue ball going in off. They play from where the balls lie; after an in-off they place the white in the D.',
      'Too far behind? You can concede the frame. And take your time over a shot — but not too long, or the hall gets restless.',
      'Drag on the table to aim, or tap where to aim; ◀ ▶ or the arrow keys turn the cue a hair at a time. Pull the cue down on the power bar and let go to shoot (or hold Space). Tap the white ball\'s face for screw, follow or side.',
    ],
    about: [
      'A full-size 12-foot table with real physics: balls slide then roll, screw and follow come back off the object ball, side bends the white off a cushion. Every shot plays out the same in every browser.',
      'The computer plays at Easy, Medium or Hard: it weighs every red and colour it could pot, plays the best through the same physics, thinks about the next ball, and plays safe when there\'s nothing on.',
      'In the hall, an old wireless plays softly in the corner (switch it off with Music), with a slow wall clock, the odd cough, polite applause for a good break, and a referee who calls the score (switch the hall or the referee off). Kept simple: no free ball and no "miss" rule. No ads, no sign-up.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '🔴', title: 'First Frame',       desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🎯', title: 'Hall Regular',      desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Hall Champion',     desc: 'Beat the computer on Hard' },
      { id: 'fifty',       icon: '5️⃣', title: 'Half Century',      desc: 'Make a break of 50 or more in a frame you win' },
      { id: 'century',     icon: '💯', title: 'Century Break',     desc: 'Make a break of 100 or more in a frame you win' },
      { id: 'clearance',   icon: '🎱', title: 'Down to the Black', desc: 'Pot all six colours in order in one visit and win' },
    ] },
  { id: 'six-red',          shelf: 'table', title: 'Six-Red Snooker',   kind: 'six-red snooker game vs the computer', icon: '6️⃣', color: '#dc2626', daily: false, players: 2, vs: true, noBoard: true, isNew: true, css: 'assets/css/pool.css',
    tagline: 'Snooker with six reds instead of fifteen: quick frames on the full-size table in the old hall, where every red counts and a 75 is the maximum. Play the computer, a friend beside you, or a friend online.',
    how: [
      'The same table and rules as Snooker, with six reds in a small triangle behind the pink. Break off from the D: your cue ball must hit a red first.',
      'Pot a red (1 point), then any colour — yellow 2, green 3, brown 4, blue 5, pink 6, black 7 — then a red again. The colour you hit first is the one you\'re playing; colours come back to their spots while reds are left.',
      'With the reds gone, pot the colours in order, yellow to black. The most points when the black goes wins; level scores bring a re-spotted black. The most you can score in one visit is 75.',
      'A foul gives your opponent at least 4 points: missing everything, hitting the wrong ball first, potting a ball you weren\'t on, or the cue ball going in off (then they place it in the D). You can concede a frame you can\'t win.',
      'Drag on the table to aim; ◀ ▶ or the arrow keys fine-tune. Pull the cue down on the power bar and let go (or hold Space). Tap the white ball\'s face for screw, follow or side.',
    ],
    about: [
      'Six-red frames are fast and open: the reds split wide off the break, so there\'s usually a pot on, and one good visit can win it. Real physics on a 12-foot table, the same in every browser.',
      'The computer plays at Easy, Medium or Hard, weighing every red and colour through the same physics; online, your friend watches every visit played back exactly.',
      'The quiet of the old hall: the wall clock, a cough, applause for a fifty, a referee calling the break — and "quiet, please" if you take too long. No ads, no sign-up.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '6️⃣', title: 'Six Reds Down',    desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '⏱️', title: 'Quick Frame',      desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Six-Red Ace',      desc: 'Beat the computer on Hard' },
      { id: 'fifty',       icon: '5️⃣', title: 'Fifty Up',         desc: 'Make a break of 50 or more in a frame you win' },
      { id: 'maximum',     icon: '💎', title: 'Six-Red Maximum',  desc: 'Make the maximum break of 75 and win' },
      { id: 'clearance',   icon: '🎨', title: 'Colours in Order', desc: 'Pot all six colours in order in one visit and win' },
    ] },
  { id: 'billiards',        shelf: 'table', title: 'English Billiards', kind: 'English billiards game vs the computer', icon: '⚪', color: '#eab308', daily: false, players: 2, vs: true, noBoard: true, isNew: true, css: 'assets/css/pool.css',
    tagline: 'The old game of the snooker hall: three balls, and points for pots, in-offs and cannons. First to 100 wins. Play the computer, a friend beside you, or a friend online.',
    how: [
      'Three balls on the full-size table: your cue ball (white for the first player, yellow for the second), your opponent\'s, and the red on the billiard spot. Start from the D; your opponent\'s ball comes on when they first play.',
      'Score, all added together: pot the red 3, go in off the red (your ball drops after hitting the red first) 3, pot your opponent\'s ball 2, go in off it 2, and a cannon — your ball hitting both the others — 2. Score and you play again.',
      'The red always comes back to its spot. Your opponent\'s ball potted stays off until their turn, when they play from the D; your own ball down after scoring, you play on from the D.',
      'Hit nothing and your opponent gets 2 (3 if your ball goes in off as well). First to 100 wins, or concede a game you can\'t win.',
      'Drag on the table to aim; ◀ ▶ or the arrow keys fine-tune. Pull the cue down on the power bar and let go (or hold Space). Tap the white ball\'s face for screw, follow or side — you\'ll need them for cannons.',
    ],
    about: [
      'English billiards was the hall\'s big game long before snooker, and it\'s all about touch: keeping three balls close together so the points keep coming. Real physics on a 12-foot table, the same in every browser.',
      'The computer plays at Easy, Medium or Hard: it weighs every pot through the same physics, finds cannons and in-offs when it plays safe, and thinks about the next shot. Online, your friend watches every visit played back exactly.',
      'The quiet of the old hall: the wall clock, a cough, applause for a good break, a referee calling the score — and "quiet, please" if you take too long. Kept simple: no limits on runs of pots or cannons. No ads, no sign-up.',
    ],
    achievements: [
      { id: 'beat-easy',   icon: '⚪', title: 'Hundred Up',       desc: 'Beat the computer on Easy' },
      { id: 'beat-medium', icon: '🎯', title: 'Billiards Club',   desc: 'Beat the computer on Medium' },
      { id: 'beat-hard',   icon: '🏆', title: 'Billiards Master', desc: 'Beat the computer on Hard' },
      { id: 'thirty',      icon: '3️⃣', title: 'Thirty Break',     desc: 'Make a break of 30 or more in a game you win' },
      { id: 'cannons',     icon: '💥', title: 'Cannon Run',       desc: 'Make three cannons in one visit in a game you win' },
      { id: 'inoffs',      icon: '🕳️', title: 'In-Off Artist',    desc: 'Go in off three times in a game you win' },
    ] },
];
export const classicById = (id) => CLASSICS.find((c) => c.id === id) || null;
/**
 * Does a win meet a Classic badge's rule? when: { fact: value | { in: [...] } | { lt | lte | gt | gte: n } },
 * every key must hold. facts: what the game reports about the win (or the hand, for Video Poker).
 */
export function badgeRuleMet(when, facts) {
  return Object.entries(when).every(([k, want]) => {
    const v = facts[k];
    if (v === undefined) return false;
    if (want && typeof want === 'object') {
      if ('in' in want) return want.in.includes(v);
      return (!('lt' in want) || v < want.lt) && (!('lte' in want) || v <= want.lte) && (!('gt' in want) || v > want.gt) && (!('gte' in want) || v >= want.gte);
    }
    return v === want;
  });
}
/** The Classics that are built (not "coming soon"). */
export const builtClassics = () => CLASSICS.filter((c) => !c.soon);

/** Every slot in order: { n, zone, tier, legendSlot, game|null } */
export const SLOTS = ZONES.flatMap((z) => z.slots.map((id, i) => {
  const n = (z.n - 1) * 6 + i + 1;
  return { n, zone: z, tier: tierFor(n), legendSlot: i === 5, game: id ? GAMES.find((g) => g.id === id) : null };
}));
for (const sl of SLOTS) {
  if (!sl.game) continue;
  Object.assign(sl.game, { number: sl.n, zone: sl.zone.n, tier: sl.tier.id, difficulty: sl.tier.label });
}
GAMES.sort((a, b) => (a.number || 99) - (b.number || 99));
export const zoneOf = (id) => ZONES.find((z) => z.slots.includes(id)) || null;

export const gameById = (id) => GAMES.find((g) => g.id === id);

// One game per day gets the "Daily Challenge" (same seed for everyone, own leaderboard).
export function dailyGame(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000), n = GAMES.length;
  // A game without a Daily mode (noDaily: fixed layouts) gives its day to the game 13 places
  // on, so the Daily link never opens normal mode. Every other day keeps its game.
  for (let k = 0; k < n; k++) {
    const g = GAMES[(day + k * 13) % n];
    if (!g.noDaily) return g;
  }
  return GAMES[day % n];
}
