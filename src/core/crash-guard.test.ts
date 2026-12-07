/**
 * The tab that fell while a world was built (./crash-guard.ts; the customer's «ок» of 2026-12-07 ≈23:18): the mark of a
 * build, taken away after a while of play or as the page goes; a mark left - one tier lower at the next launch.
 */
import { describe, expect, it } from 'vitest';
import { GUARD_S, LOADING_KEY, STALE_MS, crashTier, loadingGuard, readMark, watchLoading } from './crash-guard';
import { startTier } from './quality';

const NOW = 1_800_000_000_000;
const mark = (at = NOW - 60_000) => ({ world: 'sea', tier: 2, at });
const memory = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, clear: () => m.clear(), key: () => null, get length() { return m.size; } };
};

describe('the tier after a fall', () => {
  const saved = (tier: number) => startTier({ param: null, pinned: null, saved: tier, launches: 3 });
  it('a mark left: one tier lower than the one kept, never under 0', () => {
    expect(crashTier(saved(2), 2, mark(), NOW)).toEqual({ tier: 1, fell: true });
    expect(crashTier(saved(1), 1, mark(), NOW)).toEqual({ tier: 0, fell: true });
    expect(crashTier(saved(0), 0, mark(), NOW)).toEqual({ tier: 0, fell: true });
  });
  it('a launch that would try one higher (the tenth) does not: one lower than the kept one', () => {
    const tenth = startTier({ param: null, pinned: null, saved: 1, launches: 9 });
    expect(tenth.tier).toBe(2);
    expect(crashTier(tenth, 1, mark(), NOW).tier).toBe(0);
  });
  it('no mark, a damaged one, a stale one, one of the future: as the start chose', () => {
    expect(crashTier(saved(2), 2, null, NOW)).toEqual({ tier: 2, fell: false });
    expect(crashTier(saved(2), 2, readMark('{oops'), NOW)).toEqual({ tier: 2, fell: false });
    expect(crashTier(saved(2), 2, mark(NOW - STALE_MS - 1), NOW)).toEqual({ tier: 2, fell: false });
    expect(crashTier(saved(2), 2, mark(NOW + 60_000), NOW)).toEqual({ tier: 2, fell: false });
  });
  it('a tier fixed by ?q= or by the parent is left alone', () => {
    expect(crashTier(startTier({ param: '2', pinned: null, saved: 2, launches: 3 }), 2, mark(), NOW).tier).toBe(2);
    expect(crashTier(startTier({ param: null, pinned: 2, saved: 2, launches: 3 }), 2, mark(), NOW).tier).toBe(2);
  });
  it('a mark is read back as written; anything else is none', () => {
    expect(readMark(JSON.stringify(mark()))).toEqual(mark());
    expect(readMark(null)).toBeNull();
    expect(readMark('{"world":1}')).toBeNull();
  });
});

describe('the mark of a build', () => {
  const fresh = () => { loadingGuard.store = memory(); loadingGuard.clear(); return loadingGuard.store; };
  it('set by a build; kept while it is not ready, while she does not play, and before GUARD_S of play', () => {
    const s = fresh();
    loadingGuard.mark('sea', 2, NOW);
    expect(readMark(s.getItem(LOADING_KEY))).toEqual({ world: 'sea', tier: 2, at: NOW });
    loadingGuard.tick(60, true);                    // not ready yet: the build goes on
    loadingGuard.done();
    loadingGuard.tick(60, false);                   // ready, the start screen: not played
    loadingGuard.tick(GUARD_S - 0.5, true);
    expect(s.getItem(LOADING_KEY)).not.toBeNull();
    loadingGuard.tick(1, true);
    expect(s.getItem(LOADING_KEY)).toBeNull();
  });
  it('a second build (a world travelled to) marks again and counts anew', () => {
    const s = fresh();
    loadingGuard.mark('fairy', 2, NOW); loadingGuard.done(); loadingGuard.tick(GUARD_S - 1, true);
    loadingGuard.mark('sea', 2, NOW + 1);
    loadingGuard.done(); loadingGuard.tick(GUARD_S - 1, true);
    expect(readMark(s.getItem(LOADING_KEY))?.world).toBe('sea');
  });
  it('the page going away or hiding takes it away (a reload by the start watchdog is one)', () => {
    const s = fresh();
    const on: Record<string, () => void> = {};
    const doc = { visibilityState: 'visible' as DocumentVisibilityState, addEventListener: (t: string, f: () => void) => { on[`doc:${t}`] = f; } };
    watchLoading({ addEventListener: (t: string, f: () => void) => { on[`win:${t}`] = f; } } as never, doc as never);
    loadingGuard.mark('sea', 2, NOW);
    on['win:pagehide']();
    expect(s.getItem(LOADING_KEY)).toBeNull();
    loadingGuard.mark('sea', 2, NOW);
    on['doc:visibilitychange']();                   // still visible: nothing
    expect(s.getItem(LOADING_KEY)).not.toBeNull();
    doc.visibilityState = 'hidden'; on['doc:visibilitychange']();
    expect(s.getItem(LOADING_KEY)).toBeNull();
  });
});

describe('the wiring', () => {
  const src = import.meta.glob(['../main.ts', '../game/travel.ts', '../game/loop.ts', './renderer.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  it('the first build and every change of world mark it; the frame counts the play; the tier reads the mark', () => {
    expect(src['../main.ts']).toContain('loadingGuard.mark(world.id, quality.tier)');
    expect(src['../main.ts']).toContain('watchLoading()');
    expect(src['../game/travel.ts']).toContain('loadingGuard.mark(id,');
    expect(src['../game/travel.ts']).toContain('loadingGuard.done()');
    expect(src['../game/loop.ts']).toContain('loadingGuard.tick(dt,');
    expect(src['./renderer.ts']).toContain('crashTier(start, save.tier, loadingGuard.read()');
  });
});
