/**
 * The star dust (the cauldron made more seen, the customer's word of 2026-11-28): a mysterious star solved puts one in
 * the stash (src/game/mystery-stars.ts), once a star and a day. The very first one the cat names - "it will be wanted in
 * the cauldron" - once in the whole game: the world it was found in keeps the mark (`ws.flags.stardust_said`), so no new
 * field of the save.
 */
import type { Save, WorldState } from '../core/save';
import { addToStash } from './stash';

/** Puts one star dust in the stash; true - the first ever, the cat names it (the caller says `stardust_first`). */
export function giveStardust(s: Pick<Save, 'stash' | 'worlds'>, ws: Pick<WorldState, 'flags'>): boolean {
  addToStash(s, 'stardust');
  const said = ws.flags.stardust_said === true || Object.values(s.worlds ?? {}).some((w) => w?.flags?.stardust_said === true);
  if (said) return false;
  ws.flags.stardust_said = true;
  return true;
}
