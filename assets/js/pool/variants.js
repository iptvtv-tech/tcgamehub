// ─────────────────────────────────────────────────────────────
//  POOL + SNOOKER — which rules and which table a game is played with. The page, the computer player and
//  its worker all ask here, so 8-Ball, 9-Ball and the snooker hall's games share one page and one player.
// ─────────────────────────────────────────────────────────────
import { POOL, SNOOKER } from './physics.js';
import * as Pool from './rules.js';
import * as Snooker from './snooker.js';

export const isSnooker = (variant) => variant === 'snooker' || variant === 'snooker6';
export const rulesFor = (variant) => (isSnooker(variant) ? Snooker : Pool);
export const tableFor = (variant) => (isSnooker(variant) ? SNOOKER : POOL);
