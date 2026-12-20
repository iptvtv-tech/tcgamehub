// ─────────────────────────────────────────────────────────────
//  SEARCH + "ABOUT THIS GAME" COPY — one entry per game id.
//  Used by tools/build-pages.mjs to write each game page's <title>, meta
//  description, share card and the "How to play" section, and by the
//  genre pages. Keep `blurb` under 155 characters (Google cuts it there).
//    kind  — what to call it in the title: "<Title> – free online <kind> | TC Arcade"
//    blurb — one or two plain sentences: what you do and why it's fun
//    how   — 3–5 short steps a new player needs (controls are added automatically)
//    tip   — optional one-liner shown at the end of "How to play"
//    levels — optional bullets about the levels and points, in place of the usual "faster every
//             level / bonus round every 5th level" (for games without bonus rounds)
// ─────────────────────────────────────────────────────────────
export const COPY = {
  'neon-snake': {
    kind: 'snake game',
    blurb: 'Classic snake with a neon glow: eat fruit, grow longer and dodge walls and portals as the pace climbs. Free, no download, levels and high scores.',
    how: ['Steer the snake with the arrow keys or WASD, or swipe on a phone.', 'Eat the fruit to grow and to fill the level bar.', 'Walls and obstacles appear from level 4 — from then on the edges no longer wrap.', 'Eat quickly in a row to build a combo multiplier.'],
    tip: 'Golden fruit is worth far more, and portals are a shortcut when you are cornered.',
  },
  'feather-dash': {
    kind: 'flappy bird style game',
    blurb: 'Flap a little bird through gaps in the pillars from sunrise to the northern lights, collecting seeds and shields. Free one-button browser game.',
    how: ['Tap, click, press Space or ↑ to flap — the bird falls when you do nothing.', 'Fly through the gap in each pair of pillars.', 'Collect seeds for points and golden feathers for a shield.', 'Pillars start to move from level 3.'],
    tip: 'Short, steady taps keep the bird level; one tap too many sends it into the top pillar.',
  },
  'prism-breaker': {
    kind: 'brick breaker game',
    blurb: 'A rainbow brick-breaker: bounce the ball off your paddle, smash bricks, chain combos and catch multi-ball and explosive power-ups. Free to play.',
    how: ['Move the paddle with the mouse, by dragging, or with ← and →.', 'Press Space or tap to launch the ball.', 'Clear every breakable brick to finish the level.', 'Catch falling capsules for multi-ball, a wider paddle and more.'],
    tip: 'Hit the ball with the edge of the paddle to change its angle.',
  },
  'astro-blaster': {
    kind: 'asteroid shooter',
    blurb: 'Blast colourful asteroids in a free space shooter. Shoot a shock rock to set off a chain reaction, dodge UFOs and climb the levels.',
    how: ['Move the ship with the mouse, the arrow keys, or by dragging on a phone.', 'Hold Space or the mouse button to fire (touch and hold on a phone). The ship never fires by itself.', 'Destroy the number of asteroids shown at the top to clear the level.', 'Shoot a ⚡ shock rock when others are close to it for a huge chain reaction.'],
  },
  'crazy-putt': {
    kind: 'crazy golf game',
    blurb: 'Crazy golf in your browser: aim, hold for power and putt past windmills, water and hidden trapdoors. Go for a hole in one. Free, no sign-up.',
    how: ['Aim with the mouse or your finger (or ← and →).', 'Hold the mouse button, Space or your finger to build power, then let go to putt.', 'Sink the ball within the stroke limit to move on to the next hole.', 'Watch the green: sand, trapdoors and fake holes are hidden on it.'],
    tip: 'A hole in one scores big, and three in one run earns the Ace Collector badge.',
  },
  'the-vault-job': {
    kind: 'stealth puzzle game',
    blurb: 'Sneak through a museum after dark, one tile at a time. Dodge guards, cameras and lasers, grab the loot and reach the exit. Zone 1’s Legends game.',
    how: ['Move one tile at a time with the arrow keys, WASD, or a swipe.', 'Guards walk fixed routes; wait or hide behind plants and statues until they pass.', 'Grab the treasure, then get to the exit before the lights come on.', 'Lasers and cameras switch on and off on a timer — watch the pattern.'],
    tip: 'Finish all 15 levels from level 1 without losing a life and something waits beyond level 15.',
  },
  'snake-escape-puzzle': {
    kind: 'snake puzzle game',
    blurb: 'A knot of snakes, every one in another’s way. Tap a snake to slide it until it is blocked and clear the board in as few moves as you can. Free puzzle.',
    how: ['Tap or click a snake to slide it in the direction it faces.', 'A snake moves until it hits another snake, a rock or the edge.', 'Free every snake from the board before you run out of moves.', 'Press R or ↺ to restart the board at no cost.'],
    tip: 'Clear a board in the fewest possible moves for the Perfect Solve badge.',
  },
  'neon-beat': {
    kind: 'rhythm game',
    blurb: 'Hit the falling notes on the beat and every note you hit plays the tune. Chords, long holds and stealth notes. A free rhythm game in your browser.',
    how: ['Press ← ↓ ↑ → (or A S W D) as each note reaches the line, or tap the lanes on a phone.', 'Hold the key for long notes.', 'Perfect timing scores more than Good; a miss costs health.', 'Finish the song to clear the level.'],
    tip: 'Press [ or ] on a keyboard to shift the timing if the notes feel early or late.',
  },
  'tower-topple': {
    kind: 'tower stacking game',
    blurb: 'Drop swinging floors from a crane and build as high as you can. Off-centre floors make the tower lean until it topples. Free one-tap stacking game.',
    how: ['Tap, click or press Space to drop the swinging floor.', 'Land it squarely on the floor below — a floor off the edge tips off and costs a life.', 'Stack the number of floors shown to finish the level.', 'Wind and heavy floors arrive in later levels.'],
    tip: 'A perfect, dead-centre drop straightens the tower a little.',
  },
  'hyper-hex': {
    kind: 'reflex arcade game',
    blurb: 'Circle the core and slip through the gaps as hexagon walls close in and the world spins. Pure reflexes. Free Super Hexagon style browser game.',
    how: ['Hold ← or → (A or D) to circle; on a phone hold the left or right side of the screen.', 'Slip through the gap in each ring of walls as it closes in.', 'Survive the clock to clear the level; the spin and speed rise every level.', 'Tap once on a phone to hop one lane.'],
  },
  'galactic-alien-shooter': {
    kind: 'Galaga style shooter',
    blurb: 'Fight five alien warships with five weapons, rescue your abducted ship for a twin fighter and take on four bosses. Free retro space shooter.',
    how: ['Fly with the mouse, arrow keys, or drag on a phone.', 'Hold Space or the mouse button to fire (touch and hold on a phone).', 'Destroy the whole fleet to clear the level; some ships dive at you.', 'Pick up lasers, rockets and blasters, and power each one up to level 3.'],
    tip: 'Let a carrier abduct your ship, then shoot it down to fly a twin fighter.',
  },
  'heist-planner': {
    kind: 'strategy puzzle game',
    blurb: 'Plan every step of your crew — thief, hacker and muscle — then press GO and watch the heist play out. Free turn-based puzzle. Zone 2’s Legends game.',
    how: ['Pick a crew member and tap the tiles next to them (or use the arrows) to plan their moves.', 'Space adds a wait, Tab switches crew, Enter or GO runs the plan.', 'Guards and cameras follow fixed patterns — plan around them.', 'Every crew member must reach the van with the loot.'],
    tip: 'Pull off a job with your very first plan for the Mastermind badge.',
  },
  'turbo-rush': {
    kind: '3D racing game',
    blurb: 'Race the clock from the driver’s seat through coast roads, mountain passes, tunnels and city freeways. Near-miss combos, nitro, police and rival duels. Free.',
    how: ['Steer with ← and → (A and D); on a phone drag the wheel or tilt.', 'Reach each checkpoint before the clock runs out.', 'Skim past cars for near-miss combos; drive clean and slipstream to charge nitro, then hold ↑ to use it.', 'Press C to switch between the cockpit and the chase camera.'],
    tip: 'Beat VIPER to the checkpoint in a rival duel for the Viper Slayer badge.',
  },
  'bubble-blitz': {
    kind: 'bubble shooter',
    blurb: 'Fire glossy 3D bubbles up the table and pop groups of three. Sparkly bubbles hide bonuses or traps, and the ceiling keeps dropping. Free bubble shooter.',
    how: ['Aim with the mouse and click to fire; on a phone drag to aim and let go.', 'Match three or more of a colour to pop them.', 'Clear the board before the ceiling reaches the line.', 'Press ↑ or tap NEXT to swap the bubble you are holding.'],
    tip: 'Bounce a shot off the wall to reach bubbles hiding behind others.',
  },
  'pinball-blast': {
    kind: '3D pinball game',
    blurb: 'Neon 3D pinball against the clock with chaos events: ghost balls, earthquakes, magnets, reversed flippers, portals and black holes. Free online pinball.',
    how: ['Flippers: ← and → (A and D), or hold the left or right half of the screen.', 'Hold Space or your finger to pull the plunger and let go to launch.', 'Complete the mission shown at the top before the clock runs out.', 'Nudge with ↑ — too much and the table tilts.'],
    tip: 'Lock two balls to start multiball, then hit the UFO for the jackpot.',
  },
  'star-strike': {
    kind: '3D space shooter',
    blurb: 'Fly a starfighter down a 3D space corridor. Grab spread shot, plasma, homing missiles and a wingman drone, and take down three bosses. Free.',
    how: ['Fly with the arrow keys, WASD or the mouse; drag on a phone.', 'Hold Space or the mouse button to fire; on a phone you fire while touching.', 'Press B or 💣 for a bomb that clears the screen.', 'Fly into capsules to upgrade your weapons.'],
  },
  'eggspress': {
    kind: 'egg delivery driving game',
    blurb: 'Deliver one very loose egg over the hills to the farm. Ramps, chasms, wind and oil — hard landings crack it, and three cracks is splat. Free physics game.',
    how: ['Drive with → (D or Space) and brake or reverse with ← (A); on a phone hold the right or left side.', 'In the air, → tips the truck back and ← tips it forward.', 'Land gently — every hard landing cracks the egg.', 'Reach the farm with the egg in its cup.'],
  },
  'crypt-of-crowns': {
    kind: '3D dungeon crawler',
    blurb: 'Explore 15 hand-built crypts in first person. Find keys, work levers, search for secret walls and time your way past skeleton patrols. Zone 3’s Legends game.',
    how: ['Step forward and back with ↑ and ↓ (W and S); turn with ← and → (A and D). On a phone use the on-screen stick.', 'Press Space (or tap the view) to search walls and open chests.', 'Find the key, then the stairs down.', 'Skeleton patrols walk fixed routes — wait for the gap.'],
    tip: 'Start at crypt 1 and never get caught: the Crypt Kings buried their crown in the deepest crypt.',
  },
  'tc-pixel-craft': {
    kind: 'block building survival game',
    blurb: 'An open-world block survival game in your browser. Start with nothing, punch trees, craft tools, find food, survive the nights and face the Shadow King.',
    how: ['Move with WASD, look with the mouse (click the view first), Shift to sprint.', 'Left click mines or hits; right click places a block, uses an item or eats.', 'Press E for your bag and the crafting menu.', 'Your energy drops over time — find food before night falls.'],
    tip: 'Advancements are earned as you play; press L to see them.',
  },
  'dungeon-escape': {
    kind: '3D maze game',
    blurb: 'Lost in a 3D maze with a dying torch. Grab the keys, find the stairs and stay a step ahead of the ghouls hunting you in the dark. Free first-person game.',
    how: ['Walk with ↑ and ↓ (W and S), turn with ← and → (A and D); on a phone use the stick.', 'Find every key, then the stairs, before your torch burns out.', 'Press Space or ✨ to flash your torch and stun a ghoul in front of you.', 'The minimap shows where you have been.'],
  },
  'neon-drift': {
    kind: '3D drift racing game',
    blurb: 'Neon racing from the driver’s seat on a glowing grid circuit. Throw the car sideways, chain drifts, dodge oil and beat five rivals — plus a boss every 5th level.',
    how: ['Steer with ← and → (A and D); on a phone drag the wheel or tilt.', 'Press Space or ↓ to handbrake into a drift; hold it round the bend.', 'Press ↑ (W) to fire the boost you charged while drifting.', 'Beat the rivals to the flag to win the race.'],
    tip: 'Full lock through a bend starts a drift on its own.',
  },
  'crystal-cascade': {
    kind: 'match-3 puzzle shooter',
    blurb: 'Fire crystals onto a turning platform and match three to shatter them. Set off cascades, bombs and drills, and crack the gold geodes before the stack breaks the laser ring.',
    how: ['Aim with the mouse or ← and →; on a phone drag to aim.', 'Click, press Space or let go to fire.', 'Match three crystals of a colour to shatter them; chains score more.', 'Crack the ◆ geodes marked on the board to finish the level.'],
  },
  'void-breaker': {
    kind: '3D arena shooter',
    blurb: 'Stand at the heart of a glowing arena as geometric invaders pour in from every side. Light-trail shots, a NOVA shockwave and a giant boss every 5th wave. Free.',
    how: ['Aim with the mouse (click to lock the cursor) or ← and →; drag to turn on a phone.', 'Hold the mouse button, Space or your finger to fire.', 'Press ↑ (W) or NOVA for a shockwave that clears the ring around you.', 'Pick an upgrade between waves.'],
  },
  'crown-heist': {
    kind: '3D stealth game',
    blurb: 'Sneak into the Deep Vaults by torchlight, lift the crown from its pedestal and run. Fifteen floors of guards, portcullises and crumbling floors. Zone 4’s Legends game.',
    how: ['Move with ↑ ↓ (W S), turn with ← → (A D), sidestep with Q and E; on a phone use the stick and drag the view.', 'Stay out of the guards’ torch cones — hide in alcoves and throw coins (C) to lure them away.', 'Grab the crown (Space), then run for the stairs before the vault seals.', 'Smoke bombs (X) lose a guard that is chasing you.'],
    tip: 'Carry the crown out of floor 15 — over as many visits as it takes — to win the Throne Crystal.',
  },
  'lunar-delivery': {
    kind: '3D lunar lander game',
    blurb: 'Fly a moon hopper between lunar bases with a cargo crate swinging on your tow cable. Land gently, dodge meteors and dust geysers, and mind your fuel. Free.',
    how: ['Hold Space to thrust; tilt with ↑ and ↓, turn with ← and →, sidestep with Q and E. On a phone use the stick and hold THRUST.', 'Hover low over the waiting crate to hook it.', 'Set it down gently inside the green ring at the next base.', 'Land on any pad to refuel.'],
    tip: 'Touch down at under 1 m/s for the Feather Touch bonus.',
  },
  'river-rapids': {
    kind: '3D river rafting game',
    blurb: 'Ride a bamboo raft down a jungle river in 3D: steer between the boulders, bump off the banks, grab the mangoes and reach the landing. 15 rivers. Free.',
    how: ['The current carries the raft down the river. Steer left and right with ← → (or A / D); on a phone hold ◀ or ▶.', 'Hit a rock and the raft flips: you lose a life and start again at the last flag you passed.', 'Steer into a bank and you only bump off it and slow down for a moment.', 'Pass the flags, grab the floating mangoes and slip close past the rocks for points. Reach the landing to finish the river.'],
    tip: 'Look well ahead, not at the rock in front of you: the raft takes a moment to swing across, so start steering early.',
  },
  'emerald-temple': {
    kind: 'side-on puzzle platformer',
    blurb: 'Climb an overgrown jungle temple as the Iceman: keep to the shade, cool off in the springs, dodge spike traps and dart walls, and step on the glyph plates in the right order to open the Emerald Door. Free.',
    how: ['Move with ← → (or A / D) and jump with ↑ or Space; hold the jump for a higher one. On a phone use ◀ ▶ and JUMP.', 'The temple is hot. In a sunbeam the Iceman melts fast, in the open air slowly, and in the shade not at all. Stand in a cool spring or pick up a water lily to freeze back up (a spring runs dry in the end). Melt right down and you lose a life.', 'The ICE bar is his size: a smaller Iceman jumps lower, so keep him cool to reach the high ledges.', 'Spike traps rattle before they shoot up: wait for them to drop. Dart walls fire across a corridor every few seconds: cross between darts.', 'The Emerald Door shows its glyphs in order. Step on the plates in that order; a wrong plate resets them all and the heat bites. When the door glows, walk in.', 'From level 6 you can FREEZE (F or L; FREEZE on a phone): you leave an ice statue of yourself behind. On a statue plate it holds the stone gates open until it melts, and anywhere it stops darts and rolling stones. It costs some ice.', 'Slash a lever to swing the stone gates and drop the vine bridges (slash it again to swing them back). Rolling stones come out of the jaguar mouths: jump them.', 'From level 11 stone guardians walk their beat: jump over one, or slash it and it turns away for a moment. A floor with a hairline crack is false and gives way when you land on it. Cracked steps hold you for a moment, then fall, and grow back a few seconds later.'],
    tip: 'Plan your way from shade to shade. A short dash through a sunbeam is fine; standing about in one is not.',
  },
  'frost-catapult': {
    kind: 'physics catapult game',
    blurb: 'A free physics catapult game: roll a snowball, wind the Iceman\'s catapult and freeze the Fire King\'s imps. Freeze the towers, then shatter them. 20 levels.',
    how: ['Drag back anywhere and let go to fire; the dots show where the snowball sets off. On a keyboard: ↑ ↓ to aim, ← → to pull, Space to fire.', 'Hold ROLL (or R) before a shot to roll the snowball bigger: a big one is slower and lobbed high, but hits harder and spreads more frost.', 'A snowball freezes what it hits: nearby blocks turn to ice and weld into one lump, and an imp it touches freezes solid.', 'Hit ice with a snowball and it shatters, dropping whatever stood on it. An imp that falls hard is knocked cold and freezes too.', 'After each shot the imps answer: their fire melts frozen wood (and, from level 7, a frozen friend) right next to them, they run from where your last snowball landed, and from level 10 they hammer up crates to hide behind.', 'Freeze every imp to retake the level. Spare snowballs score a bonus; run out with imps left and you lose a life.'],
    tip: 'Freeze the posts under a tower first, then shatter them with the next snowball: the whole floor above comes down.',
  },
  'ember-siege': {
    kind: 'first-person maze shooter',
    blurb: 'A free first-person maze shooter: raid an ice fortress as the Iceman with a frost blaster, freeze every ember imp, then ride the lift out. 20 levels, no gore.',
    how: ['Walk with ↑ ↓ (or W / S) and turn with ← → (or A / D). On a phone, roll the stick and drag the view to look round.', 'Tap Space or click (FIRE on a phone) to throw a snowball. An imp you hit freezes into a block of ice and shatters into snow.', 'HOLD fire to charge a frost bolt and let go when the ring is full: it goes through imps and bursts when it hits a wall.', 'Your frost shield takes one burn; the second costs a life. From level 2 the imps lob embers: an orange ring shows where each will land, so step off it (a frost bolt puts embers out). Frost hearts mend your shield.', 'Grab the glowing power-ups for ten seconds of rapid fire, triple shot or bouncing snowballs. Big cinder brutes take lots of hits and lob three embers at once.', 'Every 5th level is the Ember Warden\'s hall: freeze him with lots of snowballs, step off his lines of embers, and hide behind a pillar when he lowers his head to charge.', 'Freeze every imp and the lift opens. When only two are left they come for you and show on the map.'],
    tip: 'Back up as you fire: an imp has to walk into your snowballs to reach you. Save the frost bolt for a room with two or three imps in a line.',
  },
  'rhino-run': {
    kind: 'top-down charging game',
    blurb: 'Charge a rhino up a jungle trail, seen from above: hold to charge through bamboo walls, let go to turn sharply round trees and mud. 20 trails to the waterhole. Free.',
    how: ['The rhino trots up the trail on its own. Steer with ← → (or A / D); on a phone hold ◀ or ▶.', 'Hold Space, ↑ or the mouse (CHARGE on a phone) to charge: much faster, and it smashes bamboo walls, but it steers like a train.', 'Let go to trot again and turn sharply. Hit a tree and you crash: you lose a life and start again at the last salt lick.', 'Bump a bamboo wall without charging and you only bounce off. Mud slows you right down (and you cannot charge in it). Eat the melons and lick the salt for points, and reach the waterhole.', 'From trail 4 boulders sit on the trail: charge straight through one for points, or trot round it. From trail 6 pit traps hide under patches of dry leaves: go round them. Reach the waterhole ahead of the pace (the ghost on the bar at the top) for a bonus.', 'Every 5th trail is a STAMPEDE: a buffalo herd runs up behind you, faster than you trot. Charge whenever your bar is full to stay ahead, and outrun it to the waterhole for a big bonus.'],
    tip: 'Line up first, then charge. Start the charge on a straight bit of trail with the wall ahead, and let go as soon as it breaks.',
  },
  'canopy-glide': {
    kind: 'gliding game',
    blurb: 'Glide through the jungle as a flying squirrel: hold to dive, let go to glide, ride the updrafts and swoop from tree to tree to the nest. Free, one button.',
    how: ['Tap Space, click or touch to leap off the branch.', 'In the air, HOLD to tuck in and dive: you drop fast and pick up speed. LET GO to spread out and glide: you sink slowly, and spare speed swoops you back up.', 'Land on the branch on the next tree (or grab its trunk just above the branch). You climb to the far side and go again.', 'Boughs hang from the canopy and snags stand up from the floor: touch one and you tumble. Glide through warm updrafts to rise. Reach the nest on the last tree.'],
    tip: 'A short dive followed by letting go is how to get UNDER a bough and still come back up. Stay high early: height is easy to lose and hard to win back.',
  },
  'lily-hop': {
    kind: 'frog-hop puzzle game',
    blurb: 'A free frog-hop puzzle on a jungle pond. Hop to the nearest lily pad in a line, and the pad you leave sinks. Use every pad once and finish on the golden lotus. UNDO is free, and RESTART costs a few points.',
    how: ['Use the arrow keys, or tap a glowing pad, to hop up, down, left or right.', 'A hop lands on the nearest pad still floating in that line, over water and over pads that have sunk.', 'The pad you hop from sinks. Use every pad once.', 'Finish on the golden lotus: land on it last. If you run out of hops, press UNDO (free) or RESTART (it costs 25 points × the pond\'s number, so a clean solve scores more).'],
    tip: 'Pads in a corner or on their own have few ways in. Plan your way to them early, and keep the lotus for last.',
  },
  'vine-swing': {
    kind: 'vine swinging game',
    blurb: 'Swing through the jungle canopy like a gibbon: hold to hang on, let go to fly and catch the next vine. Grab the fruit and land on the treehouse. Free.',
    how: ['Hold Space, the mouse button or a finger to hang on. The vine swings higher by itself.', 'Let go to fly. You leave the vine in the direction you are swinging.', 'Hold again while you fly to catch the next vine your flight crosses.', 'Land on the treehouse deck at the end to finish the level. Fall into the river and you lose a life and start again on the last vine you held.', 'From level 4, dark red thorny vines hang in the way: fly past them with the button up, then hold. From level 7, dry brown vines snap a few seconds after you catch them, so get off quickly.', 'Crocodiles leap out of the river at low flights from level 6, the wind pushes you in the air from level 11, hornbills circle in the gaps from level 12 and some vines sway from level 14. Every fifth level is the Monkey King\u2019s: he drops coconuts in front of you (never let go under one) and his troop grabs the bananas you leave behind. Bananas score on every level, in the air or on a vine.'],
    tip: 'Let go on the way up, just before the top of the swing, for the longest flights.',
  },
  'orbit-hopper': {
    kind: 'one-button space game',
    blurb: 'Circle a planet, let go at the right moment and slingshot through gravity to the next one. Climb to the golden beacon, grab stars on the way, and don\u2019t drift into the void. Free.',
    how: ['Your hopper circles the planet on its own \u2014 watch the direction it is facing.', 'Press Space, click or tap to let go. You fly straight, bent by every planet\u2019s gravity.', 'Touch a planet to swing into its orbit. Each new planet pays points and grows your combo.', 'Reach the golden \u2605 beacon at the top to finish the level. From level 4 planets drift, and from level 7 a black hole lurks between them.'],
    tip: 'A near miss is a free slingshot: grazing a planet\u2019s gravity bends you around it and flings you out faster.',
  },
  'station-defense': {
    kind: 'space tower defense game',
    blurb: 'A free space tower defense game. Ships pour out of warp gates and fly a glowing lane to your station: build lasers, missile pods, cryo beams and tesla coils on the pads beside it, upgrade them, and fire the station cannon yourself. Short levels, a new lane every time.',
    how: ['Tap or click a glowing pad to build a turret. Each costs ⚡ credits; every ship you destroy earns more. Missile Pods open at level 3, Cryo Beams at 6, Tesla Coils at 8.', 'Tap a turret to upgrade it (two upgrades each) or sell it back.', 'Tap anywhere else to fire the station cannon. It hits everything in a small blast and reloads in under a second.', 'Ships that reach the station knock out its shields. Lose all ten and you lose a life. Press NEXT (or Space) to call a wave early for bonus points and credits.'],
    tip: 'Pads between two stretches of the lane cover both, so build there first. Tanks shrug off lasers; lightning and missiles go straight through their armour.',
  },
  'dock-master': {
    kind: 'space traffic control game',
    blurb: 'Ships warp in from the void — drag each one a flight path to the docking bay of its colour. Keep the routes from crossing, dock the quota, and never let two hulls touch. Free.',
    how: ['Press on a ship and drag a line to the bay of the same colour (each colour has its own hull shape, shown on the bay pad too).', 'The route commits the moment your line reaches the right bay — the ship flies it on its own, a little faster than it drifts.', 'Two ships touching is a collision and costs a life. Redraw a route any time by dragging from the ship again.', 'Dock the level’s quota to finish. From level 8 the bays trade colours on a timer — watch for the blink and reroute.'],
    tip: 'Routed ships fly faster than drifting ones — routing a ship out of danger is often better than routing it home.',
  },
  'astro-explorer': {
    kind: 'space exploration platformer',
    blurb: 'Explore alien planets as a lone astronaut. Blade and blast the aliens, find new moves, upgrade your suit at rest beacons and beat a guardian boss on every fifth planet. Free.',
    how: ['Run with A / D or the arrow keys and jump with Space or W. Hold jump to go higher.', 'Swing the energy blade with J or X; hold ↑ to strike upwards. In mid-air, hold ↓ and swing to bounce off aliens and spikes.', 'Blade hits charge the blaster (K or C). Stand still and hold ↓ to turn 3 energy into an armour plate.', 'Each planet hides an ability capsule: double jump, then dash (L, Shift or V), then wall-cling. New moves open up secrets.', 'Light the rest beacon to repair your suit and spend star dust on armour, blade and blaster upgrades. Every fifth planet is a guardian’s lair, then a treasure vault.', 'On a phone, use the stick to run and aim, plus the JUMP, BLADE, BLAST and DASH buttons.'],
    tip: 'Cracked rock can be broken with the blade, and there’s always something behind it.',
  },
  'vault-of-stars': {
    kind: 'speedrun puzzle game',
    blurb: 'Fifteen sealed vaults on an alien moon. Time the laser grids, slip past sentry drones, drift across zero-g fields and reach the airlock before your oxygen runs out. Zone 5’s Legends game.',
    how: ['Move one tile per step with the arrow keys, WASD, a swipe or the on-screen pad.', 'Everything moves on the same clock, so each vault plays out the same way every time.', 'Laser emitters flicker one beat before they fire.', 'Reach the airlock before the oxygen gauge empties; collect key cards to open force-field doors.'],
    tip: 'Clear a vault within half a second of its par time for the Speed of Light badge.',
  },
  'magma-escape': {
    kind: 'platform climbing game',
    blurb: 'Climb out of an erupting volcano as a man made of ice. The lava rises, every burn melts you smaller, and three fire bosses wait on the way up.',
    how: ['Climb from ledge to ledge up to the cold air of the vent at the top, before the rising lava catches you.', 'Your size is your health: every burn melts you smaller, and a smaller Iceman jumps lower. Ice crystals freeze you back up.', 'Slash the magma creatures that drip from above. A slash while falling is a jump-stab that bounces you up.', 'Levels 5, 10 and 15 are boss fights: your blade only hurts a boss while it is dazed and glowing white.'],
    tip: 'Hold JUMP for a higher jump; a quick tap is a short hop that still clears a ledge.',
    levels: ['Fifteen levels: twelve climbs up the volcano\'s shafts, a boss on levels 5 and 10 (the Magma Golem and the Cinder Drake), and the Volcano Lord on level 15. The lava rises faster as you go.', 'Points grow with the level: creatures slashed, fireballs and rocks smashed and ice crystals collected, a bonus for every crystal on a level and for reaching the vent still big. Each boss pays out in one go.', 'Reach level 6 or 11 and you can start from there next time.'],
  },
  'avalanche-run': {
    kind: 'downhill sled game',
    blurb: 'Sled down a steep frozen mountain with an avalanche rolling down right behind you. Flip off the kickers, jump the crevasses and reach the hut at the bottom.',
    how: ['You see the mountain from the side. The sled rides downhill by itself, and the avalanche is the white wall behind you.', 'Kickers throw you into the air. Hold left for a backflip or right for a front flip, then let go so the sled levels itself before it lands.', 'A flat landing after a trick gives a burst of speed. Land crooked and you tumble: you lose no life, but the avalanche gains on you.', 'Hold tuck to go faster on the snow. In the air, tuck grabs the sled, and a grab is a trick too.', 'Kickers come in four sizes, and the bigger ones give you time for two or three flips: a double scores far more than two singles.', 'Yetis stand on the run and throw snowballs. Swing your sword to cut one down or to cut a snowball out of the air, or land on a yeti\'s head to flatten it.', 'More tricks: swing the sword in the air for a sword spin, or hold tuck and jump together off a kicker for a superman (let go before you land). The bigger the trick, the bigger and longer the burst of speed.', 'Land tricks off three kickers in a row for a blizzard rush: a few seconds at top speed, with the avalanche thrown back.', 'Pick up rockets for top speed, golden crystals high over the biggest kickers, and the letters S, L, E and D for a big bonus.', 'Jump hops over rocks and over narrow cracks. Wide crevasses have a kicker at the edge that carries you over, as long as you keep your speed up.', 'Ruined walls stand beside the run from run 3. Press jump beside one and you pop up onto its top and grind along it: the longer the grind, the more points, with a burst of speed at the end. A wall is never in your way.', 'From run 6 there are patches of ice. You go faster on ice and tucking does nothing, and a landing on ice has to be level or you tumble.', 'From run 7 boulders break loose and bound down the run ahead of you. Jump over one, smash it with your sword, or come down on top of it. Ride into one and you tumble.', 'Ice wolves join the chase from run 8: cut one down with the sword when it crouches, or jump its lunge. On the last run a giant yeti leaps into your path, so tuck to shoot under its stamp.', 'If the avalanche catches you, or you fall into a crevasse, you lose a life and start again from the flag halfway down. Reach the hut to finish the run.'],
    tip: 'On the later runs the avalanche is faster than a sled that only cruises. Tuck, and land tricks for the burst of speed.',
    levels: ['Fifteen runs down the mountain. Each one is steeper and faster, and so is the avalanche behind you.', 'Runs 5 and 10 are crystal rushes: no avalanche, just kickers and crystals for 20 seconds.', 'Points grow with the run: crystals, flips and tricks (a double flip is worth far more than two singles), grinds along the walls, yetis and boulders smashed, and a bonus at the hut, bigger if you never tumbled.', 'Reach run 6 or 11 and you can start from there next time.'],
  },
  'dune-skiff': {
    kind: 'desert racing game',
    blurb: 'Race a sand skiff across the desert against the clock and the Fire King\'s own skiffs. Steer between the rocks and the cacti, roll and grab off the dune crests, ride out the sandstorms, keep the Iceman cool, and reach every checkpoint before your time runs out.',
    how: ['You see the course from behind the skiff. It speeds up by itself: steer left and right, and keep between the posts, because the soft sand beyond them holds you back.', 'The clock at the top counts down. Every checkpoint gate adds the time for the next stretch. On courses 1 and 2 whatever time you had left is kept; from course 3 only one second of it carries on.', 'Hold tuck to go faster. You steer less while you are tucked. From course 3 the clock is tight enough that you need to tuck on the straights.', 'Jump hops over a rock. A cactus is too tall to jump, so steer round it.', 'Hit a rock or a cactus and the skiff spins out: it slows to a crawl and you lose time, but never a life by itself. From course 3 the clock forgives about one spin-out a stretch.', 'Dunes rise gently and drop away steeply behind the crest. Hit a crest fast and you fly: the longer the flight, the more points, and landing a big one gives you a burst of speed.', 'Tricks: in the air off a crest, press JUMP again for a barrel roll (up to a triple), or TUCK for a sail grab. Land a roll the right way up for points and a longer burst; land it halfway round and you wipe out.', 'From course 2, boost pads on the best line give a burst of speed. The Fire King\'s racers Ember, Cinder and Sulfur ride the course too (three of them from course 6): riding into one bumps you and slows you down, but never costs a life. Tuck in behind one for a moment and its slipstream gives you a burst. Passing one scores, and your place shows at the top right.', 'The Iceman is made of ice and the sun melts him: the heat bar at the top left keeps climbing, faster at noon. Pick up the ice blocks, ride through the shadows of the rock spires, and splash through an oasis to cool down (the water slows you while you are in it). Every checkpoint cools you a little too.', 'Get too hot and he starts to melt, and the skiff slows down, so the clock gains on you. The heat itself never costs a life.', 'From course 3 there is quicksand: ride into it and the skiff crawls, and you can neither tuck nor jump until you are out. Steer round it, and jump the quicksand that stretches right across the course.', 'From course 4 you ride through old ruins. Every ruined wall has one arch: ride through it for points, because hitting the wall spins you out and no jump clears it. Steer between the standing pillars, and from course 6 jump the fallen columns.', 'From course 3, scorpions hide under the sand. One pops out as you come near and scuttles across the course: jump it, or steer round it.', 'From course 11, sand worms lie in wait. When the sand ripples on one side, a worm is about to burst out there: ride on the other side. The worm is far too tall to jump, and it dives again once you are past.', 'Pick up the crystals along the course and over the dunes. Near misses with rocks and cacti score too.', 'From course 4 sandstorms blow across the course: the wind pushes the skiff sideways, the dust hides everything far ahead, and a warning comes first. Treasure chests lie off the best line, many of them inside the storms: take them all for a bonus.', 'If the clock runs out you lose a life and start again at the last checkpoint you passed, with a few seconds more for every life the course has cost you.'],
    tip: 'Tuck on the straights and let go of it to steer round the cacti. Every spin-out costs a couple of seconds, and so does melting: grab the ice before you get too hot.',
    levels: ['Fifteen courses across the desert. Each one is longer and faster, with more in the way and a tighter clock: boost pads and rival skiffs from course 2, quicksand and scorpions from course 3, ruins and sandstorms from course 4, quicksand right across the course from course 9, and sand worms from course 11.', 'Courses 5 and 10 are mirage rushes: no clock, just dunes and crystals for 20 seconds.', 'Points grow with the course: crystals, ice blocks, oases, arches, sand worms dodged, scorpions jumped, near misses, long flights off the dunes, time left at every checkpoint, and a bonus at the finish, bigger if you never spun out.', 'Reach course 6 or 11 and you can start from there next time.'],
  },
  'obsidian-bridge': {
    kind: 'bridge building game',
    blurb: 'Build a bridge over the lava in this free bridge building game: lay beams on a budget, press GO, and watch the Iceman\'s cart cross as every beam strains.',
    how: ['Drag from a joint, or from a red anchor on the rock, to another point on the grid to lay a beam. A beam can be at most 2.2 metres long, and its far end becomes a new joint.', 'ROAD is what the cart drives on. BEAM struts hold the road up: build triangles, because a triangle cannot fold.', 'From bridge 6 there is ICE: cheap, light struts that melt when they are close to the lava, so keep them high. From bridge 8 there is ROPE: long and cheap, but it only pulls, so hang the road from it.', 'From bridge 11 the loads get heavier: a cart full of ice blocks, then a second cart close behind the first. Every cart has to get across.', 'Every beam costs money, and the budget at the top is the limit. ERASE takes a beam away and UNDO takes back your last change.', 'Press GO: the bridge takes its weight, then the cart sets off. Beams glow green, then yellow, then red as they strain, and a beam pushed too hard snaps.', 'If the cart falls into the lava or gets stuck, you lose a life and go back to the workshop with your bridge as you left it. Press STOP to go back without losing one.'],
    tip: 'Triangles, always triangles: a road with nothing under it snaps, but a road on a row of triangles holds. Then see what you can take away and stay under par.',
    levels: ['Bridges 1 to 5: obsidian road and struts. A short gap, a wider one, a pillar of rock in the lava, a climb to a higher cliff, and a ten-metre chasm with the truss over the road.', 'Bridges 6 to 10: ice struts high above the lava, then a road so low that ice under it melts, rope bridges hung from ledges of rock, and a long, low chasm that needs all of it.', 'Bridges 11 to 15: heavy loads. A cart full of ice blocks, two carts at once, a deep drop, twin pillars, and the Fire King\'s gate, low over the lava with two loaded carts.', 'Points come when the carts get across: more for every coin of budget you did not spend, and a bonus for three stars (at or under par).'],
  },
  'sunken-tomb': {
    kind: 'block pushing puzzle game',
    blurb: 'Escape a flooding tomb in this free block pushing puzzle game: push stones onto the plates, freeze the water, dodge the traps, turn the mirrors to the light, and find the stairs out.',
    how: ['Move the Iceman one tile at a time with the arrow keys or WASD. On a phone, swipe, tap the tile next to him, or use the D-pad.', 'Walk into a stone block to push it one tile, if the tile beyond is free. You can only push, never pull, and never two stones at once, so never push a stone into a corner.', 'A stone (or the Iceman himself) on a pressure plate opens the door of the same colour. Take it off and the door shuts again. Some doors need two plates pressed at once.', 'The tomb is flooding, and the Iceman cannot swim. But water next to him freezes: wherever he stands, the water beside him turns to ice.', 'Ice is slippery. Step on it and he slides until something stops him: a wall, a stone, or dry floor. Stones slide on ice too.', 'Push a stone into water and it sinks, filling the hole with floor that does not slide.', 'Deeper down, the tomb keeps a beat: every third move the traps strike. The three lights at the top count the moves, and the last one glows red the move before.', 'On the beat the spikes rise, the dart walls fire along their row (a stone in the way stops the dart), and the springs flood the open floor next to their water (ice holds the flood back).', 'Step on a loose flagstone and a boulder starts rolling, one tile every move, until it hits something. Push a boulder and it rolls on the same way. It sinks into water like a stone, and it can press a plate it stops on.', 'Caught by a trap or crushed by a boulder, you lose a life and step back to just before that move.', 'At the bottom of the tomb the sun shines in through windows in the walls. Sunlight on a crystal opens its golden door. Push against a mirror to turn it and lead the beam where you want it.', 'Anything in the beam casts a shadow: a stone, a boulder, and the Iceman himself. Sunlight melts ice, so water in the beam won\'t stay frozen, except in your shadow.', 'Reach the stairs to escape the chamber. UNDO takes back a move (as many as you like) and RESTART puts the chamber back as it began; both are free.'],
    tip: 'Before you push, look where the stone will end up: a stone in a corner can never come out again. If it happens, UNDO. In the trap chambers, count the beat: walking back and forth one step changes when you reach a trap.',
    levels: ['Chambers 1 to 5: stones and plates, two plates on one door, a flooded hall, stones that sink, and a floor of ice.', 'Chambers 6 to 10: the traps. A hall of spikes, a gallery of darts, a rolling boulder to stop on a plate, a spring flooding the floor, and a run past all of them.', 'Chambers 11 to 15: light and mirrors. A sunbeam, two mirrors, sunlit water, your own shadow, and the Sun Gate, the way out of the tomb.', 'Every chamber has a par, the fewest moves out: escape in par moves for three stars, a third over par for two.', 'Points come when you escape: more for every move under twice par, and a bonus for three stars.', 'Every chamber you reach can be your start next time, to go back for three stars.'],
  },
  'inferno-vault': {
    kind: 'stealth platform game',
    blurb: 'Sneak down through the Fire King\'s vault as a man made of ice. Find the crown jewels that unlock each vault door, work its levers and plates, break into its secret rooms, and keep out of the lantern light.',
    how: ['Work your way down through the vault\'s floors to the vault door at the bottom of each level.', 'The Fire King seals every vault door with his crown. Find the level\'s crown jewels (a ruby, a sapphire, an emerald), then slash each one\'s socket by the door to set it. From level 4 the order matters. Sometimes the runes over the door give it; more often stone rune tablets around the vault tell it in pieces (stand at one to read it), and some are hidden. Set a jewel out of turn and the lock flares with heat.', 'Each fire guard carries a lantern. Its light melts you, and once a guard sees you it throws fireballs until it loses you again.', 'Step into a dark alcove to hide: a guard can\'t see you there, and it walks right past.', 'Slash a guard from behind to put it out. From the front your blade bounces off its flame, and it sees you.', 'Your size is your health: lava, flames and lantern light melt you smaller. Frost shards freeze you back up. Your blade can smash a fireball out of the air.', 'From level 6 you can freeze. It turns a lava pool into an ice bridge for a few seconds and a guard into an ice statue that one slash shatters. It also stops a flame jet, and with up held it puts out a heat lamp above you. Each freeze costs a little of your ice.', 'Levers swing their gates and hatches one way or the other. From level 8 some gates (violet) need two levers set just right, and an hourglass lever swings back by itself a few seconds after you pull it: then you race. A pressure plate holds its gate open while something weighs it down: you, a guard walking over it, or a guard you freeze into a statue on it.', 'Deep in the vault (levels 11 to 14) the vault door is locked until you find the ember key, which also opens the iron hatches. Cold vents freeze you back up. Brutes are too hot for your blade, so freeze them first, and a guard that sees you rings the alarm.', 'The deep vault hides a jewel on every level: cracked walls break under your blade, false floors give way under you, and some walls are only painted on. Look for the scratches on the walls.', 'Fire opals are the loot: take them all for a bonus. Reach the door without being seen for the Ghost bonus.'],
    tip: 'Watch a guard walk its round before you drop down to its floor: drop in just after it has walked past.',
    levels: ['15 levels, each a stack of vault floors with its own crown lock: one jewel on levels 1 to 3, two from level 4 and three from level 11. The guards get sharper on every level from level 3 (they see further, throw sooner and harder, and walk faster). From level 6 there are levers, pressure plates, lava pools too wide to jump, flame jets and swinging heat lamps, and from level 11 hidden routes, ember keys, brutes, sentinels and the alarm.', 'Points grow with the level: fire opals, guards put out and fireballs smashed, with a bonus at the vault door for the ice you have left and a big Ghost bonus if no guard saw you.', 'Reach level 6 or 11 and you can start from there next time.'],
  },
};
