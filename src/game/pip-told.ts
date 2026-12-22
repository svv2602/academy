/**
 * The lines about Pip said once in a game (`save.pip.told`, step 2 lines §3 and the customer's word of 2026-12-06): the
 * cat's word of the first golden star, of his flying off when English is switched off, of his new cap.
 */
import type { Save } from '../core/save';
import type { SpokenKey } from '../ui/strings';

/**
 * True - say the line `key` now, and it is written as said; false - said already in this game. The caller stores the save.
 */
export function tellOnce(save: Pick<Save, 'pip'>, key: string): boolean {
  const told = save.pip.told ?? [];
  if (told.includes(key)) return false;
  save.pip.told = [...told, key];
  return true;
}

/**
 * His story in parts (I9, the customer's word of 2026-12-22: the meeting had nine lines before she could walk again): the
 * meeting at the Great Tree says the first - who he is -, each request of his after it one more in place of his «look,
 * look!», till all are told: one line of his in English and the cat's translation. The mark of each is in `save.pip.told`.
 */
export const MET = 'meet_1';
export const STORY: readonly { readonly id: string; readonly pip: string; readonly cat: SpokenKey }[] = [
  { id: 'meet_2', pip: 'pip_map', cat: 'pip_cat_map' },
  { id: 'meet_3', pip: 'pip_help', cat: 'pip_cat_learn' },
  { id: 'meet_4', pip: 'pip_lost', cat: 'pip_cat_lost' },
];

/**
 * The part of his story to tell now; null - none. A save with him met and no mark of the first part (met before the story
 * was parted, or the list damaged) has heard it all: nothing is told a second time.
 */
export function storyDue(save: Pick<Save, 'pip'>): (typeof STORY)[number] | null {
  const told = save.pip.told ?? [];
  return save.pip.met && told.includes(MET) ? STORY.find((p) => !told.includes(p.id)) ?? null : null;
}
