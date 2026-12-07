/**
 * The walkthrough's hold of the cat's seed of «своё» before the glade (src/worlds/fairy/early-bed.ts): under ?debug the
 * seed is held until the walkthrough lets it go (`__game.earlyBed.release()`), as the problem of the day and the gifts -
 * else a save of the first friend's chain done would bring the cat's word and the bed into the blocks of every piece.
 * Set by src/game/debug.ts; the world reads it.
 */
export const earlyBedState: { held: boolean } = { held: false };
/** The session's mark that the walkthrough let the seed go (it lasts through the page's reloads). */
export const EARLY_BED_LET = 'amw-early-bed-let';
export function holdEarlyBed(held: boolean): void {
  earlyBedState.held = held;
  try { if (held) sessionStorage.removeItem(EARLY_BED_LET); else sessionStorage.setItem(EARLY_BED_LET, '1'); } catch { /* ignore */ }
}
