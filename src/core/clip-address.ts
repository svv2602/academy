/**
 * The address of a clip of a lazy bank - the English clips (en/, src/core/voice-en.ts) and the old game's examples (bank/,
 * src/core/voice.ts `sayBank`) - and the clip kept for it without network (tools/clip-revisions.mjs: why).
 * The service worker keeps such a clip CacheFirst, by its address: the address carries the revision of the clip's bytes,
 * `<folder>/<name>.mp3?h=<revision>`, so a clip recorded anew under its old name is asked for at an address the cache does
 * not hold yet - fetched once, kept from then on.
 */

/**
 * The revisions the build gives (`__EN_REV__`, `__BANK_REV__` of vite.config.ts), read through `get` so that a build or a
 * test without them is no error: { } then, and every address is plain.
 */
export function revisionsOf(get: () => unknown): Readonly<Record<string, string>> {
  try {
    const r = get();
    return r && typeof r === 'object' ? (r as Record<string, string>) : {};
  } catch { return {}; }
}

/** The address of the clip `name` of the folder `folder` (`<base>en/`), with its revision when the build knows it. */
export function clipAddress(folder: string, name: string, revisions: Readonly<Record<string, string>>, href: string): string {
  const rev = revisions[name];
  return new URL(`${folder}${name}.mp3${rev ? `?h=${rev}` : ''}`, href).href;
}

/**
 * Without network: the address the clip of `url` is kept under - its own, or else an earlier revision's of the same
 * file (the address without `?h=` of an older build, or with another `?h=`): an older recording is better than silence.
 * Null when none is kept. Nothing is requested.
 */
export async function keptAddress(url: string): Promise<string | null> {
  if (typeof caches === 'undefined') return null;
  if ((await caches.match(url)) !== undefined) return url;
  const older = await caches.match(url, { ignoreSearch: true });
  return older?.url ? older.url : null;
}
