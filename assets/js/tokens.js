// ─────────────────────────────────────────────────────────────
//  ARCADE TOKENS — earned by playing, spent in the shop (/shop/) on cosmetics.
//  Nothing here affects scores or fairness; it's all looks.
//
//  Earning (engine.js calls Tokens.earn): +1 level cleared, +5 bonus round cleared,
//  +10 new personal best, +5 first Daily Challenge of the day, +10 badge, +50 zone
//  completed, +100 Frost Crystal, +5 the first go on each Retro Vault game. Capped at DAILY_CAP a day.
//
//  Storage: the lifetime total `tokens.earned` and the `owned` map only ever grow,
//  so they merge cleanly across devices with a Legend code (max-merge, like plays).
//  Balance = earned − price of everything owned. Which theme/avatar is equipped is
//  a per-browser setting.
//
//  The Iceman's wardrobe (WARDROBE): outfits for the mascot, bought like anything else; which one he
//  wears is a per-browser setting (Tokens.outfit()). keeper.js icemanImg() draws him wearing it.
//
//  Crown sets (CROWN_SET): never sold, only won. Each crown's set is yours while you hold that
//  crown — and a crown is never taken away — so the items need no storage of their own and come
//  back with a Legend code along with the crystals.
// ─────────────────────────────────────────────────────────────
import { Store } from './storage.js';
import { Sound } from './audio.js';
import { Legends } from './legends.js';
import { miniCrown } from './eggs.js';
import { mulberry32 } from './rng.js';
import { TRACKS } from './jukebox.js';
export { TRACKS };

export const DAILY_CAP = 150;
/** Items added on or after this many days ago wear a NEW badge in the Shop (`added: 'YYYY-MM-DD'` on the item). */
export const NEW_DAYS = 14;
export const isNew = (i, t = Date.now()) => !!i.added && t - Date.parse(i.added) < NEW_DAYS * 864e5;
export const EARN = { level: 1, bonus: 5, best: 10, daily: 5, badge: 10, zone: 50, egg: 100, icepath: 5, classic: 5, retro: 5, online: 5 };   // online: an online game with a friend played to the end (Chess, Checkers)   // classic: a win on the Classics shelf   // icepath: solving the Daily Ice Path   // retro: the first go on each Retro Vault game

/** Site themes: CSS variable sets in site.css under :root[data-theme="<id>"]. */
export const THEMES = [
  { id: 'classic', name: 'Classic Neon', price: 0,   swatch: ['#0b0b1a', '#22d3ee', '#f472b6'], desc: 'The arcade as it comes.' },
  { id: 'ice',     name: 'Ice',          price: 150, swatch: ['#06121f', '#7dd3fc', '#e0f2fe'], desc: 'Cold blues and frost white.' },
  { id: 'sunset',  name: 'Sunset',       price: 150, swatch: ['#1a0b14', '#fb923c', '#f472b6'], desc: 'Orange skies and pink neon.' },
  { id: 'candy',   name: 'Candy',        price: 150, swatch: ['#1a0f1f', '#f0abfc', '#67e8f9'], desc: 'Bubblegum pink and mint.' },
  { id: 'matrix',  name: 'Matrix',       price: 200, swatch: ['#020a05', '#4ade80', '#bbf7d0'], desc: 'Green on black. Follow the rabbit.' },
  { id: 'lava',    name: 'Lava',         price: 200, swatch: ['#150606', '#f87171', '#fbbf24'], desc: 'Embers, red and gold.' },
  { id: 'midnight',name: 'Midnight',     price: 250, swatch: ['#05060f', '#a78bfa', '#c4b5fd'], desc: 'Deep violet, very dark.' },
  { id: 'retro',   name: 'Retro CRT',    price: 300, swatch: ['#0a0d08', '#d9f99d', '#fde68a'], desc: 'Amber-green phosphor and scanlines.' },
  { id: 'aurora',  name: 'Aurora',       price: 1500, prestige: 1, swatch: ['#030b14', '#34d399', '#a78bfa'], desc: 'Northern lights that slowly ripple across every page.' },
  { id: 'snowfall', name: 'Snowfall',    price: 250, season: 'winter', swatch: ['#0b1220', '#e2e8f0', '#93c5fd'], desc: 'Soft snow drifting down every page. Winter Festival: December only.', added: '2026-12-16' },
  { id: 'prism',   name: 'Prism',        bonus: 'themes', swatch: ['#0b0b1a', '#f472b6', '#67e8f9'], desc: 'Every colour of the arcade at once. Won by owning every theme.' },
];

