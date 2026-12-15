// @vitest-environment happy-dom
// The save of the Sweet Land done (tools/e2e-saves.mjs WORLD_DONE.sweet, the part "episodes" of tools/worlds.mjs)
// against the world itself: its chains, its marks. A file of its own: the world's module needs a document (happy-dom).
import { CHAINS_FLAG, DROPPED_FLAG } from '../src/game/chains';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultWorld, loadSave } from '../src/core/save';
import { PET_ITEM } from '../src/game/describe';
import { FRIENDS, RUBIES } from '../src/worlds/sweet/index';
import { ROOM_TOLD } from '../src/worlds/sweet/room';
import { SWEET_SECRETS } from '../src/worlds/sweet/secrets';
import { SWEET_STORIES } from '../src/worlds/sweet/story';
import { SWEET_CHAINS, SWEET_DONE_FLAGS, SWEET_PET, WORLD_DONE } from './e2e-saves.mjs';

// the root of the repository (happy-dom gives import.meta.url no file scheme)
const root = resolve(__dirname, '..');

vi.mock('../src/game/fx', () => ({ glowTex: null, Sparks: class {} }));

const keys = (o) => Object.keys(o).sort();
beforeEach(() => { localStorage.clear(); });
afterEach(() => { localStorage.clear(); });

describe('tools/e2e-saves.mjs: the Sweet Land done (WORLD_DONE.sweet)', () => {
  it('is read by loadSave() as it is, beside the first world done; with the voice off its volume is 0', () => {
    const stored = WORLD_DONE.sweet();
    localStorage.setItem('amw-save', JSON.stringify(stored));
    const s = loadSave();
    expect(localStorage.getItem('amw-save-damaged')).toBeNull();
    expect(keys(stored.worlds)).toEqual(['fairy', 'sweet']);
    expect(keys(stored.worlds.sweet)).toEqual(keys(defaultWorld()));
    expect(s).toEqual(stored);
    expect(s.worlds.fairy.final).toBe(true);
    expect(WORLD_DONE.sweet({ mute: true }).vol.voice).toBe(0);
    expect(stored.vol.voice).toBeGreaterThan(0);
  });

  it('has the chains of the Sweet Land, every one finished, and its finale', () => {
    expect(SWEET_CHAINS).toEqual(Object.fromEntries(FRIENDS.map((c) => [c.id, c.steps.length])));
    const sweet = WORLD_DONE.sweet().worlds.sweet;
    expect(sweet.final).toBe(true);
    expect(sweet.quests).toEqual(SWEET_CHAINS);
  });

  it('has the world\'s pet found (the item "pet" of its description is done)', () => {
    expect(readFileSync(join(root, 'src/worlds/sweet/index.ts'), 'utf8')).toContain(`pet: { species: '${SWEET_PET}'`);
    expect(WORLD_DONE.sweet().pets).toContain(SWEET_PET);
  });

  it('has every mark of the Sweet Land done: the rubies and their hints, the tour, both cut-scenes, the six secrets, the room told and heard of, the pet found', () => {
    // 'heard_room': Imbir's invitation into his room said (INVITED of src/worlds/sweet/index.ts, not exported)
    const marks = [CHAINS_FLAG, DROPPED_FLAG, ...RUBIES.flatMap((r) => [r.hint, r.flag]), 'toured', ...SWEET_STORIES.map((x) => x.id), ...SWEET_SECRETS, ROOM_TOLD, 'heard_room', PET_ITEM];
    expect([...SWEET_DONE_FLAGS].sort()).toEqual([...new Set(marks)].sort());
    expect(Object.keys(WORLD_DONE.sweet().worlds.sweet.flags).sort()).toEqual([...new Set(marks)].sort());
    expect(readFileSync(join(root, 'src/worlds/sweet/index.ts'), 'utf8')).toContain("const INVITED = 'heard_room';");
  });
});

