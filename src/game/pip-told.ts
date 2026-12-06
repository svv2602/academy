/**
 * The lines about Pip said once in a game (`save.pip.told`, step 2 lines §3 and the customer's word of 2026-12-06): the
 * cat's word of the first golden star, of his flying off when English is switched off, of his new cap.
 */
import type { Save } from '../core/save';

/**
 * True - say the line `key` now, and it is written as said; false - said already in this game. The caller stores the save.
 */
export function tellOnce(save: Pick<Save, 'pip'>, key: string): boolean {
  const told = save.pip.told ?? [];
  if (told.includes(key)) return false;
  save.pip.told = [...told, key];
  return true;
}
