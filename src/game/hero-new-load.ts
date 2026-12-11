/**
 * The new heroine's folder (public/models/hero-new/, ?hero=new) is not part of the first load: out of the service
 * worker's list (vite.config.ts globIgnores) and out of the core's budget (tools/dist-size.mjs MAX_HERO_NEW). Online the
 * game asks for her model where it needs it (src/game/hero.ts), the shop for the pictures of her wear (src/ui/shop.ts);
 * without network those requests are answered by the service worker's route from the cache `heroNewCache(revision)`
 * (tools/vite-worlds.mjs HERO_NEW_ROUTE). That cache is filled here: once her model is built, the page brings every file
 * of her folder into it in the background, so that the next launch without network finds her whole.
 *
 * Her files are the same at every address of every build, so the cache is named by their revision (__HERO_NEW__.rev,
 * tools/vite-worlds.mjs `heroNewFolder`; Pip's model the same way, src/game/pip-load.ts): a new model gets a new cache,
 * and the older ones are dropped once the current one is whole. Nothing here throws or writes to the console; a download
 * that did not finish is tried again at the next launch. Offline, a file the cache lacks is not asked for at all.
 */

/** The cache of her files for the revision `rev`; the service worker's route writes the same (tools/vite-worlds.mjs). */
export const heroNewCache = (rev: string) => `hero-new-${rev}`;
/** ms a download of her files may take: a connection that stalls ends it, the next launch starts it again. */
export const HERO_NEW_FETCH_MS = 120_000;

/** What the download needs of the page; the tests hand in stand-ins. */
export interface HeroNewEnv {
  fetch: (url: string, signal: AbortSignal) => Promise<Response>;
  /** Cache Storage, or undefined where the page has none (a page outside a secure context). */
  caches: CacheStorage | undefined;
  /** The address her files are relative to: the page's. */
  base: string;
  /** The revision of her folder in this build and its files, relative to the page (models/hero-new/…). */
  rev: string;
  files: readonly string[];
  online: () => boolean;
  fetchMs: number;
}

/** Her folder as the build tells it (vite.config.ts `define`); the tests and a page outside the build have none. */
const folder = () => (typeof __HERO_NEW__ === 'object' ? __HERO_NEW__ : { rev: 'none', files: [] as readonly string[] });

function pageEnv(): HeroNewEnv {
  const { rev, files } = folder();
  return {
    fetch: (url, signal) => fetch(url, { signal }), caches: 'caches' in globalThis ? caches : undefined, base: document.baseURI,
    rev, files, online: () => navigator.onLine !== false, fetchMs: HERO_NEW_FETCH_MS,
  };
}

/**
 * Brings every file of her folder into the cache of this revision, the missing ones from the network, and drops the
 * caches of older revisions; resolves with whether the cache holds them all. Never rejects.
 */
export async function bringHeroNew(x: HeroNewEnv): Promise<boolean> {
  if (!x.caches || !x.files.length || x.rev === 'none') return false;
  const name = heroNewCache(x.rev);
  const abort = new AbortController();
  const stop = setTimeout(() => abort.abort(), x.fetchMs);
  try {
    const cache = await x.caches.open(name);
    for (const rel of x.files) {
      const url = new URL(rel, x.base).href;
      if (await cache.match(url, { ignoreVary: true })) continue;
      if (!x.online()) return false;
      // With the revision in the query: past the service worker's route (it answers plain addresses from this very
      // cache), and past an old copy of the file anywhere on the way.
      const res = await x.fetch(`${url}?v=${x.rev}`, abort.signal);
      if (!res.ok) return false;
      const bytes = await res.arrayBuffer();
      const headers: Record<string, string> = { 'Content-Length': String(bytes.byteLength) };
      const type = res.headers.get('Content-Type');
      if (type) headers['Content-Type'] = type;
      await cache.put(url, new Response(bytes, { status: 200, headers }));
    }
  } catch { return false; } finally { clearTimeout(stop); }
  // The caches of older revisions: no page of this version asks for them (an open tab of the old version is served by
  // the old worker, which a new page never runs beside: vite.config.ts skipWaiting: false).
  try {
    for (const old of await x.caches.keys()) if (old !== name && old.startsWith(heroNewCache(''))) await x.caches.delete(old);
  } catch { /* stays for next time */ }
  return true;
}

let brought: Promise<boolean> | null = null;
/**
 * Her folder into the cache in the background (src/main.ts, once her model is built; only with ?hero=new): once per
 * page, a second call returns the first one's answer. Never rejects.
 */
export function prefetchHeroNew(env: () => HeroNewEnv = pageEnv): Promise<boolean> {
  return (brought ??= (async () => { try { return await bringHeroNew(env()); } catch { return false; } })());
}
