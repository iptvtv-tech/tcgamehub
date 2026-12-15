// ─────────────────────────────────────────────────────────────
//  THE ICEMAN'S REACTIONS (Iceman extras, owner's go-ahead 12 Dec 2026): a small Iceman on every game's
//  end-of-run panel. A personal best: he hops about holding up a "NEW BEST!" sign. Game over: he melts
//  into a puddle, re-forms and says a short line, now and then pointing to the next thing to try (the
//  zone's Legends game and its crystal or jewel). He wears the player's Shop outfit (keeper.js
//  icemanImg); players with the zone's golden characters see the Golden Iceman. A setting in the Shop
//  (the Iceman's wardrobe) turns him off. Lives in the engine's shared panel, so every game gets him.
//  Purely cosmetic: no score, token or seeded-rng calls.
// ─────────────────────────────────────────────────────────────
import { icemanImg } from './keeper.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IMG = (path) => new URL(`../img/${path}`, import.meta.url).href;

export const LINES = {
  best: [
    'NEW BEST! The ice is impressed.', 'A personal best. I\'m carving it in frost.', 'Look at that number!', 'Higher than ever. Go again?',
    'Best yet! Brrr-illiant.', 'You beat yourself. Nicely done.', 'New best. The leaderboard is getting nervous.', 'That one\'s going on the fridge.',
    'I\'d high-five you, but I\'d freeze your hand.', 'Chill… that was good.', 'Your best run yet. Keep it cold.', 'New record. The whole arcade noticed.',
    'Ice cold. Best ever.', 'I knew you had it in you.', 'Best score! Again, again!', 'That run was frosty-fresh.',
    'A new best. Don\'t let it melt.', 'You\'ve topped yourself.', 'Record broken. I\'ll sweep up the pieces.', 'Now beat THAT.',
  ],
  over: [
    'So close!', 'One more?', 'Shake it off. I do.', 'I melt all the time. Then I stand back up.',
    'Every Legend lost a life once.', 'That level\'s a tricky one. You\'ll get it.', 'Again! I\'ll hold your coat.', 'Breathe. Then press Play.',
    'Ouch. Ice pack?', 'Not bad at all.', 'The best players lose the most games.', 'You\'re getting closer.',
    'Chin up. I\'m right here.', 'Next run\'s the one.', 'Call that a warm-up.', 'Learn the pattern, then crush it.',
    'Good run. A better one\'s coming.', 'Even I slip on the ice sometimes.', 'Tip: a little slower can go a lot further.', 'Puddle, then back up. That\'s the way.',
  ],
  won: [
    'All the way through!', 'Every level. Take a bow.', 'Done and dusted… with snow.', 'From the first level to the last. Legend stuff.', 'That\'s the lot! Now, can you do it without a slip?',
  ],
};

/** Which line to say: a pure function of the run (no randomness), so the same run always gets the same
 *  line, while different scores get different ones. Every third pick on a game over, if there is a "next
 *  thing to try", he says that instead. */
export function pickLine(kind, { score = 0, level = 1, tip = '' } = {}) {
  const list = LINES[kind] || LINES.over;
  const k = Math.abs(Math.floor(score) * 7 + level * 13);
  if (kind === 'over' && tip && k % 3 === 0) return tip;
  return list[k % list.length];
}

/**
 * The reaction's HTML for the end-of-run panel, or '' when the player has turned him off.
 *   kind     'best' (a new personal best), 'won' (finished the game) or 'over'
 *   tip      a "next thing to try" line, or ''
 *   golden   show the Golden Iceman (the player holds this zone's crystal or jewel)
 */
export function reactionHTML({ kind = 'over', score = 0, level = 1, tip = '', golden = false, on = true } = {}) {
  if (!on) return '';
  const line = pickLine(kind, { score, level, tip });
  const pic = golden
    ? `<img class="iceman-img golden" src="${IMG('avatars/golden-iceman.png')}" alt="The Golden Iceman" width="128" height="128" loading="lazy">`
    : icemanImg();
  return `<div class="iceman-react ${kind}" aria-live="polite">
    <div class="ir-man" aria-hidden="true">${kind === 'best' ? '<span class="ir-sign">NEW BEST!</span>' : ''}${pic}${kind === 'over' ? '<i class="ir-puddle"></i>' : ''}</div>
    <p class="ir-bubble"><b>The Iceman:</b> ${esc(line)}</p>
  </div>`;
}