/** Avatars: shown by your name on the home page, title screens and game-over panels. */
export const AVATARS = [
  { id: 'a-joystick', emoji: '🕹️', name: 'Joystick', price: 0 },
  { id: 'a-alien',    emoji: '👾', name: 'Invader',  price: 40 },
  { id: 'a-ghost',    emoji: '👻', name: 'Ghost',    price: 40 },
  { id: 'a-robot',    emoji: '🤖', name: 'Robot',    price: 40 },
  { id: 'a-cat',      emoji: '🐱', name: 'Cat',      price: 40 },
  { id: 'a-fox',      emoji: '🦊', name: 'Fox',      price: 40 },
  { id: 'a-frog',     emoji: '🐸', name: 'Frog',     price: 40 },
  { id: 'a-snake',    emoji: '🐍', name: 'Snake',    price: 60 },
  { id: 'a-rocket',   emoji: '🚀', name: 'Rocket',   price: 60 },
  { id: 'a-ufo',      emoji: '🛸', name: 'UFO',      price: 60 },
  { id: 'a-car',      emoji: '🏎️', name: 'Racer',    price: 60 },
  { id: 'a-dice',     emoji: '🎲', name: 'Dice',     price: 60 },
  { id: 'a-fire',     emoji: '🔥', name: 'Fire',     price: 80 },
  { id: 'a-bolt',     emoji: '⚡', name: 'Bolt',     price: 80 },
  { id: 'a-skull',    emoji: '💀', name: 'Skull',    price: 80 },
  { id: 'a-ninja',    emoji: '🥷', name: 'Ninja',    price: 100 },
  { id: 'a-wizard',   emoji: '🧙', name: 'Wizard',   price: 100 },
  { id: 'a-dragon',   emoji: '🐉', name: 'Dragon',   price: 120 },
  { id: 'a-unicorn',  emoji: '🦄', name: 'Unicorn',  price: 120 },
  { id: 'a-trophy',   emoji: '🏆', name: 'Trophy',   price: 150 },
  { id: 'a-gem',      emoji: '💎', name: 'Gem',      price: 150 },
  { id: 'a-astro',    emoji: '👩‍🚀', name: 'Astronaut', price: 150 },
  // 17 Dec 2026: faces for the newer games (Zone 7's jungle, Ember Siege, Block Drop, the Classics' boards and tables)
  { id: 'a-monkey',   emoji: '🐒', name: 'Monkey',     price: 60,  added: '2026-12-17' },
  { id: 'a-squirrel', emoji: '🐿️', name: 'Squirrel',   price: 60,  added: '2026-12-17' },
  { id: 'a-parrot',   emoji: '🦜', name: 'Parrot',     price: 60,  added: '2026-12-17' },
  { id: 'a-croc',     emoji: '🐊', name: 'Crocodile',  price: 80,  added: '2026-12-17' },
  { id: 'a-owl',      emoji: '🦉', name: 'Owl',        price: 80,  added: '2026-12-17' },
  { id: 'a-rhino',    emoji: '🦏', name: 'Rhino',      price: 100, added: '2026-12-17' },
  { id: 'a-castle',   emoji: '🏰', name: 'Castle',     price: 100, added: '2026-12-17' },
  { id: 'a-shield',   emoji: '🛡️', name: 'Shield',     price: 100, added: '2026-12-17' },
  { id: 'a-brick',    emoji: '🧱', name: 'Brick',      price: 60,  added: '2026-12-17' },
  { id: 'a-pawn',     emoji: '♟️', name: 'Pawn',       price: 60,  added: '2026-12-17' },
  { id: 'a-8ball',    emoji: '🎱', name: 'Eight Ball', price: 80,  added: '2026-12-17' },
  { id: 'a-joker',    emoji: '🃏', name: 'Joker',      price: 80,  added: '2026-12-17' },
  { id: 'a-shooting-star', emoji: '🌠', name: 'Shooting Star', bonus: 'avatars', desc: 'Won by owning every avatar.' },
  // the Frost Crown's set — pictures drawn from the game's own art by tools/brand/render.mjs
  { id: 'a-crowned-iceman', img: 'crowned-iceman', emoji: '👑', name: 'Crowned Iceman', crown: 1 },
  { id: 'a-frost-crown',    img: 'frost-crown',    emoji: '👑', name: 'Frost Crown',    crown: 1 },
  { id: 'a-golden-iceman',  img: 'golden-iceman',  emoji: '✨', name: 'Golden Iceman',  crown: 1, egg: 6 },
  // the Jewel Crown's set (owner's choice, 15 Dec 2026: a crowned avatar in each crown's set)
  { id: 'a-jewel-crowned-iceman', img: 'jewel-crowned-iceman', emoji: '👑', name: 'Jewel-Crowned Iceman', crown: 2 },
];

