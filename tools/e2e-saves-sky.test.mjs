// @vitest-environment happy-dom
// The save of the Sky Islands done (tools/e2e-saves.mjs WORLD_DONE.sky, the part "episodes" of tools/worlds.mjs) against
// the world itself: its chains, its marks. A file of its own: the world's module needs a document (happy-dom).
import { CHAINS_FLAG, DROPPED_FLAG } from '../src/game/chains';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld, loadSave } from '../src/core/save';
import { PET_ITEM } from '../src/game/describe';
import { FRIENDS, RAYS } from '../src/worlds/sky/index';
import { SKY_SECRETS } from '../src/worlds/sky/secrets';
import { SKY_STORIES } from '../src/worlds/sky/story';
import { SKY_CHAINS, SKY_DONE_FLAGS, SKY_PET, WORLD_DONE } from './e2e-saves.mjs';

// the root of the repository (happy-dom gives import.meta.url no file scheme)
const root = resolve(__dirname, '..');

vi.mock('../src/game/fx', () => ({ glowTex: null, Sparks: class {} }));

const keys = (o) => Object.keys(o).sort();
beforeEach(() => { localStorage.clear(); });
afterEach(() => { localStorage.clear(); });

describe('tools/e2e-saves.mjs: the Sky Islands done (WORLD_DONE.sky)', () => {
  it('is read by loadSave() as it is, beside the first world done; with the voice off its volume is 0', () => {
    const stored = WORLD_DONE.sky();
    localStorage.setItem('amw-save', JSON.stringify(stored));
    const s = loadSave();
    expect(localStorage.getItem('amw-save-damaged')).toBeNull();
    expect(keys(stored.worlds)).toEqual(['fairy', 'sky']);
    expect(keys(stored.worlds.sky)).toEqual(keys(defaultWorld()));
    expect(s).toEqual(stored);
    expect(WORLD_DONE.sky({ mute: true }).vol.voice).toBe(0);
  });

  it('has the chains of the Sky Islands, every one finished, and its finale', () => {
    expect(SKY_CHAINS).toEqual(Object.fromEntries(FRIENDS.map((c) => [c.id, c.steps.length])));
    const sky = WORLD_DONE.sky().worlds.sky;
    expect(sky.final).toBe(true);
    expect(sky.quests).toEqual(SKY_CHAINS);
  });

  it('has its pet found', () => {
    expect(readFileSync(join(root, 'src/worlds/sky/index.ts'), 'utf8')).toContain(`pet: { species: '${SKY_PET}'`);
    expect(WORLD_DONE.sky().pets).toContain(SKY_PET);
  });

  it('has every mark of the Sky Islands done: the rays and their hints, the tour, both cut-scenes, the four secrets, the pet found, the word of the edge said', () => {
    const marks = [CHAINS_FLAG, DROPPED_FLAG, ...RAYS.flatMap((r) => [r.hint, r.flag]), 'toured', ...SKY_STORIES.map((x) => x.id), ...SKY_SECRETS, PET_ITEM, 'edge_said'];
    expect([...SKY_DONE_FLAGS].sort()).toEqual([...new Set(marks)].sort());
    expect(Object.keys(WORLD_DONE.sky().worlds.sky.flags).sort()).toEqual([...new Set(marks)].sort());
    const src = readFileSync(join(root, 'src/worlds/sky/index.ts'), 'utf8');
    expect(src).toContain("const TOUR = 'toured';");
    expect(src).toContain("const EDGE_SAID = 'edge_said'");
  });
});
