// ─────────────────────────────────────────────────────────────
//  The Iceman, TC Arcade's mascot, as Keeper of the Hall: he stands by the Hall of Legends door and in
//  the Crown Room, and always points to the next crystal to hunt. He also turns up in the celebrations
//  (a zone completed, a crystal won). His pictures are drawn from his game art by tools/brand/render.mjs.
// ─────────────────────────────────────────────────────────────
import { chapters, gameById, crownTitle, chapterPrizes, CHAPTER_ZONES } from './games.js';
import { eggName, prizesText } from './eggs.js';
import { Legends } from './legends.js';
import { Tokens, OUTFIT_IMG } from './tokens.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IMG = (path) => new URL(`../img/${path}`, import.meta.url).href;
const GAME = (id) => new URL(`../../games/${id}/`, import.meta.url).href;

/** The Iceman's picture: full height, wearing the player's Shop outfit if they've picked one, or (crowned)
 *  his head and shoulders wearing the Frost Crown (the crown stays on: no hat goes over it). */
export const icemanImg = (cls = '', crowned = false) => {
  if (crowned) return `<img class="iceman-img crowned ${cls}" src="${IMG('avatars/crowned-iceman.png')}" alt="The Iceman, wearing the Frost Crown" width="128" height="128" loading="lazy">`;
  const o = Tokens.outfit();
  return o ? `<img class="iceman-img ${cls}" src="${OUTFIT_IMG(o.id)}" alt="The Iceman, wearing his ${esc(o.name.toLowerCase())}" width="300" height="${o.h}" loading="lazy">`
    : `<img class="iceman-img ${cls}" src="${IMG('iceman.png')}" alt="The Iceman" width="300" height="400" loading="lazy">`;
};

/** The next crystal to hunt: the first Legends zone (chapter by chapter) whose crystal isn't won yet. */
export function nextCrystal() {
  for (const ch of chapters()) {
    const z = ch.legendZones.find((x) => !Legends.hasEgg(x.n));
    if (z) return { ch, z, game: gameById(z.legendGame) };
  }
  return null;
}

/** What the Keeper says, and where he points. where: 'door' (not a Legend yet), 'hall', 'crown-room' or
 *  'crystal' (just won one). Returns { line, href, label }. */
export function keeperSays(where, name = '') {
  const next = nextCrystal(), held = Legends.crownsHeld();
  const go = next ? { href: GAME(next.game.id), label: `${next.game.title} ▶` } : {};
  const building = chapters().find((ch) => !ch.complete);
  const waits = building ? ` The next crown waits in Zones ${building.from}–${building.to} — they're still being built.` : '';
  if (where === 'door') {
    return next ? { line: `${prizesText(chapters().flatMap((ch) => ch.legendZones.map((z) => z.n)))} are hidden in this arcade, one in each zone's Legends game. Start with the ${eggName(next.z.n)} in ${next.game.title} — finish it from level 1 without losing a life.`, ...go } : { line: 'Every crystal is spoken for. Come in.' };
  }
  if (where === 'crown-room') {
    const missing = chapters().filter((ch) => held.includes(ch.n)).flatMap((ch) => ch.legendZones).find((z) => !Legends.hasEgg(z.n));
    if (missing) {
      const ch = chapters().find((c) => c.legendZones.includes(missing));
      return { line: `Welcome back${name ? `, ${name}` : ''}. ${crownTitle(ch.n, true)} is missing one stone: the ${eggName(missing.n)}, hidden in ${gameById(missing.legendGame).title}.`, href: GAME(missing.legendGame), label: `${gameById(missing.legendGame).title} ▶` };
    }
    return next ? { line: `Every stone of your crown is in, ${name || 'Legend'}. The ${eggName(next.z.n)} waits in ${next.game.title}.`, ...go } : { line: `Every stone is in. The ice remembers your name${name ? `, ${name}` : ''}.${waits}` };
  }
  if (!next) return { line: `That's every crystal and jewel in the arcade.${waits}` };
  const have = Legends.chapterEggs(next.ch.n).length, chTotal = next.ch.complete ? CHAPTER_ZONES : next.ch.legendZones.length;
  const lead = where === 'crystal' ? 'Not a single life lost — that is how Legends are made.' : `${have} of ${chTotal} ${chapterPrizes(next.ch.n)} of Zones ${next.ch.from}–${next.ch.to} found.`;
  return { line: `${lead} Next: the ${eggName(next.z.n)}, hidden in ${next.game.title}.`, ...go };
}

/** The Keeper with his line in a speech bubble (and a button to the game he points at). */
export function keeperHTML(where, { name = '', crowned = false, cls = '' } = {}) {
  const k = keeperSays(where, name);
  return `<aside class="keeper ${cls}">${icemanImg('', crowned)}<div class="bubble"><b>The Iceman</b><p>${esc(k.line)}</p>${k.href ? `<a class="btn small" href="${k.href}">${esc(k.label)}</a>` : ''}</div></aside>`;
}
