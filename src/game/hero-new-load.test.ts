import { describe, expect, it } from 'vitest';
import { bringHeroNew, heroNewCache, heroSeasonCache, prefetchHeroNew, type HeroNewEnv } from './hero-new-load';

// The new heroine's lazy folder (?hero=new) on stand-ins for the network and Cache Storage: every file brought once into
// the cache of its revision, older revisions dropped, nothing asked for without network. The real service worker and the
// launch without network are played by `npm run e2e` (E2E_HERO=new, the desktop walkthrough is offline).
const BASE = 'http://game.test/academy/';
const at = (rel: string) => new URL(rel, BASE).href;
const FILES = ['models/hero-new/child.glb', 'models/hero-new/tex/T_HeroNew_BaseColor.webp', 'models/hero-new/icons/cut-mint.webp'];

function fakeCaches() {
  const stores = new Map<string, Map<string, ArrayBuffer>>();
  const state = { full: false };
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name)!;
  };
  const storage = {
    async open(name: string) {
      const store = open(name);
      return {
        async match(url: string) { const b = store.get(url); return b ? new Response(b.slice(0)) : undefined; },
        async put(url: string, res: Response) {
          if (state.full) throw new DOMException('Quota exceeded.', 'QuotaExceededError');
          store.set(url, await res.arrayBuffer());
        },
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name: string) { return stores.delete(name); },
  };
  return { caches: storage as unknown as CacheStorage, stores, state, put: (name: string, rel: string) => open(name).set(at(rel), new ArrayBuffer(3)) };
}

function page(o: Partial<HeroNewEnv> & { fail?: boolean; status?: number } = {}) {
  const c = fakeCaches();
  const asked: string[] = [];
  const env: HeroNewEnv = {
    fetch: (url) => {
      asked.push(url);
      if (o.fail) return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(new Response('bytes', { status: o.status ?? 200, headers: { 'Content-Type': 'image/webp' } }));
    },
    caches: c.caches, base: BASE, rev: 'r2', files: FILES, online: () => true, fetchMs: 60_000,
    ...o,
  };
  return { env, asked, ...c };
}

describe('the new heroine\'s folder into its cache (src/game/hero-new-load.ts)', () => {
  it('brings every file, past the route with the revision in the query, into the cache of the revision', async () => {
    const p = page();
    expect(await bringHeroNew(p.env)).toBe(true);
    expect(p.asked).toEqual(FILES.map((f) => `${at(f)}?v=r2`));
    expect([...p.stores.get('hero-new-r2')!.keys()]).toEqual(FILES.map(at));
  });

  it('asks only for the files the cache lacks, and drops older revisions once whole', async () => {
    const p = page();
    p.put('hero-new-r2', FILES[0]);
    p.put('hero-new-r1', FILES[0]);
    p.put('pip-r1', 'models/pip/pip.glb');
    expect(await bringHeroNew(p.env)).toBe(true);
    expect(p.asked).toEqual(FILES.slice(1).map((f) => `${at(f)}?v=r2`));
    expect([...p.stores.keys()].sort()).toEqual(['hero-new-r2', 'pip-r1']);
  });

  it('without network asks for nothing and keeps the old revision; a failure or a refusal is a quiet false', async () => {
    const off = page({ online: () => false });
    off.put('hero-new-r1', FILES[0]);
    expect(await bringHeroNew(off.env)).toBe(false);
    expect(off.asked).toEqual([]);
    expect(off.stores.has('hero-new-r1')).toBe(true);
    expect(await bringHeroNew(page({ fail: true }).env)).toBe(false);
    expect(await bringHeroNew(page({ status: 404 }).env)).toBe(false);
    const full = page();
    full.state.full = true;
    expect(await bringHeroNew(full.env)).toBe(false);
    expect(await bringHeroNew(page({ caches: undefined }).env)).toBe(false);
    expect(await bringHeroNew(page({ rev: 'none' }).env)).toBe(false);
  });

  it('names the caches as the service worker does (tools/vite-worlds.mjs heroNewCache, heroSeasonCache, tested there the same way)', () => {
    expect([heroNewCache('abc'), heroSeasonCache('abc')]).toEqual(['hero-new-abc', 'hero-season-abc']);
  });

  it('brings her season wear into a cache of its own after hers, and the two do not drop each other\'s caches', async () => {
    const p = page();
    const WEAR = ['models/hero-season/season.glb', 'models/hero-season/tex/T_HeroSeason_BaseColor.webp'];
    p.put('hero-season-s1', WEAR[0]);
    const wear: HeroNewEnv = { ...p.env, rev: 's2', files: WEAR, cache: heroSeasonCache };
    expect(await prefetchHeroNew(() => [p.env, wear])).toBe(true);
    expect(p.asked).toEqual([...FILES.map((f) => `${at(f)}?v=r2`), ...WEAR.map((f) => `${at(f)}?v=s2`)]);
    expect([...p.stores.keys()].sort()).toEqual(['hero-new-r2', 'hero-season-s2']);
    expect([...p.stores.get('hero-season-s2')!.keys()]).toEqual(WEAR.map(at));
  });
});
