// ─────────────────────────────────────────────────────────────
//  POOL + THE SNOOKER HALL — which rules and which table a game is played with. The page, the computer
//  player and its worker all ask here, so 8-Ball, 9-Ball, Snooker, Six-Red and English Billiards share one
//  page and one player.
// ─────────────────────────────────────────────────────────────
import { POOL, SNOOKER } from './physics.js';
import * as Pool from './rules.js';
import * as Snooker from './snooker.js';
import * as Billiards from './billiards.js';

export const isSnooker = (variant) => variant === 'snooker' || variant === 'snooker6';
export const isBilliards = (variant) => variant === 'billiards';
/** Played in the snooker hall (the big table, a quiet wireless, the referee). */
export const isHall = (variant) => isSnooker(variant) || isBilliards(variant);
export const rulesFor = (variant) => (isSnooker(variant) ? Snooker : isBilliards(variant) ? Billiards : Pool);
export const tableFor = (variant) => (isHall(variant) ? SNOOKER : POOL);