/** Effect packs: how every game's particles look (bursts, trails, celebrations). */
export const EFFECTS = [
  { id: 'fx-classic',  name: 'Classic Sparks', price: 0,   desc: 'Crisp square sparks, as the arcade comes.', emoji: '✨' },
  { id: 'fx-confetti', name: 'Confetti',       price: 120, desc: 'Tumbling paper scraps in party colours.',   emoji: '🎊' },
  { id: 'fx-pixel',    name: 'Pixel Bits',     price: 120, desc: 'Chunky 8-bit chunks, snapped to the grid.', emoji: '🟩' },
  { id: 'fx-rainbow',  name: 'Rainbow',        price: 160, desc: 'Every burst cycles through the spectrum.',  emoji: '🌈' },
  { id: 'fx-embers',   name: 'Embers',         price: 160, desc: 'Glowing sparks that drift up like a fire.', emoji: '🔥' },
  { id: 'fx-bubbles',  name: 'Bubbles',        price: 200, desc: 'Round bubbles that float away and pop.',    emoji: '🫧' },
  { id: 'fx-leaves',   name: 'Jungle Leaves',  price: 180, desc: 'Green leaves that flutter down, from the Emerald Wilds.', emoji: '🍃', added: '2026-12-17' },
  { id: 'fx-snow',     name: 'Snowflakes',     price: 200, season: 'winter', desc: 'Big soft flakes that float down. Winter Festival: December only.', emoji: '🌨️', added: '2026-12-16' },
  { id: 'fx-diamond',  name: 'Diamond Dust',   price: 1200, prestige: 1, desc: 'Twinkling four-point stars of ice that hang in the air.', emoji: '💎' },
  { id: 'fx-frost',    name: 'Frost Shards',   crown: 1,   desc: 'Ice shards and snowflakes that drift down slowly.', emoji: '❄️' },
];

/** Sound packs: the voice of every game's sound effects (music is untouched). */
export const SOUNDPACKS = [
  { id: 'sfx-classic', name: 'Arcade Classic', price: 0,   desc: 'The original chip sounds.',                 emoji: '🕹️' },
  { id: 'sfx-8bit',    name: 'Chip 8-bit',     price: 150, desc: 'Everything square, crunchy and retro.',     emoji: '👾' },
  { id: 'sfx-soft',    name: 'Soft Touch',     price: 150, desc: 'Rounded, gentle tones. Easy on the ears.',  emoji: '🌙' },
  { id: 'sfx-laser',   name: 'Laser Show',     price: 200, desc: 'Sharp, zappy, full of edge.',               emoji: '⚡' },
  { id: 'sfx-toy',     name: 'Toy Box',        price: 150, desc: 'Higher, snappier and rounder, like a wind-up toy.', emoji: '🧸', added: '2026-12-17' },
  { id: 'sfx-bells',   name: 'Crystal Bells',  crown: 1,   desc: 'Every sound rings like struck ice.',         emoji: '🔔' },
];

/** Name flair: a mark shown beside your name on every leaderboard. */
export const FLAIR = [
  { id: 'flair-spark',  name: 'Spark',   price: 100, emoji: '✨' },
  { id: 'flair-bolt',   name: 'Bolt',    price: 100, emoji: '⚡' },
  { id: 'flair-star',   name: 'Star',    price: 100, emoji: '⭐' },
  { id: 'flair-heart',  name: 'Heart',   price: 100, emoji: '💜' },
  { id: 'flair-fire',   name: 'Fire',    price: 150, emoji: '🔥' },
  { id: 'flair-rocket', name: 'Rocket',  price: 150, emoji: '🚀' },
  { id: 'flair-rainbow',name: 'Rainbow', price: 150, emoji: '🌈' },
  { id: 'flair-gem',    name: 'Gem',     price: 200, emoji: '💎' },
  // drawn only beside names the Hall of Legends shows as crown holders (so it can't be faked)
  { id: 'flair-icecrown', name: 'Ice Crown', crown: 1, emoji: '❄' },
];

