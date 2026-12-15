// @vitest-environment happy-dom
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

// a world's module draws a glow on a canvas when it loads; happy-dom has none (as src/worlds/meta.test.ts)
vi.mock('../game/fx', () => ({ glowTex: null, Sparks: class {} }));

/** Characters with no figure to photograph (the old ash of the forest is a tree of the scenery: its face stays the emoji). */
const NO_FIGURE = ['yasen'];

describe('the faces of the residents in the task window (tools/face-portraits.mjs)', () => {
  it('every resident of a world who asks has a picture of his model in the art bank (public/art/face-<id>.webp)', async () => {
    const { loadWorlds } = await import('./index');
    const missing: string[] = [];
    for (const w of await loadWorlds()) {
      for (const c of w.characters ?? []) {
        if (NO_FIGURE.includes(c.id)) continue;
        if (!existsSync(join(__dirname, '../../public/art', `face-${c.id}.webp`))) missing.push(`${w.id}/${c.id}`);
      }
    }
    expect(missing, 'node tools/face-portraits.mjs <port> <world> (a dev server of the copy)').toEqual([]);
  }, 60_000);
});
