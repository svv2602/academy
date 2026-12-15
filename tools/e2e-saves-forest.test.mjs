// @vitest-environment happy-dom
// The save of the Enchanted Forest done (tools/e2e-saves.mjs WORLD_DONE.forest, the part "episodes" of tools/worlds.mjs)
// against the world itself: its chains, its marks. A file of its own: the world's module needs a document (happy-dom).
import { CHAINS_FLAG, DROPPED_FLAG } from '../src/game/chains';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld, loadSave } from '../src/core/save';
import { PET_ITEM } from '../src/game/describe';
import { FINALE, FRIENDS, LEAVES } from '../src/worlds/forest/index';
import { FOREST_SECRETS } from '../src/worlds/forest/secrets';
import { FOREST_STORIES } from '../src/worlds/forest/story';
import { FOREST_CHAINS, FOREST_DONE_FLAGS, FOREST_PET, WORLD_DONE } from './e2e-saves.mjs';

// the root of the repository (happy-dom gives import.meta.url no file scheme)
const root = resolve(__dirname, '..');

vi.mock('../src/game/fx', () => ({ glowTex: null, Sparks: class {} }));

const keys = (o) => Object.keys(o).sort();
beforeEach(() => { localStorage.clear(); });
afterEach(() => { localStorage.clear(); });

describe('tools/e2e-saves.mjs: the Enchanted Forest done (WORLD_DONE.forest)', () => {
  it('is read by loadSave() as it is, beside the first world done; with the voice off its volume is 0', () => {
    const stored = WORLD_DONE.forest();
    localStorage.setItem('amw-save', JSON.stringify(stored));
    const s = loadSave();
    expect(localStorage.getItem('amw-save-damaged')).toBeNull();
    expect(keys(stored.worlds)).toEqual(['fairy', 'forest']);
    expect(keys(stored.worlds.forest)).toEqual(keys(defaultWorld()));
    expect(s).toEqual(stored);
    expect(WORLD_DONE.forest({ mute: true }).vol.voice).toBe(0);
  });

  it('has the chains of the forest, every one finished, and its finale', () => {
    expect(FOREST_CHAINS).toEqual(Object.fromEntries(FRIENDS.map((c) => [c.id, c.steps.length])));
    const forest = WORLD_DONE.forest().worlds.forest;
    expect(forest.final).toBe(true);
    expect(forest.quests).toEqual(FOREST_CHAINS);
    expect(FINALE).toBe('final');
  });

  it('has the owlet found and chosen: it walks after her in its forest', () => {
    expect(readFileSync(join(root, 'src/worlds/forest/index.ts'), 'utf8')).toContain(`pet: { species: '${FOREST_PET}'`);
    const s = WORLD_DONE.forest();
    expect(s.pets).toContain(FOREST_PET);
    expect(s.pet).toBe(FOREST_PET);
  });

  it('has every mark of the forest done: the leaves and their hints, the tour, both cut-scenes, the six secrets, the pet found', () => {
    const marks = [CHAINS_FLAG, DROPPED_FLAG, ...LEAVES.flatMap((l) => [l.hint, l.flag]), 'toured', ...FOREST_STORIES.map((x) => x.id), ...FOREST_SECRETS, PET_ITEM];
    expect([...FOREST_DONE_FLAGS].sort()).toEqual([...new Set(marks)].sort());
    expect(Object.keys(WORLD_DONE.forest().worlds.forest.flags).sort()).toEqual([...new Set(marks)].sort());
    expect(readFileSync(join(root, 'src/worlds/forest/index.ts'), 'utf8')).toContain("const TOUR = 'toured';");
  });
});