/** The Iceman's wardrobe: an outfit for the mascot wherever he turns up on the site (the Hall door, the
 *  Crown Room, the celebrations, the zone tiles). Pictures: assets/img/wardrobe/<id>.png, drawn by
 *  tools/brand/wardrobe.mjs from his own art plus tools/brand/outfits.js. Only the mascot wears them —
 *  never a character you play — and none is gold: golden characters are crystal-only. */
export const WARDROBE = [
  { id: 'o-shades',     name: 'Shades',         price: 100, emoji: '🕶️', h: 400, desc: 'Too cool to melt.' },
  { id: 'o-party',      name: 'Party Hat',      price: 100, emoji: '🥳', h: 437, desc: 'Every level is a party.' },
  { id: 'o-beanie',     name: 'Bobble Hat',     price: 120, emoji: '🧶', h: 400, desc: 'Knitted, for the coldest zones.' },
  { id: 'o-headphones', name: 'Headphones',     price: 150, emoji: '🎧', h: 400, desc: 'He hears the music of every game.' },
  { id: 'o-santa',      name: 'Santa Hat',      price: 150, emoji: '🎅', h: 400, desc: 'Red, white and full of snow.' },
  { id: 'o-pirate',     name: 'Pirate Hat',     price: 200, emoji: '🏴‍☠️', h: 400, desc: 'A tricorn for raiding vaults.' },
  { id: 'o-explorer',   name: 'Explorer Hat',   price: 200, emoji: '🧭', h: 400, desc: 'Ready for the jungle.' },
  { id: 'o-tophat',     name: 'Top Hat',        bonus: 'wardrobe', emoji: '🎩', h: 417, desc: 'Won by owning the whole wardrobe.' },
  { id: 'o-wizard',     name: 'Wizard Hat',     price: 250, emoji: '🧙', h: 450, desc: 'Tall, violet and starry.' },
];

/** Avatar frames: a ring round your avatar circle (worn together with a glow if you like). */
export const FRAMES = [
  { id: 'f-neon',    name: 'Neon',    price: 80,  emoji: '⭕', desc: 'A bright cyan neon tube.', added: '2026-12-16' },
  { id: 'f-pixel',   name: 'Pixel',   price: 100, emoji: '🟪', desc: 'A chunky stepped 8-bit ring.', added: '2026-12-16' },
  { id: 'f-vine',    name: 'Vine',    price: 120, emoji: '🌿', desc: 'Jungle leaves from the Emerald Wilds.', added: '2026-12-16' },
  { id: 'f-flame',   name: 'Flame',   price: 150, emoji: '🔥', desc: 'A ring of flickering fire.', added: '2026-12-16' },
  { id: 'f-rainbow', name: 'Rainbow', price: 200, emoji: '🌈', desc: 'Every colour, slowly turning.', added: '2026-12-16' },
  { id: 'f-jewel',   name: 'Jewel',   crown: 2,   emoji: '💎', desc: 'Set with the six jewels of the Fire King\'s crown.' },
];

/** Player card backgrounds: the look of the shareable card in the Shop (Classic is free). */
export const CARDS = [
  { id: 'c-classic',   name: 'Classic',   price: 0,   swatch: ['#0b0b1a', '#22d3ee', '#f472b6'], desc: 'Neon on midnight.' },
  { id: 'c-starfield', name: 'Starfield', price: 100, swatch: ['#020617', '#e2e8f0', '#818cf8'], desc: 'Deep space and a thousand stars.', added: '2026-12-16' },
  { id: 'c-jungle',    name: 'Jungle',    price: 150, swatch: ['#052e16', '#4ade80', '#fde047'], desc: 'Leaves and fireflies of the Emerald Wilds.', added: '2026-12-16' },
  { id: 'c-lava',      name: 'Lava',      price: 150, swatch: ['#1c0505', '#f97316', '#fde68a'], desc: 'The Fire King\'s glowing rock.', added: '2026-12-16' },
  { id: 'c-ice',       name: 'Ice Palace', price: 200, swatch: ['#06121f', '#7dd3fc', '#f0f9ff'], desc: 'Frost and crystal, the Iceman\'s home.', added: '2026-12-16' },
];

