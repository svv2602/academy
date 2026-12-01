// @vitest-environment node
/**
 * The loader of the pack of the logic tasks (LEARN-33) on a page of the test's own: when it downloads, when it does
 * not ask at all, what it does with a failure, and that the kinds can be given only once it ended ready.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WorldDownload, WorldStatus } from '../core/worldcache';
import { packHas, type Pack } from './pack';
import { PACK_ID, createPackLoader, type PackEnv } from './pack-load';

const KIND = { stages: 1, generate: () => ({ stage: 1 }), show: () => {} };
const PACK = (): Pack => ({ kinds: { seq: KIND }, css: '', strings: { id: 'logic-test', table: { uk: {}, ru: {} }, spoken: {} }, clips: [], read: {} });
const down = (status: WorldStatus, error: WorldDownload['error'] = null): WorldDownload => ({ world: PACK_ID, status, done: 0, total: 2, running: false, error });
/** A page: what the cache says of the pack, what a download ends in, whether the code loads. */
function page(o: { status: WorldStatus; after?: WorldDownload; online?: boolean; saver?: boolean; code?: 'ok' | 'fails' }) {
  let status = o.status;
  const calls: string[] = [];
  const env: PackEnv = {
    cache: {
      status: async (id) => { calls.push(`status ${id}`); return status; },
      download: async (id) => { calls.push(`download ${id}`); const d = o.after ?? down('ready'); status = d.status; return d; },
    },
    load: async () => { calls.push('load'); if (o.code === 'fails') throw new Error('the chunk did not arrive'); return PACK(); },
    online: () => o.online !== false, mayDownload: () => o.saver !== true,
  };
  return { env, calls, set: (s: WorldStatus) => { status = s; } };
}

describe('the loader of the pack', () => {
  it('is named as the build names it', () => { expect(PACK_ID).toBe('logic'); });

  it('in the cache already: no download, the code is loaded and its kinds can be given', async () => {
    const { env, calls } = page({ status: 'ready' }), loader = createPackLoader(env);
    expect([loader.state(), packHas('seq')]).toEqual(['absent', false]);
    const end = loader.ensure();
    expect(loader.state()).toBe('loading');
    expect(await end).toBe('ready');
    expect([loader.state(), loader.why(), packHas('seq'), calls]).toEqual(['ready', null, true, ['status logic', 'load']]);
    // asked again: nothing more is done
    expect(await loader.ensure()).toBe('ready');
    expect(calls).toEqual(['status logic', 'load']);
  });

  it('not in the cache: downloaded, then loaded; the build lists nothing for it (the development server) - loaded at once', async () => {
    const a = page({ status: 'none' });
    expect(await createPackLoader(a.env).ensure()).toBe('ready');
    expect(a.calls).toEqual(['status logic', 'download logic', 'load']);
    const b = page({ status: 'core' });
    expect(await createPackLoader(b.env).ensure()).toBe('ready');
    expect(b.calls).toEqual(['status logic', 'load']);
    // a part of it in the cache: the rest is downloaded
    const c = page({ status: 'partial' });
    expect(await createPackLoader(c.env).ensure()).toBe('ready');
    expect(c.calls).toEqual(['status logic', 'download logic', 'load']);
  });

  it('without network nothing is asked for; with the data saver nothing is downloaded; what the cache holds is loaded all the same', async () => {
    const off = page({ status: 'none', online: false }), a = createPackLoader(off.env);
    expect([await a.ensure(), a.why(), off.calls]).toEqual(['absent', 'network', ['status logic']]);
    const saver = page({ status: 'partial', saver: true }), b = createPackLoader(saver.env);
    expect([await b.ensure(), b.why(), saver.calls]).toEqual(['absent', 'saving', ['status logic']]);
    const kept = page({ status: 'ready', online: false, saver: true });
    expect(await createPackLoader(kept.env).ensure()).toBe('ready');
  });

  it('a download that did not end ready leaves the pack absent with its reason; the next call tries again', async () => {
    const p = page({ status: 'none', after: down('partial', 'storage') }), loader = createPackLoader(p.env);
    expect([await loader.ensure(), loader.why(), p.calls]).toEqual(['absent', 'storage', ['status logic', 'download logic']]);
    p.set('ready');
    expect([await loader.ensure(), loader.why()]).toEqual(['ready', null]);
  });

  it('code that does not load, and a cache that throws: absent, no error leaves the loader, nothing is written to the console', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const p = page({ status: 'ready', code: 'fails' }), loader = createPackLoader(p.env);
      expect([await loader.ensure(), loader.why()]).toEqual(['absent', 'code']);
      const broken = createPackLoader({ ...p.env, cache: { status: async () => { throw new Error('no cache'); }, download: p.env.cache.download } });
      expect([await broken.ensure(), broken.why()]).toEqual(['absent', 'code']);
      expect([error.mock.calls.length, warn.mock.calls.length]).toEqual([0, 0]);
    } finally { error.mockRestore(); warn.mockRestore(); }
  });

  it('two calls at once are one run', async () => {
    const p = page({ status: 'none' }), loader = createPackLoader(p.env);
    const [x, y] = await Promise.all([loader.ensure(), loader.ensure()]);
    expect([x, y, p.calls.filter((c) => c.startsWith('download')).length]).toEqual(['ready', 'ready', 1]);
  });
});
