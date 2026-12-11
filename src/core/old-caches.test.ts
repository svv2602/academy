// @vitest-environment node
/** The old caches taken off the device at launch (./old-caches.ts): the bank of the old game's clips, 2026-12-11. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { OLD_CACHES, dropOldCaches } from './old-caches';

/** A cache storage holding `names`; `fail` - its delete throws. */
const storage = (names: string[], fail = false) => {
  const held = new Set(names), asked: string[] = [];
  return { held, asked, delete: async (n: string) => { asked.push(n); if (fail) throw new Error('refused'); return held.delete(n); } };
};

describe('the old caches', () => {
  it('the bank of the old game is one of them, and no cache a build of today uses', () => {
    expect(OLD_CACHES).toEqual(['bank']);
    const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
    for (const name of OLD_CACHES) expect(config).not.toMatch(new RegExp(`cacheName: '${name}'`));
  });

  it('deletes the bank and leaves every other cache; says which were there', async () => {
    const s = storage(['bank', 'en', 'art', 'worlds']);
    expect(await dropOldCaches(s)).toEqual(['bank']);
    expect([...s.held].sort()).toEqual(['art', 'en', 'worlds']);
    expect(await dropOldCaches(s)).toEqual([]);                    // the next launch: nothing left to delete
  });

  it('no cache storage, or one that refuses: nothing breaks', async () => {
    await expect(dropOldCaches(undefined)).resolves.toEqual([]);
    const s = storage(['bank'], true);
    await expect(dropOldCaches(s)).resolves.toEqual([]);
    expect(s.asked).toEqual(['bank']);
  });

  it('the game calls it at every launch', () => {
    const main = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(main).toMatch(/^void dropOldCaches\(\);/m);
  });
});