/** Avatar glows: a light around your avatar circle, wherever it's shown. */
export const GLOWS = [
  { id: 'g-hologram', name: 'Hologram', price: 1000, prestige: 1, emoji: '💠', desc: 'A shifting rainbow halo that circles your avatar.' },
];

/** The collection book's sets: own everything for sale in a set and its bonus item is yours (never sold,
 *  never gold). A won bonus is written into `owned`, so it stays yours even when the set grows later. */
const forSaleIn = (list) => list.filter((i) => i.price > 0 && !i.crown && !i.bonus && !i.prestige && !i.season);
export const SETS = [
  { id: 'themes',   name: 'Arcade themes',          items: () => forSaleIn(THEMES),     bonus: 'prism' },
  { id: 'avatars',  name: 'Avatars',                items: () => forSaleIn(AVATARS),    bonus: 'a-shooting-star' },
  { id: 'fx',       name: 'Effect packs',           items: () => forSaleIn(EFFECTS) },
  { id: 'sfx',      name: 'Sound packs',            items: () => forSaleIn(SOUNDPACKS) },
  { id: 'flair',    name: 'Name flair',             items: () => forSaleIn(FLAIR) },
  { id: 'cards',    name: 'Player cards',           items: () => forSaleIn(CARDS) },
  { id: 'frames',   name: 'Avatar frames',          items: () => forSaleIn(FRAMES) },
  { id: 'jukebox',  name: 'Jukebox',                items: () => forSaleIn(TRACKS) },
  { id: 'wardrobe', name: 'The Iceman\'s wardrobe', items: () => forSaleIn(WARDROBE),   bonus: 'o-tophat' },
  { id: 'prestige', name: 'Prestige',               items: () => [...THEMES, ...EFFECTS, ...GLOWS].filter((i) => i.prestige) },
];

// ── The week (UTC, Monday to Sunday, like the Daily Challenge's UTC days) ──
const DAY = 86400000;
/** Weeks since 1970 (1 Jan 1970 was a Thursday, so +3 days puts the change on Monday 00:00 UTC). */
export const weekOf = (t = Date.now()) => Math.floor((Math.floor(t / DAY) + 3) / 7);
/** When week w ends (next Monday 00:00 UTC). */
export const weekEnds = (w = weekOf()) => (w * 7 - 3 + 7) * DAY;
const pickN = (list, n, seed) => {   // the same n picks for everyone in a given week
  const r = mulberry32(seed), a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
};

/** Seasonal items are on sale only in their season (once bought they're yours for good). Winter = December (UTC). */
export const SEASONS = { winter: { name: 'Winter Festival', on: (t) => new Date(t).getUTCMonth() === 11 } };
export const inSeason = (i, t = Date.now()) => !i.season || SEASONS[i.season].on(t);

/** The featured shelf: three items, 25% off for the week. The price paid is worked out from when it was bought
 *  (owned keeps that time), so the balance stays exact on every device. Nothing ever leaves the Shop. */
export const FEATURED_N = 3, FEATURED_OFF = 0.25;
/** The first sale week starts here: anything bought before it paid full price (so no old balance changes). */
export const FEATURED_FROM = Date.UTC(2026, 11, 21);   // Monday 21 Dec 2026
export const salePrice = (price) => Math.round(price * (1 - FEATURED_OFF) / 5) * 5;

/** Weekly challenges: three goals a week from this pool, counted from the events that pay tokens. The reward is
 *  claimed in the Shop and counts towards the day's cap like any other token (a full day can claim it tomorrow). */
export const CHALLENGES = [
  { id: 'levels40',  what: 'level',   n: 40, reward: 40, text: 'Clear 40 levels' },
  { id: 'levels25',  what: 'level',   n: 25, reward: 25, text: 'Clear 25 levels' },
  { id: 'best3',     what: 'best',    n: 3,  reward: 30, text: 'Beat 3 of your personal bests' },
  { id: 'best5',     what: 'best',    n: 5,  reward: 40, text: 'Beat 5 of your personal bests' },
  { id: 'bonus3',    what: 'bonus',   n: 3,  reward: 25, text: 'Clear 3 bonus rounds' },
  { id: 'icepath3',  what: 'icepath', n: 3,  reward: 30, text: 'Solve the Daily Ice Path 3 times' },
  { id: 'daily3',    what: 'daily',   n: 3,  reward: 30, text: 'Play the Daily Challenge on 3 days' },
  { id: 'classic2',  what: 'classic', n: 2,  reward: 20, text: 'Win 2 games on the Classics shelf' },
  { id: 'badge2',    what: 'badge',   n: 2,  reward: 30, text: 'Unlock 2 badges' },
];
export const CHALLENGES_N = 3;

