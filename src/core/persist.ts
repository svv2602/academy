/**
 * The save kept by the browser (the customer's word of 2026-12-08: «оптимизацию сейчас», the order of 15:05 «2 - ок»):
 * once, after the first play, the game asks the browser to keep its storage (`navigator.storage.persist()`) - so that a
 * phone short of room does not clear the child's game with the rest of a site's data. The browser decides (an installed
 * game usually is kept); the parents' section says what it decided (src/ui/ui.ts, «Збереження захищене: так / ні»).
 * Asked once: PERSIST_ASKED marks it, nothing else is stored.
 */

export const PERSIST_ASKED = 'amw-persist-asked';

/** Whether the browser keeps the storage: true, false, or null - the browser cannot say (no Storage API). */
export async function persisted(): Promise<boolean | null> {
  try { return navigator.storage?.persisted ? await navigator.storage.persisted() : null; } catch { return null; }
}

/** After the first play: asks the browser once to keep the storage; resolves with what it says (null - not asked now). */
export async function askPersist(): Promise<boolean | null> {
  try {
    if (localStorage.getItem(PERSIST_ASKED) || !navigator.storage?.persist) return null;
    localStorage.setItem(PERSIST_ASKED, '1');
    return await navigator.storage.persist();
  } catch { return null; }
}
