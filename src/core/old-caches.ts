/**
 * Caches of the service worker that no build uses any more, taken off the device at every launch. `bank`: the clips of
 * the old game's examples (VOICE-07), kept when first played; the conditions of the tasks are read on the panel since
 * 2026-12-11 (the customer: «делаем, старые удаляем»), so nothing asks for them again.
 */
export const OLD_CACHES: readonly string[] = ['bank'];

/** Deletes the caches of OLD_CACHES; returns those that were there. No cache storage (an old browser, http): nothing. */
export async function dropOldCaches(store: Pick<CacheStorage, 'delete'> | undefined = globalThis.caches): Promise<string[]> {
  if (!store) return [];
  const gone: string[] = [];
  for (const name of OLD_CACHES) {
    try { if (await store.delete(name)) gone.push(name); } catch { /* storage refused (a private window): it stays, harmless */ }
  }
  return gone;
}