/** Collector ranks: titles by lifetime tokens EARNED (never lowered by spending). */
export const RANKS = [
  { at: 0,     name: 'Player',    emoji: '🎮' },
  { at: 1000,  name: 'Collector', emoji: '🧺' },
  { at: 2500,  name: 'Saver',     emoji: '🐷' },
  { at: 5000,  name: 'Hoarder',   emoji: '💰' },
  { at: 10000, name: 'Magnate',   emoji: '🏦' },
  { at: 20000, name: 'Tycoon',    emoji: '🏰' },
];

/** Everything a crown wins, in shop order (crown: the chapter whose crown unlocks it; egg: a crystal
 *  it also needs — the Golden Iceman, like every golden character, needs the Inferno Crystal). */
export const CROWN_SET = [...AVATARS, ...EFFECTS, ...SOUNDPACKS, ...FLAIR, ...FRAMES].filter((i) => i.crown);
/** Picture avatars live in assets/img/avatars/, the Iceman's outfits in assets/img/wardrobe/. */
const AVATAR_IMG = (name) => new URL(`../img/avatars/${name}.png`, import.meta.url).href;
export const OUTFIT_IMG = (id) => new URL(`../img/wardrobe/${id}.png`, import.meta.url).href;

const CATALOG = [...THEMES.map((t) => ({ ...t, kind: 'theme' })), ...AVATARS.map((a) => ({ ...a, kind: 'avatar' })),
  ...EFFECTS.map((e) => ({ ...e, kind: 'fx' })), ...SOUNDPACKS.map((e) => ({ ...e, kind: 'sfx' })), ...FLAIR.map((e) => ({ ...e, kind: 'flair' })),
  ...WARDROBE.map((e) => ({ ...e, kind: 'outfit' })), ...GLOWS.map((e) => ({ ...e, kind: 'glow' })),
  ...FRAMES.map((e) => ({ ...e, kind: 'frame' })), ...TRACKS.map((e) => ({ ...e, emoji: '🎵', kind: 'track' })),
  ...CARDS.map((e) => ({ ...e, kind: 'card' }))];
const byId = (id) => CATALOG.find((i) => i.id === id);
const featuredMemo = new Map();
const THEME_KEY = 'arcade:theme';   // mirrored here so theme-boot.js can apply it before the page paints

