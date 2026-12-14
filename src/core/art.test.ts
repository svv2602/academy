/**
 * The bank of pictures (src/core/art.ts): the address with the revision of the bytes, null for a picture the build has
 * not, without network only a picture kept before and no request, the loads counted for the walkthrough, the lever off.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

/** A picture element that decodes (`ok`) or fails, after `ms`. */
function images(ok = true, ms = 0) {
  const made: { src: string }[] = [];
  vi.stubGlobal('Image', class {
    src = ''; alt = ''; decoding = '';
    constructor() { made.push(this); }
    decode() { return new Promise<void>((res, rej) => setTimeout(() => (ok ? res() : rej(new Error('bad'))), ms)); }
  });
  return made;
}

async function art(opts: { online?: boolean; kept?: Record<string, string> } = {}) {
  vi.stubGlobal('__ART_REV__', { cat_sleep: '0123abcd', 'job-path': 'feedbeef' });
  vi.stubGlobal('location', { href: 'https://game.test/academy/' });
  vi.stubGlobal('navigator', { onLine: opts.online ?? true });
  const fetches: string[] = [];
  vi.stubGlobal('fetch', (u: string) => { fetches.push(u); return Promise.resolve({ ok: true }); });
  const kept = opts.kept ?? {};
  vi.stubGlobal('caches', { match: (u: string, o?: { ignoreSearch?: boolean }) => {
    const hit = o?.ignoreSearch ? Object.values(kept).find((k) => k.split('?')[0] === u.split('?')[0]) : kept[u];
    return Promise.resolve(hit ? { url: hit } : undefined);
  } });
  const m = await import('./art');
  return { ...m, fetches };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); vi.useRealTimers(); });

describe('the bank of pictures', () => {
  it('asks for a picture at art/<name>.webp?h=<the revision of its bytes>, under the game\'s folder', async () => {
    const { artUrl, artKnown } = await art();
    expect(artUrl('cat_sleep')).toBe(new URL(`${import.meta.env.BASE_URL}art/cat_sleep.webp?h=0123abcd`, 'https://game.test/academy/').href);
    expect(artKnown('cat_sleep')).toBe(true);
    expect(artKnown('owlets_eyes')).toBe(false);
    expect(artKnown('toString')).toBe(false);
  });

  it('asks for a picture of a next world\'s own files, <world>:<file>, at story/<world>/<file>.webp with no revision', async () => {
    vi.stubGlobal('__ART_REV__', { 'reserve:card-bear': '0123abcd' });
    vi.stubGlobal('location', { href: 'https://game.test/academy/' });
    const { artUrl, artKnown } = await import('./art');
    expect(artUrl('reserve:card-bear')).toBe(new URL(`${import.meta.env.BASE_URL}story/reserve/card-bear.webp`, 'https://game.test/academy/').href);
    expect(artKnown('reserve:card-bear')).toBe(true);
    expect(artKnown('reserve:card-dodo')).toBe(false);
  });

  it('gives a picture only once it is decoded, and null for one the build has not - nothing asked for', async () => {
    const made = images();
    const { loadArt, artState } = await art();
    const img = await loadArt('cat_sleep');
    expect(img).not.toBeNull();
    expect(made[0].src).toContain('art/cat_sleep.webp?h=0123abcd');
    expect(await loadArt('no_such')).toBeNull();
    expect(made.length).toBe(1);
    expect(artState.pending).toBe(0);
  });

  it('a picture that fails or comes too late is null; the loads not settled are counted for the walkthrough', async () => {
    images(false);
    const bad = await art();
    expect(await bad.loadArt('cat_sleep')).toBeNull();
    vi.resetModules();
    images(true, 50);
    const slow = await art();
    const p = slow.loadArt('cat_sleep', { waitMs: 10 });
    expect(slow.artState.pending).toBe(1);
    expect(await p).toBeNull();
    expect(slow.artState.pending).toBe(0);
  });

  it('without network: only a picture kept before, at its address or an older revision of it; none kept - null', async () => {
    const made = images();
    const none = await art({ online: false });
    expect(await none.loadArt('cat_sleep')).toBeNull();
    expect(made.length).toBe(0);
    vi.resetModules();
    const older = new URL(`${import.meta.env.BASE_URL}art/cat_sleep.webp?h=99999999`, 'https://game.test/academy/').href;
    const kept = await art({ online: false, kept: { [older]: older } });
    expect(await kept.loadArt('cat_sleep')).not.toBeNull();
    expect(made[0].src).toBe(older);
    expect(kept.fetches).toEqual([]);
  });

  it('the lever off: every picture as if the build had none', async () => {
    images();
    const { loadArt, artKnown, artState } = await art();
    artState.off = true;
    expect(artKnown('cat_sleep')).toBe(false);
    expect(await loadArt('cat_sleep')).toBeNull();
  });

  it('warms the cache with the pictures it has, online only, and never fails aloud', async () => {
    const on = await art();
    on.preloadArt(['cat_sleep', 'no_such', 'job-path']);
    expect(on.fetches.map((u) => u.replace(/^.*art\//, ''))).toEqual(['cat_sleep.webp?h=0123abcd', 'job-path.webp?h=feedbeef']);
    vi.resetModules();
    const off = await art({ online: false });
    off.preloadArt(['cat_sleep']);
    expect(off.fetches).toEqual([]);
  });
});