export const Tokens = {
  EARN, DAILY_CAP, THEMES, AVATARS, EFFECTS, SOUNDPACKS, FLAIR, WARDROBE, GLOWS, FRAMES, TRACKS, CARDS, SETS, RANKS, CATALOG,
  earned() { return Store.tokensEarned(); },
  spent() { return Object.entries(Store.owned()).reduce((sum, [id, t]) => sum + this.pricePaid(id, t), 0); },
  /** What an item cost when it was bought at time t (the sale price if it was on the featured shelf that week). */
  pricePaid(id, t) { const i = byId(id); if (!i?.price) return 0; return this.onSale(id, t) ? salePrice(i.price) : i.price; },
  onSale(id, t = Date.now()) { return t >= FEATURED_FROM && this.featured(weekOf(t)).some((f) => f.id === id); },
  /** The price today. */
  priceNow(id) { return this.pricePaid(id, Date.now()); },
  /** The week's featured items (for sale on the usual shelves, not prestige, free or crown/bonus items). */
  featured(w = weekOf()) { return featuredMemo.get(w) || featuredMemo.set(w, this._featured(w)).get(w); },
  _featured(w) { return pickN(CATALOG.filter((i) => i.price > 0 && !i.prestige && !i.crown && !i.bonus && !i.season).sort((a, b) => (a.id < b.id ? -1 : 1)), FEATURED_N, 0x5ee7 + w * 7919); },
  // ── weekly challenges (counted in this browser) ──
  challenges(w = weekOf()) {   // three goals, never two of the same kind
    const seen = new Set();
    return pickN(CHALLENGES, CHALLENGES.length, 0xc4a1 + w * 104729).filter((c) => !seen.has(c.what) && seen.add(c.what)).slice(0, CHALLENGES_N);
  },
  weekState() { const s = Store.setting('week'), w = weekOf(); return s && s.w === w && typeof s.n === 'object' ? s : { w, n: {}, claimed: [] }; },
  countForWeek(what) { const s = this.weekState(); s.n[what] = (s.n[what] || 0) + 1; Store.setSetting('week', s); },
  /** Each of this week's challenges with its progress: { ...challenge, have, done, claimed }. */
  challengeProgress() {
    const s = this.weekState();
    return this.challenges().map((c) => { const have = Math.min(c.n, s.n[c.what] || 0); return { ...c, have, done: have >= c.n, claimed: s.claimed.includes(c.id) }; });
  },
  /** Claim a finished challenge's tokens (as many as today's cap allows: nothing if the day is full, try tomorrow). */
  claim(id) {
    const c = this.challengeProgress().find((x) => x.id === id);
    if (!c || !c.done || c.claimed) return 0;
    const n = Math.min(c.reward, this.leftToday());
    if (n < c.reward) return 0;           // a reward is paid whole; with too little room left today it waits
    Store.addTokens(n); Store.addTokensToday(n);
    const s = this.weekState(); s.claimed = [...s.claimed, id]; Store.setSetting('week', s);
    return n;
  },
  balance() { return Math.max(0, this.earned() - this.spent()); },
  leftToday() { return Math.max(0, DAILY_CAP - Store.tokensToday()); },
  /** Give tokens for an event; returns how many were actually added (0 once the day's cap is hit). */
  earn(what) {
    this.countForWeek(what);
    const n = Math.min(EARN[what] || 0, this.leftToday());
    if (n <= 0) return 0;
    Store.addTokens(n); Store.addTokensToday(n);
    return n;
  },
  owns(id) { const i = byId(id); return !!i && (i.crown ? this.crownHas(i) : i.price === 0 || !!Store.owned()[id]); },   // a set bonus is in owned once won
  /** A crown-set item is yours while you hold its crown (and any crystal it also needs). Never for sale. */
  crownHas(i) { return Legends.hasChapterCrown(i.crown) && (!i.egg || Legends.hasEgg(i.egg)); },
  canBuy(id) { const i = byId(id); return !!i && !i.crown && !i.bonus && inSeason(i) && !this.owns(id) && this.balance() >= this.priceNow(id); },
  buy(id) { if (!this.canBuy(id)) return false; Store.own(id); this.grantBonuses(); return true; },
  /** A set's progress: { set, items, have, done, bonus (the bonus item or null), won }. */
  setProgress(set) {
    const items = set.items(), have = items.filter((i) => this.owns(i.id)).length, bonus = set.bonus ? byId(set.bonus) : null;
    return { set, items, have, done: items.length > 0 && have === items.length, bonus, won: !!bonus && this.owns(bonus.id) };
  },
  /** Give the bonus of every finished set that isn't given yet; returns the items just won. */
  grantBonuses() {
    const won = [];
    for (const set of SETS) {
      const p = this.setProgress(set);
      if (p.done && p.bonus && !p.won) { Store.own(p.bonus.id); won.push(p.bonus); }
    }
    return won;
  },
  /** The collector rank for the tokens earned so far, and the next one ({ rank, next }). */
  rank(earned = this.earned()) {
    let i = 0;
    while (i + 1 < RANKS.length && earned >= RANKS[i + 1].at) i++;
    return { rank: RANKS[i], next: RANKS[i + 1] || null };
  },

  // ── equipped cosmetics (per browser) ──
  theme() { const t = Store.setting('theme'); return THEMES.some((x) => x.id === t) && this.owns(t) ? t : 'classic'; },
  setTheme(id) {
    if (!this.owns(id)) return false;
    Store.setSetting('theme', id);
    try { localStorage.setItem(THEME_KEY, id); } catch { /* ignore */ }
    this.applyTheme(); return true;
  },
  applyTheme() { try { const t = this.theme(); if (t === 'classic') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; } catch { /* ignore */ } },
  avatar() { const a = Store.setting('avatar'); return AVATARS.find((x) => x.id === a && this.owns(a)) || AVATARS[0]; },
  setAvatar(id) { if (!this.owns(id)) return false; Store.setSetting('avatar', id); return true; },
  // ── effect pack / sound pack / name flair (equipped per browser, like the theme) ──
  fxPack() { const v = Store.setting('fxPack'); return EFFECTS.some((x) => x.id === v) && this.owns(v) ? v : 'fx-classic'; },
  setFxPack(id) { if (!this.owns(id)) return false; Store.setSetting('fxPack', id); return true; },
  sfxPack() { const v = Store.setting('sfxPack'); return SOUNDPACKS.some((x) => x.id === v) && this.owns(v) ? v : 'sfx-classic'; },
  setSfxPack(id) { if (!this.owns(id)) return false; Store.setSetting('sfxPack', id); Sound.setPack(id); return true; },
  /** Equipped flair id, or null. Flair is optional — setFlair(null) takes it off. */
  flair() { const v = Store.setting('flair'); return FLAIR.some((x) => x.id === v) && this.owns(v) ? v : null; },
  setFlair(id) { if (id !== null && !this.owns(id)) return false; Store.setSetting('flair', id); return true; },
  /** The Iceman's outfit (an item of WARDROBE), or null. Optional, like flair — setOutfit(null) takes it off. */
  outfit() { const v = Store.setting('outfit'); return WARDROBE.find((x) => x.id === v && this.owns(v)) || null; },
  setOutfit(id) { if (id !== null && !this.owns(id)) return false; Store.setSetting('outfit', id); return true; },
  /** The avatar glow (an item of GLOWS), or null. Optional — setGlow(null) takes it off. */
  glow() { const v = Store.setting('glow'); return GLOWS.find((x) => x.id === v && this.owns(v)) || null; },
  setGlow(id) { if (id !== null && !this.owns(id)) return false; Store.setSetting('glow', id); return true; },
  /** The avatar frame (an item of FRAMES), or null. Optional — setFrame(null) takes it off. */
  frame() { const v = Store.setting('frame'); return FRAMES.find((x) => x.id === v && this.owns(v)) || null; },
  setFrame(id) { if (id !== null && !this.owns(id)) return false; Store.setSetting('frame', id); return true; },
  /** The player card background (always one: Classic is free). */
  card() { const v = Store.setting('card'); return CARDS.find((x) => x.id === v && this.owns(v)) || CARDS[0]; },
  setCard(id) { if (!this.owns(id)) return false; Store.setSetting('card', id); return true; },
  /** The flair mark for a leaderboard row (safe for unknown/absent ids). */
  /** The flair after a name on a board. A crown flair shows only if the Hall shows that name holding a crown
   *  (call Legends.crownNames() first, as for crownMark). */
  flairHTML(id, name = '') {
    const f = FLAIR.find((x) => x.id === id);
    if (!f) return '';
    if (f.crown) return Legends.crownsOf(name).includes(f.crown) ? ` <span class="flair ice-flair" title="${f.name} — a crown holder">${f.emoji}</span>` : '';
    return ` <span class="flair" title="${f.name}">${f.emoji}</span>`;
  },

  /** <span class="avatar">🕹️</span> for showing by a name */
  /** A crown holder's avatar wears a small crown, whatever the avatar (owner's choice, 15 Dec 2026), the
   *  highest crown they hold; a crown-set avatar already wears one. */
  avatarHTML(cls = '') {
    const a = this.avatar(), held = Legends.crownsHeld(), top = held[held.length - 1];
    const crown = top && !a.crown ? `<span class="avatar-crown" aria-hidden="true">${miniCrown(top)}</span>` : '';
    return `<span class="avatar ${cls}${crown ? ' crowned' : ''}" title="${a.name}${crown ? `, crowned` : ''}">${this.avatarFace(a)}${crown}</span>`;
  },
  /** An avatar's face: its picture, or its emoji. */
  avatarFace(a) { return a.img ? `<img class="avatar-img" src="${AVATAR_IMG(a.img)}" alt="" width="128" height="128">` : a.emoji; },
  fmt(n) { return `🪙 ${Math.floor(n).toLocaleString('en-GB')}`; },
};

Tokens.grantBonuses();   // a set finished on another device (merged in with a Legend code) wins its bonus here too
Tokens.applyTheme();
Sound.setPack(Tokens.sfxPack());
